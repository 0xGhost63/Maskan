import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AiAdapterScenario,
  AiProviderMode,
  AiSuggestionItem,
  AiTelemetryOutcome,
  buildDirectConversationId,
  buildMessagePreview,
  canSendMessageWithinRateLimit,
  generateAiInsightWithGuardrails,
  hasBlockBetween,
  sanitizeAiFinancialPayload,
  sortAndDedupMessages,
  validateChatMessageText,
} from '../utils/aiChatMath';
import { getTodayKarachiIso } from '../utils/billingMath';
import { computeFinanceReportFromLedger } from '../utils/financeMath';
import { CommandResult } from './useMaskanStore';
import { LiveDirectoryEntry, LiveHostel } from './usePhase1Firebase';
import { LiveLedgerEntry } from './usePhase4Billing';
import { LiveExpenseRecord } from './usePhase7Finance';

export interface LiveAiConfig {
  id: string;
  hostelId: string;
  enabled: boolean;
  monthlyTokenBudget: number;
  usedTokensCurrentMonth: number;
  budgetPeriod: string;
  updatedByUid: string;
  updatedAt?: string;
}

export interface LiveAiInsight {
  id: string;
  hostelId: string;
  period: string;
  sourceReportId: string;
  providerMode: AiProviderMode;
  modelVersion: string;
  summaryText: string;
  observations: string[];
  suggestions: AiSuggestionItem[];
  caveats: string[];
  citedRevenueMinor: number;
  citedExpenseMinor: number;
  citedProfitMinor: number;
  citedDepositLiabilityMinor: number;
  tokensUsed: number;
  status: 'pending_review' | 'accepted' | 'ignored';
  actorUid: string;
  reviewedByUid?: string;
  createdAt?: string;
}

export interface LivePlatformAiPolicy {
  killSwitchActive: boolean;
  reason: string;
  activeModelVersion: string;
  updatedByUid: string;
  updatedAt?: string;
}

export interface LivePlatformAiTelemetry {
  id: string;
  hostelId: string;
  modelVersion: string;
  providerMode: AiProviderMode;
  outcome: AiTelemetryOutcome;
  latencyMs: number;
  tokenEstimate: number;
  estimatedCostMicrosUsd: number;
  recordedAt?: string;
}

export interface LiveChatConversation {
  id: string;
  hostelId: string;
  type: 'direct' | 'group';
  title: string;
  directKey?: string;
  memberUids: string[];
  memberNames: Record<string, string>;
  createdByUid: string;
  lastMessagePreview?: string;
  lastSenderUid?: string;
  status: 'active' | 'archived';
  updatedAtMs: number;
}

export interface LiveChatMessage {
  id: string;
  hostelId: string;
  conversationId: string;
  senderUid: string;
  senderDisplayName: string;
  text: string;
  clientRequestId: string;
  moderationState: 'visible' | 'reported' | 'hidden';
  sentAtMs: number;
  sentAtLabel: string;
}

export interface LiveChatBlock {
  id: string;
  hostelId: string;
  blockerUid: string;
  blockedUid: string;
  blockedDisplayName?: string;
}

export interface LiveChatReport {
  id: string;
  hostelId: string;
  conversationId: string;
  messageId: string;
  reporterUid: string;
  reportedSenderUid: string;
  reportedTextSnapshot: string;
  reason: 'harassment' | 'spam' | 'scam' | 'inappropriate' | 'other';
  details?: string;
  status: 'open' | 'reviewed_hidden' | 'dismissed';
  reviewedByUid?: string;
  moderationNote?: string;
  createdAt?: string;
}

const DEFAULT_AI_POLICY: LivePlatformAiPolicy = {
  killSwitchActive: false,
  reason: 'Operational',
  activeModelVersion: 'mock-advisor-v1',
  updatedByUid: 'system',
};

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString().slice(0, 19).replace('T', ' ');
  return '';
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return 0;
}

