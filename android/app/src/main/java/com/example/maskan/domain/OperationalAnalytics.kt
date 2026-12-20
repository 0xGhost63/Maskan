package com.example.maskan.domain

import com.example.maskan.data.model.LedgerEntry
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.math.sqrt

enum class ExpenseCategory(val label: String) {
    ELECTRICITY("Electricity"),
    WATER("Water"),
    GAS("Gas"),
    PAYROLL("Employee Payroll"),
    MAINTENANCE("Building Maintenance"),
    OTHER("Other Overheads"),
}

data class HistoricalMonth(
    val period: String,
    val electricityMinor: Long,
    val waterMinor: Long,
    val gasMinor: Long,
    val maintenanceMinor: Long,
    val payrollMinor: Long,
    val otherMinor: Long = 0L,
    val revenueMinor: Long,
)

data class ExpenseRecord(
    val period: String,
    val category: ExpenseCategory,
    val amountMinor: Long,
    val description: String,
    val fromLedger: Boolean,
)

data class MonthlyExpenseRow(
    val period: String,
    val byCategory: Map<ExpenseCategory, Long>,
    val totalMinor: Long,
    val revenueMinor: Long,
)

data class CategoryBreakdown(
    val category: ExpenseCategory,
    val totalMinor: Long,
    val sharePct: Double,
    val avgMonthlyMinor: Long,
    val latestMinor: Long,
    val trendPct: Double,
    val volatilityPct: Double,
)

data class BillingSpike(
    val period: String,
    val category: ExpenseCategory,
    val amountMinor: Long,
    val baselineMinor: Long,
    val pctAbove: Double,
    val zScore: Double,
    val critical: Boolean,
)

data class CategoryForecast(
    val category: ExpenseCategory,
    val forecastMinor: Long,
    val lowMinor: Long,
    val highMinor: Long,
)

data class ExpenseForecast(
    val period: String,
    val byCategory: List<CategoryForecast>,
    val totalMinor: Long,
    val lowMinor: Long,
    val highMinor: Long,
    val revenueMinor: Long,
    val netCashFlowMinor: Long,
)

data class AnalyticsRecommendation(
    val id: String,
    val priority: String, // "high" | "medium" | "low"
    val title: String,
    val detail: String,
    val estimatedMonthlySavingMinor: Long,
)

data class OperationalAnalyticsReport(
    val periods: List<String>,
    val currentPeriod: String,
    val rows: List<MonthlyExpenseRow>,
    val breakdown: List<CategoryBreakdown>,
    val spikes: List<BillingSpike>,
    val forecast: ExpenseForecast?,
    val recommendations: List<AnalyticsRecommendation>,
    val healthScore: Int,
    val healthLabel: String, // "Healthy" | "Watch" | "At Risk"
    val expenseRatioPct: Double,
    val monthOverMonthPct: Double,
    val totalSavingOpportunityMinor: Long,
)

private val CATEGORY_PATTERNS: List<Pair<ExpenseCategory, Regex>> = listOf(
    ExpenseCategory.MAINTENANCE to Regex("\\b(repair|repairs|maintenance|maint|plumb\\w*|paint\\w*|carpent\\w*|servic\\w*|replac\\w*|fix\\w*|pump|seepage|renovat\\w*|pest|elevator|lift)\\b", RegexOption.IGNORE_CASE),
    ExpenseCategory.ELECTRICITY to Regex("\\b(electric\\w*|lesco|iesco|wapda|k-?electric|fesco|gepco|mepco|pesco|power|generator|diesel|ups|solar|meter)\\b", RegexOption.IGNORE_CASE),
    ExpenseCategory.GAS to Regex("\\b(gas|sngpl|ssgc|lpg|cylinder)\\b", RegexOption.IGNORE_CASE),
    ExpenseCategory.WATER to Regex("\\b(water|wasa|tanker|filtration|ro plant|bottled)\\b", RegexOption.IGNORE_CASE),
    ExpenseCategory.PAYROLL to Regex("\\b(salary|salaries|payroll|wage|wages|stipend|bonus)\\b", RegexOption.IGNORE_CASE),
)

