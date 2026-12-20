package com.example.maskan.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DirectionsCar
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import com.example.maskan.data.model.BedStatus
import com.example.maskan.data.model.GateDirection
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.InvoiceState
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.model.PaymentState
import com.example.maskan.data.model.RegistrationState
import com.example.maskan.data.model.DepositAccount
import com.example.maskan.data.model.VehicleStatus
import com.example.maskan.domain.formatPkrFromMinor
import kotlin.math.roundToLong
import com.example.maskan.ui.components.EmptyStateCard
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.SectionHeader
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras

@Composable
fun OwnerOnboardingSection(
    hostel: Hostel,
    state: MaskanState,
    onReview: (uid: String, next: RegistrationState, reason: String?) -> Unit,
) {
    val students = state.students.filter { it.hostelId == hostel.id }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        SectionHeader("Student Registrations", "${students.count { it.registrationState == RegistrationState.PENDING }} pending review")
        if (students.isEmpty()) {
            EmptyStateCard(Icons.Rounded.Person, "No applications", "Student onboarding applications will appear here.")
            return
        }
        students.forEach { s ->
            val tone = when (s.registrationState) {
                RegistrationState.VERIFIED -> PillTone.SUCCESS
                RegistrationState.PENDING -> PillTone.WARNING
                RegistrationState.NEEDS_CORRECTION -> PillTone.INDIGO
                RegistrationState.REJECTED -> PillTone.DANGER
            }
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(s.displayName, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Text(s.institute ?: s.address, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    StatusPill(s.registrationState.wireName.replace("_", " "), tone)
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "CNIC: ${s.cnicMasked}  ·  Phone: ${s.phone}\nGuardian: ${s.guardianName} (${s.guardianPhone})",
                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (s.registrationState != RegistrationState.VERIFIED) {
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onReview(s.uid, RegistrationState.VERIFIED, "CNIC & guardian verified") },
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Verify") }
                        OutlinedButton(
                            onClick = { onReview(s.uid, RegistrationState.NEEDS_CORRECTION, "Confirm CNIC scan") },
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Needs Fix") }
                        OutlinedButton(
                            onClick = { onReview(s.uid, RegistrationState.REJECTED, "Incomplete details") },
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Reject") }
                    }
                }
            }
        }
    }
}

