import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  BedDouble,
  BookOpen,
  Box,
  BrainCircuit,
  Building2,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PlusCircle,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  UserCheck,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import RibbonGlow from '@/components/ui/ribbon-glow';
import PipeRunner from '@/components/ui/motion-orbit';
import { AppSection, DashboardOverview } from './components/DashboardOverview';
import { DeveloperConsole } from './components/DeveloperConsole';
import { DocsViewer } from './components/DocsViewer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView, MaskanMark } from './components/LandingView';
import { OwnerConsole, OwnerTab } from './components/OwnerConsole';
import { Phase1FirebaseConsole } from './components/Phase1FirebaseConsole';
import { Phase2IdentityConsole } from './components/Phase2IdentityConsole';
import { Phase3HousingConsole } from './components/Phase3HousingConsole';
import { Phase4BillingConsole } from './components/Phase4BillingConsole';
import { Phase5MessConsole } from './components/Phase5MessConsole';
import { Phase6RequestsConsole } from './components/Phase6RequestsConsole';
import { Phase7FinanceConsole } from './components/Phase7FinanceConsole';
import { Phase8AiChatConsole } from './components/Phase8AiChatConsole';
import { Phase9PropertySafetyConsole } from './components/Phase9PropertySafetyConsole';
import { SafepayGatewayPage } from './components/SafepayGatewayPage';
import { StudentConsole, StudentTab } from './components/StudentConsole';
import { completeGoogleRedirectSignIn, signInWithGoogle, signOutUser } from './firebase';
import {
  loadSafepayGatewayTarget,
  SafepayAuthorizedResult,
  SafepayGatewayTarget,
  saveSafepayGatewayTarget,
} from './utils/safepayClient';
import { CommandResult, useMaskanStore } from './hooks/useMaskanStore';
import { usePhase1Firebase } from './hooks/usePhase1Firebase';
import { usePhase3Housing } from './hooks/usePhase3Housing';
import { usePhase4Billing } from './hooks/usePhase4Billing';
import { usePhase5Mess } from './hooks/usePhase5Mess';
import { usePhase6Requests } from './hooks/usePhase6Requests';
import { usePhase7Finance } from './hooks/usePhase7Finance';
import { usePhase8AiChat } from './hooks/usePhase8AiChat';
import { usePhase9PropertySafety } from './hooks/usePhase9PropertySafety';

type DemoTab = 'owner' | 'student' | 'developer' | 'docs';

interface NavItem {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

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
  const finance = usePhase7Finance({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    isPlatformAdmin: fb.isPlatformAdmin,
    ownMemberRole: fb.ownMemberRole,
    ownMemberStatus: fb.ownMemberStatus,
    ledger: billing.ledger,
    onRefreshParent: async () => {
      await fb.refreshHostelData();
      await billing.loadBillingData();
    },
  });
  const occupancyRatePct =
    housing.beds.length > 0
      ? Math.round((housing.beds.filter((b) => b.status === 'occupied').length / housing.beds.length) * 100)
      : 0;
  const aiChat = usePhase8AiChat({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    isPlatformAdmin: fb.isPlatformAdmin,
    isPlatformStaff: fb.isPlatformAdmin,
    ownMemberRole: fb.ownMemberRole,
    ownMemberStatus: fb.ownMemberStatus,
    directory: fb.directoryEntries,
    ledger: billing.ledger,
    expenses: finance.expenses,
    occupancyRatePct,
    onRefreshParent: async () => {
      await fb.refreshHostelData();
      await billing.loadBillingData();
    },
  });
  const propSafety = usePhase9PropertySafety({
    authReady: fb.authReady,
    user: fb.user,
    activeHostel: fb.activeHostel,
    canReviewActiveHostel: fb.canReviewActiveHostel,
    isPlatformAdmin: fb.isPlatformAdmin,
    ownMemberRole: fb.ownMemberRole,
    ownMemberStatus: fb.ownMemberStatus,
    rooms: housing.rooms,
    directoryEntries: fb.directoryEntries,
    requests: reqStore.requests,
    onRefreshParent: fb.refreshHostelData,
  });

