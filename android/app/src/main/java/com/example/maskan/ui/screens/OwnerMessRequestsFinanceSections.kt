package com.example.maskan.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.model.MealOrderState
import com.example.maskan.data.model.RequestStatus
import com.example.maskan.domain.computeFinanceSummary
import com.example.maskan.domain.formatPkrFromMinor
import com.example.maskan.ui.components.KpiTile
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.SafepayDiningBadge
import com.example.maskan.ui.components.SectionHeader
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras
import kotlin.math.roundToLong

@Composable
fun OwnerMessSection(
    hostel: Hostel,
    state: MaskanState,
    onRedeemToken: (hostelId: String, token: String) -> Unit,
    onDeleteOrder: (hostelId: String, orderId: String) -> Unit,
) {
    val orders = state.mealOrders.filter { it.hostelId == hostel.id }
    var scanToken by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        MaskanCard {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Rounded.VerifiedUser, contentDescription = null, modifier = Modifier.size(20.dp))
                Text("Verify Safepay Meal Reference", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = scanToken,
                    onValueChange = { scanToken = it },
                    label = { Text("Enter Safepay ref (e.g. SFP-EP-8841-D)") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                Button(
                    onClick = {
                        if (scanToken.isNotBlank()) {
                            onRedeemToken(hostel.id, scanToken)
                            scanToken = ""
                        }
                    },
                    modifier = Modifier.height(52.dp),
                    shape = RoundedCornerShape(12.dp),
                ) { Text("Verify") }
            }
        }

        SectionHeader("Safepay Dining Payments & Meals", "${orders.count { it.state == MealOrderState.ISSUED }} ready to serve")
        orders.forEach { order ->
            val stName = state.students.find { it.uid == order.studentUid }?.displayName ?: order.studentUid
            val isCovered = order.amountMinor == 0L || order.entitlementSource == "subscription"
            val isServed = order.state == MealOrderState.REDEEMED
            MaskanCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    SafepayDiningBadge(isSubscriptionCovered = isCovered, isServed = isServed)
                    Column(modifier = Modifier.weight(1f)) {
                        Text("$stName · ${order.slot.label}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Text(
                            text = if (isCovered) "Plan · ${order.tokenCode}" else "Safepay: ${order.paymentReference ?: order.tokenCode}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Text(
                            if (isCovered) "Plan covered · ${order.localDate}" else "${formatPkrFromMinor(order.amountMinor)} · ${order.localDate}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            StatusPill(
                                text = when {
                                    isServed -> "SERVED"
                                    isCovered -> "PLAN COVERED"
                                    else -> "PAID"
                                },
                                tone = if (isServed) PillTone.NEUTRAL else PillTone.SUCCESS,
                            )
                            if (order.state == MealOrderState.ISSUED) {
                                OutlinedButton(
                                    onClick = { onRedeemToken(hostel.id, order.tokenCode) },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
                                    shape = RoundedCornerShape(8.dp),
                                ) { Text("Mark Served", style = MaterialTheme.typography.labelMedium) }
                            }
                        }
                    }
                    IconButton(onClick = { onDeleteOrder(hostel.id, order.id) }) {
                        Icon(Icons.Rounded.Delete, contentDescription = "Undo Safepay meal entry", modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun OwnerRequestsSection(
    hostel: Hostel,
    state: MaskanState,
    onTransition: (requestId: String, next: RequestStatus, assignedTo: String?) -> Unit,
    onPublishAnnouncement: (hostelId: String, title: String, body: String) -> Unit,
) {
    val requests = state.requests.filter { it.hostelId == hostel.id }
    val announcements = state.announcements.filter { it.hostelId == hostel.id }
    var annTitle by remember { mutableStateOf("") }
    var annBody by remember { mutableStateOf("") }
    val ext = MaskanThemeExtras.colors

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SectionHeader("Resident Requests & Complaints", "${requests.size} total items")
        requests.forEach { req ->
            val stName = state.students.find { it.uid == req.studentUid }?.displayName ?: req.studentUid
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        StatusPill(req.type.label.substringBefore(" "), if (req.confidential) PillTone.DANGER else PillTone.INDIGO)
                        if (req.confidential) {
                            Icon(Icons.Rounded.Lock, contentDescription = "Confidential owner-only", tint = ext.danger, modifier = Modifier.size(14.dp))
                        }
                    }
                    StatusPill(
                        req.status.label,
                        when (req.status) {
                            RequestStatus.RESOLVED, RequestStatus.APPROVED, RequestStatus.CLOSED -> PillTone.SUCCESS
                            RequestStatus.REJECTED -> PillTone.DANGER
                            else -> PillTone.WARNING
                        },
                    )
                }
                Spacer(Modifier.height(6.dp))
                Text(req.title, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Text(req.details, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(4.dp))
                Text(
                    "By $stName · v${req.version} · ${req.createdAt}${req.assignedTo?.let { " · Assigned: $it" }.orEmpty()}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (req.status != RequestStatus.CLOSED) {
                    Spacer(Modifier.height(8.dp))
                    val transitions = buildList {
                        add(Triple(RequestStatus.IN_REVIEW, "In Review", null))
                        if (!req.confidential) {
                            add(Triple(RequestStatus.ASSIGNED, "Assign", "Kamran (Maintenance)"))
                        }
                        add(Triple(RequestStatus.APPROVED, "Approve", null))
                        add(Triple(RequestStatus.REJECTED, "Reject", null))
                        add(Triple(RequestStatus.RESOLVED, "Resolve", null))
                        add(Triple(RequestStatus.CLOSED, "Close", null))
                    }.filter { it.first != req.status }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(transitions) { (nextStatus, label, assignee) ->
                            val isPrimary = nextStatus == RequestStatus.IN_REVIEW ||
                                (req.status == RequestStatus.RESOLVED && nextStatus == RequestStatus.CLOSED)
                            if (isPrimary) {
                                Button(
                                    onClick = { onTransition(req.id, nextStatus, assignee) },
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                    shape = RoundedCornerShape(8.dp),
                                ) { Text(label, style = MaterialTheme.typography.labelMedium) }
                            } else {
                                OutlinedButton(
                                    onClick = { onTransition(req.id, nextStatus, assignee) },
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                    shape = RoundedCornerShape(8.dp),
                                ) { Text(label, style = MaterialTheme.typography.labelMedium) }
                            }
                        }
                    }
                }
            }
        }

        // Announcements
        MaskanCard {
            Text("Publish Hostel Announcement", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(annTitle, { annTitle = it }, label = { Text("Title") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(annBody, { annBody = it }, label = { Text("Message to all residents") }, minLines = 2, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(10.dp))
            Button(
                onClick = {
                    onPublishAnnouncement(hostel.id, annTitle, annBody)
                    annTitle = ""; annBody = ""
                },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(12.dp),
            ) { Text("Publish Notice") }
        }

        if (announcements.isNotEmpty()) {
            MaskanCard {
                Text("Published Notices", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Spacer(Modifier.height(6.dp))
                announcements.forEach { a ->
                    Column(modifier = Modifier.padding(vertical = 4.dp)) {
                        Text(a.title, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold))
                        Text("${a.body} (${a.createdAt})", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

@Composable
fun OwnerFinanceSection(
    hostel: Hostel,
    state: MaskanState,
    onPaySalary: (hostelId: String, staffId: String, period: String) -> Unit,
    onRecordExpense: (hostelId: String, description: String, amountMinor: Long) -> Unit,
) {
    val ledger = remember(state.ledger, hostel.id) { state.ledger.filter { it.hostelId == hostel.id } }
    val summary = remember(ledger) { computeFinanceSummary(ledger) }
    val staff = state.staff.filter { it.hostelId == hostel.id }
    val ext = MaskanThemeExtras.colors

    var payrollPeriod by remember { mutableStateOf("2026-12") }
    var expDesc by remember { mutableStateOf("") }
    var expPkr by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            KpiTile("Accrual Revenue", formatPkrFromMinor(summary.accrualRevenueMinor), "Rent + Mess", ext.success, modifier = Modifier.weight(1f).fillMaxHeight())
            KpiTile("Expenses", formatPkrFromMinor(summary.totalExpensesMinor), "OpEx + Payroll", ext.danger, modifier = Modifier.weight(1f).fillMaxHeight())
        }
        Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            KpiTile("Receivables", formatPkrFromMinor(summary.receivableMinor), "Open invoices", modifier = Modifier.weight(1f).fillMaxHeight())
            KpiTile("Cash Net", formatPkrFromMinor(summary.cashNetMinor), if (summary.isBalanced) "Balanced Ledger" else "Out of balance", if (summary.isBalanced) ext.indigo else ext.danger, modifier = Modifier.weight(1f).fillMaxHeight())
        }

        MaskanCard {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Trial Balance Integrity", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                StatusPill(if (summary.isBalanced) "BALANCED" else "CHECK", if (summary.isBalanced) PillTone.SUCCESS else PillTone.DANGER)
            }
            Spacer(Modifier.height(6.dp))
            Text(
                "Debits: ${formatPkrFromMinor(summary.totalDebitsMinor)}  ==  Credits: ${formatPkrFromMinor(summary.totalCreditsMinor)}\nDeposit Liability (separate): ${formatPkrFromMinor(summary.depositLiabilityMinor)}",
                style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        // Staff Payroll
        SectionHeader("Staff Payroll", "Blocks duplicate run per employee-period")
        OutlinedTextField(payrollPeriod, { payrollPeriod = it }, label = { Text("Payroll Period (YYYY-MM)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        staff.forEach { member ->
            val paidThisPeriod = member.lastPaidPeriod == payrollPeriod.trim()
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(member.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Text("${member.role.replace("_", " ")} · ${formatPkrFromMinor(member.salaryMinor)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (paidThisPeriod) {
                        StatusPill("PAID $payrollPeriod", PillTone.SUCCESS)
                    } else {
                        Button(onClick = { onPaySalary(hostel.id, member.id, payrollPeriod.trim()) }, shape = RoundedCornerShape(10.dp)) {
                            Text("Pay Salary")
                        }
                    }
                }
            }
        }

        // Operating Expense
        MaskanCard {
            Text("Record Operating Expense", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(expDesc, { expDesc = it }, label = { Text("Description") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(expPkr, { expPkr = it }, label = { Text("Amount (PKR)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(10.dp))
            Button(
                onClick = {
                    val amt = expPkr.toDoubleOrNull() ?: return@Button
                    onRecordExpense(hostel.id, expDesc, (amt * 100.0).roundToLong())
                    expDesc = ""; expPkr = ""
                },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(12.dp),
            ) { Text("Post Expense") }
        }

        // Immutable Ledger Feed
        SectionHeader("Double-Entry Ledger", "${ledger.size} immutable postings")
        ledger.take(15).forEach { entry ->
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(entry.description, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), modifier = Modifier.weight(1f))
                    StatusPill(entry.sourceType, PillTone.NEUTRAL)
                }
                Spacer(Modifier.height(4.dp))
                entry.postings.forEach { p ->
                    val side = if (p.debitMinor > 0L) "DR ${formatPkrFromMinor(p.debitMinor)}" else "CR ${formatPkrFromMinor(p.creditMinor)}"
                    Text("• ${p.account}: $side", style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono), color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Text("Effective ${entry.effectiveAt}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