@Composable
fun OwnerHousingSection(
    hostel: Hostel,
    state: MaskanState,
    onAssignBed: (hostelId: String, studentUid: String, bedId: String) -> Unit,
    onCheckoutBed: (hostelId: String, bedId: String) -> Unit,
    onReviewVehicle: (vehicleId: String, status: VehicleStatus) -> Unit,
    onGateEvent: (hostelId: String, plate: String, direction: GateDirection) -> Unit,
) {
    val beds = state.beds.filter { it.hostelId == hostel.id }
    val verifiedStudents = state.students.filter { it.hostelId == hostel.id && it.registrationState == RegistrationState.VERIFIED }
    val vehicles = state.vehicles.filter { it.hostelId == hostel.id }
    val gateEvents = state.gateEvents.filter { it.hostelId == hostel.id }

    var selectedStudentUid by remember(hostel.id, verifiedStudents) { mutableStateOf(verifiedStudents.firstOrNull()?.uid.orEmpty()) }
    var gatePlate by remember { mutableStateOf("") }
    val ext = MaskanThemeExtras.colors

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SectionHeader("Atomic Bed Assignment", "Select a verified student then tap an open bed")
        if (verifiedStudents.isNotEmpty()) {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(verifiedStudents) { st ->
                    FilterChip(
                        selected = selectedStudentUid == st.uid,
                        onClick = { selectedStudentUid = st.uid },
                        label = { Text(st.displayName.substringBefore(" ")) },
                    )
                }
            }
        }

        beds.forEach { bed ->
            val occupant = state.students.find { it.uid == bed.studentUid }
            val tone = when (bed.status) {
                BedStatus.OCCUPIED -> PillTone.INDIGO
                BedStatus.AVAILABLE -> PillTone.SUCCESS
                BedStatus.RESERVED -> PillTone.WARNING
                BedStatus.UNAVAILABLE -> PillTone.DANGER
            }
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Bed ${bed.label}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold, fontFamily = JetBrainsMono))
                        Text(
                            text = occupant?.displayName ?: bed.reservedUntil?.let { "Reserved until $it" } ?: "Open for assignment",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    StatusPill(bed.status.name, tone)
                }
                Spacer(Modifier.height(8.dp))
                when (bed.status) {
                    BedStatus.OCCUPIED -> {
                        OutlinedButton(
                            onClick = { onCheckoutBed(hostel.id, bed.id) },
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Check out & revoke gate pass") }
                    }
                    BedStatus.AVAILABLE, BedStatus.RESERVED -> {
                        if (selectedStudentUid.isNotBlank()) {
                            Button(
                                onClick = { onAssignBed(hostel.id, selectedStudentUid, bed.id) },
                                shape = RoundedCornerShape(10.dp),
                            ) { Text("Assign to selected student") }
                        }
                    }
                    BedStatus.UNAVAILABLE -> Text("Under maintenance / locked", style = MaterialTheme.typography.labelSmall, color = ext.danger)
                }
            }
        }

        // Gate & Vehicle Approvals
        SectionHeader("Gate Desk & Vehicle Approvals", "Unregistered plates are automatically flagged")
        MaskanCard {
            OutlinedTextField(
                value = gatePlate,
                onValueChange = { gatePlate = it },
                label = { Text("Scan / Enter Plate (e.g. LEA224910)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        if (gatePlate.isNotBlank()) {
                            onGateEvent(hostel.id, gatePlate, GateDirection.IN)
                            gatePlate = ""
                        }
                    },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp),
                ) { Text("Log IN") }
                OutlinedButton(
                    onClick = {
                        if (gatePlate.isNotBlank()) {
                            onGateEvent(hostel.id, gatePlate, GateDirection.OUT)
                            gatePlate = ""
                        }
                    },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp),
                ) { Text("Log OUT") }
            }
        }

        if (vehicles.isEmpty()) {
            EmptyStateCard(Icons.Rounded.DirectionsCar, "No vehicles", "Approved resident plates appear here.")
        } else {
            vehicles.forEach { v ->
                val ownerName = state.students.find { it.uid == v.studentUid }?.displayName ?: v.studentUid
                MaskanCard {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column {
                            Text(v.normalizedPlate, style = MaterialTheme.typography.titleSmall.copy(fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold))
                            Text("$ownerName · ${v.type.label}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        StatusPill(
                            v.status.name,
                            when (v.status) {
                                VehicleStatus.APPROVED -> PillTone.SUCCESS
                                VehicleStatus.PENDING -> PillTone.WARNING
                                else -> PillTone.DANGER
                            },
                        )
                    }
                    if (v.status == VehicleStatus.PENDING) {
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onReviewVehicle(v.id, VehicleStatus.APPROVED) }, shape = RoundedCornerShape(10.dp)) { Text("Approve") }
                            OutlinedButton(onClick = { onReviewVehicle(v.id, VehicleStatus.REJECTED) }, shape = RoundedCornerShape(10.dp)) { Text("Reject") }
                        }
                    }
                }
            }
        }

        if (gateEvents.isNotEmpty()) {
            MaskanCard {
                Text("Recent Gate Events", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Spacer(Modifier.height(6.dp))
                gateEvents.take(5).forEach { ev ->
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("${ev.plate} · ${ev.direction.label}", style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono, fontWeight = FontWeight.SemiBold))
                            Text("${ev.observedAt} · ${ev.staffName}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        StatusPill(if (ev.flaggedUnknown) "UNKNOWN" else "CLEARED", if (ev.flaggedUnknown) PillTone.DANGER else PillTone.SUCCESS)
                    }
                }
            }
        }
    }
}

