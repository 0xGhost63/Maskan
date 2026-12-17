import { useState } from 'react';
import {
  Banknote,
  BedDouble,
  BookOpen,
  Building2,
  ClipboardList,
  Flame,
  GraduationCap,
  RotateCcw,
  ShieldCheck,
  Terminal,
  Utensils,
  X,
} from 'lucide-react';
import { DeveloperConsole } from './components/DeveloperConsole';
import { DocsViewer } from './components/DocsViewer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OwnerConsole } from './components/OwnerConsole';
import { Phase1FirebaseConsole } from './components/Phase1FirebaseConsole';
import { Phase2IdentityConsole } from './components/Phase2IdentityConsole';
import { Phase3HousingConsole } from './components/Phase3HousingConsole';
import { Phase4BillingConsole } from './components/Phase4BillingConsole';
import { Phase5MessConsole } from './components/Phase5MessConsole';
import { Phase6RequestsConsole } from './components/Phase6RequestsConsole';
import { StudentConsole } from './components/StudentConsole';
import { CommandResult, useMaskanStore } from './hooks/useMaskanStore';
import { usePhase1Firebase } from './hooks/usePhase1Firebase';
import { usePhase3Housing } from './hooks/usePhase3Housing';
import { usePhase4Billing } from './hooks/usePhase4Billing';
import { usePhase5Mess } from './hooks/usePhase5Mess';
import { usePhase6Requests } from './hooks/usePhase6Requests';

type ActiveWorkspace =
  | 'firebase_phase1'
  | 'firebase_phase2'
  | 'firebase_phase3'
  | 'firebase_phase4'
  | 'firebase_phase5'
  | 'firebase_phase6'
  | 'owner'
  | 'student'
  | 'developer'
  | 'docs';