private val REVENUE_ACCOUNTS = setOf("Rent Revenue", "Mess Revenue", "Fine Revenue", "Damage Recovery")

fun categorizeExpense(description: String): ExpenseCategory {
    ExpenseCategory.entries.firstOrNull { description.startsWith("${it.label} · ") }?.let { return it }
    CATEGORY_PATTERNS.firstOrNull { (_, pattern) -> pattern.containsMatchIn(description) }?.let { return it.first }
    return ExpenseCategory.OTHER
}

fun shiftPeriod(period: String, months: Int): String {
    val parts = period.split("-")
    val y = parts.getOrNull(0)?.toIntOrNull() ?: 2026
    val m = parts.getOrNull(1)?.toIntOrNull() ?: 1
    val index = y * 12 + (m - 1) + months
    val ny = index / 12
    val nm = (index % 12) + 1
    return "$ny-${nm.toString().padStart(2, '0')}"
}

fun listPeriods(from: String, to: String): List<String> {
    val out = mutableListOf<String>()
    var cur = from
    while (cur <= to && out.size < 120) {
        out.add(cur)
        cur = shiftPeriod(cur, 1)
    }
    return out
}

fun formatPeriodLabel(period: String): String {
    val months = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    val parts = period.split("-")
    val y = parts.getOrNull(0) ?: "26"
    val m = parts.getOrNull(1)?.toIntOrNull() ?: 1
    return "${months.getOrElse(m - 1) { "?" }} ${y.takeLast(2)}"
}

private fun mean(values: List<Double>): Double = if (values.isEmpty()) 0.0 else values.sum() / values.size

private fun stdDev(values: List<Double>): Double {
    if (values.size < 2) return 0.0
    val m = mean(values)
    val variance = values.sumOf { (it - m) * (it - m) } / (values.size - 1)
    return sqrt(variance)
}

private fun pctChange(current: Double, base: Double): Double {
    if (base == 0.0) return if (current == 0.0) 0.0 else 100.0
    return (((current - base) / base) * 1000.0).roundToInt() / 10.0
}

private fun holtForecast(series: List<Double>, alpha: Double = 0.5, beta: Double = 0.3): Pair<Double, Double> {
    if (series.isEmpty()) return 0.0 to 0.0
    if (series.size == 1) return series[0] to series[0] * 0.15
    var level = series[0]
    var trend = series[1] - series[0]
    val residuals = mutableListOf<Double>()
    for (i in 1 until series.size) {
        val predicted = level + trend
        residuals.add(series[i] - predicted)
        val prevLevel = level
        level = alpha * series[i] + (1.0 - alpha) * (level + trend)
        trend = beta * (level - prevLevel) + (1.0 - beta) * trend
    }
    val forecast = max(0.0, level + trend * 0.6)
    val sd = if (residuals.size >= 2) stdDev(residuals) else abs(residuals.firstOrNull() ?: 0.0)
    return forecast to sd
}

