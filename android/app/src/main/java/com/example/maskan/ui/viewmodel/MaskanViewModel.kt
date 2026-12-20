package com.example.maskan.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.example.maskan.data.AuthOutcome
import com.example.maskan.data.BUILT_IN_DEMO_ACCOUNTS
import com.example.maskan.data.MaskanRepository
import com.example.maskan.data.isValidEmail
import com.example.maskan.data.model.Announcement
import com.example.maskan.data.model.Bed
import com.example.maskan.data.model.BedStatus
import com.example.maskan.data.model.Building
import com.example.maskan.data.model.CommandResult
import com.example.maskan.data.model.DemoAccount
import com.example.maskan.data.model.GateDirection
import com.example.maskan.data.model.GateEvent
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.HostelRequest
import com.example.maskan.data.model.Invoice
import com.example.maskan.data.model.InvoiceLine
import com.example.maskan.data.model.InvoiceState
import com.example.maskan.data.model.LedgerEntry
import com.example.maskan.data.model.LedgerPosting
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.model.MealOrder
import com.example.maskan.data.model.MealOrderState
import com.example.maskan.data.model.MealSlot
import com.example.maskan.data.model.MessSubscription
import com.example.maskan.data.model.Payment
import com.example.maskan.data.model.PaymentMethod
import com.example.maskan.data.model.PaymentState
import com.example.maskan.data.model.PlatformAuditEvent
import com.example.maskan.data.model.PortalRole
import com.example.maskan.data.model.RegistrationState
import com.example.maskan.data.model.RequestStatus
import com.example.maskan.data.model.RequestType
import com.example.maskan.data.model.Room
import com.example.maskan.data.model.SafepayChannel
import com.example.maskan.data.model.SafepayCheckoutTarget
import com.example.maskan.data.model.SafetyCheckIn
import com.example.maskan.data.model.StudentProfile
import com.example.maskan.data.model.TenantStatus
import com.example.maskan.data.model.Vehicle
import com.example.maskan.data.model.VehicleStatus
import com.example.maskan.data.model.VehicleType
import com.example.maskan.data.normalizeEmail
import com.example.maskan.domain.isValidCnicFormat
import com.example.maskan.domain.maskCnic
import com.example.maskan.domain.normalizePlate
import com.example.maskan.domain.nowIsoTimestamp
import com.example.maskan.domain.todayIsoDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.util.Calendar
import java.util.Locale

sealed interface AppRoute {
    data object Landing : AppRoute
    data class Auth(val isSignUp: Boolean = false, val role: PortalRole = PortalRole.STUDENT) : AppRoute
    data class Console(val role: PortalRole) : AppRoute
    data class SafepayCheckout(val target: SafepayCheckoutTarget, val returnRole: PortalRole) : AppRoute
}

data class MaskanUiState(
    val maskanState: MaskanState,
    val route: AppRoute,
    val session: DemoAccount?,
    val selectedHostelId: String,
    val isDark: Boolean,
    val toast: CommandResult? = null,
)

class MaskanViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = MaskanRepository(application.applicationContext)

    private val _uiState = MutableStateFlow(
        run {
            val loadedState = repo.loadState()
            val savedSession = repo.loadSession()
            val defaultHostel = savedSession?.hostelId ?: loadedState.hostels.firstOrNull()?.id.orEmpty()
            MaskanUiState(
                maskanState = loadedState,
                route = if (savedSession != null) AppRoute.Console(savedSession.role) else AppRoute.Landing,
                session = savedSession,
                selectedHostelId = defaultHostel,
                isDark = repo.loadDarkTheme(false),
            )
        },
    )
    val uiState: StateFlow<MaskanUiState> = _uiState.asStateFlow()

    private fun updateState(transform: (MaskanState) -> MaskanState) {
        _uiState.update { current ->
            val next = transform(current.maskanState)
            repo.saveState(next)
            current.copy(maskanState = next)
        }
    }

    fun notify(result: CommandResult) {
        _uiState.update { it.copy(toast = result) }
    }

    fun clearToast() {
        _uiState.update { it.copy(toast = null) }
    }

    fun toggleTheme() {
        _uiState.update {
            val next = !it.isDark
            repo.saveDarkTheme(next)
            it.copy(isDark = next)
        }
    }

    fun navigate(route: AppRoute) {
        _uiState.update { it.copy(route = route) }
    }

    fun navigateBack() {
        _uiState.update { current ->
            val back = when (val r = current.route) {
                is AppRoute.SafepayCheckout -> AppRoute.Console(r.returnRole)
                is AppRoute.Auth -> AppRoute.Landing
                is AppRoute.Console -> AppRoute.Landing
                is AppRoute.Landing -> AppRoute.Landing
            }
            current.copy(route = back)
        }
    }

    fun selectHostel(hostelId: String) {
        _uiState.update { it.copy(selectedHostelId = hostelId) }
    }

    fun resetDemo() {
        val fresh = repo.resetState()
        _uiState.update {
            it.copy(
                maskanState = fresh,
                selectedHostelId = fresh.hostels.firstOrNull()?.id.orEmpty(),
                toast = CommandResult(true, "Demo workspace reset to initial seed data."),
            )
        }
    }

    // --- Auth ---
    private fun findAccount(email: String): DemoAccount? {
        val key = normalizeEmail(email)
        return (BUILT_IN_DEMO_ACCOUNTS + repo.loadCustomAccounts()).find { normalizeEmail(it.email) == key }
    }

    fun login(email: String, password: String, role: PortalRole): AuthOutcome {
        val account = findAccount(email)
            ?: return AuthOutcome.Error("Incorrect email or password.")
        if (account.password != password) {
            return AuthOutcome.Error("Incorrect email or password.")
        }
        if (account.role != role) {
            return AuthOutcome.Error("This account belongs to the ${account.role.label} portal. Switch the role above to sign in.")
        }
        authenticate(account)
        return AuthOutcome.Success(account)
    }

    fun signUp(name: String, email: String, password: String, role: PortalRole, hostelId: String): AuthOutcome {
        val cleanEmail = normalizeEmail(email)
        if (name.trim().isEmpty()) return AuthOutcome.Error("Please enter your full name.")
        if (!isValidEmail(cleanEmail)) return AuthOutcome.Error("Please enter a valid email address.")
        if (password.length < 6) return AuthOutcome.Error("Password must be at least 6 characters.")
        if (findAccount(cleanEmail) != null) return AuthOutcome.Error("An account with this email already exists. Log in instead.")
        val account = DemoAccount(
            email = cleanEmail,
            password = password,
            role = role,
            displayName = name.trim(),
            hostelId = if (role == PortalRole.DEVELOPER) null else hostelId,
            studentUid = if (role == PortalRole.STUDENT) null else null,
        )
        repo.saveCustomAccounts(repo.loadCustomAccounts() + account)
        authenticate(account)
        return AuthOutcome.Success(account)
    }

    fun authenticate(account: DemoAccount) {
        repo.saveSession(account)
        _uiState.update { current ->
            val targetHostel = account.hostelId ?: current.selectedHostelId.ifBlank { current.maskanState.hostels.firstOrNull()?.id.orEmpty() }
            current.copy(
                session = account,
                selectedHostelId = targetHostel,
                route = AppRoute.Console(account.role),
                toast = CommandResult(true, "Signed in as ${account.displayName} (${account.role.label})."),
            )
        }
    }

    fun enterDemoRole(role: PortalRole) {
        val demo = BUILT_IN_DEMO_ACCOUNTS.first { it.role == role }
        authenticate(demo)
    }

    fun signOut() {
        repo.saveSession(null)
        _uiState.update {
            it.copy(
                session = null,
                route = AppRoute.Landing,
                toast = CommandResult(true, "Signed out."),
            )
        }
    }

    // --- Registration & Hostel Onboarding ---
    fun registerStudent(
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
        linkToSession: Boolean = false,
    ): CommandResult {
        if (!isValidCnicFormat(cnic)) {
            return CommandResult(false, "CNIC must contain exactly 13 digits (format check).").also(::notify)
        }
        if (displayName.isBlank() || phone.isBlank() || guardianName.isBlank() || address.isBlank()) {
            return CommandResult(false, "Please complete all required student and guardian fields.").also(::notify)
        }
        val uid = "stu_${System.currentTimeMillis().toString(36)}"
        val profile = StudentProfile(
            uid = uid,
            hostelId = hostelId,
            displayName = displayName.trim(),
            email = _uiState.value.session?.email,
            phone = phone.trim(),
            cnicMasked = maskCnic(cnic),
            cnicValidFormat = true,
            institute = institute.trim().ifBlank { null },
            guardianName = guardianName.trim(),
            guardianRelation = "Guardian",
            guardianPhone = guardianPhone.trim(),
            guardianOccupation = guardianOccupation.trim().ifBlank { "Not specified" },
            address = address.trim(),
            bloodGroup = bloodGroup.trim().ifBlank { null },
            registrationState = RegistrationState.PENDING,
            directoryOptIn = directoryOptIn,
            submittedAt = todayIsoDate(),
        )
        updateState { prev -> prev.copy(students = prev.students + profile) }
        if (linkToSession) {
            _uiState.update { current ->
                val updatedSession = current.session?.copy(studentUid = uid, hostelId = hostelId)
                if (updatedSession != null) {
                    repo.saveSession(updatedSession)
                    val customs = repo.loadCustomAccounts().map {
                        if (normalizeEmail(it.email) == normalizeEmail(updatedSession.email)) it.copy(studentUid = uid, hostelId = hostelId) else it
                    }
                    repo.saveCustomAccounts(customs)
                }
                current.copy(session = updatedSession)
            }
        }
        return CommandResult(true, "Student registration submitted (pending owner verification).").also(::notify)
    }

    fun registerHostel(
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
    ): CommandResult {
        if (hostelName.trim().length < 2 || city.trim().length < 2 || address.trim().length < 4) {
            return CommandResult(false, "Hostel name, city, and full address are required.").also(::notify)
        }
        if (adminName.isBlank() || !adminEmail.contains("@") || adminPhone.trim().length < 7) {
            return CommandResult(false, "Enter valid admin name, email, and contact phone.").also(::notify)
        }
        val floors = floorsCount.coerceIn(1, 6)
        val perFloor = roomsPerFloor.coerceIn(1, 8)
        val ts = System.currentTimeMillis().toString(36)
        val hid = "hst_$ts"
        val bldId = "bld_$ts"
        val rentMinor = monthlyRentPkr.coerceAtLeast(1000L) * 100L
        val depMinor = depositPkr.coerceAtLeast(0L) * 100L
        val monthlyMessMinor = monthlyMessPkr.coerceAtLeast(500L) * 100L
        val dailyMessMinor = dailyMessPkr.coerceAtLeast(100L) * 100L

        val newRooms = mutableListOf<Room>()
        val newBeds = mutableListOf<Bed>()
        for (f in 1..floors) {
            for (n in 1..perFloor) {
                val rmNum = "${f * 100 + n}"
                val rmId = "rm_${hid}_$rmNum"
                newRooms.add(Room(rmId, hid, bldId, rmNum, f, rentMinor))
                newBeds.add(Bed("bed_${rmId}_a", hid, rmId, "$rmNum-A", BedStatus.AVAILABLE))
                newBeds.add(Bed("bed_${rmId}_b", hid, rmId, "$rmNum-B", BedStatus.AVAILABLE))
            }
        }
        val hostel = Hostel(
            id = hid,
            name = hostelName.trim(),
            city = city.trim(),
            address = address.trim(),
            category = category,
            floorsCount = floors,
            totalRoomsCapacity = newRooms.size,
            curfewTime = curfewTime.ifBlank { "23:00" },
            facilities = listOf("Wi-Fi", "Generator Backup", "Mess Hall"),
            adminName = adminName.trim(),
            adminEmail = adminEmail.trim(),
            adminPhone = adminPhone.trim(),
            status = TenantStatus.ACTIVE,
            monthlyRentMinor = rentMinor,
            dailyMessRateMinor = dailyMessMinor,
            monthlyMessRateMinor = monthlyMessMinor,
            defaultDepositMinor = depMinor,
        )
        updateState { prev ->
            prev.copy(
                hostels = listOf(hostel) + prev.hostels,
                buildings = prev.buildings + Building(bldId, hid, "Main Wing", floors),
                rooms = prev.rooms + newRooms,
                beds = prev.beds + newBeds,
            )
        }
        selectHostel(hid)
        return CommandResult(true, "Registered \"${hostel.name}\" (${newRooms.size} rooms, ${newBeds.size} beds).").also(::notify)
    }

    fun reviewRegistration(uid: String, nextState: RegistrationState, reason: String? = null) {
        updateState { prev ->
            prev.copy(
                students = prev.students.map { s ->
                    if (s.uid == uid) s.copy(registrationState = nextState, decisionReason = reason) else s
                },
            )
        }
        notify(CommandResult(true, "Application updated to ${nextState.wireName}."))
    }

    // --- Housing & Gate ---
    fun assignBed(hostelId: String, studentUid: String, bedId: String): CommandResult {
        val state = _uiState.value.maskanState
        val hostel = state.hostels.find { it.id == hostelId }
            ?: return CommandResult(false, "Hostel not found.").also(::notify)
        if (hostel.status != TenantStatus.ACTIVE) {
            return CommandResult(false, "Tenant is suspended or inactive.").also(::notify)
        }
        val student = state.students.find { it.uid == studentUid && it.hostelId == hostelId }
        if (student == null || student.registrationState != RegistrationState.VERIFIED) {
            return CommandResult(false, "Only verified students in this hostel can be assigned a bed.").also(::notify)
        }
        val targetBed = state.beds.find { it.id == bedId && it.hostelId == hostelId }
        if (targetBed == null || (targetBed.status != BedStatus.AVAILABLE && targetBed.status != BedStatus.RESERVED)) {
            return CommandResult(false, "Bed is already occupied or unavailable (atomic lock rejected).").also(::notify)
        }
        updateState { prev ->
            prev.copy(
                beds = prev.beds.map { b ->
                    when {
                        b.hostelId == hostelId && b.studentUid == studentUid && b.id != bedId ->
                            b.copy(status = BedStatus.AVAILABLE, studentUid = null)
                        b.id == bedId ->
                            b.copy(status = BedStatus.OCCUPIED, studentUid = studentUid, reservedUntil = null)
                        else -> b
                    }
                },
            )
        }
        return CommandResult(true, "Assigned ${student.displayName} to bed ${targetBed.label}.").also(::notify)
    }

    fun checkoutBed(hostelId: String, bedId: String) {
        updateState { prev ->
            val departingUid = prev.beds.find { it.id == bedId && it.hostelId == hostelId }?.studentUid
            prev.copy(
                beds = prev.beds.map { b ->
                    if (b.id == bedId && b.hostelId == hostelId) b.copy(status = BedStatus.AVAILABLE, studentUid = null) else b
                },
                vehicles = if (departingUid != null) {
                    prev.vehicles.map { v ->
                        if (v.hostelId == hostelId && v.studentUid == departingUid) v.copy(status = VehicleStatus.REVOKED) else v
                    }
                } else prev.vehicles,
            )
        }
        notify(CommandResult(true, "Student checked out; bed freed and vehicle gate access revoked."))
    }

    fun submitVehicle(hostelId: String, studentUid: String, rawPlate: String, type: VehicleType): CommandResult {
        val plate = normalizePlate(rawPlate)
        if (plate.length < 3) return CommandResult(false, "Enter a valid vehicle plate number.").also(::notify)
        val duplicate = _uiState.value.maskanState.vehicles.any {
            it.hostelId == hostelId && it.normalizedPlate == plate && it.status != VehicleStatus.REJECTED && it.status != VehicleStatus.REVOKED
        }
        if (duplicate) return CommandResult(false, "Duplicate active plate $plate detected in this hostel.").also(::notify)
        updateState { prev ->
            prev.copy(
                vehicles = prev.vehicles + Vehicle(
                    id = "veh_${System.currentTimeMillis().toString(36)}",
                    hostelId = hostelId,
                    studentUid = studentUid,
                    normalizedPlate = plate,
                    type = type,
                    status = VehicleStatus.PENDING,
                ),
            )
        }
        return CommandResult(true, "Vehicle $plate submitted for approval.").also(::notify)
    }

    fun reviewVehicle(vehicleId: String, status: VehicleStatus) {
        updateState { prev ->
            prev.copy(vehicles = prev.vehicles.map { if (it.id == vehicleId) it.copy(status = status) else it })
        }
        notify(CommandResult(true, "Vehicle marked ${status.name.lowercase()}."))
    }

    fun recordGateEvent(hostelId: String, rawPlate: String, direction: GateDirection): CommandResult {
        val plate = normalizePlate(rawPlate)
        if (plate.isEmpty()) return CommandResult(false, "Plate required for gate log.").also(::notify)
        val match = _uiState.value.maskanState.vehicles.find {
            it.hostelId == hostelId && it.normalizedPlate == plate && it.status == VehicleStatus.APPROVED
        }
        updateState { prev ->
            prev.copy(
                gateEvents = listOf(
                    GateEvent(
                        id = "gate_${System.currentTimeMillis().toString(36)}",
                        hostelId = hostelId,
                        vehicleId = match?.id,
                        plate = plate,
                        direction = direction,
                        flaggedUnknown = match == null,
                        observedAt = nowIsoTimestamp(),
                        staffName = "Gate Desk",
                    ),
                ) + prev.gateEvents,
            )
        }
        val msg = if (match == null) "Warning: Unregistered plate $plate flagged at gate." else "Gate ${direction.label} recorded for $plate."
        return CommandResult(true, msg).also(::notify)
    }

    // --- Billing, Payments, Deposits ---
    fun submitPaymentProof(
        hostelId: String,
        invoiceId: String,
        studentUid: String,
        amountMinor: Long,
        method: PaymentMethod,
        referenceKey: String,
        proofNote: String,
    ): CommandResult {
        if (amountMinor <= 0L) return CommandResult(false, "Payment amount must be positive.").also(::notify)
        val ref = referenceKey.trim().uppercase(Locale.US)
        if (ref.isEmpty()) return CommandResult(false, "Reference key is required.").also(::notify)
        val dup = _uiState.value.maskanState.payments.any {
            it.hostelId == hostelId && it.referenceKey.uppercase(Locale.US) == ref
        }
        if (dup) return CommandResult(false, "Duplicate payment reference key rejected (idempotency lock).").also(::notify)
        updateState { prev ->
            prev.copy(
                payments = listOf(
                    Payment(
                        id = "pay_${System.currentTimeMillis().toString(36)}",
                        hostelId = hostelId,
                        invoiceId = invoiceId,
                        studentUid = studentUid,
                        method = method,
                        amountMinor = amountMinor,
                        referenceKey = ref,
                        proofNote = proofNote.trim().ifBlank { "Transfer proof uploaded" },
                        state = PaymentState.SUBMITTED,
                        createdAt = todayIsoDate(),
                    ),
                ) + prev.payments,
            )
        }
        return CommandResult(true, "Payment proof submitted (under review; invoice stays open until verified).").also(::notify)
    }

    fun verifyPayment(paymentId: String): CommandResult {
        val state = _uiState.value.maskanState
        val payment = state.payments.find { it.id == paymentId }
        if (payment == null || payment.state != PaymentState.SUBMITTED) {
            return CommandResult(false, "Payment already processed or invalid state.").also(::notify)
        }
        val invoice = state.invoices.find { it.id == payment.invoiceId }
            ?: return CommandResult(false, "Target invoice not found.").also(::notify)
        val remaining = invoice.totalMinor - invoice.paidMinor
        if (payment.amountMinor > remaining) {
            return CommandResult(false, "Overpayment rejected: amount exceeds invoice balance.").also(::notify)
        }
        val newPaid = invoice.paidMinor + payment.amountMinor
        val newInvState = if (newPaid >= invoice.totalMinor) InvoiceState.PAID else InvoiceState.PARTIAL
        val year = Calendar.getInstance().get(Calendar.YEAR)
        val serial = "MSK-$year-${(state.payments.size + 42).toString().padStart(4, '0')}"
        val entry = LedgerEntry(
            id = "led_${System.currentTimeMillis().toString(36)}",
            hostelId = payment.hostelId,
            sourceType = "payment",
            sourceId = payment.id,
            description = "Verified ${payment.method.label} ($serial)",
            effectiveAt = todayIsoDate(),
            postings = listOf(
                LedgerPosting("Cash", payment.amountMinor, 0L),
                LedgerPosting("Accounts Receivable", 0L, payment.amountMinor),
            ),
        )
        updateState { prev ->
            prev.copy(
                payments = prev.payments.map {
                    if (it.id == paymentId) it.copy(state = PaymentState.VERIFIED, verifiedAt = todayIsoDate(), receiptSerial = serial) else it
                },
                invoices = prev.invoices.map {
                    if (it.id == invoice.id) it.copy(paidMinor = newPaid, state = newInvState) else it
                },
                ledger = listOf(entry) + prev.ledger,
            )
        }
        return CommandResult(true, "Payment verified. Receipt $serial issued and balanced ledger posted.").also(::notify)
    }

    fun reversePayment(paymentId: String): CommandResult {
        val state = _uiState.value.maskanState
        val payment = state.payments.find { it.id == paymentId }
        if (payment == null || payment.state != PaymentState.VERIFIED) {
            return CommandResult(false, "Only verified payments can be reversed.").also(::notify)
        }
        val invoice = state.invoices.find { it.id == payment.invoiceId }
            ?: return CommandResult(false, "Invoice not found.").also(::notify)
        val newPaid = (invoice.paidMinor - payment.amountMinor).coerceAtLeast(0L)
        val newInvState = if (newPaid == 0L) InvoiceState.OPEN else InvoiceState.PARTIAL
        val revEntry = LedgerEntry(
            id = "led_rev_${System.currentTimeMillis().toString(36)}",
            hostelId = payment.hostelId,
            sourceType = "reversal",
            sourceId = payment.id,
            description = "Reversal of receipt ${payment.receiptSerial ?: payment.id}",
            effectiveAt = todayIsoDate(),
            postings = listOf(
                LedgerPosting("Accounts Receivable", payment.amountMinor, 0L),
                LedgerPosting("Cash", 0L, payment.amountMinor),
            ),
            reversalOf = payment.id,
        )
        updateState { prev ->
            prev.copy(
                payments = prev.payments.map { if (it.id == paymentId) it.copy(state = PaymentState.REVERSED) else it },
                invoices = prev.invoices.map { if (it.id == invoice.id) it.copy(paidMinor = newPaid, state = newInvState) else it },
                ledger = listOf(revEntry) + prev.ledger,
            )
        }
        return CommandResult(true, "Payment reversed with compensating ledger entry; invoice balance reopened.").also(::notify)
    }

    fun generateMonthlyInvoices(hostelId: String, period: String): CommandResult {
        val state = _uiState.value.maskanState
        val hostel = state.hostels.find { it.id == hostelId }
        if (hostel == null || hostel.status != TenantStatus.ACTIVE) {
            return CommandResult(false, "Hostel is suspended or inactive.").also(::notify)
        }
        var created = 0
        val nextInvoices = state.invoices.toMutableList()
        val nextLedger = state.ledger.toMutableList()
        val occupiedBeds = state.beds.filter { it.hostelId == hostelId && it.status == BedStatus.OCCUPIED && it.studentUid != null }
        for (bed in occupiedBeds) {
            val uid = bed.studentUid ?: continue
            val invId = "rent_${uid}_$period"
            if (nextInvoices.any { it.id == invId }) continue
            val room = state.rooms.find { it.id == bed.roomId }
            val rentMinor = room?.baseRateMinor ?: hostel.monthlyRentMinor
            val messSub = state.messSubscriptions.find { it.hostelId == hostelId && it.studentUid == uid && it.state == "active" }
            val lines = mutableListOf(InvoiceLine("Monthly Rent (Room ${room?.number.orEmpty()})", rentMinor, "rent"))
            val postings = mutableListOf(
                LedgerPosting("Accounts Receivable", rentMinor + (messSub?.rateMinor ?: 0L), 0L),
                LedgerPosting("Rent Revenue", 0L, rentMinor),
            )
            if (messSub != null) {
                lines.add(InvoiceLine(messSub.planName, messSub.rateMinor, "mess"))
                postings.add(LedgerPosting("Mess Revenue", 0L, messSub.rateMinor))
            }
            val totalMinor = lines.sumOf { it.amountMinor }
            nextInvoices.add(0, Invoice(invId, hostelId, uid, period, lines, totalMinor, 0L, "$period-10", InvoiceState.OPEN))
            nextLedger.add(0, LedgerEntry("led_$invId", hostelId, "invoice", invId, "Invoice $period ($uid)", "$period-01", postings))
            created++
        }
        if (created > 0) {
            updateState { it.copy(invoices = nextInvoices, ledger = nextLedger) }
        }
        val msg = if (created > 0) "Generated $created deterministic invoice(s) for $period." else "All occupied students already billed for $period (idempotent skip)."
        return CommandResult(true, msg).also(::notify)
    }

    fun refundDeposit(hostelId: String, studentUid: String, amountMinor: Long): CommandResult {
        val dep = _uiState.value.maskanState.deposits.find { it.hostelId == hostelId && it.studentUid == studentUid }
        if (dep == null || amountMinor <= 0L || amountMinor > dep.heldMinor) {
            return CommandResult(false, "Refund amount exceeds held deposit liability.").also(::notify)
        }
        val entry = LedgerEntry(
            id = "led_dep_${System.currentTimeMillis().toString(36)}",
            hostelId = hostelId,
            sourceType = "deposit",
            sourceId = "dep_ref_$studentUid",
            description = "Security Deposit Refund ($studentUid)",
            effectiveAt = todayIsoDate(),
            postings = listOf(
                LedgerPosting("Deposit Liability", amountMinor, 0L),
                LedgerPosting("Cash", 0L, amountMinor),
            ),
        )
        updateState { prev ->
            prev.copy(
                deposits = prev.deposits.map {
                    if (it.hostelId == hostelId && it.studentUid == studentUid) {
                        it.copy(heldMinor = it.heldMinor - amountMinor, refundedMinor = it.refundedMinor + amountMinor)
                    } else it
                },
                ledger = listOf(entry) + prev.ledger,
            )
        }
        return CommandResult(true, "Deposit refunded; Deposit Liability debited cleanly.").also(::notify)
    }

    // --- Safepay Sandbox Checkout ---
    fun openSafepayCheckout(target: SafepayCheckoutTarget, returnRole: PortalRole) {
        navigate(AppRoute.SafepayCheckout(target, returnRole))
    }

    fun completeSafepaySandbox(target: SafepayCheckoutTarget, channel: SafepayChannel, returnRole: PortalRole) {
        val ref = "SFP-${channel.name.take(2)}-${System.currentTimeMillis().toString(36).uppercase(Locale.US)}"
        when (target.kind) {
            "invoice" -> {
                val state = _uiState.value.maskanState
                val inv = state.invoices.find { it.id == target.invoiceId }
                if (inv != null) {
                    val remaining = (inv.totalMinor - inv.paidMinor).coerceAtLeast(0L)
                    val payAmt = target.amountMinor.coerceAtMost(remaining)
                    val newPaid = inv.paidMinor + payAmt
                    val newState = if (newPaid >= inv.totalMinor) InvoiceState.PAID else InvoiceState.PARTIAL
                    val year = Calendar.getInstance().get(Calendar.YEAR)
                    val serial = "MSK-$year-${(state.payments.size + 42).toString().padStart(4, '0')}"
                    val pay = Payment(
                        id = "pay_${System.currentTimeMillis().toString(36)}",
                        hostelId = target.hostelId,
                        invoiceId = inv.id,
                        studentUid = target.studentUid,
                        method = PaymentMethod.SAFEPAY_SANDBOX,
                        amountMinor = payAmt,
                        referenceKey = ref,
                        proofNote = "Authorized via Safepay Sandbox (${channel.label})",
                        state = PaymentState.VERIFIED,
                        createdAt = todayIsoDate(),
                        verifiedAt = todayIsoDate(),
                        receiptSerial = serial,
                    )
                    val led = LedgerEntry(
                        id = "led_${System.currentTimeMillis().toString(36)}",
                        hostelId = target.hostelId,
                        sourceType = "payment",
                        sourceId = pay.id,
                        description = "Safepay Sandbox ${channel.label} ($serial)",
                        effectiveAt = todayIsoDate(),
                        postings = listOf(
                            LedgerPosting("Cash", payAmt, 0L),
                            LedgerPosting("Accounts Receivable", 0L, payAmt),
                        ),
                    )
                    updateState { prev ->
                        prev.copy(
                            payments = listOf(pay) + prev.payments,
                            invoices = prev.invoices.map { if (it.id == inv.id) it.copy(paidMinor = newPaid, state = newState) else it },
                            ledger = listOf(led) + prev.ledger,
                        )
                    }
                    notify(CommandResult(true, "Safepay Sandbox payment verified! Receipt $serial issued."))
                }
            }
            "mess_order" -> {
                orderMeal(
                    hostelId = target.hostelId,
                    studentUid = target.studentUid,
                    slot = target.messSlot ?: MealSlot.DINNER,
                    paidAmountMinor = target.amountMinor,
                    paymentRef = ref,
                )
            }
            "mess_plan" -> {
                val sub = MessSubscription(
                    id = "msub_${System.currentTimeMillis().toString(36)}",
                    hostelId = target.hostelId,
                    studentUid = target.studentUid,
                    planName = "Full Monthly Mess (2 Meals)",
                    state = "active",
                    rateMinor = target.amountMinor,
                )
                val led = LedgerEntry(
                    id = "led_msub_${System.currentTimeMillis().toString(36)}",
                    hostelId = target.hostelId,
                    sourceType = "payment",
                    sourceId = sub.id,
                    description = "Monthly Mess Plan via Safepay (${channel.label})",
                    effectiveAt = todayIsoDate(),
                    postings = listOf(
                        LedgerPosting("Cash", target.amountMinor, 0L),
                        LedgerPosting("Mess Revenue", 0L, target.amountMinor),
                    ),
                )
                updateState { prev ->
                    prev.copy(
                        messSubscriptions = listOf(sub) + prev.messSubscriptions.filterNot { it.hostelId == target.hostelId && it.studentUid == target.studentUid },
                        ledger = listOf(led) + prev.ledger,
                    )
                }
                notify(CommandResult(true, "Monthly mess plan activated via Safepay Sandbox ($ref)."))
            }
        }
        navigate(AppRoute.Console(returnRole))
    }

    // --- Mess ---
    fun orderMeal(
        hostelId: String,
        studentUid: String,
        slot: MealSlot,
        paidAmountMinor: Long? = null,
        paymentRef: String? = null,
    ): CommandResult {
        val state = _uiState.value.maskanState
        val hostel = state.hostels.find { it.id == hostelId }
            ?: return CommandResult(false, "Hostel not found.").also(::notify)
        val sub = state.messSubscriptions.find { it.hostelId == hostelId && it.studentUid == studentUid && it.state == "active" }
        val token = paymentRef ?: if (sub != null) "PLAN-SUB-${(1000..9999).random()}-${slot.code}" else "SFP-DY-${(1000..9999).random()}-${slot.code}"
        val amountMinor = paidAmountMinor ?: if (sub != null) 0L else hostel.dailyMessRateMinor
        val order = MealOrder(
            id = "meal_${System.currentTimeMillis().toString(36)}",
            hostelId = hostelId,
            studentUid = studentUid,
            localDate = todayIsoDate(),
            slot = slot,
            entitlementSource = if (paidAmountMinor != null) "daily_paid" else if (sub != null) "subscription" else "daily_paid",
            amountMinor = amountMinor,
            tokenCode = token,
            paymentReference = paymentRef,
            state = MealOrderState.ISSUED,
        )
        updateState { prev ->
            val newLedger = if (amountMinor > 0L) {
                listOf(
                    LedgerEntry(
                        id = "led_mess_${System.currentTimeMillis().toString(36)}",
                        hostelId = hostelId,
                        sourceType = "payment",
                        sourceId = order.id,
                        description = "Mess Payment (${slot.label}) · $token",
                        effectiveAt = order.localDate,
                        postings = listOf(
                            LedgerPosting("Cash", amountMinor, 0L),
                            LedgerPosting("Mess Revenue", 0L, amountMinor),
                        ),
                    ),
                ) + prev.ledger
            } else prev.ledger
            prev.copy(mealOrders = listOf(order) + prev.mealOrders, ledger = newLedger)
        }
        val msg = if (amountMinor == 0L) "Covered by monthly mess plan! ${slot.label} pass $token issued." else "Mess pass $token (${slot.label}) issued."
        return CommandResult(true, msg).also(::notify)
    }

    fun deleteMealOrder(hostelId: String, orderId: String) {
        updateState { prev ->
            prev.copy(
                mealOrders = prev.mealOrders.filterNot { it.id == orderId && it.hostelId == hostelId },
                ledger = prev.ledger.filterNot { it.sourceId == orderId },
            )
        }
        notify(CommandResult(true, "Mess payment entry deleted and ledger entry undone."))
    }

    fun redeemMealToken(hostelId: String, tokenInput: String): CommandResult {
        val normalized = tokenInput.trim().uppercase(Locale.US)
        val order = _uiState.value.maskanState.mealOrders.find {
            it.hostelId == hostelId && it.tokenCode.uppercase(Locale.US) == normalized
        } ?: return CommandResult(false, "Token \"$normalized\" not found in this hostel.").also(::notify)
        if (order.state == MealOrderState.REDEEMED) {
            return CommandResult(false, "REJECTED: Token ${order.tokenCode} was already redeemed at ${order.redeemedAt}!").also(::notify)
        }
        if (order.state != MealOrderState.ISSUED) {
            return CommandResult(false, "REJECTED: Token ${order.tokenCode} is ${order.state.name.lowercase()}.").also(::notify)
        }
        val now = nowIsoTimestamp()
        updateState { prev ->
            prev.copy(
                mealOrders = prev.mealOrders.map {
                    if (it.id == order.id) it.copy(state = MealOrderState.REDEEMED, redeemedAt = now) else it
                },
            )
        }
        return CommandResult(true, "SERVED: Token ${order.tokenCode} (${order.slot.label}) redeemed once.").also(::notify)
    }

    // --- Requests, Rules & Announcements ---
    fun createRequest(hostelId: String, studentUid: String, roomId: String?, type: RequestType, title: String, details: String) {
        if (title.isBlank()) {
            notify(CommandResult(false, "Please enter a short request title."))
            return
        }
        val req = HostelRequest(
            id = "req_${System.currentTimeMillis().toString(36)}",
            hostelId = hostelId,
            studentUid = studentUid,
            roomId = roomId,
            type = type,
            title = title.trim(),
            details = details.trim(),
            confidential = type == RequestType.STAFF_COMPLAINT,
            status = RequestStatus.SUBMITTED,
            version = 1,
            createdAt = todayIsoDate(),
        )
        updateState { it.copy(requests = listOf(req) + it.requests) }
        notify(CommandResult(true, if (req.confidential) "Confidential report routed to Owner-only queue." else "Request submitted."))
    }

    fun transitionRequest(requestId: String, nextStatus: RequestStatus, assignedTo: String? = null) {
        updateState { prev ->
            prev.copy(
                requests = prev.requests.map {
                    if (it.id == requestId) it.copy(status = nextStatus, version = it.version + 1, assignedTo = assignedTo ?: it.assignedTo) else it
                },
            )
        }
        notify(CommandResult(true, "Request updated to ${nextStatus.label}."))
    }

    fun acknowledgeRule(versionId: String, studentUid: String) {
        updateState { prev ->
            prev.copy(
                rules = prev.rules.map { r ->
                    if (r.versionId == versionId && studentUid !in r.acknowledgedByUids) {
                        r.copy(acknowledgedByUids = r.acknowledgedByUids + studentUid)
                    } else r
                },
            )
        }
        notify(CommandResult(true, "Hostel rules version acknowledged."))
    }

    fun publishAnnouncement(hostelId: String, title: String, body: String) {
        if (title.isBlank() || body.isBlank()) {
            notify(CommandResult(false, "Enter both announcement title and message."))
            return
        }
        updateState { prev ->
            prev.copy(
                announcements = listOf(
                    Announcement("ann_${System.currentTimeMillis().toString(36)}", hostelId, title.trim(), body.trim(), todayIsoDate()),
                ) + prev.announcements,
            )
        }
        notify(CommandResult(true, "Announcement published to hostel inbox."))
    }

    // --- Finance & Payroll ---
    fun payStaffSalary(hostelId: String, staffId: String, period: String): CommandResult {
        val member = _uiState.value.maskanState.staff.find { it.id == staffId && it.hostelId == hostelId }
            ?: return CommandResult(false, "Staff member not found.").also(::notify)
        if (member.lastPaidPeriod == period) {
            return CommandResult(false, "Duplicate payroll blocked for ${member.name} ($period).").also(::notify)
        }
        val entry = LedgerEntry(
            id = "led_pay_${staffId}_$period",
            hostelId = hostelId,
            sourceType = "payroll",
            sourceId = "${staffId}_$period",
            description = "Salary Payout: ${member.name} ($period)",
            effectiveAt = todayIsoDate(),
            postings = listOf(
                LedgerPosting("Salary Expense", member.salaryMinor, 0L),
                LedgerPosting("Cash", 0L, member.salaryMinor),
            ),
        )
        updateState { prev ->
            prev.copy(
                staff = prev.staff.map { if (it.id == staffId) it.copy(lastPaidPeriod = period) else it },
                ledger = listOf(entry) + prev.ledger,
            )
        }
        return CommandResult(true, "Salary paid for ${member.name} ($period) and posted to ledger.").also(::notify)
    }

    fun recordExpense(hostelId: String, description: String, amountMinor: Long): CommandResult {
        if (amountMinor <= 0L) return CommandResult(false, "Expense amount must be positive.").also(::notify)
        val entry = LedgerEntry(
            id = "led_exp_${System.currentTimeMillis().toString(36)}",
            hostelId = hostelId,
            sourceType = "expense",
            sourceId = "exp_${System.currentTimeMillis().toString(36)}",
            description = description.trim(),
            effectiveAt = todayIsoDate(),
            postings = listOf(
                LedgerPosting("Operating Expense", amountMinor, 0L),
                LedgerPosting("Cash", 0L, amountMinor),
            ),
        )
        updateState { prev -> prev.copy(ledger = listOf(entry) + prev.ledger) }
        return CommandResult(true, "Operating expense recorded in balanced ledger.").also(::notify)
    }

    // --- Safety Check-In ---
    fun updateSafetyCheckIn(hostelId: String, studentUid: String, status: String, optedIn: Boolean) {
        val now = nowIsoTimestamp()
        updateState { prev ->
            val existing = prev.checkIns.find { it.hostelId == hostelId && it.studentUid == studentUid }
            val nextStatus = if (optedIn) status else "unknown"
            val nextList = if (existing != null) {
                prev.checkIns.map { if (it.id == existing.id) it.copy(status = nextStatus, optedIn = optedIn, updatedAt = now) else it }
            } else {
                prev.checkIns + SafetyCheckIn("chk_${System.currentTimeMillis().toString(36)}", hostelId, studentUid, "Night Curfew (23:30 PKT)", nextStatus, optedIn, now)
            }
            prev.copy(checkIns = nextList)
        }
        notify(CommandResult(true, if (optedIn) "Safety check-in marked $status." else "Safety check-in consent revoked."))
    }

    // --- Platform / Developer Boundary ---
    fun toggleHostelStatus(hostelId: String, reason: String) {
        updateState { prev ->
            val target = prev.hostels.find { it.id == hostelId } ?: return@updateState prev
            val nextStatus = if (target.status == TenantStatus.ACTIVE) TenantStatus.SUSPENDED else TenantStatus.ACTIVE
            prev.copy(
                hostels = prev.hostels.map { if (it.id == hostelId) it.copy(status = nextStatus) else it },
                platformAudit = listOf(
                    PlatformAuditEvent(
                        id = "pa_${System.currentTimeMillis().toString(36)}",
                        actor = "platform_admin_01",
                        action = if (nextStatus == TenantStatus.SUSPENDED) "SUSPEND_TENANT" else "RESUME_TENANT",
                        targetHostelId = hostelId,
                        reasonCode = reason.trim().ifBlank { "OPS_ACTION" },
                        outcome = "allowed",
                        timestamp = "${nowIsoTimestamp()} UTC",
                    ),
                ) + prev.platformAudit,
            )
        }
        notify(CommandResult(true, "Tenant status updated and audited."))
    }

    fun retryJob(jobId: String) {
        updateState { prev ->
            val job = prev.jobs.find { it.id == jobId } ?: return@updateState prev
            prev.copy(
                jobs = prev.jobs.map {
                    if (it.id == jobId) it.copy(status = "healthy", attempts = it.attempts + 1, lastRunAt = "Just now (retried)", redactedError = null) else it
                },
                platformAudit = listOf(
                    PlatformAuditEvent(
                        id = "pa_${System.currentTimeMillis().toString(36)}",
                        actor = "platform_sre_01",
                        action = "RETRY_JOB:${job.name}",
                        targetHostelId = job.hostelId,
                        reasonCode = "IDEMPOTENT_RECOVERY",
                        outcome = "allowed",
                        timestamp = "${nowIsoTimestamp()} UTC",
                    ),
                ) + prev.platformAudit,
            )
        }
        notify(CommandResult(true, "Job retried idempotently and logged to platformAudit."))
    }

    fun approveOrRevokeGrant(grantId: String, approve: Boolean) {
        updateState { prev ->
            prev.copy(
                supportGrants = prev.supportGrants.map {
                    if (it.id == grantId) {
                        it.copy(
                            status = if (approve) "active" else "revoked",
                            approvedBy = if (approve) "platform_admin_01 (independent)" else it.approvedBy,
                        )
                    } else it
                },
                platformAudit = listOf(
                    PlatformAuditEvent(
                        id = "pa_${System.currentTimeMillis().toString(36)}",
                        actor = "platform_admin_01",
                        action = if (approve) "APPROVE_SUPPORT_GRANT" else "REVOKE_SUPPORT_GRANT",
                        reasonCode = "INDEPENDENT_GRANT_WORKFLOW",
                        outcome = "allowed",
                        timestamp = "${nowIsoTimestamp()} UTC",
                    ),
                ) + prev.platformAudit,
            )
        }
        notify(CommandResult(true, if (approve) "Support grant approved." else "Support grant revoked."))
    }
}