export function usePhase8AiChat(params: {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  isPlatformAdmin: boolean;
  isPlatformStaff: boolean;
  ownMemberRole: string;
  ownMemberStatus: string;
  directory: LiveDirectoryEntry[];
  ledger: LiveLedgerEntry[];
  expenses: LiveExpenseRecord[];
  occupancyRatePct: number;
  onRefreshParent: () => Promise<void>;
}) {
  const {
    authReady,
    user,
    activeHostel,
    canReviewActiveHostel,
    isPlatformAdmin,
    isPlatformStaff,
    ownMemberRole,
    ownMemberStatus,
    directory,
    ledger,
    expenses,
    occupancyRatePct,
    onRefreshParent,
  } = params;

  const isFinance =
    isPlatformAdmin ||
    (ownMemberStatus === 'active' &&
      (ownMemberRole === 'owner' || ownMemberRole === 'manager' || ownMemberRole === 'accountant'));

  const isActiveMember = Boolean(activeHostel && ownMemberStatus === 'active');

  const [aiConfig, setAiConfig] = useState<LiveAiConfig | null>(null);
  const [aiInsights, setAiInsights] = useState<LiveAiInsight[]>([]);
  const [aiPolicy, setAiPolicy] = useState<LivePlatformAiPolicy>(DEFAULT_AI_POLICY);
  const [aiTelemetry, setAiTelemetry] = useState<LivePlatformAiTelemetry[]>([]);
  const [conversations, setConversations] = useState<LiveChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [blocks, setBlocks] = useState<LiveChatBlock[]>([]);
  const [chatReports, setChatReports] = useState<LiveChatReport[]>([]);
  const [loadingPhase8, setLoadingPhase8] = useState(false);

  const recentSendTimesRef = useRef<number[]>([]);
  const currentPeriod = getTodayKarachiIso().slice(0, 7);

  const loadPhase8Data = useCallback(async () => {
    if (!authReady || !user) {
      setAiConfig(null);
      setAiInsights([]);
      setAiPolicy(DEFAULT_AI_POLICY);
      setAiTelemetry([]);
      setConversations([]);
      setMessages([]);
      setBlocks([]);
      setChatReports([]);
      return;
    }

    setLoadingPhase8(true);
    try {
      const policySnap = await getDoc(doc(db, 'platformAiPolicy', 'global'));
      if (policySnap.exists()) {
        const d = policySnap.data();
        setAiPolicy({
          killSwitchActive: Boolean(d.killSwitchActive),
          reason: String(d.reason ?? 'Operational'),
          activeModelVersion: String(d.activeModelVersion ?? 'mock-advisor-v1'),
          updatedByUid: String(d.updatedByUid ?? 'system'),
          updatedAt: tsToIso(d.updatedAt),
        });
      } else {
        setAiPolicy(DEFAULT_AI_POLICY);
      }

      if (isPlatformStaff || isPlatformAdmin) {
        const telSnap = await getDocs(
          query(collection(db, 'platformAiTelemetry'), orderBy('recordedAt', 'desc'), limit(40)),
        );
        setAiTelemetry(
          telSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              hostelId: String(d.hostelId),
              modelVersion: String(d.modelVersion),
              providerMode: d.providerMode as AiProviderMode,
              outcome: d.outcome as AiTelemetryOutcome,
              latencyMs: Number(d.latencyMs ?? 0),
              tokenEstimate: Number(d.tokenEstimate ?? 0),
              estimatedCostMicrosUsd: Number(d.estimatedCostMicrosUsd ?? 0),
              recordedAt: tsToIso(d.recordedAt),
            };
          }),
        );
      } else {
        setAiTelemetry([]);
      }

      if (!activeHostel || !isActiveMember) {
        setAiConfig(null);
        setAiInsights([]);
        setConversations([]);
        setBlocks([]);
        setChatReports([]);
        return;
      }

      const hid = activeHostel.id;

      if (isFinance) {
        const cfgSnap = await getDoc(doc(db, `hostels/${hid}/aiConfigs`, 'default'));
        if (cfgSnap.exists()) {
          const d = cfgSnap.data();
          setAiConfig({
            id: cfgSnap.id,
            hostelId: hid,
            enabled: Boolean(d.enabled),
            monthlyTokenBudget: Number(d.monthlyTokenBudget ?? 20000),
            usedTokensCurrentMonth: Number(d.usedTokensCurrentMonth ?? 0),
            budgetPeriod: String(d.budgetPeriod ?? currentPeriod),
            updatedByUid: String(d.updatedByUid ?? ''),
            updatedAt: tsToIso(d.updatedAt),
          });
        } else {
          setAiConfig({
            id: 'default',
            hostelId: hid,
            enabled: false,
            monthlyTokenBudget: 20000,
            usedTokensCurrentMonth: 0,
            budgetPeriod: currentPeriod,
            updatedByUid: user.uid,
          });
        }

        const insSnap = await getDocs(
          query(collection(db, `hostels/${hid}/aiInsights`), orderBy('createdAt', 'desc'), limit(20)),
        );
        setAiInsights(
          insSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              hostelId: hid,
              period: String(d.period),
              sourceReportId: String(d.sourceReportId),
              providerMode: d.providerMode as AiProviderMode,
              modelVersion: String(d.modelVersion),
              summaryText: String(d.summaryText),
              observations: Array.isArray(d.observations) ? d.observations.map(String) : [],
              suggestions: Array.isArray(d.suggestions) ? (d.suggestions as AiSuggestionItem[]) : [],
              caveats: Array.isArray(d.caveats) ? d.caveats.map(String) : [],
              citedRevenueMinor: Number(d.citedRevenueMinor ?? 0),
              citedExpenseMinor: Number(d.citedExpenseMinor ?? 0),
              citedProfitMinor: Number(d.citedProfitMinor ?? 0),
              citedDepositLiabilityMinor: Number(d.citedDepositLiabilityMinor ?? 0),
              tokensUsed: Number(d.tokensUsed ?? 0),
              status: d.status as LiveAiInsight['status'],
              actorUid: String(d.actorUid),
              reviewedByUid: d.reviewedByUid ? String(d.reviewedByUid) : undefined,
              createdAt: tsToIso(d.createdAt),
            };
          }),
        );
      } else {
        setAiConfig(null);
        setAiInsights([]);
      }

      // Member-only conversations query (strictly filtered by memberUids array-contains caller UID)
      const convSnap = await getDocs(
        query(
          collection(db, `hostels/${hid}/conversations`),
          where('memberUids', 'array-contains', user.uid),
          limit(30),
        ),
      );
      const loadedConvs = convSnap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            hostelId: hid,
            type: d.type as 'direct' | 'group',
            title: String(d.title),
            directKey: d.directKey ? String(d.directKey) : undefined,
            memberUids: Array.isArray(d.memberUids) ? d.memberUids.map(String) : [],
            memberNames:
              d.memberNames && typeof d.memberNames === 'object'
                ? (d.memberNames as Record<string, string>)
                : {},
            createdByUid: String(d.createdByUid),
            lastMessagePreview: d.lastMessagePreview ? String(d.lastMessagePreview) : undefined,
            lastSenderUid: d.lastSenderUid ? String(d.lastSenderUid) : undefined,
            status: (d.status as 'active' | 'archived') ?? 'active',
            updatedAtMs: tsToMs(d.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);

      setConversations(loadedConvs);
      setActiveConversationId((prev) =>
        prev && loadedConvs.some((c) => c.id === prev) ? prev : loadedConvs[0]?.id ?? '',
      );

      const blockSnap = await getDocs(
        query(collection(db, `hostels/${hid}/blocks`), where('blockerUid', '==', user.uid), limit(50)),
      );
      setBlocks(
        blockSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            hostelId: hid,
            blockerUid: String(d.blockerUid),
            blockedUid: String(d.blockedUid),
            blockedDisplayName: d.blockedDisplayName ? String(d.blockedDisplayName) : undefined,
          };
        }),
      );

      if (canReviewActiveHostel || isPlatformAdmin) {
        const repSnap = await getDocs(
          query(collection(db, `hostels/${hid}/chatReports`), orderBy('createdAt', 'desc'), limit(30)),
        );
        setChatReports(
          repSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              hostelId: hid,
              conversationId: String(d.conversationId),
              messageId: String(d.messageId),
              reporterUid: String(d.reporterUid),
              reportedSenderUid: String(d.reportedSenderUid),
              reportedTextSnapshot: String(d.reportedTextSnapshot),
              reason: d.reason as LiveChatReport['reason'],
              details: d.details ? String(d.details) : undefined,
              status: d.status as LiveChatReport['status'],
              reviewedByUid: d.reviewedByUid ? String(d.reviewedByUid) : undefined,
              moderationNote: d.moderationNote ? String(d.moderationNote) : undefined,
              createdAt: tsToIso(d.createdAt),
            };
          }),
        );
      } else {
        setChatReports([]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `hostels/${activeHostel?.id ?? 'unknown'}/phase8`);
    } finally {
      setLoadingPhase8(false);
    }
  }, [
    authReady,
    user,
    activeHostel,
    isActiveMember,
    isFinance,
    canReviewActiveHostel,
    isPlatformAdmin,
    isPlatformStaff,
    currentPeriod,
  ]);

  useEffect(() => {
    void loadPhase8Data();
  }, [loadPhase8Data]);

  // Paginated realtime listener on active conversation messages (member-scoped)
  useEffect(() => {
    if (!authReady || !user || !activeHostel || !activeConversationId) {
      setMessages([]);
      return;
    }
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (!conv || !conv.memberUids.includes(user.uid)) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, `hostels/${activeHostel.id}/conversations/${activeConversationId}/messages`),
      orderBy('sentAt', 'asc'),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const mapped = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            hostelId: activeHostel.id,
            conversationId: activeConversationId,
            senderUid: String(d.senderUid),
            senderDisplayName: String(d.senderDisplayName ?? 'Resident'),
            text: String(d.text),
            clientRequestId: String(d.clientRequestId),
            moderationState: (d.moderationState as LiveChatMessage['moderationState']) ?? 'visible',
            sentAtMs: tsToMs(d.sentAt) || Date.now(),
            sentAtLabel: tsToIso(d.sentAt),
          };
        });
        setMessages(sortAndDedupMessages(mapped));
      },
      (err) => {
        console.warn('Chat listener closed or denied:', err.message);
      },
    );
    return () => unsub();
  }, [authReady, user, activeHostel, activeConversationId, conversations]);

  const toggleTenantAiOptIn = async (enabled: boolean, monthlyTokenBudget = 20000): Promise<CommandResult> => {
    if (!user || !activeHostel || !isFinance) {
      return { ok: false, message: 'Only authorized hostel finance staff can update AI settings.' };
    }
    const hid = activeHostel.id;
    const budget = Math.max(0, Math.min(5000000, Math.round(monthlyTokenBudget)));
    const used =
      aiConfig?.budgetPeriod === currentPeriod ? aiConfig.usedTokensCurrentMonth : 0;

    await setDoc(doc(db, `hostels/${hid}/aiConfigs`, 'default'), {
      hostelId: hid,
      enabled,
      monthlyTokenBudget: budget,
      usedTokensCurrentMonth: used,
      budgetPeriod: currentPeriod,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    await loadPhase8Data();
    return {
      ok: true,
      message: `Hostel AI Advisor ${enabled ? 'enabled' : 'disabled'} (budget ${budget.toLocaleString()} tokens/month).`,
    };
  };

  const generateFinancialInsight = async (
    periodFilter: string,
    scenario: AiAdapterScenario = 'normal',
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !isFinance) {
      return { ok: false, message: 'Authorized finance membership required for financial AI insights.' };
    }
    const hid = activeHostel.id;
    const metrics = computeFinanceReportFromLedger(ledger, periodFilter);
    const sanitizedPayload = sanitizeAiFinancialPayload({
      hostelId: hid,
      period: periodFilter === 'all' ? currentPeriod : periodFilter,
      sourceReportId: `rep_${periodFilter}`,
      occupancyRatePct,
      metrics,
      expenseItems: expenses.map((e) => ({
        category: e.category,
        amountMinor: e.amountMinor,
        description: e.description,
      })),
    });

    const cfg = aiConfig ?? {
      id: 'default',
      hostelId: hid,
      enabled: false,
      monthlyTokenBudget: 20000,
      usedTokensCurrentMonth: 0,
      budgetPeriod: currentPeriod,
      updatedByUid: user.uid,
    };

    const result = generateAiInsightWithGuardrails({
      payload: sanitizedPayload,
      tenantOptInEnabled: cfg.enabled,
      monthlyTokenBudget: cfg.monthlyTokenBudget,
      usedTokensCurrentMonth: cfg.budgetPeriod === currentPeriod ? cfg.usedTokensCurrentMonth : 0,
      globalKillSwitchActive: aiPolicy.killSwitchActive,
      activeModelVersion: aiPolicy.activeModelVersion,
      scenario,
    });

    const telRef = doc(db, 'platformAiTelemetry', `tel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    await setDoc(telRef, {
      ...result.telemetry,
      recordedAt: serverTimestamp(),
    });

    if (result.blockedByKillSwitch) {
      await loadPhase8Data();
      return {
        ok: false,
        message: `${result.statusNote} (${result.insight.summaryText})`,
      };
    }

    const insightId = `ins_${Date.now()}`;
    const batch = writeBatch(db);
    batch.set(doc(db, `hostels/${hid}/aiInsights`, insightId), {
      hostelId: hid,
      period: result.insight.period,
      sourceReportId: result.insight.sourceReportId,
      providerMode: result.insight.providerMode,
      modelVersion: result.insight.modelVersion,
      summaryText: result.insight.summaryText,
      observations: result.insight.observations,
      suggestions: result.insight.suggestions,
      caveats: result.insight.caveats,
      citedRevenueMinor: result.insight.citedRevenueMinor,
      citedExpenseMinor: result.insight.citedExpenseMinor,
      citedProfitMinor: result.insight.citedProfitMinor,
      citedDepositLiabilityMinor: result.insight.citedDepositLiabilityMinor,
      tokensUsed: result.insight.tokensUsed,
      status: 'pending_review',
      actorUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (result.telemetry.tokenEstimate > 0) {
      batch.set(doc(db, `hostels/${hid}/aiConfigs`, 'default'), {
        hostelId: hid,
        enabled: cfg.enabled,
        monthlyTokenBudget: cfg.monthlyTokenBudget,
        usedTokensCurrentMonth:
          (cfg.budgetPeriod === currentPeriod ? cfg.usedTokensCurrentMonth : 0) +
          result.telemetry.tokenEstimate,
        budgetPeriod: currentPeriod,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, `hostels/${hid}/audit`, `aud_${Date.now()}`), {
      actorUid: user.uid,
      hostelId: hid,
      action: 'GENERATE_AI_FINANCIAL_INSIGHT',
      resourceRef: `hostels/${hid}/aiInsights/${insightId}`,
      outcome: result.rejectedAiOutput ? 'fallback_after_reject' : result.telemetry.outcome,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    await loadPhase8Data();
    await onRefreshParent();
    return {
      ok: !result.rejectedAiOutput,
      message: result.statusNote,
    };
  };

  const reviewAiInsight = async (
    insightId: string,
    decision: 'accepted' | 'ignored',
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !isFinance) {
      return { ok: false, message: 'Authorized finance membership required.' };
    }
    const hid = activeHostel.id;
    await runTransaction(db, async (tx) => {
      const ref = doc(db, `hostels/${hid}/aiInsights`, insightId);
      const snap = await tx.get(ref);
      if (!snap.exists() || snap.data().status !== 'pending_review') {
        throw new Error('Insight already reviewed or missing.');
      }
      tx.update(ref, {
        status: decision,
        reviewedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    });
    await loadPhase8Data();
    return { ok: true, message: `AI insight marked as ${decision}.` };
  };

  const toggleGlobalAiKillSwitch = async (killSwitchActive: boolean, reason: string): Promise<CommandResult> => {
    if (!user || !isPlatformAdmin) {
      return { ok: false, message: 'Only verified Platform Admins can toggle the global AI kill switch.' };
    }
    const cleanReason = reason.trim() || (killSwitchActive ? 'Operator kill switch activated' : 'Operational');
    const batch = writeBatch(db);
    batch.set(doc(db, 'platformAiPolicy', 'global'), {
      killSwitchActive,
      reason: cleanReason.slice(0, 200),
      activeModelVersion: aiPolicy.activeModelVersion || 'mock-advisor-v1',
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'platformAudit', `paud_${Date.now()}`), {
      actorUid: user.uid,
      action: killSwitchActive ? 'AI_KILL_SWITCH_ENABLED' : 'AI_KILL_SWITCH_DISABLED',
      reasonCode: cleanReason.slice(0, 64),
      outcome: 'allowed',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await loadPhase8Data();
    return {
      ok: true,
      message: killSwitchActive
        ? 'Global AI Kill Switch activated. All tenants now serve deterministic reports only.'
        : 'Global AI Kill Switch cleared.',
    };
  };

  const startDirectConversation = async (peerUid: string, peerDisplayName: string): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active hostel membership required for chat.' };
    }
    if (peerUid === user.uid) {
      return { ok: false, message: 'Select another opt-in resident to start a direct chat.' };
    }
    if (hasBlockBetween(blocks, user.uid, peerUid)) {
      return { ok: false, message: 'Cannot start a direct chat while a user block is active.' };
    }
    const hid = activeHostel.id;
    const directKey = buildDirectConversationId(user.uid, peerUid);
    const existingSnap = await getDoc(doc(db, `hostels/${hid}/conversations`, directKey));
    if (existingSnap.exists()) {
      setActiveConversationId(directKey);
      return { ok: true, message: `Opened chat with ${peerDisplayName}.` };
    }

    const ownName =
      directory.find((d) => d.uid === user.uid)?.displayName ?? user.displayName ?? 'Resident';
    await setDoc(doc(db, `hostels/${hid}/conversations`, directKey), {
      hostelId: hid,
      type: 'direct',
      title: `${ownName} & ${peerDisplayName}`.slice(0, 100),
      directKey,
      memberUids: [user.uid, peerUid].sort(),
      memberNames: {
        [user.uid]: ownName,
        [peerUid]: peerDisplayName,
      },
      createdByUid: user.uid,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await loadPhase8Data();
    setActiveConversationId(directKey);
    return { ok: true, message: `Started 1:1 conversation with ${peerDisplayName}.` };
  };

  const createGroupConversation = async (
    title: string,
    selectedPeers: Array<{ uid: string; displayName: string }>,
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active hostel membership required.' };
    }
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      return { ok: false, message: 'Group title must be at least 2 characters.' };
    }
    const uniquePeers = selectedPeers.filter((p) => p.uid !== user.uid);
    if (uniquePeers.length === 0) {
      return { ok: false, message: 'Select at least one opt-in hostel resident.' };
    }
    const hid = activeHostel.id;
    const cid = `grp_${Date.now()}`;
    const ownName =
      directory.find((d) => d.uid === user.uid)?.displayName ?? user.displayName ?? 'Resident';
    const memberNames: Record<string, string> = { [user.uid]: ownName };
    const memberUids = [user.uid];
    for (const p of uniquePeers) {
      if (!memberUids.includes(p.uid)) {
        memberUids.push(p.uid);
        memberNames[p.uid] = p.displayName;
      }
    }

    await setDoc(doc(db, `hostels/${hid}/conversations`, cid), {
      hostelId: hid,
      type: 'group',
      title: cleanTitle.slice(0, 100),
      memberUids,
      memberNames,
      createdByUid: user.uid,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await loadPhase8Data();
    setActiveConversationId(cid);
    return { ok: true, message: `Group "${cleanTitle}" created (${memberUids.length} members).` };
  };

  const sendChatMessage = async (conversationId: string, rawText: string): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active membership required to send messages.' };
    }
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv || !conv.memberUids.includes(user.uid)) {
      return { ok: false, message: 'You are not a member of this conversation.' };
    }
    if (conv.type === 'direct') {
      const otherUid = conv.memberUids.find((uid) => uid !== user.uid) ?? '';
      if (otherUid && hasBlockBetween(blocks, user.uid, otherUid)) {
        return { ok: false, message: 'Blocked sender or recipient — message denied.' };
      }
    }
    const valid = validateChatMessageText(rawText);
    if (!valid.ok) {
      return { ok: false, message: valid.error };
    }
    const nowMs = Date.now();
    const rate = canSendMessageWithinRateLimit(recentSendTimesRef.current, nowMs, 10, 60_000);
    if (!rate.allowed) {
      return {
        ok: false,
        message: `Rate limit reached (max 10 messages/min). Retry in ${rate.retryAfterSec}s.`,
      };
    }

    const hid = activeHostel.id;
    const clientRequestId = `req_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
    const messageId = `msg_${clientRequestId}`;
    const senderName =
      directory.find((d) => d.uid === user.uid)?.displayName ?? user.displayName ?? 'Resident';

    const batch = writeBatch(db);
    batch.set(doc(db, `hostels/${hid}/conversations/${conversationId}/messages`, messageId), {
      hostelId: hid,
      conversationId,
      senderUid: user.uid,
      senderDisplayName: senderName,
      text: valid.text,
      clientRequestId,
      moderationState: 'visible',
      sentAt: serverTimestamp(),
    });
    batch.update(doc(db, `hostels/${hid}/conversations`, conversationId), {
      lastMessagePreview: buildMessagePreview(valid.text),
      lastSenderUid: user.uid,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    recentSendTimesRef.current = [...recentSendTimesRef.current.filter((t) => nowMs - t < 60_000), nowMs];
    return { ok: true, message: 'Message sent.' };
  };

  const blockHostelMember = async (peerUid: string, peerDisplayName: string): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember || peerUid === user.uid) {
      return { ok: false, message: 'Cannot block user.' };
    }
    const hid = activeHostel.id;
    const blockId = `${user.uid}_${peerUid}`;
    await setDoc(doc(db, `hostels/${hid}/blocks`, blockId), {
      hostelId: hid,
      blockerUid: user.uid,
      blockedUid: peerUid,
      blockedDisplayName: peerDisplayName,
      createdAt: serverTimestamp(),
    });
    await loadPhase8Data();
    return { ok: true, message: `Blocked ${peerDisplayName}. They cannot send you direct messages.` };
  };

  const unblockHostelMember = async (peerUid: string): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active membership required.' };
    }
    const hid = activeHostel.id;
    await deleteDoc(doc(db, `hostels/${hid}/blocks`, `${user.uid}_${peerUid}`));
    await loadPhase8Data();
    return { ok: true, message: 'User unblocked.' };
  };

  const reportChatMessage = async (payload: {
    conversationId: string;
    messageId: string;
    reportedSenderUid: string;
    reportedTextSnapshot: string;
    reason: LiveChatReport['reason'];
    details?: string;
  }): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active membership required to report content.' };
    }
    const hid = activeHostel.id;
    const reportId = `crep_${Date.now()}`;
    const batch = writeBatch(db);
    batch.set(doc(db, `hostels/${hid}/chatReports`, reportId), {
      hostelId: hid,
      conversationId: payload.conversationId,
      messageId: payload.messageId,
      reporterUid: user.uid,
      reportedSenderUid: payload.reportedSenderUid,
      reportedTextSnapshot: payload.reportedTextSnapshot.slice(0, 1000),
      reason: payload.reason,
      ...(payload.details?.trim() ? { details: payload.details.trim().slice(0, 400) } : {}),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(
      doc(db, `hostels/${hid}/conversations/${payload.conversationId}/messages`, payload.messageId),
      {
        moderationState: 'reported',
        reportedByUid: user.uid,
        updatedAt: serverTimestamp(),
      },
    );
    await batch.commit();
    await loadPhase8Data();
    return {
      ok: true,
      message: 'Message reported to designated hostel moderator (other conversation messages remain private).',
    };
  };

  const moderateChatReport = async (
    reportId: string,
    decision: 'reviewed_hidden' | 'dismissed',
    moderationNote: string,
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !(canReviewActiveHostel || isPlatformAdmin)) {
      return { ok: false, message: 'Designated hostel moderator privileges required.' };
    }
    const targetReport = chatReports.find((r) => r.id === reportId);
    if (!targetReport || targetReport.status !== 'open') {
      return { ok: false, message: 'Report already moderated or not found.' };
    }
    const hid = activeHostel.id;
    const note = moderationNote.trim() || (decision === 'reviewed_hidden' ? 'Hidden by moderator' : 'Dismissed');
    const batch = writeBatch(db);
    batch.update(doc(db, `hostels/${hid}/chatReports`, reportId), {
      status: decision,
      reviewedByUid: user.uid,
      moderationNote: note.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    if (decision === 'reviewed_hidden') {
      batch.update(
        doc(db, `hostels/${hid}/conversations/${targetReport.conversationId}/messages`, targetReport.messageId),
        {
          moderationState: 'hidden',
          moderatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        },
      );
    }
    batch.set(doc(db, `hostels/${hid}/audit`, `aud_${Date.now()}`), {
      actorUid: user.uid,
      hostelId: hid,
      action: `CHAT_REPORT_${decision.toUpperCase()}`,
      resourceRef: `hostels/${hid}/chatReports/${reportId}`,
      outcome: 'allowed',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await loadPhase8Data();
    return { ok: true, message: `Report ${decision === 'reviewed_hidden' ? 'resolved (message hidden)' : 'dismissed'}.` };
  };

  return {
    isFinance,
    isActiveMember,
    aiConfig,
    aiInsights,
    aiPolicy,
    aiTelemetry,
    conversations,
    activeConversationId,
    setActiveConversationId,
    messages,
    blocks,
    chatReports,
    loadingPhase8,
    loadPhase8Data,
    toggleTenantAiOptIn,
    generateFinancialInsight,
    reviewAiInsight,
    toggleGlobalAiKillSwitch,
    startDirectConversation,
    createGroupConversation,
    sendChatMessage,
    blockHostelMember,
    unblockHostelMember,
    reportChatMessage,
    moderateChatReport,
  };
}
