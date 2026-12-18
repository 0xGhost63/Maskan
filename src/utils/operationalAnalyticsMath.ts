export type ExpenseCategory = 'electricity' | 'water' | 'gas' | 'payroll' | 'maintenance' | 'other';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['electricity', 'water', 'gas', 'payroll', 'maintenance', 'other'];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  electricity: 'Electricity',
  water: 'Water',
  gas: 'Gas',
  payroll: 'Employee Payroll',
  maintenance: 'Building Maintenance',
  other: 'Other Overheads',
};

export interface AnalyticsPosting {
  account: string;
  debitMinor: number;
  creditMinor: number;
}

export interface AnalyticsLedgerEntry {
  sourceType: string;
  sourceId?: string;
  description: string;
  effectiveAt: string;
  postings: AnalyticsPosting[];
}

export interface ExpenseRecord {
  period: string;
  category: ExpenseCategory;
  amountMinor: number;
  description: string;
  source: 'ledger' | 'history';
}

export interface HistoricalMonth {
  period: string;
  electricityMinor: number;
  waterMinor: number;
  gasMinor: number;
  maintenanceMinor: number;
  payrollMinor: number;
  otherMinor?: number;
  revenueMinor: number;
}

export interface MonthlyExpenseRow {
  period: string;
  byCategory: Record<ExpenseCategory, number>;
  totalMinor: number;
  revenueMinor: number;
}

export interface CategoryBreakdown {
  category: ExpenseCategory;
  totalMinor: number;
  sharePct: number;
  avgMonthlyMinor: number;
  latestMinor: number;
  trendPct: number;
  volatilityPct: number;
}

export interface BillingSpike {
  period: string;
  category: ExpenseCategory;
  amountMinor: number;
  baselineMinor: number;
  pctAbove: number;
  zScore: number;
  severity: 'critical' | 'warning';
}

export interface CategoryForecast {
  category: ExpenseCategory;
  forecastMinor: number;
  lowMinor: number;
  highMinor: number;
}

export interface ExpenseForecast {
  period: string;
  byCategory: CategoryForecast[];
  totalMinor: number;
  lowMinor: number;
  highMinor: number;
  revenueMinor: number;
  netCashFlowMinor: number;
}

export interface HighCostArea {
  category: ExpenseCategory;
  sharePct: number;
  trendPct: number;
  reason: string;
}

export interface AnalyticsRecommendation {
  id: string;
  category: ExpenseCategory | 'cash_flow';
  priority: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  estimatedMonthlySavingMinor: number;
}

export interface OperationalAnalyticsReport {
  periods: string[];
  currentPeriod: string;
  rows: MonthlyExpenseRow[];
  breakdown: CategoryBreakdown[];
  spikes: BillingSpike[];
  forecast: ExpenseForecast | null;
  highCostAreas: HighCostArea[];
  recommendations: AnalyticsRecommendation[];
  healthScore: number;
  healthLabel: 'Healthy' | 'Watch' | 'At Risk';
  expenseRatioPct: number;
  monthOverMonthPct: number;
  totalSavingOpportunityMinor: number;
}

const CATEGORY_KEYWORDS: [ExpenseCategory, RegExp][] = [
  ['maintenance', /\b(repair|repairs|maintenance|maint|plumb\w*|paint\w*|carpent\w*|servic\w*|replac\w*|fix\w*|pump|seepage|renovat\w*|pest|elevator|lift)\b/i],
  ['electricity', /\b(electric\w*|lesco|iesco|wapda|k-?electric|fesco|gepco|mepco|pesco|power|generator|diesel|ups|solar|meter)\b/i],
  ['gas', /\b(gas|sngpl|ssgc|lpg|cylinder)\b/i],
  ['water', /\b(water|wasa|tanker|filtration|ro plant|bottled)\b/i],
  ['payroll', /\b(salary|salaries|payroll|wage|wages|stipend|bonus)\b/i],
];

