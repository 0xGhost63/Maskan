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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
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
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.AddCircle
import androidx.compose.material.icons.rounded.Analytics
import androidx.compose.material.icons.rounded.Bed
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import com.example.maskan.data.model.BedStatus
import com.example.maskan.data.model.GateDirection
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.model.PaymentState
import com.example.maskan.data.model.RegistrationState
import com.example.maskan.data.model.RequestStatus
import com.example.maskan.data.model.Room
import com.example.maskan.data.model.TenantStatus
import com.example.maskan.data.model.VehicleStatus
import com.example.maskan.domain.computeFinanceSummary
import com.example.maskan.domain.formatPkrFromMinor
import com.example.maskan.ui.components.ArchitecturalBackdrop
import com.example.maskan.ui.components.HostelFloorOverview
import com.example.maskan.ui.components.KpiTile
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.MaskanMark
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.SectionHeader
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.MaskanThemeExtras

enum class OwnerTab(val label: String, val icon: ImageVector) {
    OVERVIEW("Overview", Icons.Rounded.Dashboard),
    ONBOARDING("Onboarding", Icons.Rounded.PersonAdd),
    HOUSING("Housing", Icons.Rounded.Bed),
    BILLING("Billing", Icons.Rounded.Payments),
    REGISTER("Register", Icons.Rounded.AddCircle),
    MESS("Mess", Icons.Rounded.Restaurant),
    REQUESTS("Requests", Icons.Rounded.ReceiptLong),
    FINANCE("Finance", Icons.Rounded.AccountBalanceWallet),
    ANALYTICS("Analytics", Icons.Rounded.Analytics),
}

