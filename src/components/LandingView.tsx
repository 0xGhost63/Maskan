import React, { useState } from 'react';
import {
  ArrowRight,
  Banknote,
  BedDouble,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Terminal,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { LiquidButton, LiquidGlassPill } from '@/components/ui/liquid-glass-button';
import RibbonGlow from '@/components/ui/ribbon-glow';

interface LandingViewProps {
  isDark: boolean;
  onToggleTheme: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onEnterDemo: (role?: 'owner' | 'student' | 'developer') => void;
  onViewDocs: () => void;
  authMessage?: { ok: boolean; message: string } | null;
  onDismissAuthMessage?: () => void;
}

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Residents & Identity',
    description:
      'Structured student registration with 13-digit CNIC verification, guardian & institute details, and private roommate directories.',
  },
  {
    icon: BedDouble,
    title: 'Rooms & Atomic Occupancy',
    description:
      'Organize floors, rooms, and individual beds with transactional occupancy locks so two admins never double-book the last bed.',
  },
  {
    icon: Banknote,
    title: 'Rent, Receipts & Deposits',
    description:
      'Deterministic monthly invoices in integer PKR paisa, Safepay or manual proof verification, serial receipts, and separate deposit liability.',
  },
  {
    icon: Utensils,
    title: 'Mess & Safepay Dining',
    description:
      'Collect daily meal payments or monthly mess plans straight through Safepay Pakistan checkout, with one-click payment undo.',
  },
  {
    icon: ClipboardList,
    title: 'Requests & 3D Floor Alerts',
    description:
      'Inspect room maintenance queries directly on a customizable 3D hostel model with confidential staff-complaint isolation.',
  },
  {
    icon: Wallet,
    title: 'Staff, Payroll & Ledger',
    description:
      'One payroll obligation per employee-period, hostel expenses, cash vs. accrual profit reporting, and formula-safe CSV exports.',
  },
];

