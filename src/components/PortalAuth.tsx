import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, GraduationCap, KeyRound, Moon, Sun, Terminal } from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { MaskanMark } from './LandingView';
import type { Hostel } from '../types/maskan';
import {
  DEMO_ACCOUNTS,
  DemoAccount,
  loginDemoAccount,
  PORTAL_ROLE_LABELS,
  PortalRole,
  signUpDemoAccount,
} from '../utils/demoAuth';

export type PortalAuthMode = 'login' | 'signup';

interface PortalAuthProps {
  isDark: boolean;
  onToggleTheme: (e: React.MouseEvent<HTMLButtonElement>) => void;
  initialMode: PortalAuthMode;
  initialRole: PortalRole;
  hostels: Hostel[];
  onBack: () => void;
  onAuthenticated: (account: DemoAccount) => void;
  onGoogleSignIn: () => void;
}

const ROLE_OPTIONS: {
  id: PortalRole;
  icon: React.ComponentType<{ className?: string }>;
  blurb: string;
}[] = [
  { id: 'student', icon: GraduationCap, blurb: 'Rent, mess, requests and your room' },
  { id: 'owner', icon: Building2, blurb: 'Residents, rooms, billing and ledger' },
  { id: 'developer', icon: Terminal, blurb: 'Tenants, jobs, support grants and docs' },
];

const inputClass =
  'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none';

export const PortalAuth: React.FC<PortalAuthProps> = ({
  isDark,
  onToggleTheme,
  initialMode,
  initialRole,
  hostels,
  onBack,
  onAuthenticated,
  onGoogleSignIn,
}) => {
  const [mode, setMode] = useState<PortalAuthMode>(initialMode);
  const [role, setRole] = useState<PortalRole>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hostelId, setHostelId] = useState<string>(hostels[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  const roleLabel = PORTAL_ROLE_LABELS[role];
  const demoForRole = DEMO_ACCOUNTS.find((a) => a.role === role);

  const switchRole = (next: PortalRole) => {
    setRole(next);
    setError(null);
  };

  const switchMode = (next: PortalAuthMode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      const res = loginDemoAccount(email, password, role);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onAuthenticated(res.account);
      return;
    }
    const res = signUpDemoAccount({
      email,
      password,
      role,
      displayName: name,
      hostelId: role === 'developer' ? undefined : hostelId,
      studentUid: role === 'student' ? null : undefined,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onAuthenticated(res.account);
  };

  const fillDemo = (account: DemoAccount) => {
    setMode('login');
    setRole(account.role);
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back to Maskan
          </button>
          <div className="flex items-center gap-2.5 font-bold tracking-tight">
            <MaskanMark className="size-5" />
            <span>Maskan</span>
          </div>
          <button
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:px-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border border-border bg-card/85 p-6 backdrop-blur-md md:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {mode === 'login' ? 'Log in' : 'Create an account'}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose your portal. Each role opens its own dashboard.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background/60 p-1 text-xs font-semibold">
              {(['login', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`rounded-md px-4 py-1.5 transition-colors ${
                    mode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {m === 'login' ? 'Log in' : 'Sign up'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Portal role">
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = role === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => switchRole(opt.id)}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-foreground/60 bg-secondary'
                      : 'border-border bg-background/60 hover:border-foreground/30'
                  }`}
                >
                  <Icon className="size-5" />
                  <span className="text-sm font-bold">{PORTAL_ROLE_LABELS[opt.id]}</span>
                  <span className="text-xs text-muted-foreground">{opt.blurb}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            {mode === 'signup' && (
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                autoComplete="name"
                className={inputClass}
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              autoComplete="email"
              className={inputClass}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className={inputClass}
            />
            {mode === 'signup' && role !== 'developer' && (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {role === 'student' ? 'Hostel you are applying to' : 'Hostel you manage'}
                </span>
                <select
                  value={hostelId}
                  onChange={(e) => setHostelId(e.target.value)}
                  className={inputClass}
                >
                  {hostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium">
                {error}
              </div>
            )}

            <LiquidButton type="submit" size="lg" className="w-full font-semibold text-foreground">
              {mode === 'login' ? `Log in as ${roleLabel}` : `Sign up as ${roleLabel}`}
              <ArrowRight className="size-4" />
            </LiquidButton>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            {mode === 'login' ? "Don't have an account? " : 'Already registered? '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
              className="font-semibold text-foreground underline-offset-4 hover:underline"
            >
              {mode === 'login' ? 'Sign up' : 'Log in'}
            </button>
          </p>

          <div className="mt-6 border-t border-border pt-4 text-center">
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Have a real hostel workspace? Sign in with Google
            </button>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center gap-2 text-sm font-bold">
              <KeyRound className="size-4" /> Demo logins
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              This is a demo site. Use any account below, or sign up with your own details.
            </p>
            <div className="mt-4 space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <div
                  key={acc.email}
                  className={`rounded-xl border p-3 ${
                    demoForRole?.email === acc.email ? 'border-foreground/50 bg-secondary/60' : 'border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide">{PORTAL_ROLE_LABELS[acc.role]}</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => fillDemo(acc)}
                        className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                      >
                        Fill
                      </button>
                      <button
                        type="button"
                        onClick={() => onAuthenticated(acc)}
                        className="rounded-md bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground"
                      >
                        Enter
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
                    <div>{acc.email}</div>
                    <div>{acc.password}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
