import type { HistoricalMonth } from '../utils/operationalAnalyticsMath';

const pkr = (amount: number) => amount * 100;

const month = (
  period: string,
  electricity: number,
  water: number,
  gas: number,
  maintenance: number,
  payroll: number,
  revenue: number,
): HistoricalMonth => ({
  period,
  electricityMinor: pkr(electricity),
  waterMinor: pkr(water),
  gasMinor: pkr(gas),
  maintenanceMinor: pkr(maintenance),
  payrollMinor: pkr(payroll),
  revenueMinor: pkr(revenue),
});

export const OPERATIONAL_HISTORY: Record<string, HistoricalMonth[]> = {
  hst_alnoor_lhr: [
    month('2026-06', 142000, 18500, 9800, 26000, 112000, 610000),
    month('2026-07', 158000, 19200, 9400, 22000, 112000, 615000),
    month('2026-08', 151000, 20100, 9900, 31000, 112000, 598000),
    month('2026-09', 128000, 18800, 11200, 24000, 120000, 640000),
    month('2026-10', 104000, 19500, 14800, 68000, 120000, 652000),
    month('2026-11', 92000, 18900, 21500, 25000, 120000, 648000),
    month('2026-12', 88000, 27800, 46500, 23000, 0, 655000),
  ],
  hst_margalla_isb: [
    month('2026-06', 118000, 14200, 7600, 18000, 95000, 520000),
    month('2026-07', 131000, 14800, 7300, 16500, 95000, 528000),
    month('2026-08', 126000, 15100, 7700, 19000, 95000, 531000),
    month('2026-09', 104000, 14600, 9900, 17500, 98000, 540000),
    month('2026-10', 86000, 14900, 13800, 18200, 98000, 545000),
    month('2026-11', 79000, 15300, 22400, 47000, 98000, 547000),
    month('2026-12', 74000, 15000, 38900, 19000, 0, 551000),
  ],
};