@Composable
fun OwnerConsoleScreen(
    isDark: Boolean,
    state: MaskanState,
    selectedHostelId: String,
    onSelectHostel: (String) -> Unit,
    onToggleTheme: () -> Unit,
    onResetDemo: () -> Unit,
    onSignOut: () -> Unit,
    onReviewRegistration: (String, RegistrationState, String?) -> Unit,
    onAssignBed: (String, String, String) -> Unit,
    onCheckoutBed: (String, String) -> Unit,
    onReviewVehicle: (String, VehicleStatus) -> Unit,
    onGateEvent: (String, String, GateDirection) -> Unit,
    onGenerateInvoices: (String, String) -> Unit,
    onVerifyPayment: (String) -> Unit,
    onReversePayment: (String) -> Unit,
    onRefundDeposit: (String, String, Long) -> Unit,
    onRegisterStudent: (String, String, String, String, String, String, String, String, String, String, Boolean) -> Unit,
    onRegisterHostel: (String, String, String, String, Int, Int, Long, Long, Long, Long, String, String, String, String) -> Unit,
    onRedeemToken: (String, String) -> Unit,
    onDeleteOrder: (String, String) -> Unit,
    onTransitionRequest: (String, RequestStatus, String?) -> Unit,
    onPublishAnnouncement: (String, String, String) -> Unit,
    onPaySalary: (String, String, String) -> Unit,
    onRecordExpense: (String, String, Long) -> Unit,
) {
    var activeTab by remember { mutableStateOf(OwnerTab.OVERVIEW) }
    var menuOpen by remember { mutableStateOf(false) }
    var hostelMenuOpen by remember { mutableStateOf(false) }
    var selectedRoom by remember { mutableStateOf<Room?>(null) }

    BackHandler(enabled = activeTab != OwnerTab.OVERVIEW) { activeTab = OwnerTab.OVERVIEW }

    val hostel: Hostel = state.hostels.find { it.id == selectedHostelId } ?: state.hostels.first()
    val ext = MaskanThemeExtras.colors

    val hostelBeds = remember(state.beds, hostel.id) { state.beds.filter { it.hostelId == hostel.id } }
    val hostelRooms = remember(state.rooms, hostel.id) { state.rooms.filter { it.hostelId == hostel.id } }
    val hostelRequests = remember(state.requests, hostel.id) { state.requests.filter { it.hostelId == hostel.id } }
    val hostelLedger = remember(state.ledger, hostel.id) { state.ledger.filter { it.hostelId == hostel.id } }
    val summary = remember(hostelLedger) { computeFinanceSummary(hostelLedger) }
    val occupiedBeds = hostelBeds.count { it.status == BedStatus.OCCUPIED }
    val pendingRegs = state.students.count { it.hostelId == hostel.id && it.registrationState == RegistrationState.PENDING }
    val pendingPayments = state.payments.count { it.hostelId == hostel.id && it.state == PaymentState.SUBMITTED }
    val openRequests = hostelRequests.count { it.status != RequestStatus.RESOLVED && it.status != RequestStatus.CLOSED }

    Box(modifier = Modifier.fillMaxSize()) {
        ArchitecturalBackdrop()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing),
        ) {
            // Top Bar
            Surface(
                color = MaterialTheme.colorScheme.background.copy(alpha = 0.85f),
                contentColor = MaterialTheme.colorScheme.onBackground,
                border = BorderStroke(0.5.dp, ext.cardBorder),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(60.dp)
                        .padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                        MaskanMark(modifier = Modifier.size(22.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Maskan Admin", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                            Box {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = hostel.name,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                    )
                                    if (hostel.status == TenantStatus.SUSPENDED) {
                                        Spacer(Modifier.size(6.dp))
                                        StatusPill("SUSPENDED", PillTone.DANGER)
                                    }
                                }
                                DropdownMenu(expanded = hostelMenuOpen, onDismissRequest = { hostelMenuOpen = false }) {
                                    state.hostels.forEach { h ->
                                        DropdownMenuItem(
                                            leadingIcon = { Icon(Icons.Rounded.Business, contentDescription = null) },
                                            text = { Text("${h.name} (${h.city})") },
                                            onClick = {
                                                onSelectHostel(h.id)
                                                hostelMenuOpen = false
                                                selectedRoom = null
                                            },
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { hostelMenuOpen = true }, modifier = Modifier.testTag("owner_switch_hostel_button")) {
                            Icon(Icons.Rounded.SwapHoriz, contentDescription = "Switch hostel", modifier = Modifier.size(20.dp))
                        }
                        IconButton(onClick = onToggleTheme) {
                            Icon(if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode, contentDescription = "Toggle theme", modifier = Modifier.size(20.dp))
                        }
                        Box {
                            IconButton(onClick = { menuOpen = true }, modifier = Modifier.testTag("owner_menu_button")) {
                                Icon(Icons.Rounded.MoreVert, contentDescription = "More actions", modifier = Modifier.size(20.dp))
                            }
                            DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                                DropdownMenuItem(
                                    leadingIcon = { Icon(Icons.Rounded.Refresh, contentDescription = null) },
                                    text = { Text("Reset Demo Data") },
                                    onClick = { menuOpen = false; onResetDemo() },
                                )
                                DropdownMenuItem(
                                    leadingIcon = { Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null) },
                                    text = { Text("Sign Out") },
                                    onClick = { menuOpen = false; onSignOut() },
                                )
                            }
                        }
                    }
                }
            }

            // Tab Strip
            LazyRow(
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(OwnerTab.entries) { tab ->
                    FilterChip(
                        selected = activeTab == tab,
                        onClick = { activeTab = tab },
                        leadingIcon = { Icon(tab.icon, contentDescription = null, modifier = Modifier.size(16.dp)) },
                        label = { Text(tab.label) },
                        modifier = Modifier.testTag("owner_tab_${tab.name.lowercase()}"),
                    )
                }
            }

            // Content
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = 760.dp)
                    .align(Alignment.CenterHorizontally),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 28.dp, top = 4.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                when (activeTab) {
                    OwnerTab.OVERVIEW -> {
                        item {
                            Row(
                                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                KpiTile(
                                    label = "Occupancy",
                                    value = "$occupiedBeds/${hostelBeds.size}",
                                    subtitle = if (hostelBeds.isNotEmpty()) "${(occupiedBeds * 100) / hostelBeds.size}% filled" else "0%",
                                    valueColor = ext.indigo,
                                    icon = Icons.Rounded.Bed,
                                    modifier = Modifier.weight(1f).fillMaxHeight(),
                                )
                                KpiTile(
                                    label = "Open Receivables",
                                    value = formatPkrFromMinor(summary.receivableMinor),
                                    subtitle = "$pendingPayments proofs pending",
                                    valueColor = ext.warning,
                                    icon = Icons.Rounded.Payments,
                                    modifier = Modifier.weight(1f).fillMaxHeight(),
                                )
                            }
                        }
                        item {
                            Row(
                                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                KpiTile(
                                    label = "Held Deposits",
                                    value = formatPkrFromMinor(summary.depositLiabilityMinor),
                                    subtitle = "Liability account",
                                    modifier = Modifier.weight(1f).fillMaxHeight(),
                                )
                                KpiTile(
                                    label = "Accrual Profit",
                                    value = formatPkrFromMinor(summary.accrualProfitMinor),
                                    subtitle = if (summary.isBalanced) "Ledger balanced" else "Check ledger",
                                    valueColor = if (summary.accrualProfitMinor >= 0) ext.success else ext.danger,
                                    modifier = Modifier.weight(1f).fillMaxHeight(),
                                )
                            }
                        }
                        item {
                            MaskanCard {
                                SectionHeader("Interactive 3D Hostel Model", "Drag horizontally to orbit · tap a room chip below")
                                Spacer(Modifier.height(10.dp))
                                HostelFloorOverview(
                                    rooms = hostelRooms,
                                    beds = hostelBeds,
                                    requests = hostelRequests,
                                    selectedRoomId = selectedRoom?.id,
                                    onSelectRoom = { selectedRoom = it },
                                )
                                selectedRoom?.let { rm ->
                                    val rmBeds = hostelBeds.filter { it.roomId == rm.id }
                                    val rmReqs = hostelRequests.filter { it.roomId == rm.id && !it.confidential }
                                    Spacer(Modifier.height(12.dp))
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = MaterialTheme.colorScheme.secondary,
                                        contentColor = MaterialTheme.colorScheme.onSecondary,
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Column(modifier = Modifier.padding(12.dp)) {
                                            Text("Room ${rm.number} (Floor ${rm.floor})", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                            Text("Base rent: ${formatPkrFromMinor(rm.baseRateMinor)} · Beds: ${rmBeds.joinToString { "${it.label} (${it.status.name.lowercase()})" }}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            if (rmReqs.isNotEmpty()) {
                                                Spacer(Modifier.height(4.dp))
                                                Text("Alerts: ${rmReqs.joinToString { it.title }}", style = MaterialTheme.typography.bodySmall, color = ext.warning)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        item {
                            MaskanCard {
                                SectionHeader("Pending Action Queue", "Jump straight to items needing attention")
                                Spacer(Modifier.height(8.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Surface(
                                        onClick = { activeTab = OwnerTab.ONBOARDING },
                                        shape = RoundedCornerShape(12.dp),
                                        color = ext.warningContainer,
                                        contentColor = ext.onWarningContainer,
                                        modifier = Modifier.weight(1f).fillMaxHeight(),
                                    ) {
                                        Column(modifier = Modifier.padding(12.dp)) {
                                            Text("$pendingRegs", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), color = ext.onWarningContainer)
                                            Text("Registrations", style = MaterialTheme.typography.labelMedium, color = ext.onWarningContainer, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                    Surface(
                                        onClick = { activeTab = OwnerTab.BILLING },
                                        shape = RoundedCornerShape(12.dp),
                                        color = ext.indigoContainer,
                                        contentColor = ext.onIndigoContainer,
                                        modifier = Modifier.weight(1f).fillMaxHeight(),
                                    ) {
                                        Column(modifier = Modifier.padding(12.dp)) {
                                            Text("$pendingPayments", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), color = ext.onIndigoContainer)
                                            Text("Proofs", style = MaterialTheme.typography.labelMedium, color = ext.onIndigoContainer, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                    Surface(
                                        onClick = { activeTab = OwnerTab.REQUESTS },
                                        shape = RoundedCornerShape(12.dp),
                                        color = ext.successContainer,
                                        contentColor = ext.onSuccessContainer,
                                        modifier = Modifier.weight(1f).fillMaxHeight(),
                                    ) {
                                        Column(modifier = Modifier.padding(12.dp)) {
                                            Text("$openRequests", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), color = ext.onSuccessContainer)
                                            Text("Requests", style = MaterialTheme.typography.labelMedium, color = ext.onSuccessContainer, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    OwnerTab.ONBOARDING -> item {
                        OwnerOnboardingSection(hostel, state, onReviewRegistration)
                    }
                    OwnerTab.HOUSING -> item {
                        OwnerHousingSection(hostel, state, onAssignBed, onCheckoutBed, onReviewVehicle, onGateEvent)
                    }
                    OwnerTab.BILLING -> item {
                        OwnerBillingSection(hostel, state, onGenerateInvoices, onVerifyPayment, onReversePayment, onRefundDeposit)
                    }
                    OwnerTab.REGISTER -> item {
                        OwnerRegisterSection(hostel, onRegisterStudent, onRegisterHostel)
                    }
                    OwnerTab.MESS -> item {
                        OwnerMessSection(hostel, state, onRedeemToken, onDeleteOrder)
                    }
                    OwnerTab.REQUESTS -> item {
                        OwnerRequestsSection(hostel, state, onTransitionRequest, onPublishAnnouncement)
                    }
                    OwnerTab.FINANCE -> item {
                        OwnerFinanceSection(hostel, state, onPaySalary, onRecordExpense)
                    }
                    OwnerTab.ANALYTICS -> item {
                        OwnerAnalyticsSection(hostel, state, onRecordExpense)
                    }
                }
            }
        }
    }
}
