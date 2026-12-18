import React, { useState } from 'react';
import {
  ArrowRight,
  Banknote,
  BedDouble,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { Button, LiquidButton } from '@/components/ui/liquid-glass-button';
import RibbonGlow from '@/components/ui/ribbon-glow';

interface LandingViewProps {
  isDark: boolean;
  onToggleTheme: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onSignIn: () => void;
  onEnterDemo: () => void;
  onViewDocs: () => void;
}

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Residents & Identity',
    description:
      'Invite-based student onboarding with 13-digit CNIC format checks, isolated guardian records, and opt-in roommate directories.',
  },
  {
    icon: BedDouble,
    title: 'Rooms & Atomic Occupancy',
    description:
      'Manage buildings, rooms, and individual beds with transactional occupancy locks so two admins never double-book the last bed.',
  },
  {
    icon: Banknote,
    title: 'Rent, Receipts & Deposits',
    description:
      'Deterministic monthly invoices in integer PKR paisa, manual proof verification, serialized receipts, and separate deposit liability.',
  },
  {
    icon: Utensils,
    title: 'Mess & One-Use QR',
    description:
      'Monthly meal subscriptions billed once alongside rent, plus SHA-256 hashed one-use QR passes for daily meal redemption.',
  },
  {
    icon: ClipboardList,
    title: 'Requests & Hostel Rules',
    description:
      'Leave, guest, cleaning, and query workflows with confidential staff-complaint isolation, versioned rules, and targeted notices.',
  },
  {
    icon: Wallet,
    title: 'Staff, Payroll & Ledger',
    description:
      'One payroll obligation per employee-period, operating expenses, cash vs. accrual profit reports, and formula-safe CSV exports.',
  },
];

const FAQS = [
  {
    q: 'How does Maskan prevent double-booking a bed?',
    a: 'Every bed assignment and transfer runs inside an atomic Firestore transaction that verifies a per-student occupancy lock and updates the bed, assignment history, and occupancy summary together.',
  },
  {
    q: 'Are security deposits counted as operating rent revenue?',
    a: 'No. Security deposits are tracked in a dedicated Deposit Liability account. Refunds and evidence-backed damage deductions adjust that liability without inflating rent profit.',
  },
  {
    q: 'How do mess QR passes work for monthly vs. daily diners?',
    a: 'Active monthly subscribers receive covered meal passes at PKR 0 without duplicate billing. Non-subscribers get a daily meal invoice whose QR unlocks only after payment verification, and each QR token hash redeems once.',
  },
  {
    q: 'Can staff view confidential complaints filed against them?',
    a: 'No. Staff complaints are marked confidential and split into a restricted private collection readable only by independent hostel owners/managers, blocking assignment or access by the named staff member.',
  },
  {
    q: 'Can we try the workflows before setting up a live hostel?',
    a: 'Yes. You can launch the interactive demo sandbox with synthetic hostel data directly from the hero, or sign in with Google to provision a live multi-tenant hostel workspace.',
  },
];

