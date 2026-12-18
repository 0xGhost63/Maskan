import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Landmark,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import { formatPkrFromMinor } from '../utils/format';
import {
  completeSafepayCheckout,
  initSafepayCheckout,
  SafepayAuthorizedResult,
  SafepayChannel,
  SafepayGatewayTarget,
  SafepaySessionInfo,
} from '../utils/safepayClient';
import { LiquidButton } from '@/components/ui/liquid-glass-button';

interface SafepayGatewayPageProps {
  target: SafepayGatewayTarget;
  isDark?: boolean;
  onToggleTheme?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onCancel: () => void;
  onComplete: (result: SafepayAuthorizedResult, target: SafepayGatewayTarget) => void;
}

function detectCardNetwork(digits: string): 'Visa' | 'Mastercard' | 'UnionPay' | 'PayPak' | 'Card' {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^62/.test(digits)) return 'UnionPay';
  if (/^220/.test(digits)) return 'PayPak';
  return 'Card';
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export const SafepayGatewayPage: React.FC<SafepayGatewayPageProps> = ({
  target,
  isDark = false,
  onToggleTheme,
  onCancel,
  onComplete,
}) => {
  const maxPkr = Math.max(1, Math.round(target.remainingMinor / 100));
  const [amountPkr, setAmountPkr] = useState(String(maxPkr));
  const [session, setSession] = useState<SafepaySessionInfo | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [methodTab, setMethodTab] = useState<'wallets' | 'card'>('wallets');
  const [walletChannel, setWalletChannel] = useState<'jazzcash' | 'easypaisa' | 'raast'>('jazzcash');

  const [walletMobile, setWalletMobile] = useState('03001234567');
  const [walletCnicLast4, setWalletCnicLast4] = useState('5671');
  const [raastAccount, setRaastAccount] = useState('03211234567');

  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardHolder, setCardHolder] = useState(target.studentName || 'Resident');
  const [receiptEmail, setReceiptEmail] = useState(target.studentEmail || 'student@maskan.pk');

  const [step, setStep] = useState<'details' | 'otp' | 'processing' | 'authorized'>('details');
  const [otpCode, setOtpCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState<SafepayAuthorizedResult | null>(null);

  const numericPkr = Math.round(Number(amountPkr));
  const validAmount = Number.isFinite(numericPkr) && numericPkr > 0 && numericPkr <= maxPkr;

  useEffect(() => {
    if (!validAmount) {
      setSession(null);
      return;
    }
    let cancelled = false;
    setInitializing(true);
    setInitError(null);

    void initSafepayCheckout({
      hostelId: target.hostelId,
      hostelName: target.hostelName,
      invoiceId: target.invoiceId,
      studentUid: target.studentUid,
      studentName: target.studentName,
      studentEmail: receiptEmail,
      amountPkr: numericPkr,
      period: target.period,
    })
      .then((sess) => {
        if (!cancelled) setSession(sess);
      })
      .catch((err) => {
        if (!cancelled) setInitError(err instanceof Error ? err.message : 'Unable to reach Safepay sandbox.');
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target.hostelId, target.invoiceId, target.studentUid, numericPkr, validAmount]);

  const cardDigits = cardNumber.replace(/\D/g, '');
  const cardNetwork = useMemo(() => detectCardNetwork(cardDigits), [cardDigits]);
  const activeChannel: SafepayChannel = methodTab === 'card' ? 'card' : walletChannel;

  const accountSummary = useMemo(() => {
    if (methodTab === 'card') {
      const last4 = cardDigits.slice(-4) || '0000';
      return `${cardNetwork} ending ${last4}`;
    }
    if (walletChannel === 'jazzcash') return `JazzCash ${walletMobile}`;
    if (walletChannel === 'easypaisa') return `Easypaisa ${walletMobile}`;
    return `Raast / Wallet ${raastAccount}`;
  }, [methodTab, walletChannel, walletMobile, raastAccount, cardDigits, cardNetwork]);

  const handleProceedToOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validAmount || !session) {
      setFormError('Enter a valid PKR amount first.');
      return;
    }
    if (methodTab === 'wallets') {
      if (walletChannel === 'raast') {
        if (raastAccount.trim().length < 10) {
          setFormError('Enter a valid Raast mobile number or 24-character IBAN.');
          return;
        }
      } else {
        const cleanPhone = walletMobile.replace(/\D/g, '');
        if (!/^03[0-9]{9}$/.test(cleanPhone)) {
          setFormError('Enter an 11-digit Pakistani mobile number starting with 03 (e.g. 03001234567).');
          return;
        }
        if (walletChannel === 'jazzcash' && !/^[0-9]{4}$/.test(walletCnicLast4.trim())) {
          setFormError('Enter last 4 digits of CNIC for JazzCash verification.');
          return;
        }
      }
    } else {
      if (cardDigits.length < 15) {
        setFormError('Enter a valid 16-digit Visa, Mastercard, UnionPay, or PayPak card number.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(cardExpiry)) {
        setFormError('Enter card expiry as MM/YY.');
        return;
      }
      if (!/^[0-9]{3,4}$/.test(cardCvc)) {
        setFormError('Enter 3 or 4 digit CVC.');
        return;
      }
      if (cardHolder.trim().length < 2) {
        setFormError('Enter cardholder full name.');
        return;
      }
    }

    setOtpCode('');
    setStep('otp');
  };

  const handleAuthorizePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setFormError(null);
    if (otpCode.trim().length < 4) {
      setFormError('Enter the 4-6 digit verification OTP / MPIN (or click Fill Test OTP).');
      return;
    }

    setStep('processing');
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const res = await completeSafepayCheckout({
        tracker: session.tracker,
        orderId: session.orderId,
        hostelId: target.hostelId,
        invoiceId: target.invoiceId,
        studentUid: target.studentUid,
        amountMinor: session.amountMinor,
        sessionToken: session.sessionToken,
        channel: activeChannel,
        accountLabel: accountSummary,
      });
      setAuthorized(res);
      setStep('authorized');
    } catch (err) {
      setStep('otp');
      setFormError(err instanceof Error ? err.message : 'Authorization failed.');
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:outline-none';

  return (
    <div className="flex min-h-screen flex-col justify-between bg-muted/40 text-foreground">
      {/* Top Safepay Gateway Bar */}
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <LiquidButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              className="text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Return to Maskan
            </LiquidButton>
            <div className="hidden h-5 w-px bg-border sm:block" />
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#0d3b66] text-white dark:bg-blue-600">
                <ShieldCheck className="size-4" />
              </span>
              <span className="text-sm font-bold tracking-tight text-foreground">Safepay</span>
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Test Mode
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">256-bit TLS Encrypted Checkout</span>
            </div>
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Toggle checkout theme"
                className="flex size-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition hover:scale-105"
              >
                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Two-Column Checkout Body */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
          {/* Left Column: Merchant Order Summary & Tracker */}
          <div className="space-y-6">
            <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-[#0d3b66] text-white dark:bg-blue-600">
                    <Building2 className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Paying Merchant</div>
                    <h1 className="text-base font-bold text-foreground">
                      Maskan · {target.hostelName}
                    </h1>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  PKR Native
                </span>
              </div>

              <div className="space-y-2 border-y border-border py-4">
                <div className="text-xs text-muted-foreground">Amount Due</div>
                <div className="font-mono text-3xl font-bold tracking-tight text-foreground">
                  {validAmount ? formatPkrFromMinor(numericPkr * 100) : 'PKR 0'}
                </div>
                <div className="pt-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Adjust Payment Amount (PKR, max {maxPkr.toLocaleString('en-US')})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxPkr}
                    disabled={step !== 'details'}
                    value={amountPkr}
                    onChange={(e) => setAmountPkr(e.target.value)}
                    className={`${inputClass} mt-1.5 font-mono font-semibold disabled:opacity-60`}
                  />
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Resident</span>
                  <span className="font-semibold text-foreground">{target.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {target.kind === 'mess_order' || target.kind === 'mess_plan' ? 'Mess Item' : 'Invoice Period'}
                  </span>
                  <span className="font-mono font-medium text-foreground">{target.period}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gateway Fee</span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">PKR 0</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2.5 font-semibold">
                  <span className="text-foreground">Total Payable</span>
                  <span className="font-mono text-foreground">
                    {validAmount ? formatPkrFromMinor(numericPkr * 100) : 'PKR 0'}
                  </span>
                </div>
              </div>
            </div>

            {/* Safepay Tracker Session */}
            <div className="space-y-2.5 rounded-2xl border border-border bg-card p-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Safepay Session Metadata</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    session?.trackerSource === 'safepay_sandbox_api'
                      ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {initializing
                    ? 'Connecting...'
                    : session?.trackerSource === 'safepay_sandbox_api'
                      ? 'Live Safepay Sandbox API'
                      : 'Local Sandbox Session'}
                </span>
              </div>
              {initError && <div className="text-rose-600 dark:text-rose-400">{initError}</div>}
              {session && (
                <div className="space-y-1.5 font-mono text-[11px] text-muted-foreground">
                  <div className="flex justify-between gap-3">
                    <span>Tracker:</span>
                    <span className="truncate font-semibold text-foreground">{session.tracker}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Order Ref:</span>
                    <span className="truncate font-semibold text-foreground">{session.orderId}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Public Key:</span>
                    <span className="truncate">{session.publicKey.slice(0, 18)}...</span>
                  </div>
                </div>
              )}
              {session && (
                <a
                  href={session.hostedCheckoutUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Open Safepay Hosted Beacon <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          </div>

          {/* Right Column: Wallets & Card Checkout */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            {step === 'authorized' && authorized ? (
              <div className="space-y-5 py-4 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <BadgeCheck className="size-9" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Payment Authorized
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">
                    {formatPkrFromMinor(authorized.amountMinor)} Paid
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Verified via Safepay Sandbox ({authorized.accountLabel})
                  </p>
                </div>

                <div className="mx-auto max-w-sm space-y-2 rounded-xl border border-border bg-muted/50 p-4 text-left font-mono text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Receipt Ref:</span>
                    <strong className="truncate text-foreground">{authorized.paymentReference}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Auth Code:</span>
                    <span className="text-foreground">{authorized.authorizationId}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Tracker:</span>
                    <span className="truncate text-foreground">{authorized.tracker}</span>
                  </div>
                </div>

                <LiquidButton
                  type="button"
                  size="lg"
                  onClick={() => onComplete(authorized, target)}
                  className="w-full text-foreground"
                >
                  <CheckCircle2 className="size-4" /> Complete &amp; Return to Maskan
                </LiquidButton>
              </div>
            ) : step === 'processing' ? (
              <div className="flex min-h-[380px] flex-col items-center justify-center space-y-4 text-center">
                <div className="size-12 animate-spin rounded-full border-4 border-border border-t-blue-600" />
                <div>
                  <div className="text-base font-bold text-foreground">Authorizing with Safepay...</div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Verifying {accountSummary} and signing transaction receipt.
                  </p>
                </div>
              </div>
            ) : step === 'otp' ? (
              <form onSubmit={handleAuthorizePayment} className="space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                      {methodTab === 'card' ? '3D Secure Verification' : 'Wallet MPIN / OTP Verification'}
                    </div>
                    <h2 className="mt-0.5 text-lg font-bold text-foreground">{accountSummary}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('details')}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Change method
                  </button>
                </div>

                <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-foreground">
                  An authentication code prompt has been initiated for <strong>{accountSummary}</strong> to
                  authorize <strong>{formatPkrFromMinor(numericPkr * 100)}</strong>.
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      {methodTab === 'card' ? 'Enter 3DS SMS OTP' : 'Enter Wallet MPIN / OTP'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setOtpCode(methodTab === 'card' ? '123456' : '1234')}
                      className="inline-flex items-center gap-1 rounded-md bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground hover:bg-accent"
                    >
                      <Sparkles className="size-3" /> Fill Test OTP
                    </button>
                  </div>
                  <input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={methodTab === 'card' ? 'e.g. 123456' : 'e.g. 1234'}
                    className={`${inputClass} py-3 text-center font-mono text-lg font-bold tracking-[0.4em]`}
                  />
                </div>

                {formError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {formError}
                  </div>
                )}

                <LiquidButton
                  type="submit"
                  size="lg"
                  className="w-full text-foreground"
                >
                  Confirm &amp; Pay {formatPkrFromMinor(numericPkr * 100)}
                </LiquidButton>
              </form>
            ) : (
              <form onSubmit={handleProceedToOtp} className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-foreground">Select Payment Method</h2>
                  <p className="text-xs text-muted-foreground">
                    Pay using Pakistani mobile wallets, Raast, or Visa / Mastercard / PayPak.
                  </p>
                </div>

                {/* Method Tabs */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMethodTab('wallets');
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition ${
                      methodTab === 'wallets'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Smartphone className="size-4" /> Pakistani Wallets
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethodTab('card');
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition ${
                      methodTab === 'card'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <CreditCard className="size-4" /> Credit / Debit Card
                  </button>
                </div>

                {methodTab === 'wallets' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'jazzcash' as const, name: 'JazzCash', tag: 'Mobile Account' },
                        { id: 'easypaisa' as const, name: 'Easypaisa', tag: 'Telenor Wallet' },
                        { id: 'raast' as const, name: 'Raast / IBFT', tag: 'SadaPay · NayaPay' },
                      ].map((w) => {
                        const active = walletChannel === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setWalletChannel(w.id)}
                            className={`rounded-xl border p-3 text-left transition ${
                              active
                                ? 'border-blue-500 bg-blue-500/15 ring-1 ring-blue-500'
                                : 'border-border bg-muted/40 hover:bg-muted/80'
                            }`}
                          >
                            <div className="text-xs font-bold text-foreground">{w.name}</div>
                            <div className="mt-0.5 text-[10px] text-muted-foreground">{w.tag}</div>
                          </button>
                        );
                      })}
                    </div>

                    {walletChannel === 'raast' ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-foreground">
                            Raast ID (Mobile) or 24-Char IBAN
                          </label>
                          <button
                            type="button"
                            onClick={() => setRaastAccount('03211234567')}
                            className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Use Test SadaPay
                          </button>
                        </div>
                        <div className="relative">
                          <Landmark className="absolute top-3 left-3 size-4 text-muted-foreground" />
                          <input
                            value={raastAccount}
                            onChange={(e) => setRaastAccount(e.target.value)}
                            placeholder="03XX-XXXXXXX or PK36MEZN..."
                            className={`${inputClass} pl-9 font-mono text-xs`}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-foreground">
                              {walletChannel === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} Mobile Number
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setWalletMobile(walletChannel === 'jazzcash' ? '03001234567' : '03451234567')
                              }
                              className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                            >
                              Fill Test Number
                            </button>
                          </div>
                          <input
                            value={walletMobile}
                            onChange={(e) => setWalletMobile(e.target.value.replace(/\D/g, '').slice(0, 11))}
                            placeholder="03001234567"
                            className={`${inputClass} font-mono`}
                          />
                        </div>

                        {walletChannel === 'jazzcash' && (
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                              Last 4 Digits of CNIC (JazzCash Verification)
                            </label>
                            <input
                              value={walletCnicLast4}
                              onChange={(e) => setWalletCnicLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                              placeholder="5671"
                              className={`${inputClass} font-mono`}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">Card Details</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCardNumber('4242 4242 4242 4242');
                            setCardExpiry('12/29');
                            setCardCvc('424');
                          }}
                          className="rounded-md bg-blue-500/15 px-2 py-1 text-[10px] font-semibold text-blue-700 hover:bg-blue-500/25 dark:text-blue-300"
                        >
                          Test Visa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCardNumber('5555 5555 5555 4444');
                            setCardExpiry('10/28');
                            setCardCvc('555');
                          }}
                          className="rounded-md bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                        >
                          Test Mastercard
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <input
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        placeholder="4242 4242 4242 4242"
                        className={`${inputClass} pr-20 font-mono`}
                      />
                      <span className="absolute top-2.5 right-3 rounded bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase text-secondary-foreground">
                        {cardNetwork}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <input
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                        placeholder="MM/YY"
                        className={`${inputClass} font-mono`}
                      />
                      <input
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="CVC"
                        className={`${inputClass} font-mono`}
                      />
                    </div>

                    <input
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="Cardholder Name"
                      className={`${inputClass} text-xs`}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Receipt Email</label>
                  <input
                    type="email"
                    value={receiptEmail}
                    onChange={(e) => setReceiptEmail(e.target.value)}
                    placeholder="student@maskan.pk"
                    className={`${inputClass} text-xs`}
                  />
                </div>

                {formError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {formError}
                  </div>
                )}

                <LiquidButton
                  type="submit"
                  size="lg"
                  disabled={!validAmount || !session || initializing}
                  className="w-full text-foreground"
                >
                  {initializing
                    ? 'Initializing Safepay Session...'
                    : `Pay ${validAmount ? formatPkrFromMinor(numericPkr * 100) : 'PKR 0'}`}
                </LiquidButton>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Subtle Bottom Sandbox Disclaimer */}
      <footer className="border-t border-border bg-card py-4 text-center text-[11px] text-muted-foreground">
        Sandbox / Demo Gateway: Running on Safepay Pakistan Test Mode. No real bank accounts or cards are charged.
      </footer>
    </div>
  );
};
