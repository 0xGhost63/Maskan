import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CalendarClock,
  Flame,
  Lightbulb,
  PiggyBank,
  PlusCircle,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { MaskanState } from '../data/seedData';
import { OPERATIONAL_HISTORY } from '../data/operationalHistory';
import { CommandResult, computeFinanceSummary } from '../hooks/useMaskanStore';
import { Hostel } from '../types/maskan';
import { formatPkrFromMinor } from '../utils/format';
import {
  buildOperationalAnalytics,
  EXPENSE_CATEGORY_LABELS,
  ExpenseCategory,
  formatPeriodLabel,
} from '../utils/operationalAnalyticsMath';
import { LiquidButton } from '@/components/ui/liquid-glass-button';

interface OperationalAnalyticsPanelProps {
  hostel: Hostel;
  state: MaskanState;
  onNotify: (res: CommandResult) => void;
  recordExpense: (hostelId: string, description: string, amountMinor: number) => CommandResult;
}

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  electricity: 'bg-amber-500',
  water: 'bg-emerald-500',
  gas: 'bg-fuchsia-500',
  payroll: 'bg-stone-500 dark:bg-stone-400',
  maintenance: 'bg-lime-600',
  other: 'bg-zinc-400',
};

const BILL_CATEGORIES: ExpenseCategory[] = ['electricity', 'water', 'gas', 'maintenance', 'other'];

const WINDOWS: { id: number; label: string }[] = [
  { id: 3, label: '3M' },
  { id: 6, label: '6M' },
  { id: 12, label: '12M' },
];

const PRIORITY_STYLES = {
  high: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  medium: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  low: 'bg-muted text-muted-foreground',
};

const signedPct = (value: number) => `${value > 0 ? '+' : ''}${value}%`;