  const [section, setSection] = useState<AppSection>('overview');
  const [demoMode, setDemoMode] = useState(false);
  const [demoTab, setDemoTab] = useState<DemoTab>('owner');
  const [demoOwnerTab, setDemoOwnerTab] = useState<OwnerTab>('overview');
  const [demoStudentTab, setDemoStudentTab] = useState<StudentTab>('home');
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [devSimulation, setDevSimulation] = useState(true);
  const [viewingPublicDocs, setViewingPublicDocs] = useState(false);
  const [selectedDemoHostelId, setSelectedDemoHostelId] = useState<string>(store.state.hostels[0].id);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [demoMobileNavOpen, setDemoMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<CommandResult | null>(null);
  const [safepayTarget, setSafepayTarget] = useState<SafepayGatewayTarget | null>(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/checkout') {
      return loadSafepayGatewayTarget();
    }
    return null;
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('maskan_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('maskan_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // View Transitions API circular clip-path theme reveal (design.md §5.1)
  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const xPct = `${((e.clientX / window.innerWidth) * 100).toFixed(3)}%`;
    const yPct = `${((e.clientY / window.innerHeight) * 100).toFixed(3)}%`;
    document.documentElement.style.setProperty('--x', xPct);
    document.documentElement.style.setProperty('--y', yPct);

    const docWithTransition = document as Document & {
      startViewTransition?: (cb: () => void) => void;
    };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && typeof docWithTransition.startViewTransition === 'function') {
      docWithTransition.startViewTransition(() => setIsDark((v) => !v));
    } else {
      setIsDark((v) => !v);
    }
  };

  const notify = (res: CommandResult) => {
    setToast(res);
  };

