package com.example.maskan.data.model

import kotlinx.serialization.Serializable

@Serializable
enum class PortalRole(val label: String) {
    STUDENT("Student"),
    OWNER("Hostel Admin"),
    DEVELOPER("Developer"),
}

@Serializable
enum class TenantStatus {
    ACTIVE,
    SUSPENDED,
}

@Serializable
enum class RegistrationState(val wireName: String) {
    PENDING("pending"),
    NEEDS_CORRECTION("needs_correction"),
    VERIFIED("verified"),
    REJECTED("rejected"),
}

@Serializable
enum class BedStatus {
    AVAILABLE,
    RESERVED,
    OCCUPIED,
    UNAVAILABLE,
}

@Serializable
enum class VehicleType(val label: String) {
    MOTORCYCLE("Motorcycle"),
    CAR("Car"),
    BICYCLE("Bicycle"),
}

@Serializable
enum class VehicleStatus {
    PENDING,
    APPROVED,
    REJECTED,
    REVOKED,
}

@Serializable
enum class GateDirection(val label: String) {
    IN("IN"),
    OUT("OUT"),
}

@Serializable
enum class InvoiceState {
    OPEN,
    PARTIAL,
    PAID,
    VOID,
}

@Serializable
enum class PaymentMethod(val label: String) {
    BANK_TRANSFER("Bank Transfer"),
    CASH("Cash"),
    EASYPAISA_MANUAL("EasyPaisa Manual"),
    JAZZCASH_MANUAL("JazzCash Manual"),
    SAFEPAY_SANDBOX("Safepay Sandbox"),
}

@Serializable
enum class PaymentState {
    SUBMITTED,
    VERIFIED,
    REJECTED,
    REVERSED,
}

@Serializable
enum class MealSlot(val label: String, val code: String) {
    BREAKFAST("Breakfast", "B"),
    LUNCH("Lunch", "L"),
    DINNER("Dinner", "D"),
}

@Serializable
enum class MealOrderState {
    ISSUED,
    REDEEMED,
    EXPIRED,
    CANCELLED,
}

@Serializable
enum class RequestType(val label: String) {
    LEAVE("Leave"),
    GUEST("Guest"),
    COMPLAINT("Complaint"),
    STAFF_COMPLAINT("Staff Complaint (Confidential)"),
    SUGGESTION("Suggestion"),
    CLEANING("Cleaning"),
    QUERY("Query"),
}

@Serializable
enum class RequestStatus(val label: String) {
    SUBMITTED("Submitted"),
    IN_REVIEW("In Review"),
    ASSIGNED("Assigned"),
    APPROVED("Approved"),
    REJECTED("Rejected"),
    RESOLVED("Resolved"),
    CLOSED("Closed"),
}

@Serializable
enum class SafepayChannel(val label: String, val subtitle: String) {
    JAZZCASH("JazzCash", "Mobile Wallet"),
    EASYPAISA("Easypaisa", "Mobile Wallet"),
    RAAST("Raast Instant", "IBAN / Mobile Alias"),
    CARD("Debit / Credit Card", "Visa · Mastercard · PayPak"),
}

@Serializable
data class Hostel(
    val id: String,
    val name: String,
    val city: String,
    val address: String? = null,
    val category: String? = null,
    val floorsCount: Int? = null,
    val totalRoomsCapacity: Int? = null,
    val curfewTime: String? = null,
    val facilities: List<String> = emptyList(),
    val adminName: String? = null,
    val adminEmail: String? = null,
    val adminPhone: String? = null,
    val payoutAccount: String? = null,
    val status: TenantStatus = TenantStatus.ACTIVE,
    val timezone: String = "Asia/Karachi",
    val currency: String = "PKR",
    val monthlyRentMinor: Long,
    val dailyMessRateMinor: Long,
    val monthlyMessRateMinor: Long,
    val defaultDepositMinor: Long,
)

@Serializable
data class StudentProfile(
    val uid: String,
    val hostelId: String,
    val displayName: String,
    val email: String? = null,
    val phone: String,
    val cnicMasked: String,
    val cnicValidFormat: Boolean,
    val institute: String? = null,
    val rollNumber: String? = null,
    val guardianName: String,
    val guardianRelation: String? = null,
    val guardianPhone: String,
    val guardianOccupation: String,
    val address: String,
    val bloodGroup: String? = null,
    val preferredRoomType: String? = null,
    val moveInDate: String? = null,
    val accessibilityNote: String? = null,
    val consentVersion: String = "v1.2",
    val registrationState: RegistrationState,
    val decisionReason: String? = null,
    val directoryOptIn: Boolean = false,
    val submittedAt: String,
)

@Serializable
data class Building(
    val id: String,
    val hostelId: String,
    val name: String,
    val floors: Int,
)

@Serializable
data class Room(
    val id: String,
    val hostelId: String,
    val buildingId: String,
    val number: String,
    val floor: Int,
    val baseRateMinor: Long,
)

@Serializable
data class Bed(
    val id: String,
    val hostelId: String,
    val roomId: String,
    val label: String,
    val status: BedStatus,
    val studentUid: String? = null,
    val reservedUntil: String? = null,
)

@Serializable
data class Vehicle(
    val id: String,
    val hostelId: String,
    val studentUid: String,
    val normalizedPlate: String,
    val type: VehicleType,
    val status: VehicleStatus,
)

@Serializable
data class GateEvent(
    val id: String,
    val hostelId: String,
    val vehicleId: String? = null,
    val plate: String,
    val direction: GateDirection,
    val flaggedUnknown: Boolean,
    val observedAt: String,
    val staffName: String,
)