export function categorizeExpense(description: string): ExpenseCategory {
  const tagged = EXPENSE_CATEGORIES.find((c) => description.startsWith(`${EXPENSE_CATEGORY_LABELS[c]} · `));
  if (tagged) return tagged;
  for (const [category, pattern] of CATEGORY_KEYWORDS) {
    if (pattern.test(description)) return category;
  }
  return 'other';
}

export function toPeriod(date: string): string {
  return date.slice(0, 7);
}

export function nextPeriod(period: string): string {
  return shiftPeriod(period, 1);
}

export function shiftPeriod(period: string, months: number): string {
  const [y, m] = period.split('-').map(Number);
  const index = y * 12 + (m - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function listPeriods(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  while (cur <= to && out.length < 120) {
    out.push(cur);
    cur = nextPeriod(cur);
  }
  return out;
}

export function formatPeriodLabel(period: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m] = period.split('-').map(Number);
  return `${months[m - 1] ?? '?'} ${String(y).slice(2)}`;
}

const REVENUE_ACCOUNTS = new Set(['Rent Revenue', 'Mess Revenue', 'Fine Revenue', 'Damage Recovery']);

export function extractLedgerExpenses(entries: AnalyticsLedgerEntry[]): ExpenseRecord[] {
  const out: ExpenseRecord[] = [];
  for (const entry of entries) {
    const period = toPeriod(entry.effectiveAt);
    let salaryNet = 0;
    let operatingNet = 0;
    for (const p of entry.postings) {
      if (p.account === 'Salary Expense') salaryNet += p.debitMinor - p.creditMinor;
      if (p.account === 'Operating Expense') operatingNet += p.debitMinor - p.creditMinor;
    }
    if (salaryNet !== 0) {
      out.push({ period, category: 'payroll', amountMinor: salaryNet, description: entry.description, source: 'ledger' });
    }
    if (operatingNet !== 0) {
      out.push({
        period,
        category: categorizeExpense(entry.description),
        amountMinor: operatingNet,
        description: entry.description,
        source: 'ledger',
      });
    }
  }
  return out;
}

export function extractLedgerRevenue(entries: AnalyticsLedgerEntry[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const entry of entries) {
    const period = toPeriod(entry.effectiveAt);
    for (const p of entry.postings) {
      if (REVENUE_ACCOUNTS.has(p.account)) {
        out[period] = (out[period] ?? 0) + p.creditMinor - p.debitMinor;
      }
    }
  }
  return out;
}

export function historyToRecords(history: HistoricalMonth[]): ExpenseRecord[] {
  const out: ExpenseRecord[] = [];
  for (const h of history) {
    const push = (category: ExpenseCategory, amountMinor: number | undefined, description: string) => {
      if (amountMinor && amountMinor !== 0) {
        out.push({ period: h.period, category, amountMinor, description, source: 'history' });
      }
    };
    push('electricity', h.electricityMinor, 'Electricity bill (register)');
    push('water', h.waterMinor, 'Water bill (register)');
    push('gas', h.gasMinor, 'Gas bill (register)');
    push('maintenance', h.maintenanceMinor, 'Building maintenance (register)');
    push('payroll', h.payrollMinor, 'Payroll run (register)');
    push('other', h.otherMinor, 'Other overheads (register)');
  }
  return out;
}

function emptyByCategory(): Record<ExpenseCategory, number> {
  return { electricity: 0, water: 0, gas: 0, payroll: 0, maintenance: 0, other: 0 };
}

export function buildMonthlyRows(
  records: ExpenseRecord[],
  revenueByPeriod: Record<string, number>,
  periods: string[],
): MonthlyExpenseRow[] {
  const map = new Map<string, MonthlyExpenseRow>();
  for (const period of periods) {
    map.set(period, { period, byCategory: emptyByCategory(), totalMinor: 0, revenueMinor: revenueByPeriod[period] ?? 0 });
  }
  for (const r of records) {
    const row = map.get(r.period);
    if (!row) continue;
    row.byCategory[r.category] += r.amountMinor;
    row.totalMinor += r.amountMinor;
  }
  return periods.map((p) => map.get(p)!);
}

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1));
}

