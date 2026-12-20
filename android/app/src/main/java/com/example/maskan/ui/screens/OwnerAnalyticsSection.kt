package com.example.maskan.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.maskan.data.model.BedStatus
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.seed.OPERATIONAL_HISTORY
import com.example.maskan.domain.ExpenseCategory
import com.example.maskan.domain.buildOperationalAnalytics
import com.example.maskan.domain.computeFinanceSummary
import com.example.maskan.domain.formatPeriodLabel
import com.example.maskan.domain.formatPkrFromMinor
import com.example.maskan.ui.components.KpiTile
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.SectionHeader
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras
import kotlin.math.max
import kotlin.math.roundToLong

private fun categoryColor(category: ExpenseCategory): Color = when (category) {
    ExpenseCategory.ELECTRICITY -> Color(0xFFF59E0B)
    ExpenseCategory.WATER -> Color(0xFF10B981)
    ExpenseCategory.GAS -> Color(0xFFD946EF)
    ExpenseCategory.PAYROLL -> Color(0xFF78716C)
    ExpenseCategory.MAINTENANCE -> Color(0xFF65A30D)
    ExpenseCategory.OTHER -> Color(0xFFA1A1AA)
}

@Composable
fun OwnerAnalyticsSection(
    hostel: Hostel,
    state: MaskanState,
    onRecordExpense: (hostelId: String, description: String, amountMinor: Long) -> Unit,
) {
    var windowMonths by remember { mutableIntStateOf(6) }
    var billCategory by remember { mutableStateOf(ExpenseCategory.ELECTRICITY) }
    var billDesc by remember { mutableStateOf("") }
    var billPkr by remember { mutableStateOf("") }

    val ext = MaskanThemeExtras.colors
    val ledger = remember(state.ledger, hostel.id) { state.ledger.filter { it.hostelId == hostel.id } }
    val history = OPERATIONAL_HISTORY[hostel.id].orEmpty()

    val report = remember(ledger, history, state.staff, state.beds, hostel.id, windowMonths) {
        val committedPayroll = state.staff.filter { it.hostelId == hostel.id && it.active }.sumOf { it.salaryMinor }
        val beds = state.beds.filter { it.hostelId == hostel.id }
        val occupied = beds.count { it.status == BedStatus.OCCUPIED }
        buildOperationalAnalytics(
            ledger = ledger,
            history = history,
            committedPayrollMinor = committedPayroll,
            receivableMinor = computeFinanceSummary(ledger).receivableMinor,
            occupancyPct = if (beds.isNotEmpty()) (occupied * 100.0) / beds.size else null,
            monthsWindow = windowMonths,
        )
    }

    val healthTone = when (report.healthLabel) {
        "Healthy" -> PillTone.SUCCESS
        "Watch" -> PillTone.WARNING
        else -> PillTone.DANGER
    }
    val forecast = report.forecast
    val chartMax = max(1L, max(report.rows.maxOfOrNull { it.totalMinor } ?: 1L, forecast?.highMinor ?: 1L)).toFloat()

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Header + window pills
        MaskanCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Rounded.AutoGraph, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text("Financial & Ops Analytics", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                    }
                    Text("Holt damped-trend forecast & z-score spikes", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                StatusPill(text = "${report.healthLabel} · ${report.healthScore}", tone = healthTone)
            }
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(3, 6, 12).forEach { m ->
                    FilterChip(
                        selected = windowMonths == m,
                        onClick = { windowMonths = m },
                        label = { Text("${m}M") },
                    )
                }
            }
        }

        // KPI Row
        Row(
            modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            KpiTile(
                label = "Expense Ratio",
                value = "${report.expenseRatioPct}%",
                subtitle = "MoM ${if (report.monthOverMonthPct > 0) "+" else ""}${report.monthOverMonthPct}%",
                modifier = Modifier.weight(1f).fillMaxHeight(),
            )
            KpiTile(
                label = "Next Month Est.",
                value = forecast?.let { formatPkrFromMinor(it.totalMinor) } ?: "—",
                subtitle = forecast?.let { "Net ${formatPkrFromMinor(it.netCashFlowMinor)}" } ?: "Need 2+ months",
                valueColor = if ((forecast?.netCashFlowMinor ?: 0L) >= 0L) ext.success else ext.danger,
                modifier = Modifier.weight(1f).fillMaxHeight(),
            )
        }

        // Stacked Expense Chart
        MaskanCard {
            SectionHeader("Monthly Spend + Forecast", "Grouped utilities, maintenance & payroll")
            Spacer(Modifier.height(12.dp))
            val barLabels = report.rows.map { formatPeriodLabel(it.period) } +
                (forecast?.let { listOf("${formatPeriodLabel(it.period)}*") } ?: emptyList())

            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(160.dp),
            ) {
                val count = barLabels.size.coerceAtLeast(1)
                val slotW = size.width / count
                val barW = slotW * 0.56f

                // Baseline gridlines
                for (g in 0..3) {
                    val y = size.height * (g / 3f)
                    drawLine(
                        color = ext.gridLine,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1f,
                    )
                }

                report.rows.forEachIndexed { idx, row ->
                    val x = idx * slotW + (slotW - barW) / 2f
                    var bottomY = size.height
                    ExpenseCategory.entries.forEach { cat ->
                        val amt = row.byCategory[cat] ?: 0L
                        if (amt > 0L) {
                            val h = (amt / chartMax) * (size.height - 8f)
                            drawRect(
                                color = categoryColor(cat),
                                topLeft = Offset(x, bottomY - h),
                                size = Size(barW, h),
                            )
                            bottomY -= h
                        }
                    }
                }

                forecast?.let { f ->
                    val x = report.rows.size * slotW + (slotW - barW) / 2f
                    val h = (f.totalMinor / chartMax) * (size.height - 8f)
                    drawRoundRect(
                        color = ext.indigo.copy(alpha = 0.78f),
                        topLeft = Offset(x, size.height - h),
                        size = Size(barW, h),
                        cornerRadius = CornerRadius(6f, 6f),
                    )
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceAround) {
                barLabels.forEach { lbl ->
                    Text(lbl, style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono), color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                }
            }
            Spacer(Modifier.height(10.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(ExpenseCategory.entries) { cat ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(categoryColor(cat)))
                        Text(cat.label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }

        // Category Breakdown
        if (report.breakdown.isNotEmpty()) {
            MaskanCard {
                SectionHeader("Cost Breakdown", "Share of total spend in window")
                Spacer(Modifier.height(10.dp))
                report.breakdown.forEach { item ->
                    Column(modifier = Modifier.padding(vertical = 4.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(item.category.label, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium))
                            Text(
                                "${formatPkrFromMinor(item.totalMinor)} (${item.sharePct}%)",
                                style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Spacer(Modifier.height(4.dp))
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(50))
                                .background(MaterialTheme.colorScheme.surfaceContainerHigh),
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth((item.sharePct / 100.0).toFloat().coerceIn(0.02f, 1f))
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(categoryColor(item.category)),
                            )
                        }
                    }
                }
            }
        }

        // Spikes
        if (report.spikes.isNotEmpty()) {
            MaskanCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.Warning, contentDescription = null, tint = ext.warning, modifier = Modifier.size(18.dp))
                    Text("Detected Billing Spikes", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                }
                Spacer(Modifier.height(8.dp))
                report.spikes.take(4).forEach { s ->
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${s.category.label} · ${formatPeriodLabel(s.period)}", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold))
                            Text(
                                "${formatPkrFromMinor(s.amountMinor)} vs avg ${formatPkrFromMinor(s.baselineMinor)} (z=${s.zScore})",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        StatusPill(text = "+${s.pctAbove}%", tone = if (s.critical) PillTone.DANGER else PillTone.WARNING)
                    }
                }
            }
        }

        // Recommendations
        if (report.recommendations.isNotEmpty()) {
            MaskanCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.Lightbulb, contentDescription = null, tint = ext.indigo, modifier = Modifier.size(18.dp))
                    Text("Savings & Action Plan", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                }
                Spacer(Modifier.height(8.dp))
                report.recommendations.forEach { rec ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.secondary.copy(alpha = 0.6f))
                            .padding(10.dp),
                    ) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(rec.title, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f), maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Spacer(Modifier.width(6.dp))
                            StatusPill(
                                text = rec.priority,
                                tone = when (rec.priority) {
                                    "high" -> PillTone.DANGER
                                    "medium" -> PillTone.WARNING
                                    else -> PillTone.NEUTRAL
                                },
                            )
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(rec.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (rec.estimatedMonthlySavingMinor > 0L) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "Est. saving: ${formatPkrFromMinor(rec.estimatedMonthlySavingMinor)}/mo",
                                style = MaterialTheme.typography.labelSmall,
                                color = ext.success,
                            )
                        }
                    }
                }
            }
        }

        // Quick Bill Logger
        MaskanCard {
            Text("Log Utility / Overhead Bill", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            Spacer(Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                val cats = listOf(ExpenseCategory.ELECTRICITY, ExpenseCategory.WATER, ExpenseCategory.GAS, ExpenseCategory.MAINTENANCE, ExpenseCategory.OTHER)
                items(cats) { cat ->
                    FilterChip(
                        selected = billCategory == cat,
                        onClick = { billCategory = cat },
                        label = { Text(cat.label.substringBefore(" ")) },
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = billDesc,
                onValueChange = { billDesc = it },
                label = { Text("Description (e.g. LESCO Dec Meter)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = billPkr,
                onValueChange = { billPkr = it },
                label = { Text("Amount (PKR)") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            Button(
                onClick = {
                    val pkr = billPkr.toDoubleOrNull() ?: return@Button
                    if (pkr <= 0) return@Button
                    val desc = "${billCategory.label} · ${billDesc.trim().ifBlank { "${formatPeriodLabel(report.currentPeriod)} bill" }}"
                    onRecordExpense(hostel.id, desc, (pkr * 100.0).roundToLong())
                    billDesc = ""
                    billPkr = ""
                },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(12.dp),
            ) {
                Text("Post Bill to Balanced Ledger")
            }
        }
    }
}