fun buildOperationalAnalytics(
    ledger: List<LedgerEntry>,
    history: List<HistoricalMonth>,
    committedPayrollMinor: Long,
    receivableMinor: Long,
    occupancyPct: Double?,
    monthsWindow: Int = 6,
): OperationalAnalyticsReport {
    val records = mutableListOf<ExpenseRecord>()
    val revenueByPeriod = mutableMapOf<String, Long>()

    for (h in history) {
        if (h.electricityMinor != 0L) records.add(ExpenseRecord(h.period, ExpenseCategory.ELECTRICITY, h.electricityMinor, "Electricity bill (register)", false))
        if (h.waterMinor != 0L) records.add(ExpenseRecord(h.period, ExpenseCategory.WATER, h.waterMinor, "Water bill (register)", false))
        if (h.gasMinor != 0L) records.add(ExpenseRecord(h.period, ExpenseCategory.GAS, h.gasMinor, "Gas bill (register)", false))
        if (h.maintenanceMinor != 0L) records.add(ExpenseRecord(h.period, ExpenseCategory.MAINTENANCE, h.maintenanceMinor, "Building maintenance (register)", false))
        if (h.payrollMinor != 0L) records.add(ExpenseRecord(h.period, ExpenseCategory.PAYROLL, h.payrollMinor, "Payroll run (register)", false))
        if (h.otherMinor != 0L) records.add(ExpenseRecord(h.period, ExpenseCategory.OTHER, h.otherMinor, "Other overheads (register)", false))
        revenueByPeriod[h.period] = (revenueByPeriod[h.period] ?: 0L) + h.revenueMinor
    }

    for (entry in ledger) {
        val period = entry.effectiveAt.take(7)
        var salaryNet = 0L
        var opNet = 0L
        for (p in entry.postings) {
            if (p.account == "Salary Expense") salaryNet += p.debitMinor - p.creditMinor
            if (p.account == "Operating Expense") opNet += p.debitMinor - p.creditMinor
            if (p.account in REVENUE_ACCOUNTS) {
                revenueByPeriod[period] = (revenueByPeriod[period] ?: 0L) + p.creditMinor - p.debitMinor
            }
        }
        if (salaryNet != 0L) records.add(ExpenseRecord(period, ExpenseCategory.PAYROLL, salaryNet, entry.description, true))
        if (opNet != 0L) records.add(ExpenseRecord(period, categorizeExpense(entry.description), opNet, entry.description, true))
    }

    val periodRegex = Regex("^\\d{4}-\\d{2}$")
    val allPeriods = (records.map { it.period } + revenueByPeriod.keys).filter { periodRegex.matches(it) }.sorted()
    val currentPeriod = allPeriods.lastOrNull() ?: todayIsoDate().take(7)
    var first = allPeriods.firstOrNull() ?: currentPeriod
    val windowStart = shiftPeriod(currentPeriod, -(monthsWindow - 1))
    if (first < windowStart) first = windowStart
    val periods = listPeriods(first, currentPeriod)

    val currentPayroll = records.filter { it.period == currentPeriod && it.category == ExpenseCategory.PAYROLL }.sumOf { it.amountMinor }
    val lastHistoryPayroll = history.lastOrNull { it.period < currentPeriod && it.payrollMinor > 0L }?.payrollMinor ?: 0L
    val committed = if (committedPayrollMinor > 0L) committedPayrollMinor else lastHistoryPayroll
    if (committed > currentPayroll) {
        records.add(ExpenseRecord(currentPeriod, ExpenseCategory.PAYROLL, committed - currentPayroll, "Committed payroll not yet disbursed", true))
    }

    val rows = periods.map { period ->
        val map = ExpenseCategory.entries.associateWith { 0L }.toMutableMap()
        var total = 0L
        records.filter { it.period == period }.forEach { r ->
            map[r.category] = (map[r.category] ?: 0L) + r.amountMinor
            total += r.amountMinor
        }
        MonthlyExpenseRow(period, map, total, revenueByPeriod[period] ?: 0L)
    }

    val grandTotal = rows.sumOf { it.totalMinor }.toDouble()
    val breakdown = ExpenseCategory.entries.mapNotNull { cat ->
        val series = rows.map { (it.byCategory[cat] ?: 0L).toDouble() }
        val total = series.sum().roundToLong()
        if (total <= 0L) return@mapNotNull null
        val latest = series.lastOrNull()?.roundToLong() ?: 0L
        val priorStart = max(0, series.size - 4)
        val prior = if (series.size > 1) series.subList(priorStart, series.size - 1) else emptyList()
        val avg = mean(series)
        CategoryBreakdown(
            category = cat,
            totalMinor = total,
            sharePct = if (grandTotal > 0) ((total / grandTotal) * 1000.0).roundToInt() / 10.0 else 0.0,
            avgMonthlyMinor = avg.roundToLong(),
            latestMinor = latest,
            trendPct = if (prior.isNotEmpty()) pctChange(latest.toDouble(), mean(prior)) else 0.0,
            volatilityPct = if (avg > 0) ((stdDev(series) / avg) * 1000.0).roundToInt() / 10.0 else 0.0,
        )
    }.sortedByDescending { it.totalMinor }

    val spikes = mutableListOf<BillingSpike>()
    for (cat in ExpenseCategory.entries) {
        val series = rows.map { (it.byCategory[cat] ?: 0L).toDouble() }
        for (i in 3 until series.size) {
            val win = series.subList(max(0, i - 6), i).filter { it > 0.0 }
            if (win.size < 3) continue
            val baseline = mean(win)
            val sd = stdDev(win)
            val amount = series[i]
            if (baseline <= 0.0 || amount <= baseline) continue
            val pctAbove = pctChange(amount, baseline)
            val z = if (sd > 0.0) (amount - baseline) / sd else 99.0
            if (pctAbove >= 25.0 && z >= 2.0) {
                spikes.add(
                    BillingSpike(
                        period = rows[i].period,
                        category = cat,
                        amountMinor = amount.roundToLong(),
                        baselineMinor = baseline.roundToLong(),
                        pctAbove = pctAbove,
                        zScore = ((z * 10.0).roundToInt() / 10.0).coerceAtMost(99.0),
                        critical = pctAbove >= 75.0,
                    ),
                )
            }
        }
    }
    spikes.sortWith(compareByDescending<BillingSpike> { it.period }.thenByDescending { it.pctAbove })

    val forecast: ExpenseForecast? = if (rows.size >= 2) {
        val nextP = shiftPeriod(rows.last().period, 1)
        val byCat = mutableListOf<CategoryForecast>()
        var totalF = 0L
        var varSum = 0.0
        for (cat in ExpenseCategory.entries) {
            val series = rows.map { (it.byCategory[cat] ?: 0L).toDouble() }
            if (series.all { it == 0.0 }) continue
            val (f, sd) = holtForecast(series)
            val band = min(sd * 1.28, f * 0.6)
            val fm = f.roundToLong()
            byCat.add(
                CategoryForecast(
                    category = cat,
                    forecastMinor = fm,
                    lowMinor = max(0L, (f - band).roundToLong()),
                    highMinor = (f + band).roundToLong(),
                ),
            )
            totalF += fm
            varSum += band * band
        }
        val totalBand = sqrt(varSum)
        val revSeries = rows.map { it.revenueMinor.toDouble() }.filter { it > 0.0 }
        val revForecast = if (revSeries.isNotEmpty()) mean(revSeries.takeLast(3)).roundToLong() else 0L
        ExpenseForecast(
            period = nextP,
            byCategory = byCat.sortedByDescending { it.forecastMinor },
            totalMinor = totalF,
            lowMinor = max(0L, (totalF - totalBand).roundToLong()),
            highMinor = (totalF + totalBand).roundToLong(),
            revenueMinor = revForecast,
            netCashFlowMinor = revForecast - totalF,
        )
    } else null

    val recs = mutableListOf<AnalyticsRecommendation>()
    val latest = rows.lastOrNull()
    val latestSpikes = spikes.filter { latest != null && it.period == latest.period }
    for (s in latestSpikes) {
        recs.add(
            AnalyticsRecommendation(
                id = "spike_${s.category.name}_${s.period}",
                priority = if (s.critical) "high" else "medium",
                title = "Audit the ${s.category.label.lowercase()} bill for ${formatPeriodLabel(s.period)}",
                detail = "Came in ${s.pctAbove}% above the recent baseline. Verify meter readings and tariff slab before paying.",
                estimatedMonthlySavingMinor = ((s.amountMinor - s.baselineMinor) * 0.4).roundToLong(),
            ),
        )
    }
    breakdown.find { it.category == ExpenseCategory.ELECTRICITY }?.let { elec ->
        if (elec.sharePct >= 20.0 || elec.trendPct >= 10.0) {
            recs.add(
                AnalyticsRecommendation(
                    id = "elec_load",
                    priority = if (elec.sharePct >= 30.0) "high" else "medium",
                    title = "Cut peak-hour electricity load",
                    detail = "Shift pumping and geyser heating off-peak, add corridor motion sensors, and evaluate solar net-metering.",
                    estimatedMonthlySavingMinor = (elec.avgMonthlyMinor * 0.12).roundToLong(),
                ),
            )
        }
    }
    breakdown.find { it.category == ExpenseCategory.GAS }?.let { gas ->
        if (gas.trendPct >= 20.0 || spikes.any { it.category == ExpenseCategory.GAS }) {
            recs.add(
                AnalyticsRecommendation(
                    id = "gas_winter",
                    priority = "medium",
                    title = "Put geysers on timers for winter",
                    detail = "Gas consumption is climbing seasonally. Morning/evening timer windows reduce winter utility spikes.",
                    estimatedMonthlySavingMinor = (gas.latestMinor * 0.15).roundToLong(),
                ),
            )
        }
    }
    if (receivableMinor > 0L) {
        recs.add(
            AnalyticsRecommendation(
                id = "cash_receivables",
                priority = "medium",
                title = "Chase outstanding receivables",
                detail = "Send reminders for ${formatPkrFromMinor(receivableMinor)} in open balances before the 10th.",
                estimatedMonthlySavingMinor = 0L,
            ),
        )
    }
    if (occupancyPct != null && occupancyPct < 80.0) {
        recs.add(
            AnalyticsRecommendation(
                id = "occupancy",
                priority = "low",
                title = "Fill vacant beds to spread fixed overhead",
                detail = "Occupancy is ${occupancyPct.roundToInt()}%. Filling open beds lowers per-bed payroll and utility cost.",
                estimatedMonthlySavingMinor = 0L,
            ),
        )
    }
    val rank = mapOf("high" to 0, "medium" to 1, "low" to 2)
    val sortedRecs = recs.sortedWith(compareBy<AnalyticsRecommendation> { rank[it.priority] ?: 3 }.thenByDescending { it.estimatedMonthlySavingMinor })

    val previous = if (rows.size >= 2) rows[rows.size - 2] else null
    val expRatio = if (latest != null && latest.revenueMinor > 0L) ((latest.totalMinor.toDouble() / latest.revenueMinor) * 1000.0).roundToInt() / 10.0 else 0.0
    val momPct = if (latest != null && previous != null) pctChange(latest.totalMinor.toDouble(), previous.totalMinor.toDouble()) else 0.0

    var score = 100.0
    if (expRatio > 50.0) score -= min(40.0, (expRatio - 50.0) * 0.8)
    score -= min(30.0, latestSpikes.size * 10.0)
    if ((forecast?.netCashFlowMinor ?: 0L) < 0L) score -= 25.0
    val finalScore = score.roundToInt().coerceIn(0, 100)
    val label = when {
        finalScore >= 75 -> "Healthy"
        finalScore >= 50 -> "Watch"
        else -> "At Risk"
    }

    return OperationalAnalyticsReport(
        periods = periods,
        currentPeriod = currentPeriod,
        rows = rows,
        breakdown = breakdown,
        spikes = spikes,
        forecast = forecast,
        recommendations = sortedRecs,
        healthScore = finalScore,
        healthLabel = label,
        expenseRatioPct = expRatio,
        monthOverMonthPct = momPct,
        totalSavingOpportunityMinor = sortedRecs.sumOf { it.estimatedMonthlySavingMinor },
    )
}