function pctChange(current: number, base: number): number {
  if (base === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - base) / base) * 1000) / 10;
}

export function computeCategoryBreakdown(rows: MonthlyExpenseRow[]): CategoryBreakdown[] {
  const grandTotal = rows.reduce((a, r) => a + r.totalMinor, 0);
  return EXPENSE_CATEGORIES.map((category) => {
    const series = rows.map((r) => r.byCategory[category]);
    const totalMinor = series.reduce((a, b) => a + b, 0);
    const latestMinor = series[series.length - 1] ?? 0;
    const prior = series.slice(Math.max(0, series.length - 4), series.length - 1);
    const avg = mean(series);
    return {
      category,
      totalMinor,
      sharePct: grandTotal > 0 ? Math.round((totalMinor / grandTotal) * 1000) / 10 : 0,
      avgMonthlyMinor: Math.round(avg),
      latestMinor,
      trendPct: prior.length ? pctChange(latestMinor, mean(prior)) : 0,
      volatilityPct: avg > 0 ? Math.round((stdDev(series) / avg) * 1000) / 10 : 0,
    };
  })
    .filter((b) => b.totalMinor > 0)
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

export function detectBillingSpikes(
  rows: MonthlyExpenseRow[],
  options: { minHistory?: number; minPctAbove?: number; zThreshold?: number } = {},
): BillingSpike[] {
  const minHistory = options.minHistory ?? 3;
  const minPctAbove = options.minPctAbove ?? 25;
  const zThreshold = options.zThreshold ?? 2;
  const spikes: BillingSpike[] = [];

  for (const category of EXPENSE_CATEGORIES) {
    const series = rows.map((r) => r.byCategory[category]);
    for (let i = minHistory; i < series.length; i++) {
      const window = series.slice(Math.max(0, i - 6), i).filter((v) => v > 0);
      if (window.length < minHistory) continue;
      const baseline = mean(window);
      const sd = stdDev(window);
      const amount = series[i];
      if (baseline <= 0 || amount <= baseline) continue;
      const pctAbove = pctChange(amount, baseline);
      const zScore = sd > 0 ? (amount - baseline) / sd : amount > baseline ? Infinity : 0;
      if (pctAbove >= minPctAbove && zScore >= zThreshold) {
        spikes.push({
          period: rows[i].period,
          category,
          amountMinor: amount,
          baselineMinor: Math.round(baseline),
          pctAbove,
          zScore: Number.isFinite(zScore) ? Math.round(zScore * 10) / 10 : 99,
          severity: pctAbove >= 75 ? 'critical' : 'warning',
        });
      }
    }
  }
  return spikes.sort((a, b) => (a.period === b.period ? b.pctAbove - a.pctAbove : b.period.localeCompare(a.period)));
}

export function holtForecast(series: number[], alpha = 0.5, beta = 0.3): { forecast: number; residualSd: number } {
  if (series.length === 0) return { forecast: 0, residualSd: 0 };
  if (series.length === 1) return { forecast: series[0], residualSd: series[0] * 0.15 };
  let level = series[0];
  let trend = series[1] - series[0];
  const residuals: number[] = [];
  for (let i = 1; i < series.length; i++) {
    const predicted = level + trend;
    residuals.push(series[i] - predicted);
    const prevLevel = level;
    level = alpha * series[i] + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
  }
  const dampedTrend = trend * 0.6;
  const forecast = Math.max(0, level + dampedTrend);
  const residualSd = residuals.length >= 2 ? stdDev(residuals) : Math.abs(residuals[0] ?? 0);
  return { forecast, residualSd };
}

export function forecastNextMonth(rows: MonthlyExpenseRow[]): ExpenseForecast | null {
  if (rows.length < 2) return null;
  const period = nextPeriod(rows[rows.length - 1].period);
  const byCategory: CategoryForecast[] = [];
  let totalMinor = 0;
  let varianceSum = 0;

  for (const category of EXPENSE_CATEGORIES) {
    const series = rows.map((r) => r.byCategory[category]);
    if (series.every((v) => v === 0)) continue;
    const { forecast, residualSd } = holtForecast(series);
    const band = Math.min(residualSd * 1.28, forecast * 0.6);
    const forecastMinor = Math.round(forecast);
    byCategory.push({
      category,
      forecastMinor,
      lowMinor: Math.max(0, Math.round(forecast - band)),
      highMinor: Math.round(forecast + band),
    });
    totalMinor += forecastMinor;
    varianceSum += band * band;
  }

  const totalBand = Math.sqrt(varianceSum);
  const revenueSeries = rows.map((r) => r.revenueMinor).filter((v) => v > 0);
  const revenueMinor = revenueSeries.length ? Math.round(mean(revenueSeries.slice(-3))) : 0;

  return {
    period,
    byCategory: byCategory.sort((a, b) => b.forecastMinor - a.forecastMinor),
    totalMinor,
    lowMinor: Math.max(0, Math.round(totalMinor - totalBand)),
    highMinor: Math.round(totalMinor + totalBand),
    revenueMinor,
    netCashFlowMinor: revenueMinor - totalMinor,
  };
}

export function identifyHighCostAreas(breakdown: CategoryBreakdown[]): HighCostArea[] {
  const out: HighCostArea[] = [];
  for (const b of breakdown) {
    const reasons: string[] = [];
    if (b.sharePct >= 25) reasons.push(`${b.sharePct}% of all spending`);
    if (b.trendPct >= 15) reasons.push(`up ${b.trendPct}% vs the prior 3-month average`);
    if (b.volatilityPct >= 45 && b.category !== 'payroll') reasons.push(`highly irregular month to month`);
    if (reasons.length) {
      out.push({ category: b.category, sharePct: b.sharePct, trendPct: b.trendPct, reason: reasons.join(', ') });
    }
  }
  return out;
}

export function buildRecommendations(input: {
  breakdown: CategoryBreakdown[];
  spikes: BillingSpike[];
  forecast: ExpenseForecast | null;
  rows: MonthlyExpenseRow[];
  receivableMinor?: number;
  occupancyPct?: number;
}): AnalyticsRecommendation[] {
  const { breakdown, spikes, forecast, rows } = input;
  const recs: AnalyticsRecommendation[] = [];
  const find = (c: ExpenseCategory) => breakdown.find((b) => b.category === c);
  const latest = rows[rows.length - 1];
  const latestSpikes = spikes.filter((s) => latest && s.period === latest.period);

  for (const s of latestSpikes) {
    recs.push({
      id: `spike_${s.category}_${s.period}`,
      category: s.category,
      priority: s.severity === 'critical' ? 'high' : 'medium',
      title: `Audit the ${EXPENSE_CATEGORY_LABELS[s.category].toLowerCase()} bill for ${formatPeriodLabel(s.period)}`,
      detail: `It came in ${s.pctAbove}% above the recent baseline. Check meter readings, tariff slab and any arrears before paying, and dispute estimated readings.`,
      estimatedMonthlySavingMinor: Math.round((s.amountMinor - s.baselineMinor) * 0.4),
    });
  }

  const elec = find('electricity');
  if (elec && (elec.sharePct >= 20 || elec.trendPct >= 10)) {
    recs.push({
      id: 'elec_load',
      category: 'electricity',
      priority: elec.sharePct >= 30 ? 'high' : 'medium',
      title: 'Cut peak-hour electricity load',
      detail: 'Move laundry, water pumping and geyser heating to off-peak hours, fit motion sensors in corridors, and price a rooftop solar net-metering setup against the current bill.',
      estimatedMonthlySavingMinor: Math.round(elec.avgMonthlyMinor * 0.12),
    });
  }

  const gas = find('gas');
  if (gas && (gas.trendPct >= 20 || spikes.some((s) => s.category === 'gas'))) {
    recs.push({
      id: 'gas_winter',
      category: 'gas',
      priority: 'medium',
      title: 'Put geysers on timers for winter',
      detail: 'Gas use is climbing with the season. Timed geysers for morning and evening shower windows, plus insulating hot water lines, usually trims winter gas bills noticeably.',
      estimatedMonthlySavingMinor: Math.round(gas.latestMinor * 0.15),
    });
  }

  const water = find('water');
  if (water && (water.trendPct >= 15 || spikes.some((s) => s.category === 'water'))) {
    recs.push({
      id: 'water_leak',
      category: 'water',
      priority: 'medium',
      title: 'Run a leak and tanker audit',
      detail: 'Check overhead tank float valves and washroom fittings for leaks, and negotiate a fixed monthly tanker contract instead of on-demand orders.',
      estimatedMonthlySavingMinor: Math.round(water.avgMonthlyMinor * 0.1),
    });
  }

  const maint = find('maintenance');
  if (maint && (maint.volatilityPct >= 40 || spikes.some((s) => s.category === 'maintenance'))) {
    recs.push({
      id: 'maint_preventive',
      category: 'maintenance',
      priority: 'medium',
      title: 'Switch to a preventive maintenance schedule',
      detail: 'Repair costs are lumpy. A quarterly service plan for pumps, generator and plumbing smooths spending and avoids emergency call-out rates.',
      estimatedMonthlySavingMinor: Math.round(maint.avgMonthlyMinor * 0.15),
    });
  }

  const payroll = find('payroll');
  const revenue = latest?.revenueMinor ?? 0;
  if (payroll && revenue > 0) {
    const ratio = (payroll.latestMinor / revenue) * 100;
    if (ratio >= 35) {
      recs.push({
        id: 'payroll_ratio',
        category: 'payroll',
        priority: ratio >= 50 ? 'high' : 'medium',
        title: 'Review staff rostering against occupancy',
        detail: `Payroll is ${Math.round(ratio)}% of monthly revenue. Align shift cover with actual occupancy and consider shared roles for gate and cleaning duties.`,
        estimatedMonthlySavingMinor: Math.round(payroll.latestMinor * 0.08),
      });
    }
  }

  if (forecast && forecast.revenueMinor > 0 && forecast.netCashFlowMinor < forecast.revenueMinor * 0.15) {
    recs.push({
      id: 'cash_buffer',
      category: 'cash_flow',
      priority: forecast.netCashFlowMinor < 0 ? 'high' : 'medium',
      title: 'Protect next month’s cash buffer',
      detail: 'Projected margin is thin. Defer non-urgent purchases, schedule utility payments after rent collection week, and keep one month of payroll in reserve.',
      estimatedMonthlySavingMinor: 0,
    });
  }

  if ((input.receivableMinor ?? 0) > 0) {
    recs.push({
      id: 'cash_receivables',
      category: 'cash_flow',
      priority: 'medium',
      title: 'Chase outstanding receivables',
      detail: 'Send rent reminders and enable Safepay links for overdue residents. Collecting open balances before the 10th covers most of the month’s utility bills.',
      estimatedMonthlySavingMinor: 0,
    });
  }

  if (typeof input.occupancyPct === 'number' && input.occupancyPct < 80) {
    recs.push({
      id: 'occupancy',
      category: 'cash_flow',
      priority: 'low',
      title: 'Fill vacant beds to spread fixed overhead',
      detail: `Occupancy is ${Math.round(input.occupancyPct)}%. Fixed costs like payroll and maintenance are spread over fewer residents, so each new resident lowers cost per bed.`,
      estimatedMonthlySavingMinor: 0,
    });
  }

  const rank = { high: 0, medium: 1, low: 2 };
  return recs.sort((a, b) => rank[a.priority] - rank[b.priority] || b.estimatedMonthlySavingMinor - a.estimatedMonthlySavingMinor);
}

export function computeHealthScore(input: {
  expenseRatioPct: number;
  spikesInLatest: number;
  netCashFlowMinor: number;
}): { score: number; label: 'Healthy' | 'Watch' | 'At Risk' } {
  let score = 100;
  if (input.expenseRatioPct > 50) score -= Math.min(40, (input.expenseRatioPct - 50) * 0.8);
  score -= Math.min(30, input.spikesInLatest * 10);
  if (input.netCashFlowMinor < 0) score -= 25;
  const final = Math.max(0, Math.min(100, Math.round(score)));
  return { score: final, label: final >= 75 ? 'Healthy' : final >= 50 ? 'Watch' : 'At Risk' };
}

export function buildOperationalAnalytics(input: {
  ledger: AnalyticsLedgerEntry[];
  history?: HistoricalMonth[];
  committedPayrollMinor?: number;
  receivableMinor?: number;
  occupancyPct?: number;
  monthsWindow?: number;
}): OperationalAnalyticsReport {
  const history = input.history ?? [];
  const ledgerRecords = extractLedgerExpenses(input.ledger);
  const records = [...historyToRecords(history), ...ledgerRecords];

  const revenueByPeriod: Record<string, number> = {};
  for (const h of history) revenueByPeriod[h.period] = (revenueByPeriod[h.period] ?? 0) + h.revenueMinor;
  for (const [p, v] of Object.entries(extractLedgerRevenue(input.ledger))) {
    revenueByPeriod[p] = (revenueByPeriod[p] ?? 0) + v;
  }

  const allPeriods = [...records.map((r) => r.period), ...Object.keys(revenueByPeriod)].filter((p) => /^\d{4}-\d{2}$/.test(p)).sort();
  const currentPeriod = allPeriods[allPeriods.length - 1] ?? new Date().toISOString().slice(0, 7);
  const windowMonths = input.monthsWindow ?? 7;
  let first = allPeriods[0] ?? currentPeriod;
  const windowStart = shiftPeriod(currentPeriod, -(windowMonths - 1));
  if (first < windowStart) first = windowStart;
  const periods = listPeriods(first, currentPeriod);

  const currentPayroll = records
    .filter((r) => r.period === currentPeriod && r.category === 'payroll')
    .reduce((a, r) => a + r.amountMinor, 0);
  const lastHistoryPayroll = [...history].reverse().find((h) => h.period < currentPeriod && h.payrollMinor > 0)?.payrollMinor ?? 0;
  const committed = input.committedPayrollMinor && input.committedPayrollMinor > 0 ? input.committedPayrollMinor : lastHistoryPayroll;
  if (committed > currentPayroll) {
    records.push({
      period: currentPeriod,
      category: 'payroll',
      amountMinor: committed - currentPayroll,
      description: 'Committed payroll not yet disbursed',
      source: 'ledger',
    });
  }

  const rows = buildMonthlyRows(records, revenueByPeriod, periods);
  const breakdown = computeCategoryBreakdown(rows);
  const spikes = detectBillingSpikes(rows);
  const forecast = forecastNextMonth(rows);
  const highCostAreas = identifyHighCostAreas(breakdown);
  const recommendations = buildRecommendations({
    breakdown,
    spikes,
    forecast,
    rows,
    receivableMinor: input.receivableMinor,
    occupancyPct: input.occupancyPct,
  });

  const latest = rows[rows.length - 1];
  const previous = rows[rows.length - 2];
  const expenseRatioPct = latest && latest.revenueMinor > 0 ? Math.round((latest.totalMinor / latest.revenueMinor) * 1000) / 10 : 0;
  const monthOverMonthPct = latest && previous ? pctChange(latest.totalMinor, previous.totalMinor) : 0;
  const health = computeHealthScore({
    expenseRatioPct,
    spikesInLatest: spikes.filter((s) => latest && s.period === latest.period).length,
    netCashFlowMinor: forecast?.netCashFlowMinor ?? 0,
  });

  return {
    periods,
    currentPeriod,
    rows,
    breakdown,
    spikes,
    forecast,
    highCostAreas,
    recommendations,
    healthScore: health.score,
    healthLabel: health.label,
    expenseRatioPct,
    monthOverMonthPct,
    totalSavingOpportunityMinor: recommendations.reduce((a, r) => a + r.estimatedMonthlySavingMinor, 0),
  };
}