export const MaskanMark: React.FC<{ className?: string }> = ({ className = 'size-6' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 256 256"
    width="1em"
    height="1em"
    className={className}
    aria-hidden="true"
  >
    <path fill="none" d="M0 0h256v256H0z" />
    <path
      d="M44 204V92l84-52 84 52v112"
      fill="none"
      stroke="currentColor"
      strokeWidth="22"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M92 204v-68l36-24 36 24v68"
      fill="none"
      stroke="currentColor"
      strokeWidth="20"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="128" cy="76" r="10" fill="currentColor" />
  </svg>
);

export const LandingView: React.FC<LandingViewProps> = ({
  isDark,
  onToggleTheme,
  onSignIn,
  onEnterDemo,
  onViewDocs,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky Header — design.md §6.1 */}
      <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-lg">
        <div className="mx-auto relative flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
          <a href="#top" className="flex items-center gap-2.5 font-bold tracking-tight text-foreground">
            <MaskanMark className="size-6" />
            <span className="text-base">Maskan</span>
          </a>

          <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-6 md:flex lg:gap-8">
            <a
              href="#features"
              className="group relative text-xs font-medium text-muted-foreground transition-colors hover:text-foreground lg:text-sm"
            >
              Features
              <span className="bg-primary absolute -bottom-1 left-0 h-0.5 w-0 transition-all duration-300 group-hover:w-full" />
            </a>
            <a
              href="#workflow"
              className="group relative text-xs font-medium text-muted-foreground transition-colors hover:text-foreground lg:text-sm"
            >
              Workflow
              <span className="bg-primary absolute -bottom-1 left-0 h-0.5 w-0 transition-all duration-300 group-hover:w-full" />
            </a>
            <a
              href="#faq"
              className="group relative text-xs font-medium text-muted-foreground transition-colors hover:text-foreground lg:text-sm"
            >
              FAQ
              <span className="bg-primary absolute -bottom-1 left-0 h-0.5 w-0 transition-all duration-300 group-hover:w-full" />
            </a>
            <button
              onClick={onViewDocs}
              className="group relative text-xs font-medium text-muted-foreground transition-colors hover:text-foreground lg:text-sm"
            >
              Architecture
              <span className="bg-primary absolute -bottom-1 left-0 h-0.5 w-0 transition-all duration-300 group-hover:w-full" />
            </button>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Button
              variant="ghost"
              size="sm"
              onClick={onEnterDemo}
              className="rounded-full px-4 text-xs text-muted-foreground hover:text-foreground lg:text-sm"
            >
              Interactive Demo
            </Button>
            <button
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-transform hover:scale-105 hover:bg-secondary/80"
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <Button
              variant="cool"
              size="sm"
              onClick={onSignIn}
              className="rounded-full px-4 text-xs lg:text-sm"
            >
              Sign In <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="flex size-9 items-center justify-center rounded-lg border border-border text-foreground"
            >
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-border bg-background px-4 py-4 space-y-3 md:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                Features
              </a>
              <a href="#workflow" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                Workflow
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                FAQ
              </a>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onViewDocs();
                }}
                className="py-1.5 text-left text-muted-foreground"
              >
                Architecture
              </button>
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-border">
              <Button variant="cool" onClick={onSignIn} className="h-10 rounded-full">
                Sign in with Google
              </Button>
              <Button variant="outline" onClick={onEnterDemo} className="h-10 rounded-full">
                Interactive Demo
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Hero — design.md §6.2 */}
      <section id="top" className="relative isolate w-full overflow-hidden bg-background pt-20 pb-24 md:pt-28 md:pb-32">
        <div className="pointer-events-none absolute inset-0 -z-20 opacity-35 dark:opacity-70">
          <RibbonGlow
            background={isDark ? '#0a0a0a' : '#ffffff'}
            color1={isDark ? '#0f0f14' : '#f4f4f5'}
            color2={isDark ? '#1e1b4b' : '#cbd5e1'}
            speed={85}
          />
        </div>
        <div className="bg-arch-grid absolute inset-0 -z-10 h-full w-full" />

        <div className="mx-auto max-w-5xl px-4 text-center md:px-6">
          <div className="flex flex-col items-center">
            <h1 className="max-w-4xl text-balance bg-gradient-to-br from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl md:text-7xl lg:text-[5.25rem] lg:leading-[1.03]">
              Run Your Hostel With{' '}
              <span className="font-serif italic font-light text-foreground">Clarity</span>,{' '}
              <span className="relative inline-block">
                <span className="bg-primary/10 absolute -inset-1 rounded-lg opacity-50 blur-xl" />
                <span className="relative text-foreground">From Beds</span>
              </span>{' '}
              to Ledger
            </h1>

            <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl">
              Manage resident verification, atomic bed assignments, monthly rent &amp; security deposits,
              one-use mess QR passes, and staff payroll in one multi-tenant workspace.
            </p>

            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
              <LiquidButton
                size="xl"
                onClick={onSignIn}
                className="min-w-[220px] rounded-full font-semibold text-foreground"
              >
                Sign in with Google <ArrowRight className="size-4" />
              </LiquidButton>
              <LiquidButton
                size="xl"
                onClick={onEnterDemo}
                className="min-w-[220px] rounded-full text-foreground"
              >
                Explore Interactive Demo
              </LiquidButton>
            </div>

            <div className="mt-12 flex flex-wrap justify-center gap-x-8 gap-y-4 text-sm text-muted-foreground">
              {['Atomic Bed Locks', 'Balanced PKR Ledger', 'Hashed One-Use Mess QR'].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <span className="bg-primary/10 text-primary flex size-5 items-center justify-center rounded-full">
                    <Check className="size-3" />
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Features Split — design.md §6.4 */}
      <section id="features" className="relative isolate w-full border-t border-border/60 py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="grid gap-12 lg:grid-cols-[1fr_2fr]">
            <div className="flex flex-col justify-center space-y-4">
              <h2 className="text-left text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl">
                Built For Real
                <span className="block text-muted-foreground">Hostel Operations</span>
              </h2>
              <p className="max-w-[400px] text-lg leading-relaxed text-muted-foreground">
                Every workflow enforces tenant isolation, integer paisa precision, and clean separation
                between owners, accountants, staff, and residents.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group h-full rounded-2xl border border-border bg-card/60 p-6 transition-all hover:bg-card hover:shadow-lg"
                  >
                    <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-6" />
                    </div>
                    <h3 className="mb-2 text-xl font-bold tracking-tight">{feat.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{feat.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Three Steps — design.md §6.6 */}
      <section id="workflow" className="relative isolate w-full bg-muted/40 py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-14 max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
              Three Steps to <br />
              <span className="font-serif italic font-light">Daily Control</span>
            </h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Provision & Onboard',
                copy: 'Create your hostel tenant, send role-bound invites, and verify student identity records before assigning rooms.',
              },
              {
                num: '02',
                title: 'Assign Beds & Bill',
                copy: 'Generate rooms and beds with a wizard, run deterministic monthly rent and mess invoices, and verify payments into receipts.',
              },
              {
                num: '03',
                title: 'Operate & Reconcile',
                copy: 'Scan one-use mess QR passes, resolve resident requests, run monthly payroll, and export formula-safe financial reports.',
              },
            ].map((step) => (
              <div key={step.num} className="group relative space-y-3">
                <div className="relative inline-block">
                  <span className="block text-7xl font-bold tracking-tight text-foreground/10 transition-colors duration-300 group-hover:text-foreground/20 md:text-8xl">
                    {step.num}
                  </span>
                  <div className="bg-primary absolute bottom-3 left-1 h-1 w-12 rounded-full" />
                </div>
                <h3 className="text-2xl font-bold tracking-tight">{step.title}</h3>
                <p className="text-base leading-relaxed text-muted-foreground">{step.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Split — design.md §6.7 */}
      <section id="faq" className="w-full py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-4">
              <h2 className="text-3xl font-bold tracking-tight md:text-5xl">Questions &amp; Answers</h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Practical details on Maskan&apos;s security boundaries, accounting model, and live
                operations.
              </p>
            </div>

            <div className="space-y-3 lg:col-span-8">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="rounded-lg border border-border bg-muted/25 px-4">
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between py-5 text-left text-base font-medium text-foreground"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 text-sm leading-relaxed text-muted-foreground">{item.a}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* High-Contrast Bottom CTA — design.md §6.8 */}
      <section className="relative isolate w-full overflow-hidden bg-gradient-to-br from-primary to-primary/85 py-20 text-primary-foreground md:py-28">
        <div className="mx-auto max-w-4xl px-4 text-center space-y-6 md:px-6">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl">
            Ready to Manage Your Hostel Properly?
          </h2>
          <p className="mx-auto max-w-[680px] text-base text-primary-foreground/80 md:text-xl">
            Sign in with Google to launch your live hostel workspace, or try the interactive sandbox first.
          </p>
          <div className="flex flex-col items-center justify-center gap-4 pt-2 sm:flex-row">
            <LiquidButton
              size="xl"
              onClick={onSignIn}
              className="min-w-[220px] rounded-full font-semibold text-primary-foreground"
            >
              Sign in with Google <ArrowRight className="size-4" />
            </LiquidButton>
            <LiquidButton
              size="xl"
              onClick={onEnterDemo}
              className="min-w-[220px] rounded-full text-primary-foreground"
            >
              Open Interactive Demo
            </LiquidButton>
          </div>
        </div>
      </section>

      {/* Footer — design.md §6.9 */}
      <footer className="w-full border-t border-border bg-background/95 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center md:px-6">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <MaskanMark className="size-4" />
            <span>Maskan Hostel Management Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <button onClick={onEnterDemo} className="hover:text-foreground">
              Interactive Demo
            </button>
            <button onClick={onViewDocs} className="hover:text-foreground">
              Architecture &amp; Specs
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