@Composable
fun OwnerBillingSection(
    hostel: Hostel,
    state: MaskanState,
    onGenerateInvoices: (hostelId: String, period: String) -> Unit,
    onVerifyPayment: (paymentId: String) -> Unit,
    onReversePayment: (paymentId: String) -> Unit,
    onRefundDeposit: (hostelId: String, studentUid: String, amountMinor: Long) -> Unit,
) {
    val invoices = state.invoices.filter { it.hostelId == hostel.id }
    val payments = state.payments.filter { it.hostelId == hostel.id }
    val deposits = state.deposits.filter { it.hostelId == hostel.id }
    var periodInput by remember { mutableStateOf("2027-01") }
    var refundTarget by remember { mutableStateOf<DepositAccount?>(null) }
    var refundPkrInput by remember { mutableStateOf("") }
    var refundError by remember { mutableStateOf<String?>(null) }
    val ext = MaskanThemeExtras.colors

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        MaskanCard {
            Text("Deterministic Monthly Billing", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            Text("Idempotent per student-period so reruns never duplicate invoices.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = periodInput,
                    onValueChange = { periodInput = it },
                    label = { Text("Period (YYYY-MM)") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                Button(
                    onClick = { onGenerateInvoices(hostel.id, periodInput.trim()) },
                    modifier = Modifier.height(52.dp),
                    shape = RoundedCornerShape(12.dp),
                ) { Text("Generate") }
            }
        }

        SectionHeader("Payment Queue & Receipts", "${payments.count { it.state == PaymentState.SUBMITTED }} awaiting verification")
        payments.forEach { p ->
            val stName = state.students.find { it.uid == p.studentUid }?.displayName ?: p.studentUid
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("$stName · ${formatPkrFromMinor(p.amountMinor)}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Text("${p.method.label} · ${p.referenceKey}", style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    StatusPill(
                        p.state.name,
                        when (p.state) {
                            PaymentState.VERIFIED -> PillTone.SUCCESS
                            PaymentState.SUBMITTED -> PillTone.WARNING
                            else -> PillTone.DANGER
                        },
                    )
                }
                Spacer(Modifier.height(4.dp))
                Text(p.proofNote, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (!p.receiptSerial.isNullOrBlank()) {
                    Text("Receipt: ${p.receiptSerial}", style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono), color = ext.success)
                }
                Spacer(Modifier.height(8.dp))
                when (p.state) {
                    PaymentState.SUBMITTED -> Button(onClick = { onVerifyPayment(p.id) }, shape = RoundedCornerShape(10.dp)) { Text("Verify & Issue Receipt") }
                    PaymentState.VERIFIED -> OutlinedButton(
                        onClick = { onReversePayment(p.id) },
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = ext.danger),
                    ) { Text("Reverse Payment") }
                    else -> {}
                }
            }
        }

        SectionHeader("Invoices", "${invoices.size} total")
        invoices.forEach { inv ->
            val stName = state.students.find { it.uid == inv.studentUid }?.displayName ?: inv.studentUid
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text("$stName · ${inv.period}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Text("Paid ${formatPkrFromMinor(inv.paidMinor)} / ${formatPkrFromMinor(inv.totalMinor)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    StatusPill(
                        inv.state.name,
                        when (inv.state) {
                            InvoiceState.PAID -> PillTone.SUCCESS
                            InvoiceState.PARTIAL -> PillTone.WARNING
                            InvoiceState.OPEN -> PillTone.INDIGO
                            InvoiceState.VOID -> PillTone.NEUTRAL
                        },
                    )
                }
            }
        }

        SectionHeader("Security Deposit Liability", "Held separately from rent revenue")
        deposits.forEach { dep ->
            val stName = state.students.find { it.uid == dep.studentUid }?.displayName ?: dep.studentUid
            MaskanCard {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text(stName, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Text("Held: ${formatPkrFromMinor(dep.heldMinor)} · Refunded: ${formatPkrFromMinor(dep.refundedMinor)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (dep.heldMinor > 0L) {
                        OutlinedButton(
                            onClick = {
                                refundTarget = dep
                                refundPkrInput = (dep.heldMinor / 100L).toString()
                                refundError = null
                            },
                            shape = RoundedCornerShape(10.dp),
                        ) { Text("Refund") }
                    }
                }
            }
        }
    }

    refundTarget?.let { dep ->
        val stName = state.students.find { it.uid == dep.studentUid }?.displayName ?: dep.studentUid
        val maxPkr = dep.heldMinor / 100L
        AlertDialog(
            onDismissRequest = { refundTarget = null },
            title = { Text("Refund Security Deposit") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "$stName · Held: ${formatPkrFromMinor(dep.heldMinor)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("25%" to (maxPkr / 4L).coerceAtLeast(1L), "50%" to (maxPkr / 2L).coerceAtLeast(1L), "Full" to maxPkr).forEach { (label, valPkr) ->
                            FilterChip(
                                selected = refundPkrInput == valPkr.toString(),
                                onClick = {
                                    refundPkrInput = valPkr.toString()
                                    refundError = null
                                },
                                label = { Text(label) },
                            )
                        }
                    }
                    OutlinedTextField(
                        value = refundPkrInput,
                        onValueChange = {
                            refundPkrInput = it
                            refundError = null
                        },
                        label = { Text("Refund Amount (PKR)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        isError = refundError != null,
                        supportingText = refundError?.let { err -> { Text(err) } },
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val pkr = refundPkrInput.trim().toDoubleOrNull()
                        val minor = pkr?.let { (it * 100.0).roundToLong() } ?: 0L
                        when {
                            minor <= 0L -> refundError = "Enter an amount greater than 0."
                            minor > dep.heldMinor -> refundError = "Cannot exceed ${formatPkrFromMinor(dep.heldMinor)}."
                            else -> {
                                onRefundDeposit(hostel.id, dep.studentUid, minor)
                                refundTarget = null
                            }
                        }
                    },
                ) { Text("Confirm Refund") }
            },
            dismissButton = {
                TextButton(onClick = { refundTarget = null }) { Text("Cancel") }
            },
        )
    }
}