export const OperationalAnalyticsPanel: React.FC<OperationalAnalyticsPanelProps> = ({
  hostel,
  state,
  onNotify,
  recordExpense,
}) => {
  const [monthsWindow, setMonthsWindow] = useState<number>(6);
  const [billCategory, setBillCategory] = useState<ExpenseCategory>('electricity');
  const [billDesc, setBillDesc] = useState<string>('');
  const [billPkr, setBillPkr] = useState<string>('');

  const ledger = useMemo(() => state.ledger.filter((l) => l.hostelId === hostel.id), [state.ledger, hostel.id]);
  const history = OPERATIONAL_HISTORY[hostel.id];

  const report = useMemo(() => {
    const committedPayrollMinor = state.staff
      .filter((s) => s.hostelId === hostel.id && s.active)
      .reduce((a, s) => a + s.salaryMinor, 0);
    const beds = state.beds.filter((b) => b.hostelId === hostel.id);
    const occupied = beds.filter((b) => b.status === 'occupied').length;
    return buildOperationalAnalytics({
      ledger,
      history,
      committedPayrollMinor,
      receivableMinor: computeFinanceSummary(ledger).receivableMinor,
      occupancyPct: beds.length ? (occupied / beds.length) * 100 : undefined,
      monthsWindow,
    });
  }, [ledger, history, state.staff, state.beds, hostel.id, monthsWindow]);

  const latest = report.rows[report.rows.length - 1];
  const forecast = report.forecast;
  const chartMax = Math.max(1, ...report.rows.map((r) => r.totalMinor), forecast?.highMinor ?? 0);
  const latestSpikes = report.spikes.filter((s) => s.period === report.currentPeriod);
  const marginPct =
    forecast && forecast.revenueMinor > 0 ? Math.round((forecast.netCashFlowMinor / forecast.revenueMinor) * 100) : 0;

  const healthStyle =
    report.healthLabel === 'Healthy'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      : report.healthLabel === 'Watch'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300';

  const submitBill = () => {
    const val = Number(billPkr);
    if (!val || val <= 0) return;
    const desc = billDesc.trim() || `${formatPeriodLabel(report.currentPeriod)} bill`;
    onNotify(recordExpense(hostel.id, `${EXPENSE_CATEGORY_LABELS[billCategory]} · ${desc}`, Math.round(val * 100)));
    setBillDesc('');
    setBillPkr('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
        <div className="max-w-2xl space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-bold tracking-tight text-foreground">AI Financial &amp; Operational Analytics</h2>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${healthStyle}`}>
              {report.healthLabel} · {report.healthScore}/100
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Aggregates electricity, water, gas, payroll and maintenance costs for {hostel.name}, flags unusual billing
            spikes, forecasts next month&apos;s spend and suggests ways to protect cash flow.
          </p>
          <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-muted-foreground">
            <span>Sources: {history ? 'bill register + live ledger' : 'live ledger only'}</span>
            <span>·</span>
            <span>
              {formatPeriodLabel(report.periods[0] ?? report.currentPeriod)} to {formatPeriodLabel(report.currentPeriod)}
            </span>
            <span>·</span>
            <span>Trend smoothing + z-score anomaly detection</span>
          </div>
        </div>
        <div className="flex gap-1 rounded-lg border border-border bg-background/60 p-1">
          {WINDOWS.map((w) => (
            <button
              key={w.id}
              onClick={() => setMonthsWindow(w.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                monthsWindow === w.id
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {formatPeriodLabel(report.currentPeriod)} Expenses
          </div>
          <div className="mt-1 text-2xl font-bold text-foreground">{formatPkrFromMinor(latest?.totalMinor ?? 0)}</div>
          <div
            className={`mt-1 flex items-center gap-1 text-xs ${
              report.monthOverMonthPct > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {report.monthOverMonthPct > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {signedPct(report.monthOverMonthPct)} vs last month
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Forecast {forecast ? formatPeriodLabel(forecast.period) : 'Next Month'}
          </div>
          <div className="mt-1 text-2xl font-bold text-foreground">
            {forecast ? formatPkrFromMinor(forecast.totalMinor) : 'Not enough data'}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {forecast
              ? `Likely ${formatPkrFromMinor(forecast.lowMinor)} to ${formatPkrFromMinor(forecast.highMinor)}`
              : 'Needs at least 2 months of history'}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Expense Ratio</div>
          <div
            className={`mt-1 text-2xl font-bold ${
              report.expenseRatioPct > 70 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
            }`}
          >
            {latest && latest.revenueMinor > 0 ? `${report.expenseRatioPct}%` : 'n/a'}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">of {formatPkrFromMinor(latest?.revenueMinor ?? 0)} revenue</div>
        </div>
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Billing Spikes</div>
          <div
            className={`mt-1 text-2xl font-bold ${
              latestSpikes.length ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {latestSpikes.length}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            this month · {report.spikes.length} in window
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">Monthly Spending Trend</h3>
            </div>
            <span className="text-[11px] text-muted-foreground">Dashed bar is the forecast</span>
          </div>
          <div className="flex h-52 items-end gap-2 border-b border-border pb-1">
            {report.rows.map((row) => (
              <div key={row.period} className="flex h-full flex-1 flex-col justify-end" title={`${formatPeriodLabel(row.period)}: ${formatPkrFromMinor(row.totalMinor)}`}>
                <div
                  className="flex w-full flex-col-reverse overflow-hidden rounded-t-md"
                  style={{ height: `${(row.totalMinor / chartMax) * 100}%` }}
                >
                  {(Object.keys(CATEGORY_COLORS) as ExpenseCategory[]).map((c) =>
                    row.byCategory[c] > 0 ? (
                      <div
                        key={c}
                        className={CATEGORY_COLORS[c]}
                        style={{ height: `${(row.byCategory[c] / Math.max(1, row.totalMinor)) * 100}%` }}
                        title={`${EXPENSE_CATEGORY_LABELS[c]}: ${formatPkrFromMinor(row.byCategory[c])}`}
                      />
                    ) : null,
                  )}
                </div>
              </div>
            ))}
            {forecast && (
              <div className="flex h-full flex-1 flex-col justify-end" title={`Forecast ${formatPeriodLabel(forecast.period)}: ${formatPkrFromMinor(forecast.totalMinor)}`}>
                <div
                  className="w-full rounded-t-md border-2 border-dashed border-muted-foreground/60 bg-muted/50"
                  style={{ height: `${(forecast.totalMinor / chartMax) * 100}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex gap-2">
            {report.rows.map((row) => (
              <div key={row.period} className="flex-1 text-center text-[10px] text-muted-foreground">
                {formatPeriodLabel(row.period)}
              </div>
            ))}
            {forecast && (
              <div className="flex-1 text-center text-[10px] font-semibold text-foreground">{formatPeriodLabel(forecast.period)}</div>
            )}
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            {report.breakdown.map((b) => (
              <span key={b.category} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-sm ${CATEGORY_COLORS[b.category]}`} />
                {EXPENSE_CATEGORY_LABELS[b.category]}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-2">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">Cost Breakdown</h3>
          </div>
          <div className="space-y-3">
            {report.breakdown.map((b) => (
              <div key={b.category} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">{EXPENSE_CATEGORY_LABELS[b.category]}</span>
                  <span className="text-muted-foreground">
                    {formatPkrFromMinor(b.totalMinor)} · {b.sharePct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${CATEGORY_COLORS[b.category]}`} style={{ width: `${b.sharePct}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Avg {formatPkrFromMinor(b.avgMonthlyMinor)}/mo</span>
                  <span
                    className={
                      b.trendPct > 10
                        ? 'text-rose-600 dark:text-rose-400'
                        : b.trendPct < -10
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ''
                    }
                  >
                    {signedPct(b.trendPct)} trend
                  </span>
                </div>
              </div>
            ))}
            {report.breakdown.length === 0 && (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No expenses recorded yet. Log a bill below to start the analysis.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">Unusual Billing Spikes</h3>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {report.spikes.map((s) => (
              <div
                key={`${s.period}_${s.category}`}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/35 p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">
                    {EXPENSE_CATEGORY_LABELS[s.category]} · {formatPeriodLabel(s.period)}
                  </div>
                  <div className="text-muted-foreground">
                    {formatPkrFromMinor(s.amountMinor)} vs usual {formatPkrFromMinor(s.baselineMinor)}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    s.severity === 'critical' ? PRIORITY_STYLES.high : PRIORITY_STYLES.medium
                  }`}
                >
                  {signedPct(s.pctAbove)}
                </span>
              </div>
            ))}
            {report.spikes.length === 0 && (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No unusual bills detected in this window.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">High-Cost Areas</h3>
          </div>
          <div className="space-y-2">
            {report.highCostAreas.map((h) => (
              <div key={h.category} className="flex items-start gap-3 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-sm ${CATEGORY_COLORS[h.category]}`} />
                <div>
                  <div className="font-semibold text-foreground">{EXPENSE_CATEGORY_LABELS[h.category]}</div>
                  <div className="text-muted-foreground">{h.reason}</div>
                </div>
              </div>
            ))}
            {report.highCostAreas.length === 0 && (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Spending is evenly spread with no category running hot.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">
              {forecast ? `${formatPeriodLabel(forecast.period)} Forecast & Cash Flow` : 'Forecast & Cash Flow'}
            </h3>
          </div>
          {forecast ? (
            <>
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/45 text-left text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Category</th>
                      <th className="px-3 py-2 text-right font-medium">Expected</th>
                      <th className="px-3 py-2 text-right font-medium">Range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecast.byCategory.map((c) => (
                      <tr key={c.category} className="border-t border-border">
                        <td className="px-3 py-2 text-foreground">
                          <span className={`mr-2 inline-block h-2 w-2 rounded-sm ${CATEGORY_COLORS[c.category]}`} />
                          {EXPENSE_CATEGORY_LABELS[c.category]}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-foreground">{formatPkrFromMinor(c.forecastMinor)}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">
                          {formatPkrFromMinor(c.lowMinor)} to {formatPkrFromMinor(c.highMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-border bg-muted/35 p-3">
                  <div className="text-muted-foreground">Expected Revenue</div>
                  <div className="mt-1 font-bold text-foreground">{formatPkrFromMinor(forecast.revenueMinor)}</div>
                </div>
                <div className="rounded-lg border border-border bg-muted/35 p-3">
                  <div className="text-muted-foreground">Expected Costs</div>
                  <div className="mt-1 font-bold text-rose-600 dark:text-rose-400">{formatPkrFromMinor(forecast.totalMinor)}</div>
                </div>
                <div className="rounded-lg border border-border bg-muted/35 p-3">
                  <div className="text-muted-foreground">Net Cash Flow</div>
                  <div
                    className={`mt-1 font-bold ${
                      forecast.netCashFlowMinor >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatPkrFromMinor(forecast.netCashFlowMinor)}
                  </div>
                  {forecast.revenueMinor > 0 && <div className="text-[11px] text-muted-foreground">{marginPct}% margin</div>}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              The forecast appears once there are at least two months of expenses.
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">AI Recommendations</h3>
            </div>
            {report.totalSavingOpportunityMinor > 0 && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Save ~{formatPkrFromMinor(report.totalSavingOpportunityMinor)}/mo
              </span>
            )}
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {report.recommendations.map((r) => (
              <div key={r.id} className="space-y-1 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-foreground">{r.title}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${PRIORITY_STYLES[r.priority]}`}>
                    {r.priority}
                  </span>
                </div>
                <p className="leading-relaxed text-muted-foreground">{r.detail}</p>
                {r.estimatedMonthlySavingMinor > 0 && (
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    Est. saving {formatPkrFromMinor(r.estimatedMonthlySavingMinor)}/month
                  </div>
                )}
              </div>
            ))}
            {report.recommendations.length === 0 && (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Nothing needs attention right now.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
          <PlusCircle className="h-3.5 w-3.5" /> Log a Recurring Bill
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={billCategory}
            onChange={(e) => setBillCategory(e.target.value as ExpenseCategory)}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
          >
            {BILL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {EXPENSE_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          <input
            value={billDesc}
            onChange={(e) => setBillDesc(e.target.value)}
            placeholder="Description (e.g. LESCO main meter)"
            className="min-w-48 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
          />
          <input
            value={billPkr}
            onChange={(e) => setBillPkr(e.target.value)}
            placeholder="PKR"
            type="number"
            className="w-28 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
          />
          <LiquidButton size="sm" onClick={submitBill} className="text-foreground">
            Post to Ledger
          </LiquidButton>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Bills post as balanced operating expenses in the Ledger and the analysis above updates straight away. Payroll
          comes from the staff payroll run.
        </p>
      </div>
    </div>
  );
};
