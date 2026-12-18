import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getTodayKarachiIso } from '../utils/billingMath';
import {
  computeTokenExpiryIso,
  evaluateMessEntitlement,
  generateOpaqueMealToken,
  isWithinBookingCutoff,
  MealSlot,
  sha256Hex,
  validateTokenRedemption,
} from '../utils/messMath';
import { CommandResult } from './useMaskanStore';
import { LiveHostel } from './usePhase1Firebase';

export interface LiveMessPlan {
  id: string;
  hostelId: string;
  name: string;
  type: 'monthly' | 'daily';
  rateMinor: number;
  includedSlots: MealSlot[];
  cutoffMinutesBefore: number;
  slotCapacity: number;
  menus: {
    breakfast: string;
    lunch: string;
    dinner: string;
  };
  cancellationRule: string;
  policyVersion: number;
  active: boolean;
  actorUid: string;
  updatedAt?: Timestamp;
}

export interface LiveMessSubscription {
  id: string;
  hostelId: string;
  studentUid: string;
  studentDisplayName: string;
  planId: string;
  planName: string;
  rateSnapshotMinor: number;
  includedSlots: MealSlot[];
  startDate: string;
  endDate: string;
  state: 'pending_approval' | 'active' | 'paused' | 'cancelled';
  approvedByUid?: string;
  policyVersion: number;
  updatedAt?: Timestamp;
}