@Composable
fun OwnerRegisterSection(
    hostel: Hostel,
    onRegisterStudent: (
        hostelId: String,
        displayName: String,
        phone: String,
        cnic: String,
        institute: String,
        guardianName: String,
        guardianPhone: String,
        guardianOccupation: String,
        address: String,
        bloodGroup: String,
        directoryOptIn: Boolean,
    ) -> Unit,
    onRegisterHostel: (
        hostelName: String,
        city: String,
        address: String,
        category: String,
        floorsCount: Int,
        roomsPerFloor: Int,
        monthlyRentPkr: Long,
        depositPkr: Long,
        monthlyMessPkr: Long,
        dailyMessPkr: Long,
        curfewTime: String,
        adminName: String,
        adminEmail: String,
        adminPhone: String,
    ) -> Unit,
) {
    var mode by remember { mutableStateOf("student") }
    var sName by remember { mutableStateOf("") }
    var sPhone by remember { mutableStateOf("+92300") }
    var sCnic by remember { mutableStateOf("") }
    var sInst by remember { mutableStateOf("") }
    var gName by remember { mutableStateOf("") }
    var gPhone by remember { mutableStateOf("+92321") }
    var sAddr by remember { mutableStateOf("") }

    var hName by remember { mutableStateOf("") }
    var hCity by remember { mutableStateOf("") }
    var hAddr by remember { mutableStateOf("") }
    var hFloors by remember { mutableStateOf("2") }
    var hPerFloor by remember { mutableStateOf("3") }
    var hRent by remember { mutableStateOf("14000") }
    var hAdminName by remember { mutableStateOf("") }
    var hAdminEmail by remember { mutableStateOf("") }
    var hAdminPhone by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = mode == "student", onClick = { mode = "student" }, label = { Text("Enroll Student") })
            FilterChip(selected = mode == "hostel", onClick = { mode = "hostel" }, label = { Text("Register New Hostel") })
        }

        if (mode == "student") {
            MaskanCard {
                Text("Enroll Student at ${hostel.name}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(sName, { sName = it }, label = { Text("Full Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(sCnic, { sCnic = it }, label = { Text("CNIC (13 digits)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(sPhone, { sPhone = it }, label = { Text("Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(sInst, { sInst = it }, label = { Text("University / Institute") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(gName, { gName = it }, label = { Text("Guardian Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(gPhone, { gPhone = it }, label = { Text("Guardian Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(sAddr, { sAddr = it }, label = { Text("Home City / Address") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = {
                        onRegisterStudent(hostel.id, sName, sPhone, sCnic, sInst, gName, gPhone, "Not specified", sAddr, "O+", true)
                        sName = ""; sCnic = ""; sInst = ""; gName = ""; sAddr = ""
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                ) { Text("Submit Student Application") }
            }
        } else {
            MaskanCard {
                Text("Register New Hostel Tenant", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Text("Auto-generates rooms & twin beds from floors and layout.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(hName, { hName = it }, label = { Text("Hostel Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(hCity, { hCity = it }, label = { Text("City / Area") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(hAddr, { hAddr = it }, label = { Text("Street Address") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(hFloors, { hFloors = it }, label = { Text("Floors") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(hPerFloor, { hPerFloor = it }, label = { Text("Rooms/Floor") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(hRent, { hRent = it }, label = { Text("Rent PKR") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(hAdminName, { hAdminName = it }, label = { Text("Admin Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(hAdminEmail, { hAdminEmail = it }, label = { Text("Admin Email") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(hAdminPhone, { hAdminPhone = it }, label = { Text("Admin Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = {
                        onRegisterHostel(
                            hName, hCity, hAddr, "boys",
                            hFloors.toIntOrNull() ?: 2,
                            hPerFloor.toIntOrNull() ?: 3,
                            hRent.toLongOrNull() ?: 14000L,
                            5000L, 7500L, 350L, "23:00",
                            hAdminName, hAdminEmail, hAdminPhone,
                        )
                        hName = ""; hCity = ""; hAddr = ""; hAdminName = ""; hAdminEmail = ""; hAdminPhone = ""
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                ) { Text("Provision Hostel Workspace") }
            }
        }
    }
}
