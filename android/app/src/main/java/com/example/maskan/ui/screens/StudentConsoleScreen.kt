package com.example.maskan.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.rounded.Bed
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.maskan.data.model.DemoAccount
import com.example.maskan.data.model.Invoice
import com.example.maskan.data.model.InvoiceState
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.model.MealOrderState
import com.example.maskan.data.model.MealSlot
import com.example.maskan.data.model.PaymentMethod
import com.example.maskan.data.model.RegistrationState
import com.example.maskan.data.model.RequestType
import com.example.maskan.data.model.SafepayCheckoutTarget
import com.example.maskan.data.model.VehicleType
import com.example.maskan.domain.formatPkrFromMinor
import com.example.maskan.ui.components.ArchitecturalBackdrop
import com.example.maskan.ui.components.EmptyStateCard
import com.example.maskan.ui.components.KpiTile
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.MaskanMark
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.SafepayDiningBadge
import com.example.maskan.ui.components.SectionHeader
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras

enum class StudentTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Rounded.Home),
    PROFILE("Onboarding", Icons.Rounded.Person),
    PAYMENTS("Payments", Icons.Rounded.Payments),
    MESS("Mess", Icons.Rounded.Restaurant),
    REQUESTS("Requests", Icons.Rounded.ReceiptLong),
}