export function App() {
  const store = useMaskanStore();
  const fb = usePhase1Firebase();
  const housing = usePhase3Housing({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    ownMemberStatus: fb.ownMemberStatus,
    onRefreshParent: fb.refreshHostelData,
  });
  const billing = usePhase4Billing({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    ownMemberRole: fb.ownMemberRole,
    ownMemberStatus: fb.ownMemberStatus,
    beds: housing.beds,
    assignments: housing.assignments,
    onRefreshParent: fb.refreshHostelData,
  });
  const mess = usePhase5Mess({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    ownMemberRole: fb.ownMemberRole,
    ownMemberStatus: fb.ownMemberStatus,
    onRefreshParent: async () => {
      await fb.refreshHostelData();
      await billing.loadBillingData();
    },
  });
  const reqStore = usePhase6Requests({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    ownMemberRole: fb.ownMemberRole,
    ownMemberStatus: fb.ownMemberStatus,
    members: fb.members,
    occupancyLocks: housing.occupancyLocks,
    onRefreshParent: fb.refreshHostelData,
  });
  const [workspace, setWorkspace] = useState<ActiveWorkspace>('firebase_phase6');
  const [selectedHostelId, setSelectedHostelId] = useState<string>(store.state.hostels[0].id);
  const [toast, setToast] = useState<CommandResult | null>(null);

  const activeHostel =
    store.state.hostels.find((h) => h.id === selectedHostelId) ?? store.state.hostels[0];

  const notify = (res: CommandResult) => {
    setToast(res);
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 font-bold text-white">
                M
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900">MASKAN</h1>
                <p className="text-[11px] text-slate-500">Multi-Tenant Hostel Management Platform</p>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setWorkspace('firebase_phase1')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  workspace === 'firebase_phase1'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Flame className="h-3.5 w-3.5" /> Phase 1 (Firebase)
              </button>
              <button
                onClick={() => setWorkspace('firebase_phase2')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  workspace === 'firebase_phase2'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Phase 2 (Identity)
              </button>
              <button
                onClick={() => setWorkspace('firebase_phase3')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  workspace === 'firebase_phase3'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BedDouble className="h-3.5 w-3.5" /> Phase 3 (Rooms &amp; Beds)
              </button>
              <button
                onClick={() => setWorkspace('firebase_phase4')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  workspace === 'firebase_phase4'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Banknote className="h-3.5 w-3.5" /> Phase 4 (Billing &amp; Deposits)
              </button>
              <button
                onClick={() => setWorkspace('firebase_phase5')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  workspace === 'firebase_phase5'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Utensils className="h-3.5 w-3.5" /> Phase 5 (Mess &amp; QR)
              </button>
              <button
                onClick={() => setWorkspace('firebase_phase6')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  workspace === 'firebase_phase6'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5" /> Phase 6 (Requests &amp; Rules)
              </button>
              <button
                onClick={() => setWorkspace('owner')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  workspace === 'owner'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" /> Owner Prototype
              </button>
              <button
                onClick={() => setWorkspace('student')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  workspace === 'student'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" /> Student Prototype
              </button>
              <button
                onClick={() => setWorkspace('developer')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  workspace === 'developer'
                    ? 'bg-indigo-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" /> Platform Ops
              </button>
              <button
                onClick={() => setWorkspace('docs')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  workspace === 'docs'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" /> Docs &amp; Diagrams
              </button>
            </nav>

            {(workspace === 'owner' || workspace === 'student') && (
              <div className="flex items-center gap-2">
                <select
                  value={activeHostel.id}
                  onChange={(e) => setSelectedHostelId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  {store.state.hostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    store.resetDemo();
                    notify({ ok: true, message: 'Demo pilot data reset.' });
                  }}
                  title="Reset synthetic pilot data"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {toast && (
            <div
              className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
                toast.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <span>{toast.message}</span>
              <button onClick={() => setToast(null)} className="ml-4 opacity-70 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {workspace === 'firebase_phase1' && (
            <Phase1FirebaseConsole
              fb={fb}
              onNotify={notify}
              onGoToPhase2={() => setWorkspace('firebase_phase2')}
            />
          )}

          {workspace === 'firebase_phase2' && (
            <Phase2IdentityConsole
              fb={fb}
              onNotify={notify}
              onGoToPhase1={() => setWorkspace('firebase_phase1')}
            />
          )}

          {workspace === 'firebase_phase3' && (
            <Phase3HousingConsole
              fb={fb}
              housing={housing}
              onNotify={notify}
              onGoToPhase1={() => setWorkspace('firebase_phase1')}
              onGoToPhase2={() => setWorkspace('firebase_phase2')}
            />
          )}

          {workspace === 'firebase_phase4' && (
            <Phase4BillingConsole
              fb={fb}
              housing={housing}
              billing={billing}
              onNotify={notify}
              onGoToPhase1={() => setWorkspace('firebase_phase1')}
              onGoToPhase2={() => setWorkspace('firebase_phase2')}
            />
          )}

          {workspace === 'firebase_phase5' && (
            <Phase5MessConsole
              fb={fb}
              mess={mess}
              onNotify={notify}
              onGoToPhase1={() => setWorkspace('firebase_phase1')}
              onGoToPhase2={() => setWorkspace('firebase_phase2')}
              onGoToPhase4={() => setWorkspace('firebase_phase4')}
            />
          )}

          {workspace === 'firebase_phase6' && (
            <Phase6RequestsConsole
              fb={fb}
              housing={housing}
              reqStore={reqStore}
              onNotify={notify}
              onGoToPhase1={() => setWorkspace('firebase_phase1')}
              onGoToPhase2={() => setWorkspace('firebase_phase2')}
            />
          )}

          {workspace === 'owner' && (
            <OwnerConsole
              hostel={activeHostel}
              state={store.state}
              onNotify={notify}
              actions={{
                reviewRegistration: store.reviewRegistration,
                assignBed: store.assignBed,
                checkoutBed: store.checkoutBed,
                reviewVehicle: store.reviewVehicle,
                recordGateEvent: store.recordGateEvent,
                verifyPayment: store.verifyPayment,
                reversePayment: store.reversePayment,
                generateMonthlyInvoices: store.generateMonthlyInvoices,
                refundDeposit: store.refundDeposit,
                redeemMealToken: store.redeemMealToken,
                transitionRequest: store.transitionRequest,
                publishAnnouncement: store.publishAnnouncement,
                payStaffSalary: store.payStaffSalary,
                recordExpense: store.recordExpense,
              }}
            />
          )}

          {workspace === 'student' && (
            <StudentConsole
              hostel={activeHostel}
              state={store.state}
              onNotify={notify}
              actions={{
                registerStudent: store.registerStudent,
                submitPaymentProof: store.submitPaymentProof,
                orderMeal: store.orderMeal,
                createRequest: store.createRequest,
                acknowledgeRule: store.acknowledgeRule,
                submitVehicle: store.submitVehicle,
                updateSafetyCheckIn: store.updateSafetyCheckIn,
              }}
            />
          )}

          {workspace === 'developer' && (
            <DeveloperConsole
              state={store.state}
              onNotify={notify}
              actions={{
                toggleHostelStatus: store.toggleHostelStatus,
                retryJob: store.retryJob,
                approveOrRevokeGrant: store.approveOrRevokeGrant,
              }}
            />
          )}

          {workspace === 'docs' && <DocsViewer />}
        </main>
      </div>
    </ErrorBoundary>
  );
}

export default App;