const FAQS = [
  {
    q: 'How does Maskan prevent double-booking a bed?',
    a: 'Every bed assignment and transfer runs inside an atomic transaction that verifies per-student occupancy locks and updates the bed, assignment history, and occupancy summary together.',
  },
  {
    q: 'Are security deposits counted as operating rent revenue?',
    a: 'No. Security deposits sit in a dedicated Deposit Liability account. Refunds and evidence-backed deductions adjust liability cleanly without inflating operating rent revenue.',
  },
  {
    q: 'How do students pay rent and daily mess bills?',
    a: 'Students pay rent invoices and daily or monthly mess charges via Maskan Safepay Pakistan Checkout supporting JazzCash, Easypaisa, Raast, and Visa/Mastercard/PayPak, or upload manual bank proof.',
  },
  {
    q: 'Can staff view confidential complaints filed against them?',
    a: 'No. Staff complaints are marked confidential and routed to a restricted owner/manager collection, blocking assignment or visibility for any named staff member.',
  },
  {
    q: 'Can we test Admin, Student, and Dev roles before going live?',
    a: 'Yes. Log in as a Student, Hostel Admin or Developer with the demo accounts shown on the login page (student@maskan.demo / student123, admin@maskan.demo / admin123, dev@maskan.demo / dev123), or sign up with your own details. Each role opens its own dashboard.',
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
  onSignUp,
  onEnterDemo,
  onViewDocs,
  authMessage,
  onDismissAuthMessage,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/55 backdrop-blur-xl">
        <div className="mx-auto relative flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
          <a href="#top" className="flex items-center gap-2.5 font-bold tracking-tight text-foreground">
            <MaskanMark className="size-6" />
            <span className="text-base">Maskan</span>
          </a>

          <nav aria-label="Primary" className="absolute left-1/2 hidden -translate-x-1/2 md:block">
            <LiquidGlassPill className="px-2 py-1">
              <a
                href="#top"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground/90 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                Overview
              </a>
              <a
                href="#features"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground/90 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                Features
              </a>
              <a
                href="#portals"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground/90 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                Why Maskan
              </a>
              <a
                href="#faq"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground/90 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                FAQ
              </a>
            </LiquidGlassPill>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <LiquidButton
              variant="outline"
              size="sm"
              onClick={() => onEnterDemo('owner')}
              className="px-3 text-xs font-semibold text-foreground"
            >
              Admin
            </LiquidButton>
            <LiquidButton
              variant="outline"
              size="sm"
              onClick={() => onEnterDemo('student')}
              className="px-3 text-xs font-semibold text-foreground"
            >
              Student
            </LiquidButton>
            <LiquidButton
              variant="outline"
              size="sm"
              onClick={() => onEnterDemo('developer')}
              className="px-3 text-xs font-semibold text-foreground"
            >
              Dev
            </LiquidButton>
            <LiquidButton
              variant="outline"
              size="icon"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="text-foreground"
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </LiquidButton>
            <LiquidButton
              variant="outline"
              size="sm"
              onClick={onSignIn}
              className="px-4 text-xs font-semibold text-foreground lg:text-sm"
            >
              Log In
            </LiquidButton>
            <LiquidButton
              size="sm"
              onClick={onSignUp}
              className="px-4 text-xs font-semibold text-foreground lg:text-sm"
            >
              Sign Up <ChevronRight className="size-4" />
            </LiquidButton>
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
              <a href="#top" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                Overview
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                Features
              </a>
              <a href="#portals" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                Why Maskan
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-muted-foreground">
                FAQ
              </a>
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-border">
              <div className="grid grid-cols-2 gap-2">
                <LiquidButton variant="outline" size="default" onClick={onSignIn} className="w-full font-semibold text-foreground">
                  Log In
                </LiquidButton>
                <LiquidButton size="default" onClick={onSignUp} className="w-full font-semibold text-foreground">
                  Sign Up
                </LiquidButton>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <LiquidButton variant="outline" size="sm" onClick={() => onEnterDemo('owner')} className="w-full text-xs text-foreground">
                  Continue as Admin
                </LiquidButton>
                <LiquidButton variant="outline" size="sm" onClick={() => onEnterDemo('student')} className="w-full text-xs text-foreground">
                  Continue as Student
                </LiquidButton>
                <LiquidButton variant="outline" size="sm" onClick={() => onEnterDemo('developer')} className="col-span-2 w-full text-xs text-foreground">
                  Continue as Developer
                </LiquidButton>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero - design.md §6.2 */}
      <section id="top" className="relative isolate w-full overflow-hidden bg-background pt-20 pb-24 md:pt-28 md:pb-32">
        <div className="pointer-events-none absolute inset-0 -z-20 opacity-45 dark:opacity-75">
          <RibbonGlow
            background={isDark ? '#0a0a0a' : '#f8fafc'}
            color1={isDark ? '#0f0f14' : '#6366f1'}
            color2={isDark ? '#1e1b4b' : '#312e81'}
            speed={85}
          />
        </div>
        <div className="bg-arch-grid absolute inset-0 -z-10 h-full w-full" />

        <div className="mx-auto max-w-5xl px-4 text-center md:px-6">
          {authMessage && (
            <div
              className={`mx-auto mb-8 flex max-w-2xl items-start justify-between gap-3 rounded-xl border px-4 py-3 text-left text-xs font-medium backdrop-blur-md ${
                authMessage.ok
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-foreground'
                  : 'border-rose-500/40 bg-rose-500/15 text-foreground'
              }`}
            >
              <span>{authMessage.message}</span>
              {onDismissAuthMessage && (
                <button
                  onClick={onDismissAuthMessage}
                  aria-label="Dismiss message"
                  className="shrink-0 opacity-75 hover:opacity-100"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
          <div className="flex flex-col items-center">
            <h1 className="max-w-4xl text-balance bg-gradient-to-br from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl md:text-7xl lg:text-[5rem] lg:leading-[1.03]">
              Every Hostel Bed, Meal, and{' '}
              <span className="font-serif italic font-light text-foreground">Rupee</span>{' '}
              <span className="relative inline-block">
                <span className="bg-primary/10 absolute -inset-1 rounded-lg opacity-50 blur-xl" />
                <span className="relative text-foreground">Accounted For</span>
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-xl">
              Maskan replaces scattered fee registers and WhatsApp screenshots with CNIC-verified student onboarding,
              locked bed assignments, Safepay PKR rent &amp; mess checkout, and an interactive 3D floor map built for
              Pakistani student residences.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <LiquidButton
                size="xl"
                onClick={onSignUp}
                className="min-w-[210px] rounded-full font-semibold text-foreground"
              >
                Get Started <ArrowRight className="size-4" />
              </LiquidButton>
              <LiquidButton
                variant="outline"
                size="xl"
                onClick={() => onEnterDemo('owner')}
                className="px-6 text-sm font-semibold text-foreground"
              >
                <Building2 className="size-4" /> Continue as Admin
              </LiquidButton>
              <LiquidButton
                variant="outline"
                size="xl"
                onClick={() => onEnterDemo('student')}
                className="px-6 text-sm font-semibold text-foreground"
              >
                <GraduationCap className="size-4" /> Continue as Student
              </LiquidButton>
              <LiquidButton
                variant="outline"
                size="xl"
                onClick={() => onEnterDemo('developer')}
                className="px-6 text-sm font-semibold text-foreground"
              >
                <Terminal className="size-4" /> Dev View
              </LiquidButton>
            </div>

            <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-muted-foreground">
              {['Safepay PKR Wallets & Cards', '3D Room Alert Blueprint', 'Separated Deposit Liability'].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <span className="bg-primary/10 text-primary flex size-5 items-center justify-center rounded-full">
                    <Check className="size-3" />
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Pitch & Portal Preview Strip */}
          <div className="mt-14 grid gap-5 text-left lg:grid-cols-[1.35fr_1fr]">
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card/75 p-6 shadow-sm backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Built for Pakistani Hostels
                  </div>
                  <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
                    One System From Gate Check-In to Closing Balance
                  </h2>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  PKR Native · Asia/Karachi
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border/70 bg-background/70 p-4">
                  <div className="text-xs font-semibold text-muted-foreground">Occupancy Control</div>
                  <div className="mt-1.5 font-mono text-base font-bold text-foreground">Atomic Bed Locks</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Assign Room 101-A or transfer beds cleanly without concurrent double-bookings.
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-background/70 p-4">
                  <div className="text-xs font-semibold text-muted-foreground">Safepay Collections</div>
                  <div className="mt-1.5 font-mono text-base font-bold text-foreground">JazzCash &amp; Raast</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Accept rent invoices, daily meals, and monthly mess plans straight to verified receipts.
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-background/70 p-4">
                  <div className="text-xs font-semibold text-muted-foreground">Financial Integrity</div>
                  <div className="mt-1.5 font-mono text-base font-bold text-foreground">Deposits Isolated</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Refundable student security deposits stay separated from rent and mess profit.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card/75 p-6 shadow-sm backdrop-blur-md">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Explore Live Portals
                </div>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
                  Test Every Role Instantly
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Preview the full hostel management experience right in your browser before signing in.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  onClick={() => onEnterDemo('owner')}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-background/75 px-4 py-3 text-left transition hover:border-primary/50 hover:bg-accent/50"
                >
                  <div>
                    <div className="text-sm font-bold text-foreground">Hostel Admin Console</div>
                    <div className="text-xs text-muted-foreground">
                      Register hostels, verify CNICs, inspect 3D floor alerts &amp; ledger
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
                <button
                  onClick={() => onEnterDemo('student')}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-background/75 px-4 py-3 text-left transition hover:border-primary/50 hover:bg-accent/50"
                >
                  <div>
                    <div className="text-sm font-bold text-foreground">Student Resident Portal</div>
                    <div className="text-xs text-muted-foreground">
                      Submit application, pay rent &amp; mess via Safepay, manage requests
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
                <button
                  onClick={() => onEnterDemo('developer')}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-background/75 px-4 py-3 text-left transition hover:border-primary/50 hover:bg-accent/50"
                >
                  <div>
                    <div className="text-sm font-bold text-foreground">Developer Dashboard</div>
                    <div className="text-xs text-muted-foreground">
                      Suspend tenants, retry jobs, manage support grants &amp; read system docs
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Features Split - design.md §6.4 */}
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

      {/* Why Hostels Leave Paper Behind */}
      <section id="portals" className="relative isolate w-full bg-muted/40 py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-12 max-w-2xl space-y-3">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
              Why Hostels Leave <br />
              <span className="font-serif italic font-light">Spreadsheets Behind</span>
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              Most hostels juggle handwritten ledgers for rent, separate dining tallies for mess, and unverified chats
              for maintenance. Maskan connects them cleanly with strict role boundaries.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card/60 p-7 space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Traditional Registers &amp; Chat Groups
              </div>
              <h3 className="text-xl font-bold text-foreground">Where Errors &amp; Revenue Leaks Happen</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li>• Double-booked beds when two managers assign rooms over WhatsApp</li>
                <li>• Refundable student deposits accidentally spent as monthly rent cashflow</li>
                <li>• Screenshot fatigue from unverified Easypaisa &amp; bank transfer messages</li>
                <li>• Maintenance requests &amp; confidential complaints lost in group chats</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-primary/30 bg-card p-7 space-y-4 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                With Maskan Multi-Tenant Control
              </div>
              <h3 className="text-xl font-bold text-foreground">Audited From Check-In to Closing Balance</h3>
              <ul className="space-y-3 text-sm text-foreground/90">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Full student CNIC &amp; guardian registration before room keys are issued</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Safepay PKR rent &amp; mess payments with itemized serialized receipts</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Interactive 3D floor map highlighting rooms with open complaints</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Strict Debit = Credit ledger separating rent revenue from deposit liabilities</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Split - design.md §6.7 */}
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

      {/* High-Contrast Bottom CTA - design.md §6.8 */}
      <section className="relative isolate w-full overflow-hidden bg-gradient-to-br from-primary to-primary/85 py-20 text-primary-foreground md:py-28">
        <div className="mx-auto max-w-4xl px-4 text-center space-y-6 md:px-6">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl">
            Ready to Manage Your Hostel Properly?
          </h2>
          <p className="mx-auto max-w-[680px] text-base text-primary-foreground/80 md:text-xl">
            Create a Student, Hostel Admin or Developer account, or log in with one of the demo accounts.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <LiquidButton
              size="xl"
              onClick={onSignUp}
              className="min-w-[210px] rounded-full font-semibold text-primary-foreground"
            >
              Sign Up <ArrowRight className="size-4" />
            </LiquidButton>
            <LiquidButton
              variant="secondary"
              size="xl"
              onClick={() => onEnterDemo('owner')}
              className="px-6 text-sm font-semibold text-primary-foreground"
            >
              Continue as Admin
            </LiquidButton>
            <LiquidButton
              variant="secondary"
              size="xl"
              onClick={() => onEnterDemo('student')}
              className="px-6 text-sm font-semibold text-primary-foreground"
            >
              Continue as Student
            </LiquidButton>
          </div>
        </div>
      </section>

      {/* Footer - design.md §6.9 */}
      <footer className="w-full border-t border-border bg-background/95 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center md:px-6">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <MaskanMark className="size-4" />
            <span>Maskan Hostel Management Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <button onClick={() => onEnterDemo('owner')} className="hover:text-foreground">
              Admin Login
            </button>
            <button onClick={() => onEnterDemo('student')} className="hover:text-foreground">
              Student Login
            </button>
            <button onClick={() => onEnterDemo('developer')} className="hover:text-foreground">
              Developer Login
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