@Composable
fun StudentConsoleScreen(
    isDark: Boolean,
    session: DemoAccount,
    state: MaskanState,
    onToggleTheme: () -> Unit,
    onSignOut: () -> Unit,
    onOpenSafepay: (SafepayCheckoutTarget) -> Unit,
    onSubmitProof: (String, String, String, Long, PaymentMethod, String, String) -> Unit,
    onOrderMeal: (String, String, MealSlot) -> Unit,
    onCreateRequest: (String, String, String?, RequestType, String, String) -> Unit,
    onAcknowledgeRule: (String, String) -> Unit,
    onUpdateCheckIn: (String, String, String, Boolean) -> Unit,
    onSubmitVehicle: (String, String, String, VehicleType) -> Unit,
    onRegisterProfile: (String, String, String, String, String, String, String, String, String, String, Boolean) -> Unit,
) {
    val ext = MaskanThemeExtras.colors
    val hostel = state.hostels.find { it.id == session.hostelId } ?: state.hostels.first()
    val student = session.studentUid?.let { uid -> state.students.find { it.uid == uid } }
    val activeUid = student?.uid
    val bed = activeUid?.let { uid -> state.beds.find { it.hostelId == hostel.id && it.studentUid == uid } }
    val room = bed?.let { b -> state.rooms.find { it.id == b.roomId } }
    val isPending = student == null || student.registrationState != RegistrationState.VERIFIED

    var activeTab by remember(session.email, isPending) {
        mutableStateOf(if (isPending) StudentTab.PROFILE else StudentTab.HOME)
    }
    var proofDialogInvoice by remember { mutableStateOf<Invoice?>(null) }
    var proofRef by remember { mutableStateOf("") }
    var proofNote by remember { mutableStateOf("") }

    BackHandler(enabled = activeTab != (if (isPending) StudentTab.PROFILE else StudentTab.HOME)) {
        activeTab = if (isPending) StudentTab.PROFILE else StudentTab.HOME
    }

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(
                windowInsets = WindowInsets.navigationBars,
                containerColor = MaterialTheme.colorScheme.surface,
            ) {
                StudentTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = activeTab == tab,
                        onClick = { activeTab = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) },
                        modifier = Modifier.testTag("student_tab_${tab.name.lowercase()}"),
                    )
                }
            }
        },
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            ArchitecturalBackdrop()

            Column(modifier = Modifier.fillMaxSize()) {
                Surface(
                    color = MaterialTheme.colorScheme.background.copy(alpha = 0.85f),
                    contentColor = MaterialTheme.colorScheme.onBackground,
                    border = BorderStroke(0.5.dp, ext.cardBorder),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(60.dp)
                            .padding(horizontal = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MaskanMark(modifier = Modifier.size(22.dp))
                            Column {
                                Text(student?.displayName ?: session.displayName, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                Text(hostel.name, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        Row {
                            IconButton(onClick = onToggleTheme) {
                                Icon(if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode, contentDescription = "Toggle theme", modifier = Modifier.size(20.dp))
                            }
                            IconButton(onClick = onSignOut, modifier = Modifier.testTag("student_signout_button")) {
                                Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = "Sign out", modifier = Modifier.size(20.dp))
                            }
                        }
                    }
                }

                LazyColumn(
                    modifier = Modifier
                        .weight(1f)
                        .widthIn(max = 680.dp)
                        .align(Alignment.CenterHorizontally),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    if (isPending && activeTab != StudentTab.PROFILE) {
                        item {
                            MaskanCard {
                                StatusPill("ONBOARDING PENDING", PillTone.WARNING)
                                Spacer(Modifier.height(8.dp))
                                Text("Complete your student profile", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                                Text("Once the hostel admin verifies your 13-digit CNIC and guardian details, billing, Safepay mess, and requests will unlock.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Spacer(Modifier.height(10.dp))
                                Button(onClick = { activeTab = StudentTab.PROFILE }, shape = RoundedCornerShape(10.dp)) {
                                    Text("Open Onboarding")
                                }
                            }
                        }
                    }

                    when (activeTab) {
                        StudentTab.HOME -> if (student != null) {
                            val checkIn = state.checkIns.find { it.hostelId == hostel.id && it.studentUid == student.uid }
                            val invoices = state.invoices.filter { it.hostelId == hostel.id && it.studentUid == student.uid }
                            val balance = invoices.sumOf { (it.totalMinor - it.paidMinor).coerceAtLeast(0L) }
                            val deposit = state.deposits.find { it.hostelId == hostel.id && it.studentUid == student.uid }
                            val announcements = state.announcements.filter { it.hostelId == hostel.id }
                            val rules = state.rules.filter { it.hostelId == hostel.id }
                            val roommates = state.students.filter { it.hostelId == hostel.id && it.directoryOptIn && it.uid != student.uid && it.registrationState == RegistrationState.VERIFIED }

                            item {
                                Row(
                                    modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    KpiTile("Assigned Bed", bed?.label ?: "Unassigned", room?.let { "Room ${it.number} · Fl ${it.floor}" } ?: "Awaiting desk", ext.indigo, Icons.Rounded.Bed, modifier = Modifier.weight(1f).fillMaxHeight())
                                    KpiTile("Balance Due", formatPkrFromMinor(balance), deposit?.let { "Deposit: ${formatPkrFromMinor(it.heldMinor)}" } ?: "No deposit", if (balance > 0) ext.warning else ext.success, Icons.Rounded.Payments, modifier = Modifier.weight(1f).fillMaxHeight())
                                }
                            }
                            item {
                                MaskanCard {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Icon(Icons.Rounded.Shield, contentDescription = null, tint = ext.indigo, modifier = Modifier.size(20.dp))
                                            Column {
                                                Text("Night Curfew Check-In", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                                Text("Opt-in · ${hostel.curfewTime ?: "23:30"} PKT", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            }
                                        }
                                        Switch(
                                            checked = checkIn?.optedIn == true,
                                            onCheckedChange = { onUpdateCheckIn(hostel.id, student.uid, "confirmed", it) },
                                        )
                                    }
                                    if (checkIn?.optedIn == true) {
                                        Spacer(Modifier.height(8.dp))
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                            StatusPill(checkIn.status, if (checkIn.status == "confirmed") PillTone.SUCCESS else PillTone.WARNING)
                                            OutlinedButton(
                                                onClick = { onUpdateCheckIn(hostel.id, student.uid, "confirmed", true) },
                                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                                shape = RoundedCornerShape(8.dp),
                                            ) { Text("I'm Safe Inside", style = MaterialTheme.typography.labelMedium) }
                                        }
                                    }
                                }
                            }
                            rules.forEach { r ->
                                val acked = student.uid in r.acknowledgedByUids
                                item {
                                    MaskanCard {
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                            Text(r.title, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), modifier = Modifier.weight(1f))
                                            StatusPill(if (acked) "SIGNED" else "ACTION", if (acked) PillTone.SUCCESS else PillTone.WARNING)
                                        }
                                        Spacer(Modifier.height(4.dp))
                                        Text(r.summary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        if (!acked) {
                                            Spacer(Modifier.height(8.dp))
                                            Button(onClick = { onAcknowledgeRule(r.versionId, student.uid) }, shape = RoundedCornerShape(10.dp)) {
                                                Text("Acknowledge Policy")
                                            }
                                        }
                                    }
                                }
                            }
                            if (announcements.isNotEmpty()) {
                                item {
                                    MaskanCard {
                                        Text("Hostel Notices", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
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
                            if (roommates.isNotEmpty()) {
                                item {
                                    MaskanCard {
                                        Text("Roommate Directory (Opt-In)", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                        Spacer(Modifier.height(6.dp))
                                        roommates.forEach { rm ->
                                            Text("• ${rm.displayName} — ${rm.institute ?: rm.address}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                    }
                                }
                            }
                        }

                        StudentTab.PROFILE -> item {
                            StudentProfileSection(student, hostel, state, onSubmitVehicle, onRegisterProfile)
                        }

                        StudentTab.PAYMENTS -> if (!isPending && student != null) {
                            val invoices = state.invoices.filter { it.hostelId == hostel.id && it.studentUid == student.uid }
                            val payments = state.payments.filter { it.hostelId == hostel.id && it.studentUid == student.uid }
                            val deposit = state.deposits.find { it.hostelId == hostel.id && it.studentUid == student.uid }

                            item {
                                SectionHeader("Rent & Mess Invoices", "Pay via Safepay Sandbox or manual proof")
                            }
                            items(invoices) { inv ->
                                val remaining = (inv.totalMinor - inv.paidMinor).coerceAtLeast(0L)
                                MaskanCard {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Column {
                                            Text("Invoice ${inv.period}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                            Text("Due ${inv.dueAt}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                        StatusPill(
                                            inv.state.name,
                                            when (inv.state) {
                                                InvoiceState.PAID -> PillTone.SUCCESS
                                                InvoiceState.PARTIAL -> PillTone.WARNING
                                                else -> PillTone.INDIGO
                                            },
                                        )
                                    }
                                    Spacer(Modifier.height(6.dp))
                                    inv.lines.forEach { l ->
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(l.label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            Text(formatPkrFromMinor(l.amountMinor), style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono))
                                        }
                                    }
                                    Spacer(Modifier.height(6.dp))
                                    Text("Remaining: ${formatPkrFromMinor(remaining)}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                    if (remaining > 0L) {
                                        Spacer(Modifier.height(10.dp))
                                        Row(
                                            modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            Button(
                                                onClick = {
                                                    onOpenSafepay(
                                                        SafepayCheckoutTarget(
                                                            kind = "invoice",
                                                            hostelId = hostel.id,
                                                            hostelName = hostel.name,
                                                            invoiceId = inv.id,
                                                            period = inv.period,
                                                            studentUid = student.uid,
                                                            studentName = student.displayName,
                                                            amountMinor = remaining,
                                                        ),
                                                    )
                                                },
                                                shape = RoundedCornerShape(10.dp),
                                                modifier = Modifier.weight(1f).fillMaxHeight().testTag("student_safepay_button"),
                                            ) { Text("Safepay", maxLines = 1, overflow = TextOverflow.Ellipsis) }
                                            OutlinedButton(
                                                onClick = { proofDialogInvoice = inv; proofRef = ""; proofNote = "" },
                                                shape = RoundedCornerShape(10.dp),
                                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                            ) { Text("Manual Proof", maxLines = 1, overflow = TextOverflow.Ellipsis) }
                                        }
                                    }
                                }
                            }
                            if (deposit != null) {
                                item {
                                    MaskanCard {
                                        Text("Security Deposit (Liability Account)", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                        Text("Held: ${formatPkrFromMinor(deposit.heldMinor)} · Refunded: ${formatPkrFromMinor(deposit.refundedMinor)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                            }
                            if (payments.isNotEmpty()) {
                                item {
                                    SectionHeader("Receipts & Transfers", "${payments.size} recorded")
                                }
                                items(payments) { p ->
                                    MaskanCard {
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Column {
                                                Text(formatPkrFromMinor(p.amountMinor), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                                Text("${p.method.label} · ${p.referenceKey}", style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono), color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                p.receiptSerial?.let { Text("Receipt: $it", style = MaterialTheme.typography.labelSmall, color = ext.success) }
                                            }
                                            StatusPill(p.state.name, if (p.state.name == "VERIFIED") PillTone.SUCCESS else PillTone.WARNING)
                                        }
                                    }
                                }
                            }
                        }

                        StudentTab.MESS -> if (!isPending && student != null) {
                            val sub = state.messSubscriptions.find { it.hostelId == hostel.id && it.studentUid == student.uid && it.state == "active" }
                            val orders = state.mealOrders.filter { it.hostelId == hostel.id && it.studentUid == student.uid }
                            item {
                                MaskanCard {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Column {
                                            Text("Monthly Mess Plan", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                            Text(sub?.planName ?: "No active plan (${formatPkrFromMinor(hostel.monthlyMessRateMinor)}/mo)", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                        if (sub != null) {
                                            StatusPill("ACTIVE", PillTone.SUCCESS)
                                        } else {
                                            Button(
                                                onClick = {
                                                    onOpenSafepay(
                                                        SafepayCheckoutTarget(
                                                            kind = "mess_plan",
                                                            hostelId = hostel.id,
                                                            hostelName = hostel.name,
                                                            invoiceId = "mess_plan_${student.uid}",
                                                            period = "Monthly",
                                                            studentUid = student.uid,
                                                            studentName = student.displayName,
                                                            amountMinor = hostel.monthlyMessRateMinor,
                                                        ),
                                                    )
                                                },
                                                shape = RoundedCornerShape(10.dp),
                                            ) { Text("Subscribe") }
                                        }
                                    }
                                }
                            }
                            item {
                                MaskanCard {
                                    Text("Order Daily Meal Pass", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                    Text(
                                        if (sub != null) "Covered by your monthly mess subscription" else "Daily rate: ${formatPkrFromMinor(hostel.dailyMessRateMinor)} per meal",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        MealSlot.entries.forEach { slot ->
                                            Button(
                                                onClick = {
                                                    if (sub != null) {
                                                        onOrderMeal(hostel.id, student.uid, slot)
                                                    } else {
                                                        onOpenSafepay(
                                                            SafepayCheckoutTarget(
                                                                kind = "mess_order",
                                                                messSlot = slot,
                                                                hostelId = hostel.id,
                                                                hostelName = hostel.name,
                                                                invoiceId = "mess_${slot.name}_${student.uid}",
                                                                period = slot.label,
                                                                studentUid = student.uid,
                                                                studentName = student.displayName,
                                                                amountMinor = hostel.dailyMessRateMinor,
                                                            ),
                                                        )
                                                    }
                                                },
                                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                                shape = RoundedCornerShape(10.dp),
                                                contentPadding = PaddingValues(vertical = 10.dp, horizontal = 6.dp),
                                            ) { Text(slot.label, style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                                        }
                                    }
                                }
                            }
                            item { SectionHeader("Safepay Dining Receipts", "Verified via Safepay Checkout or active plan") }
                            if (orders.isEmpty()) {
                                item { EmptyStateCard(Icons.Rounded.Restaurant, "No meals paid yet", "Pay for a meal via Safepay or subscribe to a monthly plan above.") }
                            } else {
                                items(orders) { o ->
                                    val isCovered = o.amountMinor == 0L || o.entitlementSource == "subscription"
                                    val isServed = o.state == MealOrderState.REDEEMED
                                    MaskanCard {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                            SafepayDiningBadge(isSubscriptionCovered = isCovered, isServed = isServed)
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(o.slot.label, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                                                Text(
                                                    text = if (isCovered) "Monthly Mess Plan · ${o.tokenCode}" else "Safepay Ref: ${o.paymentReference ?: o.tokenCode}",
                                                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono),
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                )
                                                Text(
                                                    text = "${o.localDate} · ${if (isCovered) "Plan Covered" else formatPkrFromMinor(o.amountMinor)}",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                )
                                                Spacer(Modifier.height(6.dp))
                                                StatusPill(
                                                    text = when {
                                                        isServed -> "SERVED"
                                                        isCovered -> "PLAN COVERED"
                                                        else -> "PAID · SAFEPAY"
                                                    },
                                                    tone = if (isServed) PillTone.NEUTRAL else PillTone.SUCCESS,
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        StudentTab.REQUESTS -> if (!isPending && student != null) {
                            item {
                                StudentRequestsSection(hostel.id, student.uid, room?.id, state, onCreateRequest)
                            }
                        }
                    }
                }
            }
        }
    }

    proofDialogInvoice?.let { inv ->
        val remaining = (inv.totalMinor - inv.paidMinor).coerceAtLeast(0L)
        AlertDialog(
            onDismissRequest = { proofDialogInvoice = null },
            title = { Text("Upload Manual Proof") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Invoice ${inv.period} · Balance ${formatPkrFromMinor(remaining)}", style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(proofRef, { proofRef = it }, label = { Text("Bank / EasyPaisa Ref ID") }, singleLine = true)
                    OutlinedTextField(proofNote, { proofNote = it }, label = { Text("Transfer Note") }, minLines = 2)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (activeUid != null) {
                            onSubmitProof(hostel.id, inv.id, activeUid, remaining, PaymentMethod.EASYPAISA_MANUAL, proofRef, proofNote)
                        }
                        proofDialogInvoice = null
                    },
                ) { Text("Submit") }
            },
            dismissButton = { TextButton(onClick = { proofDialogInvoice = null }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun StudentProfileSection(
    student: com.example.maskan.data.model.StudentProfile?,
    hostel: com.example.maskan.data.model.Hostel,
    state: MaskanState,
    onSubmitVehicle: (String, String, String, VehicleType) -> Unit,
    onRegisterProfile: (String, String, String, String, String, String, String, String, String, String, Boolean) -> Unit,
) {
    var plate by remember { mutableStateOf("") }
    var vType by remember { mutableStateOf(VehicleType.MOTORCYCLE) }

    var name by remember { mutableStateOf("") }
    var cnic by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("+92300") }
    var inst by remember { mutableStateOf("") }
    var gName by remember { mutableStateOf("") }
    var gPhone by remember { mutableStateOf("+92321") }
    var addr by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (student != null) {
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Identity Profile", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                    StatusPill(student.registrationState.wireName, if (student.registrationState == RegistrationState.VERIFIED) PillTone.SUCCESS else PillTone.WARNING)
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    "Name: ${student.displayName}\nCNIC: ${student.cnicMasked}\nPhone: ${student.phone}\nInstitute: ${student.institute ?: "—"}\nGuardian: ${student.guardianName} (${student.guardianPhone})\nAddress: ${student.address}",
                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            val vehicles = state.vehicles.filter { it.hostelId == hostel.id && it.studentUid == student.uid }
            MaskanCard {
                Text("Register Vehicle for Gate Pass", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    VehicleType.entries.forEach { t ->
                        FilterChip(selected = vType == t, onClick = { vType = t }, label = { Text(t.label) })
                    }
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(plate, { plate = it }, label = { Text("License Plate (e.g. LEA-24-1122)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = { onSubmitVehicle(hostel.id, student.uid, plate, vType); plate = "" },
                    shape = RoundedCornerShape(10.dp),
                ) { Text("Submit Plate") }
                if (vehicles.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    vehicles.forEach { v ->
                        Row(modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${v.normalizedPlate} (${v.type.label})", style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono))
                            StatusPill(v.status.name, if (v.status.name == "APPROVED") PillTone.SUCCESS else PillTone.WARNING)
                        }
                    }
                }
            }
        } else {
            MaskanCard {
                Text("Complete Onboarding Form", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(name, { name = it }, label = { Text("Full Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(cnic, { cnic = it }, label = { Text("CNIC (13 digits)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(inst, { inst = it }, label = { Text("Institute / University") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(gName, { gName = it }, label = { Text("Guardian Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(gPhone, { gPhone = it }, label = { Text("Guardian Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(addr, { addr = it }, label = { Text("Home Address") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = { onRegisterProfile(hostel.id, name, phone, cnic, inst, gName, gPhone, "Guardian", addr, "O+", true) },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                ) { Text("Submit Registration") }
            }
        }
    }
}

@Composable
private fun StudentRequestsSection(
    hostelId: String,
    studentUid: String,
    roomId: String?,
    state: MaskanState,
    onCreateRequest: (String, String, String?, RequestType, String, String) -> Unit,
) {
    var reqType by remember { mutableStateOf(RequestType.COMPLAINT) }
    var title by remember { mutableStateOf("") }
    var details by remember { mutableStateOf("") }
    val myReqs = state.requests.filter { it.hostelId == hostelId && it.studentUid == studentUid }
    val ext = MaskanThemeExtras.colors

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        MaskanCard {
            Text("Submit a Request", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            Spacer(Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(RequestType.entries) { type ->
                    FilterChip(
                        selected = reqType == type,
                        onClick = { reqType = type },
                        label = { Text(type.label.substringBefore(" ")) },
                    )
                }
            }
            if (reqType == RequestType.STAFF_COMPLAINT) {
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = ext.danger, modifier = Modifier.size(14.dp))
                    Text("Confidential: visible only to the Hostel Owner.", style = MaterialTheme.typography.bodySmall, color = ext.danger)
                }
            }
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(title, { title = it }, label = { Text("Short Title") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(details, { details = it }, label = { Text("Details") }, minLines = 2, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(10.dp))
            Button(
                onClick = {
                    onCreateRequest(hostelId, studentUid, roomId, reqType, title, details)
                    title = ""; details = ""
                },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(12.dp),
            ) { Text("Send Request") }
        }

        SectionHeader("Your Requests", "${myReqs.size} submitted")
        myReqs.forEach { r ->
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(r.title, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), modifier = Modifier.weight(1f))
                    StatusPill(
                        r.status.label,
                        when (r.status) {
                            com.example.maskan.data.model.RequestStatus.RESOLVED,
                            com.example.maskan.data.model.RequestStatus.APPROVED,
                            com.example.maskan.data.model.RequestStatus.CLOSED -> PillTone.SUCCESS
                            com.example.maskan.data.model.RequestStatus.REJECTED -> PillTone.DANGER
                            else -> PillTone.WARNING
                        },
                    )
                }
                Spacer(Modifier.height(4.dp))
                Text("${r.type.label} · ${r.createdAt}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(r.details, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