export interface LiveMealOrder {
  id: string;
  hostelId: string;
  studentUid: string;
  studentDisplayName: string;
  localDate: string;
  slot: MealSlot;
  entitlementSource: 'subscription' | 'daily_paid';
  subscriptionId?: string;
  planId?: string;
  amountMinor: number;
  invoiceId?: string;
  paymentVerified: boolean;
  state: 'awaiting_payment' | 'ready' | 'redeemed' | 'cancelled' | 'expired';
  activeTokenHash?: string;
  tokenCodePreview?: string;
  tokenExpiresAtIso?: string;
  redeemedAt?: Timestamp;
  redeemedByUid?: string;
  fallbackNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LiveMealToken {
  id: string;
  hostelId: string;
  orderId: string;
  studentUid: string;
  localDate: string;
  slot: MealSlot;
  entitlementSource: 'subscription' | 'daily_paid';
  expiresAtIso: string;
  state: 'issued' | 'redeemed' | 'revoked' | 'expired';
  consumedAt?: Timestamp;
  consumedByUid?: string;
  createdAt?: Timestamp;
}

interface UsePhase5MessParams {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  ownMemberRole: string;
  ownMemberStatus: string;
  onRefreshParent?: () => Promise<void>;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function usePhase5Mess({
  authReady,
  user,
  activeHostel,
  canReviewActiveHostel,
  ownMemberRole,
  ownMemberStatus,
  onRefreshParent,
}: UsePhase5MessParams) {
  const [loadingMess, setLoadingMess] = useState(false);
  const [plans, setPlans] = useState<LiveMessPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<LiveMessSubscription[]>([]);
  const [mealOrders, setMealOrders] = useState<LiveMealOrder[]>([]);
  const [mealTokens, setMealTokens] = useState<LiveMealToken[]>([]);

  const canManageMessPlans = Boolean(
    authReady &&
      user &&
      activeHostel &&
      (canReviewActiveHostel || activeHostel.ownerUid === user.uid),
  );

  const canScanMess = Boolean(
    authReady &&
      user &&
      activeHostel &&
      (canManageMessPlans || (ownMemberStatus === 'active' && ownMemberRole === 'staff')),
  );

  const canReadMess = Boolean(
    authReady && user && activeHostel && (canScanMess || ownMemberStatus === 'active'),
  );

  const loadMessData = useCallback(async () => {
    if (!authReady || !user || !activeHostel || !canReadMess) {
      setPlans([]);
      setSubscriptions([]);
      setMealOrders([]);
      setMealTokens([]);
      return;
    }

    const hid = activeHostel.id;
    setLoadingMess(true);
    try {
      try {
        const planSnap = await getDocs(query(collection(db, `hostels/${hid}/messPlans`), limit(20)));
        setPlans(planSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveMessPlan, 'id'>) })));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/messPlans`);
      }

      if (canScanMess) {
        try {
          const [subSnap, ordSnap, tokSnap] = await Promise.all([
            getDocs(query(collection(db, `hostels/${hid}/messSubscriptions`), limit(80))),
            getDocs(
              query(collection(db, `hostels/${hid}/mealOrders`), orderBy('createdAt', 'desc'), limit(80)),
            ),
            getDocs(
              query(collection(db, `hostels/${hid}/mealTokens`), orderBy('createdAt', 'desc'), limit(80)),
            ),
          ]);
          setSubscriptions(
            subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveMessSubscription, 'id'>) })),
          );
          setMealOrders(
            ordSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveMealOrder, 'id'>) })),
          );
          setMealTokens(
            tokSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveMealToken, 'id'>) })),
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/mealOrders`);
        }
      } else {
        try {
          const [ownSubSnap, ownOrdSnap, ownTokSnap] = await Promise.all([
            getDoc(doc(db, 'hostels', hid, 'messSubscriptions', `sub_${user.uid}`)),
            getDocs(
              query(
                collection(db, `hostels/${hid}/mealOrders`),
                where('studentUid', '==', user.uid),
                limit(40),
              ),
            ),
            getDocs(
              query(
                collection(db, `hostels/${hid}/mealTokens`),
                where('studentUid', '==', user.uid),
                limit(40),
              ),
            ),
          ]);
          setSubscriptions(
            ownSubSnap.exists()
              ? [{ id: ownSubSnap.id, ...(ownSubSnap.data() as Omit<LiveMessSubscription, 'id'>) }]
              : [],
          );
          setMealOrders(
            ownOrdSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveMealOrder, 'id'>) }))
              .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
          );
          setMealTokens(
            ownTokSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveMealToken, 'id'>) }))
              .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `hostels/${hid}/mealOrders`);
        }
      }
    } finally {
      setLoadingMess(false);
    }
  }, [authReady, user, activeHostel, canReadMess, canScanMess]);

  useEffect(() => {
    void loadMessData();
  }, [loadMessData]);

  const setMessPlan = useCallback(
    async (input: {
      planId: string;
      name: string;
      type: 'monthly' | 'daily';
      ratePkr: number;
      includedSlots: MealSlot[];
      cutoffMinutesBefore: number;
      slotCapacity: number;
      menus: { breakfast: string; lunch: string; dinner: string };
      cancellationRule: string;
      active: boolean;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanName = input.name.trim().slice(0, 100);
      const rateMinor = Math.round(input.ratePkr) * 100;
      const cutoffMinutesBefore = Math.trunc(input.cutoffMinutesBefore);
      const slotCapacity = Math.trunc(input.slotCapacity);
      const cancellationRule = input.cancellationRule.trim().slice(0, 200);

      if (cleanName.length < 2) return { ok: false, message: 'Plan name must be at least 2 characters.' };
      if (rateMinor < 0) return { ok: false, message: 'Rate must be non-negative.' };
      if (input.includedSlots.length < 1) return { ok: false, message: 'Select at least 1 meal slot.' };
      if (slotCapacity < 1 || slotCapacity > 2000) return { ok: false, message: 'Capacity must be 1–2000.' };
      if (cancellationRule.length < 2) return { ok: false, message: 'Specify cancellation rule.' };

      const hid = activeHostel.id;
      const planRef = doc(db, 'hostels', hid, 'messPlans', input.planId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      try {
        const version = await runTransaction(db, async (tx) => {
          const snap = await tx.get(planRef);
          const nextVersion = (snap.exists() ? Number(snap.data().policyVersion || 0) : 0) + 1;
          const payload = {
            hostelId: hid,
            name: cleanName,
            type: input.type,
            rateMinor,
            includedSlots: input.includedSlots,
            cutoffMinutesBefore: Math.max(0, Math.min(1440, cutoffMinutesBefore)),
            slotCapacity,
            menus: {
              breakfast: input.menus.breakfast.trim().slice(0, 120) || 'Tea & Paratha',
              lunch: input.menus.lunch.trim().slice(0, 120) || 'Dal Chawal / Roti',
              dinner: input.menus.dinner.trim().slice(0, 120) || 'Chicken Karahi / Sabzi',
            },
            cancellationRule,
            policyVersion: nextVersion,
            active: Boolean(input.active),
            actorUid: user.uid,
            updatedAt: serverTimestamp(),
          };
          if (snap.exists()) {
            tx.update(planRef, payload);
          } else {
            tx.set(planRef, { ...payload, createdAt: serverTimestamp() });
          }
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'SET_MESS_PLAN',
            resourceRef: `messPlans/${input.planId} (v${nextVersion})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return nextVersion;
        });
        await loadMessData();
        if (onRefreshParent) await onRefreshParent();
        return { ok: true, message: `Saved mess plan "${cleanName}" (v${version}).` };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/messPlans/${input.planId}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const subscribeMess = useCallback(
    async (planId: string, startDate: string, endDate: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      if (!startDate || !endDate || endDate < startDate) {
        return { ok: false, message: 'Choose valid subscription start and end dates.' };
      }
      const hid = activeHostel.id;
      const subId = `sub_${user.uid}`;
      const planRef = doc(db, 'hostels', hid, 'messPlans', planId);
      const subRef = doc(db, 'hostels', hid, 'messSubscriptions', subId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const displayName = (user.displayName || 'Verified Student').slice(0, 100);

      try {
        const res = await runTransaction(db, async (tx) => {
          const [planSnap, subSnap] = await Promise.all([tx.get(planRef), tx.get(subRef)]);
          if (!planSnap.exists()) return { ok: false, message: 'Selected monthly mess plan not found.' };
          const plan = planSnap.data() as LiveMessPlan;
          if (plan.type !== 'monthly' || !plan.active) {
            return { ok: false, message: 'Only active monthly plans can be subscribed.' };
          }
          if (subSnap.exists() && subSnap.data().state === 'active') {
            return { ok: false, message: 'You already have an active monthly mess subscription.' };
          }

          const payload = {
            hostelId: hid,
            studentUid: user.uid,
            studentDisplayName: displayName,
            planId,
            planName: plan.name,
            rateSnapshotMinor: plan.rateMinor,
            includedSlots: plan.includedSlots,
            startDate,
            endDate,
            state: 'pending_approval' as const,
            policyVersion: plan.policyVersion,
            updatedAt: serverTimestamp(),
          };
          if (subSnap.exists()) {
            tx.update(subRef, payload);
          } else {
            tx.set(subRef, { ...payload, createdAt: serverTimestamp() });
          }
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'REQUEST_MESS_SUBSCRIPTION',
            resourceRef: `messSubscriptions/${subId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return {
            ok: true,
            message: `Requested "${plan.name}" (${startDate} to ${endDate}). Pending owner approval.`,
          };
        });
        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/messSubscriptions/${subId}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const reviewSubscription = useCallback(
    async (
      studentUid: string,
      nextState: 'active' | 'paused' | 'cancelled',
    ): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const subId = `sub_${studentUid}`;
      const subRef = doc(db, 'hostels', hid, 'messSubscriptions', subId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(subRef);
          if (!snap.exists()) return { ok: false, message: 'Subscription record not found.' };
          tx.update(subRef, {
            state: nextState,
            approvedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: `MESS_SUB_${nextState.toUpperCase()}`,
            resourceRef: `messSubscriptions/${subId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: `Mess subscription updated to ${nextState}.` };
        });
        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/messSubscriptions/${subId}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const orderDailyMeal = useCallback(
    async (localDate: string, slot: MealSlot, enforceCutoff = true): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const dailyPlan = plans.find((p) => p.type === 'daily' && p.active);
      const cutoffMinutes = dailyPlan?.cutoffMinutesBefore ?? 60;
      const slotCapacity = dailyPlan?.slotCapacity ?? 200;
      const dailyRateMinor = dailyPlan?.rateMinor ?? 35000; // default PKR 350

      if (enforceCutoff) {
        const cutoffCheck = isWithinBookingCutoff(localDate, slot, cutoffMinutes);
        if (!cutoffCheck.allowed) {
          return { ok: false, message: cutoffCheck.reason || 'Booking cutoff passed.' };
        }
      }

      const activeForSlotCount = mealOrders.filter(
        (o) => o.localDate === localDate && o.slot === slot && o.state !== 'cancelled',
      ).length;
      if (activeForSlotCount >= slotCapacity) {
        return {
          ok: false,
          message: `${slot} capacity (${slotCapacity}) reached for ${localDate}.`,
        };
      }

      const orderId = `meal_${user.uid}_${localDate}_${slot}`;
      const orderRef = doc(db, 'hostels', hid, 'mealOrders', orderId);
      const subRef = doc(db, 'hostels', hid, 'messSubscriptions', `sub_${user.uid}`);
      const invRef = doc(db, 'hostels', hid, 'invoices', orderId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const displayName = (user.displayName || 'Verified Student').slice(0, 100);

      try {
        const res = await runTransaction(db, async (tx) => {
          const [ordSnap, subSnap, invSnap] = await Promise.all([
            tx.get(orderRef),
            tx.get(subRef),
            tx.get(invRef),
          ]);

          if (ordSnap.exists() && ordSnap.data().state !== 'cancelled') {
            return {
              ok: false,
              message: `Order already exists for ${localDate} ${slot} (state: ${ordSnap.data().state}).`,
            };
          }

          const subData = subSnap.exists()
            ? ({ id: subSnap.id, ...(subSnap.data() as Omit<LiveMessSubscription, 'id'>) })
            : null;
          const entitlement = evaluateMessEntitlement({
            slot,
            dailyRateMinor,
            subscription: subData,
            localDate,
          });

          if (!entitlement.coveredBySubscription && entitlement.amountMinor <= 0) {
            return { ok: false, message: 'Configure an active daily meal rate (> PKR 0) first.' };
          }

          const orderPayload = {
            hostelId: hid,
            studentUid: user.uid,
            studentDisplayName: displayName,
            localDate,
            slot,
            entitlementSource: entitlement.entitlementSource,
            ...(entitlement.subscriptionId ? { subscriptionId: entitlement.subscriptionId } : {}),
            ...(dailyPlan ? { planId: dailyPlan.id } : {}),
            amountMinor: entitlement.amountMinor,
            ...(!entitlement.coveredBySubscription ? { invoiceId: orderId } : {}),
            paymentVerified: entitlement.paymentVerified,
            state: entitlement.state,
            updatedAt: serverTimestamp(),
          };

          if (ordSnap.exists()) {
            tx.update(orderRef, orderPayload);
          } else {
            tx.set(orderRef, { ...orderPayload, createdAt: serverTimestamp() });
          }

          if (!entitlement.coveredBySubscription && !invSnap.exists()) {
            tx.set(invRef, {
              hostelId: hid,
              studentUid: user.uid,
              studentDisplayName: displayName,
              period: localDate,
              lines: [
                {
                  id: 'line_daily_meal',
                  label: `Daily Meal (${slot} · ${localDate})`,
                  category: 'mess',
                  amountMinor: entitlement.amountMinor,
                },
              ],
              rentMinor: 0,
              messMinor: entitlement.amountMinor,
              fineMinor: 0,
              waivedMinor: 0,
              totalMinor: entitlement.amountMinor,
              paidMinor: 0,
              dueDate: localDate,
              graceEndsDate: localDate,
              state: 'open',
              policyVersion: dailyPlan?.policyVersion ?? 1,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'ORDER_DAILY_MEAL',
            resourceRef: `mealOrders/${orderId} (${entitlement.entitlementSource})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: entitlement.coveredBySubscription
              ? `Covered by monthly mess plan! ${slot} order ready with no duplicate charge.`
              : `Daily ${slot} order created with separate invoice (${orderId}). Pay & verify in Phase 4 to unlock QR.`,
          };
        });

        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/mealOrders/${orderId}`);
      }
    },
    [user, activeHostel, plans, mealOrders, loadMessData, onRefreshParent],
  );

  const issueMealToken = useCallback(
    async (orderId: string, ttlMinutes = 30): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const rawToken = generateOpaqueMealToken(
        orderId.endsWith('_breakfast') ? 'breakfast' : orderId.endsWith('_lunch') ? 'lunch' : 'dinner',
      );
      const tokenHash = await sha256Hex(rawToken);
      const expiresAtIso = computeTokenExpiryIso(ttlMinutes);
      const orderRef = doc(db, 'hostels', hid, 'mealOrders', orderId);
      const newTokRef = doc(db, 'hostels', hid, 'mealTokens', tokenHash);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const res = await runTransaction(db, async (tx) => {
          const ordSnap = await tx.get(orderRef);
          if (!ordSnap.exists()) return { ok: false, message: 'Meal order not found.' };
          const ord = ordSnap.data() as LiveMealOrder;
          if (!ord.paymentVerified || ord.state !== 'ready') {
            return {
              ok: false,
              message: `Cannot issue QR token while order state is "${ord.state}" (paymentVerified=${ord.paymentVerified}).`,
            };
          }

          let oldTokSnap = null;
          if (ord.activeTokenHash) {
            oldTokSnap = await tx.get(doc(db, 'hostels', hid, 'mealTokens', ord.activeTokenHash));
          }

          if (oldTokSnap && oldTokSnap.exists() && oldTokSnap.data().state === 'issued') {
            tx.update(oldTokSnap.ref, {
              state: 'revoked',
              revokedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(newTokRef, {
            hostelId: hid,
            orderId,
            studentUid: ord.studentUid,
            localDate: ord.localDate,
            slot: ord.slot,
            entitlementSource: ord.entitlementSource,
            expiresAtIso,
            state: 'issued',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.update(orderRef, {
            activeTokenHash: tokenHash,
            tokenCodePreview: rawToken,
            tokenExpiresAtIso: expiresAtIso,
            updatedAt: serverTimestamp(),
          });

          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: ord.activeTokenHash ? 'REGENERATE_MEAL_TOKEN' : 'ISSUE_MEAL_TOKEN',
            resourceRef: `mealOrders/${orderId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `One-use QR pass ${rawToken} issued (previous token revoked if any).`,
          };
        });

        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/mealTokens/${tokenHash}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const redeemMealToken = useCallback(
    async (rawTokenInput: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const normalized = rawTokenInput.trim().toUpperCase();
      if (normalized.length < 6) return { ok: false, message: 'Enter or scan a valid meal QR token.' };

      const hid = activeHostel.id;
      const tokenHash = await sha256Hex(normalized);
      const tokRef = doc(db, 'hostels', hid, 'mealTokens', tokenHash);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const res = await runTransaction(db, async (tx) => {
          const tokSnap = await tx.get(tokRef);
          if (!tokSnap.exists()) {
            return { ok: false, message: `Token "${normalized}" not recognized in this hostel.` };
          }
          const tok = tokSnap.data() as LiveMealToken;
          const ordRef = doc(db, 'hostels', hid, 'mealOrders', tok.orderId);
          const ordSnap = await tx.get(ordRef);
          if (!ordSnap.exists()) {
            return { ok: false, message: 'Linked meal order missing.' };
          }
          const ord = ordSnap.data() as LiveMealOrder;

          const check = validateTokenRedemption({
            tokenState: tok.state,
            expiresAtIso: tok.expiresAtIso,
            orderState: ord.state,
            paymentVerified: ord.paymentVerified,
          });
          if (!check.ok) {
            return { ok: false, message: check.reason || 'Redemption rejected.' };
          }

          tx.update(ordRef, {
            state: 'redeemed',
            redeemedAt: serverTimestamp(),
            redeemedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });

          tx.update(tokRef, {
            state: 'redeemed',
            consumedAt: serverTimestamp(),
            consumedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });

          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'REDEEM_MEAL_TOKEN',
            resourceRef: `mealOrders/${tok.orderId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `SERVED: ${ord.studentDisplayName} · ${ord.slot} (${ord.entitlementSource}) redeemed once.`,
          };
        });

        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/mealTokens/${tokenHash}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const manualFallbackRedeem = useCallback(
    async (orderId: string, note: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanNote = note.trim().slice(0, 200);
      if (cleanNote.length < 3) return { ok: false, message: 'Enter manual fallback reason (min 3 chars).' };

      const hid = activeHostel.id;
      const ordRef = doc(db, 'hostels', hid, 'mealOrders', orderId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      try {
        const res = await runTransaction(db, async (tx) => {
          const ordSnap = await tx.get(ordRef);
          if (!ordSnap.exists()) return { ok: false, message: 'Order not found.' };
          const ord = ordSnap.data() as LiveMealOrder;
          if (!ord.paymentVerified || ord.state !== 'ready') {
            return { ok: false, message: `Order is ${ord.state} (must be verified and ready).` };
          }
          let tokSnap = null;
          if (ord.activeTokenHash) {
            tokSnap = await tx.get(doc(db, 'hostels', hid, 'mealTokens', ord.activeTokenHash));
          }
          if (tokSnap && tokSnap.exists() && tokSnap.data().state === 'issued') {
            tx.update(tokSnap.ref, {
              state: 'revoked',
              revokedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(ordRef, {
            state: 'redeemed',
            redeemedAt: serverTimestamp(),
            redeemedByUid: user.uid,
            fallbackNote: cleanNote,
            updatedAt: serverTimestamp(),
          });
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'MANUAL_FALLBACK_REDEEM',
            resourceRef: `mealOrders/${orderId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return {
            ok: true,
            message: `Audited manual fallback served for ${ord.studentDisplayName} (${ord.slot}).`,
          };
        });
        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/mealOrders/${orderId}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const cancelMeal = useCallback(
    async (orderId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const ordRef = doc(db, 'hostels', hid, 'mealOrders', orderId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const res = await runTransaction(db, async (tx) => {
          const ordSnap = await tx.get(ordRef);
          if (!ordSnap.exists()) return { ok: false, message: 'Meal order not found.' };
          const ord = ordSnap.data() as LiveMealOrder;
          if (ord.state !== 'awaiting_payment' && ord.state !== 'ready') {
            return { ok: false, message: `Cannot cancel meal order in state "${ord.state}".` };
          }
          let tokSnap = null;
          if (ord.activeTokenHash) {
            tokSnap = await tx.get(doc(db, 'hostels', hid, 'mealTokens', ord.activeTokenHash));
          }
          if (tokSnap && tokSnap.exists() && tokSnap.data().state === 'issued') {
            tx.update(tokSnap.ref, {
              state: 'revoked',
              revokedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(ordRef, {
            state: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'CANCEL_MEAL_ORDER',
            resourceRef: `mealOrders/${orderId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return {
            ok: true,
            message: `Cancelled ${ord.slot} order (${ord.localDate}) and revoked active QR token if issued.`,
          };
        });
        if (res.ok) {
          await loadMessData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/mealOrders/${orderId}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  const deleteMealOrder = useCallback(
    async (orderId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      try {
        await deleteDoc(doc(db, 'hostels', hid, 'mealOrders', orderId));
        await loadMessData();
        if (onRefreshParent) await onRefreshParent();
        return { ok: true, message: 'Deleted mess payment/order entry.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `hostels/${hid}/mealOrders/${orderId}`);
      }
    },
    [user, activeHostel, loadMessData, onRefreshParent],
  );

  return {
    loadingMess,
    canManageMessPlans,
    canScanMess,
    canReadMess,
    plans,
    subscriptions,
    mealOrders,
    mealTokens,
    todayDate: getTodayKarachiIso(),
    loadMessData,
    setMessPlan,
    subscribeMess,
    reviewSubscription,
    orderDailyMeal,
    issueMealToken,
    redeemMealToken,
    manualFallbackRedeem,
    cancelMeal,
    deleteMealOrder,
  };
}