  useEffect(() => {
    void completeGoogleRedirectSignIn()
      .then((res) => {
        if (res?.user) {
          setDemoMode(false);
          setViewingPublicDocs(false);
          notify({ ok: true, message: 'Signed in with Google.' });
        }
      })
      .catch((err) => {
        notify({
          ok: false,
          message: err instanceof Error ? err.message : 'Google redirect sign-in failed.',
        });
      });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname !== '/checkout') {
        setSafepayTarget(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openSafepayGateway = (target: SafepayGatewayTarget) => {
    saveSafepayGatewayTarget(target);
    setSafepayTarget(target);
    window.history.pushState({ checkout: true }, '', `/checkout?invoice=${encodeURIComponent(target.invoiceId)}`);
  };

  const closeSafepayGateway = () => {
    saveSafepayGatewayTarget(null);
    setSafepayTarget(null);
    if (window.location.pathname === '/checkout') {
      window.history.replaceState({}, '', '/');
    }
  };

  const handleSafepayComplete = (result: SafepayAuthorizedResult, target: SafepayGatewayTarget) => {
    closeSafepayGateway();
    if (target.mode === 'demo') {
      setDemoMode(true);
      setSelectedDemoHostelId(target.hostelId);
      if (target.kind === 'mess_order' || target.kind === 'mess_plan') {
        setDemoTab('student');
        setDemoStudentTab('mess');
        const res = store.orderMeal(target.hostelId, target.studentUid, target.messSlot ?? 'lunch', {
          amountMinor: result.amountMinor,
          paymentReference: result.paymentReference,
        });
        notify({
          ok: res.ok,
          message: res.ok
            ? `Mess payment authorized via Safepay (${result.accountLabel}, Ref ${result.paymentReference}).`
            : res.message,
        });
        return;
      }

      setDemoTab('student');
      setDemoStudentTab('payments');
      const res = store.submitPaymentProof({
        hostelId: target.hostelId,
        invoiceId: target.invoiceId,
        studentUid: target.studentUid,
        amountMinor: result.amountMinor,
        method: 'safepay_sandbox',
        referenceKey: result.paymentReference,
        proofNote: `Safepay ${result.accountLabel} · Auth ${result.authorizationId} · ${result.tracker}`,
      });
      notify({
        ok: res.ok,
        message: res.ok
          ? `Safepay payment authorized (${result.accountLabel}, Ref ${result.paymentReference}). Submitted for hostel verification.`
          : res.message,
      });
      return;
    }

    fb.setSelectedHostelId(target.hostelId);
    if (target.kind === 'mess_order' || target.kind === 'mess_plan') {
      setSection('mess');
    } else {
      setSection('billing');
    }
    void billing
      .submitPaymentProof({
        invoiceId: target.invoiceId,
        method: 'safepay_sandbox',
        amountPkr: Math.round(result.amountMinor / 100),
        referenceKey: result.paymentReference,
        proofNote: `Safepay ${result.accountLabel} · Auth ${result.authorizationId} · ${result.tracker}`,
      })
      .then((res) => {
        notify({
          ok: res.ok,
          message: res.ok
            ? `Safepay payment authorized (${result.accountLabel}, Ref ${result.paymentReference}). Submitted to hostel billing.`
            : res.message,
        });
      });
  };

  const handleSignIn = async () => {
    try {
      const cred = await signInWithGoogle();
      if (cred?.user) {
        setDemoMode(false);
        setViewingPublicDocs(false);
        notify({ ok: true, message: 'Signed in with Google.' });
      }
    } catch (err) {
      notify({
        ok: false,
        message: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
    }
  };

  const demoHostel =
    store.state.hostels.find((h) => h.id === selectedDemoHostelId) ?? store.state.hostels[0];

  const isAnyLiveLoading =
    fb.loading ||
    housing.loadingHousing ||
    billing.loadingBilling ||
    mess.loadingMess ||
    reqStore.loadingRequests ||
    finance.loadingPhase7 ||
    aiChat.loadingPhase8 ||
    propSafety.loadingPhase9;

  const DashboardBackdrop = (
    <div className="pointer-events-none fixed inset-0 z-0 opacity-55 dark:opacity-95">
      <RibbonGlow
        background={isDark ? '#050507' : '#f8fafc'}
        color1={isDark ? '#070707' : '#6366f1'}
        color2={isDark ? '#130C2E' : '#312e81'}
        speed={99}
      />
    </div>
  );

  const isPureStaff =
    Boolean(fb.activeHostel) && !fb.canReviewActiveHostel && fb.ownMemberRole === 'staff';
  const isStudent =
    Boolean(fb.activeHostel) &&
    !fb.canReviewActiveHostel &&
    fb.ownMemberRole !== 'accountant' &&
    fb.ownMemberRole !== 'staff';

  const navItems: NavItem[] = useMemo(
    () => [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, visible: true },
      {
        id: 'residents',
        label: isStudent ? 'Onboarding' : 'Residents',
        icon: ShieldCheck,
        visible: !isPureStaff,
      },
      {
        id: 'rooms',
        label: isStudent ? 'My Room' : 'Rooms',
        icon: BedDouble,
        visible: !isPureStaff,
      },
      {
        id: 'billing',
        label: isStudent ? 'Rent' : 'Billing',
        icon: Banknote,
        visible: !isPureStaff,
      },
      {
        id: 'mess',
        label: 'Mess & Dining',
        icon: Utensils,
        visible: true,
      },
      {
        id: 'requests',
        label: 'Requests',
        icon: ClipboardList,
        visible: true,
      },
      {
        id: 'finance',
        label: finance.isFinance ? 'Finance' : 'Payslips',
        icon: Wallet,
        visible: finance.isFinance || isPureStaff || fb.isPlatformAdmin,
      },
      {
        id: 'ai_finance',
        label: 'AI Advisor',
        icon: Sparkles,
        visible: finance.isFinance || fb.isPlatformAdmin,
      },
      {
        id: 'chat',
        label: 'Chat',
        icon: MessageSquare,
        visible: fb.ownMemberStatus === 'active',
      },
      {
        id: 'property',
        label: '3D Map',
        icon: Box,
        visible: fb.ownMemberStatus === 'active',
      },
      {
        id: 'safety',
        label: 'Safety',
        icon: ShieldCheck,
        visible: fb.ownMemberStatus === 'active',
      },
      {
        id: 'setup',
        label: 'Setup',
        icon: Settings,
        visible: true,
      },
      {
        id: 'platform',
        label: 'Ops',
        icon: Terminal,
        visible: fb.isPlatformAdmin,
      },
    ],
    [isStudent, isPureStaff, finance.isFinance, fb.isPlatformAdmin, fb.ownMemberStatus],
  );

  // Standalone Safepay Hosted Checkout Page
  if (safepayTarget) {
    return (
      <ErrorBoundary>
        <SafepayGatewayPage
          target={safepayTarget}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onCancel={() => {
            if (safepayTarget.mode === 'demo') {
              setDemoMode(true);
              setDemoTab('student');
              setDemoStudentTab('payments');
              setSelectedDemoHostelId(safepayTarget.hostelId);
            }
            closeSafepayGateway();
            notify({ ok: false, message: 'Safepay checkout cancelled. Your invoice remains open.' });
          }}
          onComplete={handleSafepayComplete}
        />
      </ErrorBoundary>
    );
  }

  // Public Architecture Docs view from Landing Page
  if (!fb.user && !demoMode && viewingPublicDocs) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-background text-foreground">
          <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-lg">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
              <button
                onClick={() => setViewingPublicDocs(false)}
                className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4" /> Back to Maskan
              </button>
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
                >
                  {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </button>
                <button
                  onClick={() => void handleSignIn()}
                  className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
                >
                  Sign In
                </button>
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-7xl px-4 py-6 md:px-6">
            <DocsViewer />
          </main>
        </div>
      </ErrorBoundary>
    );
  }

  // Initial Auth Loading State with Motion Orbit spinner
  if (!fb.authReady && !demoMode && !viewingPublicDocs) {
    return (
      <ErrorBoundary>
        <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 text-foreground">
          {DashboardBackdrop}
          <div className="relative z-10 flex flex-col items-center gap-4 text-center">
            <div className="size-36">
              <PipeRunner
                background="transparent"
                baseColor={isDark ? '#7c3aed' : '#404040'}
                accentColor={isDark ? '#ffffff' : '#171717'}
                speed={40}
                distance={8.5}
              />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold tracking-tight">Preparing Maskan Workspace</h2>
              <p className="text-xs text-muted-foreground">Checking authentication &amp; hostel session…</p>
            </div>
            <LiquidButton size="default" onClick={() => setDemoMode(true)} className="mt-2 rounded-full">
              Open Interactive Demo
            </LiquidButton>
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  // Sandbox & Dev Workspace Shell (Admin, Student, and Dev/Ops views)
  if (demoMode) {
    const ownerNavItems: { id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
      { id: 'overview', label: 'Overview', icon: Building2 },
      { id: 'register', label: 'Register Hostel', icon: PlusCircle },
      { id: 'onboarding', label: 'Residents', icon: UserCheck },
      { id: 'housing', label: 'Rooms', icon: BedDouble },
      { id: 'billing', label: 'Billing', icon: Receipt },
      { id: 'mess', label: 'Mess & Dining', icon: Utensils },
      { id: 'requests', label: 'Requests', icon: ClipboardList },
      { id: 'finance', label: 'Ledger', icon: Wallet },
      { id: 'analytics', label: 'AI Analytics', icon: BrainCircuit },
    ];

    const studentNavItems: { id: StudentTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
      { id: 'home', label: 'My Home', icon: Home },
      { id: 'onboarding', label: 'Onboarding', icon: UserCheck },
      { id: 'payments', label: 'Payments', icon: CreditCard },
      { id: 'mess', label: 'Mess & Dining', icon: Utensils },
      { id: 'requests', label: 'Requests', icon: ClipboardList },
    ];

    const demoHeaderTitle =
      demoTab === 'owner'
        ? ownerNavItems.find((i) => i.id === demoOwnerTab)?.label ?? 'Admin'
        : demoTab === 'student'
          ? studentNavItems.find((i) => i.id === demoStudentTab)?.label ?? 'Student'
          : demoTab === 'developer'
            ? 'Platform Ops'
            : 'Docs';

    const DemoSidebarContent = (
      <div className="flex h-full flex-col justify-between p-4">
        <div className="space-y-5">
          <div className="flex items-center justify-between px-1">
            <button
              onClick={() => {
                setDemoMode(false);
                setDemoMobileNavOpen(false);
              }}
              className="flex items-center gap-2.5 font-bold tracking-tight text-sidebar-foreground"
            >
              <MaskanMark className="size-5" />
              <span className="text-base">Maskan</span>
            </button>
            <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {demoTab === 'student' ? 'Student' : demoTab === 'developer' ? 'Dev Ops' : 'Admin'}
            </span>
          </div>

          {/* 3-Way Role Switcher: Admin, Student, and Dev */}
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-sidebar-border bg-background/60 p-1">
            {[
              { id: 'owner' as const, label: 'Admin', icon: Building2 },
              { id: 'student' as const, label: 'Student', icon: GraduationCap },
              { id: 'developer' as const, label: 'Dev', icon: Terminal },
            ].map((role) => {
              const Icon = role.icon;
              const active = demoTab === role.id;
              return (
                <button
                  key={role.id}
                  onClick={() => {
                    setDemoTab(role.id);
                    setDemoMobileNavOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span>{role.label}</span>
                </button>
              );
            })}
          </div>

          {/* Contextual Navigation */}
          <nav className="space-y-1">
            {demoTab === 'owner' &&
              ownerNavItems.map((item) => {
                const Icon = item.icon;
                const active = demoOwnerTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setDemoOwnerTab(item.id);
                      setDemoMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
                    }`}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

            {demoTab === 'student' &&
              studentNavItems.map((item) => {
                const Icon = item.icon;
                const active = demoStudentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setDemoStudentTab(item.id);
                      setDemoMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
                    }`}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

            {demoTab === 'developer' && (
              <div className="space-y-2">
                <div className="rounded-lg border border-sidebar-border bg-background/60 p-3 text-xs text-muted-foreground">
                  Platform Operations &amp; Dev Sandbox: test tenant suspension, job retries, support grants, and
                  architecture specs.
                </div>
                <button
                  onClick={() => {
                    setDemoTab('docs');
                    setDemoMobileNavOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg border border-sidebar-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                >
                  <BookOpen className="size-4 shrink-0" />
                  <span>Open System Docs</span>
                </button>
              </div>
            )}
          </nav>
        </div>

        <div className="space-y-2 border-t border-sidebar-border pt-4">
          {/* Collapsible Dev & Testing Controls */}
          <button
            onClick={() => setDevToolsOpen((v) => !v)}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              devToolsOpen
                ? 'bg-secondary text-foreground'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="size-3.5" />
              Dev &amp; Testing
            </span>
            <span className="text-[10px] uppercase">{devToolsOpen ? 'Hide' : 'Open'}</span>
          </button>

          {devToolsOpen && (
            <div className="space-y-2.5 rounded-xl border border-sidebar-border bg-background/75 p-3 text-xs">
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Hostel Dataset
                </div>
                <select
                  value={demoHostel.id}
                  onChange={(e) => setSelectedDemoHostelId(e.target.value)}
                  aria-label="Select demo hostel"
                  className="w-full rounded-lg border border-sidebar-border bg-background px-2 py-1.5 text-xs font-medium text-foreground"
                >
                  {store.state.hostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] text-foreground">
                <span>3D Query Simulation</span>
                <input
                  type="checkbox"
                  checked={devSimulation}
                  onChange={(e) => setDevSimulation(e.target.checked)}
                  className="size-3.5 rounded accent-primary"
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => {
                    setDemoTab('developer');
                    setDemoMobileNavOpen(false);
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                    demoTab === 'developer'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-sidebar-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Platform Ops
                </button>
                <button
                  onClick={() => {
                    setDemoTab('docs');
                    setDemoMobileNavOpen(false);
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                    demoTab === 'docs'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-sidebar-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Docs
                </button>
              </div>

              <button
                onClick={() => {
                  store.resetDemo();
                  notify({ ok: true, message: 'Demo data reset to clean initial state.' });
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-sidebar-border bg-secondary/70 py-1.5 text-[11px] font-medium text-foreground hover:bg-secondary"
              >
                <RotateCcw className="size-3" /> Reset Seed Data
              </button>
            </div>
          )}

          {fb.user ? (
            <LiquidButton
              size="sm"
              onClick={() => setDemoMode(false)}
              className="w-full text-foreground"
            >
              Return to Live Workspace
            </LiquidButton>
          ) : (
            <LiquidButton
              size="sm"
              onClick={() => void handleSignIn()}
              className="w-full text-foreground"
            >
              Sign in Live Workspace
            </LiquidButton>
          )}

          <LiquidButton
            variant="ghost"
            size="sm"
            onClick={() => setDemoMode(false)}
            className="w-full justify-start text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> Back to Landing
          </LiquidButton>
        </div>
      </div>
    );

    return (
      <ErrorBoundary>
        <div className="relative flex min-h-screen bg-background text-foreground">
          {DashboardBackdrop}

          {/* Desktop Sidebar */}
          <aside className="relative z-10 hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar/85 backdrop-blur-md lg:block">
            <div className="sticky top-0 h-screen overflow-y-auto scrollbar-thin">{DemoSidebarContent}</div>
          </aside>

          {/* Mobile Drawer */}
          {demoMobileNavOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-black/50 backdrop-blur-xs"
                onClick={() => setDemoMobileNavOpen(false)}
              />
              <aside className="relative z-10 w-64 border-r border-sidebar-border bg-sidebar">
                {DemoSidebarContent}
              </aside>
            </div>
          )}

          {/* Main Column */}
          <div className="relative z-10 flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/75 px-4 backdrop-blur-md md:px-6">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setDemoMobileNavOpen(true)}
                  aria-label="Open sandbox navigation"
                  className="flex size-9 items-center justify-center rounded-lg border border-border text-foreground lg:hidden"
                >
                  <Menu className="size-4" />
                </button>
                <div>
                  <h1 className="text-sm font-bold tracking-tight md:text-base">{demoHeaderTitle}</h1>
                  <p className="text-[11px] text-muted-foreground">
                    {demoTab === 'developer' || demoTab === 'docs'
                      ? 'Interactive Sandbox · Multi-Tenant Platform'
                      : `${demoHostel.name} (${demoHostel.city}) · ${demoTab === 'owner' ? 'Owner View' : 'Student View'}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <LiquidButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    store.resetDemo();
                    notify({ ok: true, message: 'Demo data reset to clean initial state.' });
                  }}
                  className="hidden sm:inline-flex text-xs text-foreground"
                >
                  <RotateCcw className="size-3.5" /> Reset Data
                </LiquidButton>
                <button
                  onClick={toggleTheme}
                  aria-label="Toggle light or dark theme"
                  className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-transform hover:scale-105"
                >
                  {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </button>
                {fb.user ? (
                  <LiquidButton
                    size="sm"
                    onClick={() => setDemoMode(false)}
                    className="px-4 text-xs text-foreground"
                  >
                    Live Workspace
                  </LiquidButton>
                ) : (
                  <LiquidButton
                    size="sm"
                    onClick={() => void handleSignIn()}
                    className="px-4 text-xs text-foreground"
                  >
                    Sign in Live
                  </LiquidButton>
                )}
              </div>
            </header>

            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6">
              {toast && (
                <div
                  className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium backdrop-blur-sm ${
                    toast.ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-foreground'
                      : 'border-rose-500/30 bg-rose-500/10 text-foreground'
                  }`}
                >
                  <span>{toast.message}</span>
                  <button onClick={() => setToast(null)} className="ml-4 opacity-70 hover:opacity-100">
                    <X className="size-4" />
                  </button>
                </div>
              )}

              {demoTab === 'owner' && (
                <OwnerConsole
                  hostel={demoHostel}
                  state={store.state}
                  onNotify={notify}
                  activeTab={demoOwnerTab}
                  onTabChange={setDemoOwnerTab}
                  hideInternalTabs
                  isDark={isDark}
                  allowSimulation={devSimulation}
                  onHostelRegistered={(hid) => setSelectedDemoHostelId(hid)}
                  onOpenSafepay={openSafepayGateway}
                  actions={{
                    registerHostel: store.registerHostel,
                    reviewRegistration: store.reviewRegistration,
                    assignBed: store.assignBed,
                    checkoutBed: store.checkoutBed,
                    reviewVehicle: store.reviewVehicle,
                    recordGateEvent: store.recordGateEvent,
                    verifyPayment: store.verifyPayment,
                    reversePayment: store.reversePayment,
                    generateMonthlyInvoices: store.generateMonthlyInvoices,
                    refundDeposit: store.refundDeposit,
                    deleteMealOrder: store.deleteMealOrder,
                    redeemMealToken: store.redeemMealToken,
                    transitionRequest: store.transitionRequest,
                    publishAnnouncement: store.publishAnnouncement,
                    payStaffSalary: store.payStaffSalary,
                    recordExpense: store.recordExpense,
                  }}
                />
              )}

              {demoTab === 'student' && (
                <StudentConsole
                  hostel={demoHostel}
                  state={store.state}
                  onNotify={notify}
                  activeTab={demoStudentTab}
                  onTabChange={setDemoStudentTab}
                  hideInternalTabs
                  showResidentSwitcher={devToolsOpen}
                  onOpenSafepay={openSafepayGateway}
                  actions={{
                    registerStudent: store.registerStudent,
                    submitPaymentProof: store.submitPaymentProof,
                    orderMeal: store.orderMeal,
                    deleteMealOrder: store.deleteMealOrder,
                    createRequest: store.createRequest,
                    acknowledgeRule: store.acknowledgeRule,
                    submitVehicle: store.submitVehicle,
                    updateSafetyCheckIn: store.updateSafetyCheckIn,
                  }}
                />
              )}

              {demoTab === 'developer' && (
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

              {demoTab === 'docs' && <DocsViewer />}
            </main>
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  // Unauthenticated Landing Screen (design.md editorial canvas)
  if (!fb.user) {
    return (
      <ErrorBoundary>
        <LandingView
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onSignIn={() => void handleSignIn()}
          onEnterDemo={(role) => {
            setDemoTab(role ?? 'owner');
            setDemoMode(true);
          }}
          onViewDocs={() => setViewingPublicDocs(true)}
          authMessage={toast}
          onDismissAuthMessage={() => setToast(null)}
        />
      </ErrorBoundary>
    );
  }

  const currentLabel =
    navItems.find((n) => n.id === section)?.label ?? (section === 'docs' ? 'Docs' : 'Maskan');

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2">
          <button
            onClick={() => {
              setSection('overview');
              setMobileNavOpen(false);
            }}
            className="flex items-center gap-2.5 font-bold tracking-tight text-sidebar-foreground"
          >
            <MaskanMark className="size-5" />
            <span className="text-base">Maskan</span>
          </button>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Live
          </span>
        </div>

        {/* Active Hostel Switcher */}
        <div className="px-1">
          {fb.hostelRefs.length > 0 ? (
            <select
              value={fb.selectedHostelId}
              onChange={(e) => fb.setSelectedHostelId(e.target.value)}
              aria-label="Active Hostel"
              className="w-full rounded-lg border border-sidebar-border bg-background px-2.5 py-2 text-xs font-medium text-foreground"
            >
              {fb.hostelRefs.map((ref) => (
                <option key={ref.hostelId} value={ref.hostelId}>
                  {ref.hostelName} ({ref.role})
                </option>
              ))}
            </select>
          ) : (
            <button
              onClick={() => {
                setSection('setup');
                setMobileNavOpen(false);
              }}
              className="w-full rounded-lg border border-dashed border-sidebar-border px-3 py-2 text-left text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
            >
              + Create or join a hostel
            </button>
          )}
        </div>

        {/* Primary App Navigation */}
        <nav className="space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-sidebar-border pt-4">
        <button
          onClick={() => setDevToolsOpen((v) => !v)}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            devToolsOpen
              ? 'bg-secondary text-foreground'
              : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="size-3.5" />
            Dev &amp; Testing
          </span>
          <span className="text-[10px] uppercase">{devToolsOpen ? 'Hide' : 'Open'}</span>
        </button>

        {devToolsOpen && (
          <div className="space-y-2 rounded-xl border border-sidebar-border bg-background/75 p-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] text-foreground">
              <span>3D Query Simulation</span>
              <input
                type="checkbox"
                checked={devSimulation}
                onChange={(e) => setDevSimulation(e.target.checked)}
                className="size-3.5 rounded accent-primary"
              />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  setDemoTab('developer');
                  setDemoMode(true);
                  setMobileNavOpen(false);
                }}
                className="rounded-lg border border-sidebar-border px-2 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Dev Ops
              </button>
              <button
                onClick={() => {
                  setDemoTab('owner');
                  setDemoMode(true);
                  setMobileNavOpen(false);
                }}
                className="rounded-lg border border-sidebar-border px-2 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Sandbox
              </button>
            </div>
            <button
              onClick={() => {
                setSection('docs');
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                section === 'docs'
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-sidebar-border text-muted-foreground hover:text-foreground'
              }`}
            >
              <BookOpen className="size-3.5 shrink-0" />
              <span>Architecture Docs</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-lg bg-background/70 p-2.5 border border-sidebar-border">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-foreground">
              {fb.user.displayName || 'Maskan User'}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">{fb.user.email}</div>
          </div>
          <button
            onClick={() => void signOutUser()}
            title="Sign out"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <LogOut className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  // Authenticated Shippable App Shell (Sidebar + Topbar + Workspace)
  return (
    <ErrorBoundary>
      <div className="relative flex min-h-screen bg-background text-foreground">
        {DashboardBackdrop}

        {/* Desktop Sidebar */}
        <aside className="relative z-10 hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar/85 backdrop-blur-md lg:block">
          <div className="sticky top-0 h-screen overflow-y-auto scrollbar-thin">{SidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 w-64 border-r border-sidebar-border bg-sidebar">
              {SidebarContent}
            </aside>
          </div>
        )}

        {/* Main Column */}
        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/75 px-4 backdrop-blur-md md:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="flex size-9 items-center justify-center rounded-lg border border-border text-foreground lg:hidden"
              >
                <Menu className="size-4" />
              </button>
              <div>
                <h1 className="text-sm font-bold tracking-tight md:text-base">{currentLabel}</h1>
                {fb.activeHostel && (
                  <p className="text-[11px] text-muted-foreground">
                    {fb.activeHostel.name} · {fb.ownMemberRole || 'member'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {isAnyLiveLoading && (
                <div className="flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-2.5 py-1 text-[11px] text-muted-foreground">
                  <div className="size-5 shrink-0">
                    <PipeRunner
                      background="transparent"
                      baseColor={isDark ? '#a78bfa' : '#52525b'}
                      accentColor={isDark ? '#ffffff' : '#18181b'}
                      speed={45}
                      distance={8}
                    />
                  </div>
                  <span className="hidden sm:inline">Syncing</span>
                </div>
              )}
              <button
                onClick={toggleTheme}
                aria-label="Toggle light or dark theme"
                className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-transform hover:scale-105"
              >
                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6">
            {toast && (
              <div
                className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
                  toast.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-foreground'
                    : 'border-rose-500/30 bg-rose-500/10 text-foreground'
                }`}
              >
                <span>{toast.message}</span>
                <button onClick={() => setToast(null)} className="ml-4 opacity-70 hover:opacity-100">
                  <X className="size-4" />
                </button>
              </div>
            )}

            {section === 'overview' && (
              <DashboardOverview
                fb={fb}
                housing={housing}
                billing={billing}
                mess={mess}
                reqStore={reqStore}
                finance={finance}
                onNavigate={setSection}
                isDark={isDark}
                devTesting={devSimulation}
                onNotify={notify}
              />
            )}

            {section === 'setup' && (
              <Phase1FirebaseConsole
                fb={fb}
                onNotify={notify}
                onGoToPhase2={() => setSection('residents')}
              />
            )}

            {section === 'residents' && (
              <Phase2IdentityConsole
                fb={fb}
                onNotify={notify}
                onGoToPhase1={() => setSection('setup')}
              />
            )}

            {section === 'rooms' && (
              <Phase3HousingConsole
                fb={fb}
                housing={housing}
                onNotify={notify}
                onGoToPhase1={() => setSection('setup')}
                onGoToPhase2={() => setSection('residents')}
              />
            )}

            {section === 'billing' && (
              <Phase4BillingConsole
                fb={fb}
                housing={housing}
                billing={billing}
                onNotify={notify}
                onGoToPhase1={() => setSection('setup')}
                onGoToPhase2={() => setSection('residents')}
                onOpenSafepay={openSafepayGateway}
              />
            )}

            {section === 'mess' && (
              <Phase5MessConsole
                fb={fb}
                mess={mess}
                onNotify={notify}
                onGoToPhase1={() => setSection('setup')}
                onGoToPhase2={() => setSection('residents')}
                onGoToPhase4={() => setSection('billing')}
                onOpenSafepay={openSafepayGateway}
              />
            )}

            {section === 'requests' && (
              <Phase6RequestsConsole
                fb={fb}
                housing={housing}
                reqStore={reqStore}
                onNotify={notify}
                onGoToPhase1={() => setSection('setup')}
                onGoToPhase2={() => setSection('residents')}
              />
            )}

            {(section === 'finance' || section === 'platform') && (
              <Phase7FinanceConsole
                fb={fb}
                housing={housing}
                billing={billing}
                finance={finance}
                onNotify={notify}
                onGoToPhase1={() => setSection('setup')}
                onGoToPhase2={() => setSection('residents')}
              />
            )}

            {section === 'ai_finance' && (
              <Phase8AiChatConsole
                mode="ai"
                fb={fb}
                aiChat={aiChat}
                onNotify={notify}
                onGoToSetup={() => setSection('setup')}
              />
            )}

            {section === 'chat' && (
              <Phase8AiChatConsole
                mode="chat"
                fb={fb}
                aiChat={aiChat}
                onNotify={notify}
                onGoToSetup={() => setSection('setup')}
              />
            )}

            {section === 'property' && (
              <Phase9PropertySafetyConsole
                mode="property"
                isDark={isDark}
                fb={fb}
                housing={housing}
                reqStore={reqStore}
                propSafety={propSafety}
                onNotify={notify}
                onGoToSetup={() => setSection('setup')}
              />
            )}

            {section === 'safety' && (
              <Phase9PropertySafetyConsole
                mode="safety"
                isDark={isDark}
                fb={fb}
                housing={housing}
                reqStore={reqStore}
                propSafety={propSafety}
                onNotify={notify}
                onGoToSetup={() => setSection('setup')}
              />
            )}

            {section === 'docs' && <DocsViewer />}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;