@Serializable
data class InvoiceLine(
    val label: String,
    val amountMinor: Long,
    val category: String,
)

@Serializable
data class Invoice(
    val id: String,
    val hostelId: String,
    val studentUid: String,
    val period: String,
    val lines: List<InvoiceLine>,
    val totalMinor: Long,
    val paidMinor: Long,
    val dueAt: String,
    val state: InvoiceState,
)

@Serializable
data class Payment(
    val id: String,
    val hostelId: String,
    val invoiceId: String,
    val studentUid: String,
    val method: PaymentMethod,
    val amountMinor: Long,
    val referenceKey: String,
    val proofNote: String,
    val state: PaymentState,
    val createdAt: String,
    val verifiedAt: String? = null,
    val receiptSerial: String? = null,
)

@Serializable
data class DepositAccount(
    val studentUid: String,
    val hostelId: String,
    val requiredMinor: Long,
    val heldMinor: Long,
    val deductedMinor: Long,
    val refundedMinor: Long,
)

@Serializable
data class LedgerPosting(
    val account: String,
    val debitMinor: Long,
    val creditMinor: Long,
)

@Serializable
data class LedgerEntry(
    val id: String,
    val hostelId: String,
    val sourceType: String,
    val sourceId: String,
    val description: String,
    val effectiveAt: String,
    val postings: List<LedgerPosting>,
    val reversalOf: String? = null,
)

@Serializable
data class MessSubscription(
    val id: String,
    val hostelId: String,
    val studentUid: String,
    val planName: String,
    val state: String,
    val rateMinor: Long,
)

@Serializable
data class MealOrder(
    val id: String,
    val hostelId: String,
    val studentUid: String,
    val localDate: String,
    val slot: MealSlot,
    val entitlementSource: String,
    val amountMinor: Long,
    val tokenCode: String,
    val paymentReference: String? = null,
    val state: MealOrderState,
    val redeemedAt: String? = null,
)

@Serializable
data class HostelRequest(
    val id: String,
    val hostelId: String,
    val studentUid: String,
    val roomId: String? = null,
    val type: RequestType,
    val title: String,
    val details: String,
    val confidential: Boolean,
    val assignedTo: String? = null,
    val status: RequestStatus,
    val version: Int,
    val decisionReason: String? = null,
    val createdAt: String,
)

@Serializable
data class HostelRule(
    val versionId: String,
    val hostelId: String,
    val title: String,
    val summary: String,
    val effectiveAt: String,
    val acknowledgedByUids: List<String>,
)

@Serializable
data class Announcement(
    val id: String,
    val hostelId: String,
    val title: String,
    val body: String,
    val createdAt: String,
)

@Serializable
data class StaffMember(
    val id: String,
    val hostelId: String,
    val name: String,
    val role: String,
    val salaryMinor: Long,
    val active: Boolean,
    val lastPaidPeriod: String? = null,
)

@Serializable
data class SafetyCheckIn(
    val id: String,
    val hostelId: String,
    val studentUid: String,
    val windowLabel: String,
    val status: String,
    val optedIn: Boolean,
    val updatedAt: String,
)

@Serializable
data class PlatformAuditEvent(
    val id: String,
    val actor: String,
    val action: String,
    val targetHostelId: String? = null,
    val reasonCode: String,
    val outcome: String,
    val timestamp: String,
)

@Serializable
data class PlatformSupportGrant(
    val id: String,
    val caseId: String,
    val hostelId: String,
    val requestedBy: String,
    val approvedBy: String? = null,
    val purpose: String,
    val status: String,
    val expiresAt: String,
)

@Serializable
data class BackgroundJob(
    val id: String,
    val name: String,
    val hostelId: String,
    val status: String,
    val attempts: Int,
    val lastRunAt: String,
    val redactedError: String? = null,
)

@Serializable
data class MaskanState(
    val hostels: List<Hostel>,
    val students: List<StudentProfile>,
    val buildings: List<Building>,
    val rooms: List<Room>,
    val beds: List<Bed>,
    val vehicles: List<Vehicle>,
    val gateEvents: List<GateEvent>,
    val invoices: List<Invoice>,
    val payments: List<Payment>,
    val deposits: List<DepositAccount>,
    val ledger: List<LedgerEntry>,
    val messSubscriptions: List<MessSubscription>,
    val mealOrders: List<MealOrder>,
    val requests: List<HostelRequest>,
    val rules: List<HostelRule>,
    val announcements: List<Announcement>,
    val staff: List<StaffMember>,
    val checkIns: List<SafetyCheckIn>,
    val platformAudit: List<PlatformAuditEvent>,
    val supportGrants: List<PlatformSupportGrant>,
    val jobs: List<BackgroundJob>,
)

@Serializable
data class DemoAccount(
    val email: String,
    val password: String,
    val role: PortalRole,
    val displayName: String,
    val hostelId: String? = null,
    val studentUid: String? = null,
    val builtIn: Boolean = false,
)

data class CommandResult(
    val ok: Boolean,
    val message: String,
)

data class FinanceSummary(
    val accrualRevenueMinor: Long,
    val totalExpensesMinor: Long,
    val accrualProfitMinor: Long,
    val receivableMinor: Long,
    val depositLiabilityMinor: Long,
    val cashNetMinor: Long,
    val totalDebitsMinor: Long,
    val totalCreditsMinor: Long,
    val isBalanced: Boolean,
)

data class SafepayCheckoutTarget(
    val kind: String, // "invoice" | "mess_order" | "mess_plan"
    val messSlot: MealSlot? = null,
    val hostelId: String,
    val hostelName: String,
    val invoiceId: String,
    val period: String,
    val studentUid: String,
    val studentName: String,
    val amountMinor: Long,
)
