package com.example.maskan.data.seed

import com.example.maskan.data.model.Announcement
import com.example.maskan.data.model.BackgroundJob
import com.example.maskan.data.model.Bed
import com.example.maskan.data.model.BedStatus
import com.example.maskan.data.model.Building
import com.example.maskan.data.model.DepositAccount
import com.example.maskan.data.model.GateDirection
import com.example.maskan.data.model.GateEvent
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.HostelRequest
import com.example.maskan.data.model.HostelRule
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
import com.example.maskan.data.model.PlatformSupportGrant
import com.example.maskan.data.model.RegistrationState
import com.example.maskan.data.model.RequestStatus
import com.example.maskan.data.model.RequestType
import com.example.maskan.data.model.Room
import com.example.maskan.data.model.SafetyCheckIn
import com.example.maskan.data.model.StaffMember
import com.example.maskan.data.model.StudentProfile
import com.example.maskan.data.model.TenantStatus
import com.example.maskan.data.model.Vehicle
import com.example.maskan.data.model.VehicleStatus
import com.example.maskan.data.model.VehicleType
import com.example.maskan.domain.HistoricalMonth

private fun pkr(amount: Long): Long = amount * 100L

private fun hist(
    period: String,
    electricity: Long,
    water: Long,
    gas: Long,
    maintenance: Long,
    payroll: Long,
    revenue: Long,
) = HistoricalMonth(
    period = period,
    electricityMinor = pkr(electricity),
    waterMinor = pkr(water),
    gasMinor = pkr(gas),
    maintenanceMinor = pkr(maintenance),
    payrollMinor = pkr(payroll),
    revenueMinor = pkr(revenue),
)

val OPERATIONAL_HISTORY: Map<String, List<HistoricalMonth>> = mapOf(
    "hst_alnoor_lhr" to listOf(
        hist("2026-06", 142000, 18500, 9800, 26000, 112000, 610000),
        hist("2026-07", 158000, 19200, 9400, 22000, 112000, 615000),
        hist("2026-08", 151000, 20100, 9900, 31000, 112000, 598000),
        hist("2026-09", 128000, 18800, 11200, 24000, 120000, 640000),
        hist("2026-10", 104000, 19500, 14800, 68000, 120000, 652000),
        hist("2026-11", 92000, 18900, 21500, 25000, 120000, 648000),
        hist("2026-12", 88000, 27800, 46500, 23000, 0, 655000),
    ),
    "hst_margalla_isb" to listOf(
        hist("2026-06", 118000, 14200, 7600, 18000, 95000, 520000),
        hist("2026-07", 131000, 14800, 7300, 16500, 95000, 528000),
        hist("2026-08", 126000, 15100, 7700, 19000, 95000, 531000),
        hist("2026-09", 104000, 14600, 9900, 17500, 98000, 540000),
        hist("2026-10", 86000, 14900, 13800, 18200, 98000, 545000),
        hist("2026-11", 79000, 15300, 22400, 47000, 98000, 547000),
        hist("2026-12", 74000, 15000, 38900, 19000, 0, 551000),
    ),
)

val INITIAL_MASKAN_STATE = MaskanState(
    hostels = listOf(
        Hostel(
            id = "hst_alnoor_lhr",
            name = "Al-Noor Residency",
            city = "Lahore (Johar Town)",
            status = TenantStatus.ACTIVE,
            curfewTime = "23:30",
            facilities = listOf("Wi-Fi", "Generator Backup", "Mess Hall", "Bike Parking"),
            monthlyRentMinor = 1_200_000L,
            dailyMessRateMinor = 35_000L,
            monthlyMessRateMinor = 750_000L,
            defaultDepositMinor = 500_000L,
        ),
        Hostel(
            id = "hst_margalla_isb",
            name = "Margalla Scholars Lodge",
            city = "Islamabad (H-11)",
            status = TenantStatus.ACTIVE,
            curfewTime = "23:00",
            facilities = listOf("High-Speed Fiber", "Study Hall", "Solar UPS", "RO Water"),
            monthlyRentMinor = 1_500_000L,
            dailyMessRateMinor = 40_000L,
            monthlyMessRateMinor = 850_000L,
            defaultDepositMinor = 1_000_000L,
        ),
    ),
    students = listOf(
        StudentProfile(
            uid = "stu_hamza",
            hostelId = "hst_alnoor_lhr",
            displayName = "Hamza Tariq",
            phone = "+923001112233",
            cnicMasked = "35202-****412-1",
            cnicValidFormat = true,
            institute = "COMSATS Lahore",
            guardianName = "Tariq Mahmood",
            guardianRelation = "Father",
            guardianPhone = "+923214445566",
            guardianOccupation = "School Teacher",
            address = "Satellite Town, Gujranwala",
            bloodGroup = "O+",
            consentVersion = "v1.2",
            registrationState = RegistrationState.VERIFIED,
            directoryOptIn = true,
            submittedAt = "2026-11-02",
        ),
        StudentProfile(
            uid = "stu_bilal",
            hostelId = "hst_alnoor_lhr",
            displayName = "Bilal Ahmed",
            phone = "+923339998877",
            cnicMasked = "37405-****891-3",
            cnicValidFormat = true,
            institute = "UET Lahore",
            guardianName = "Nisar Ahmed",
            guardianRelation = "Father",
            guardianPhone = "+923015556677",
            guardianOccupation = "Retired Civil Servant",
            address = "Chaklala Scheme III, Rawalpindi",
            bloodGroup = "B+",
            consentVersion = "v1.2",
            registrationState = RegistrationState.VERIFIED,
            directoryOptIn = true,
            submittedAt = "2026-11-05",
        ),
        StudentProfile(
            uid = "stu_usman",
            hostelId = "hst_alnoor_lhr",
            displayName = "Usman Raza",
            phone = "+923451234567",
            cnicMasked = "33100-****334-7",
            cnicValidFormat = true,
            institute = "FAST NUCES",
            guardianName = "Razaullah Khan",
            guardianRelation = "Father",
            guardianPhone = "+923007778899",
            guardianOccupation = "Textile Supervisor",
            address = "Peoples Colony, Faisalabad",
            consentVersion = "v1.2",
            registrationState = RegistrationState.PENDING,
            directoryOptIn = false,
            submittedAt = "2026-12-15",
        ),
        StudentProfile(
            uid = "stu_saad_isb",
            hostelId = "hst_margalla_isb",
            displayName = "Saad Farooq",
            phone = "+923128889900",
            cnicMasked = "61101-****221-5",
            cnicValidFormat = true,
            institute = "NUST Islamabad",
            guardianName = "Farooq Iqbal",
            guardianRelation = "Father",
            guardianPhone = "+923002223344",
            guardianOccupation = "Engineer",
            address = "Hayatabad Phase 4, Peshawar",
            bloodGroup = "A+",
            consentVersion = "v1.2",
            registrationState = RegistrationState.VERIFIED,
            directoryOptIn = true,
            submittedAt = "2026-10-18",
        ),
    ),
    buildings = listOf(
        Building("bld_main_lhr", "hst_alnoor_lhr", "Block A (Main)", 2),
        Building("bld_isb", "hst_margalla_isb", "North Wing", 2),
    ),
    rooms = listOf(
        Room("rm_101", "hst_alnoor_lhr", "bld_main_lhr", "101", 1, 1_200_000L),
        Room("rm_102", "hst_alnoor_lhr", "bld_main_lhr", "102", 1, 1_200_000L),
        Room("rm_201", "hst_alnoor_lhr", "bld_main_lhr", "201", 2, 1_400_000L),
        Room("rm_202", "hst_alnoor_lhr", "bld_main_lhr", "202", 2, 1_400_000L),
        Room("rm_isb_1", "hst_margalla_isb", "bld_isb", "A-01", 1, 1_500_000L),
    ),
    beds = listOf(
        Bed("bed_101_a", "hst_alnoor_lhr", "rm_101", "101-A", BedStatus.OCCUPIED, studentUid = "stu_hamza"),
        Bed("bed_101_b", "hst_alnoor_lhr", "rm_101", "101-B", BedStatus.OCCUPIED, studentUid = "stu_bilal"),
        Bed("bed_102_a", "hst_alnoor_lhr", "rm_102", "102-A", BedStatus.AVAILABLE),
        Bed("bed_102_b", "hst_alnoor_lhr", "rm_102", "102-B", BedStatus.RESERVED, reservedUntil = "2026-12-20"),
        Bed("bed_201_a", "hst_alnoor_lhr", "rm_201", "201-A", BedStatus.AVAILABLE),
        Bed("bed_201_b", "hst_alnoor_lhr", "rm_201", "201-B", BedStatus.UNAVAILABLE),
        Bed("bed_202_a", "hst_alnoor_lhr", "rm_202", "202-A", BedStatus.AVAILABLE),
        Bed("bed_isb_1a", "hst_margalla_isb", "rm_isb_1", "A01-A", BedStatus.OCCUPIED, studentUid = "stu_saad_isb"),
        Bed("bed_isb_1b", "hst_margalla_isb", "rm_isb_1", "A01-B", BedStatus.AVAILABLE),
    ),
    vehicles = listOf(
        Vehicle("veh_1", "hst_alnoor_lhr", "stu_hamza", "LEA224910", VehicleType.MOTORCYCLE, VehicleStatus.APPROVED),
        Vehicle("veh_2", "hst_alnoor_lhr", "stu_bilal", "RIK241122", VehicleType.MOTORCYCLE, VehicleStatus.PENDING),
    ),
    gateEvents = listOf(
        GateEvent("gate_1", "hst_alnoor_lhr", "veh_1", "LEA224910", GateDirection.IN, false, "2026-12-16 09:15", "Aslam (Gate)"),
    ),
    invoices = listOf(
        Invoice(
            id = "rent_stu_hamza_2026-12",
            hostelId = "hst_alnoor_lhr",
            studentUid = "stu_hamza",
            period = "2026-12",
            lines = listOf(
                InvoiceLine("Monthly Rent (Room 101)", 1_200_000L, "rent"),
                InvoiceLine("Late Fee (Approved)", 50_000L, "fine"),
            ),
            totalMinor = 1_250_000L,
            paidMinor = 1_000_000L,
            dueAt = "2026-12-10",
            state = InvoiceState.PARTIAL,
        ),
        Invoice(
            id = "rent_stu_bilal_2026-12",
            hostelId = "hst_alnoor_lhr",
            studentUid = "stu_bilal",
            period = "2026-12",
            lines = listOf(
                InvoiceLine("Monthly Rent (Room 101)", 1_200_000L, "rent"),
                InvoiceLine("Monthly Mess Plan", 750_000L, "mess"),
            ),
            totalMinor = 1_950_000L,
            paidMinor = 0L,
            dueAt = "2026-12-10",
            state = InvoiceState.OPEN,
        ),
        Invoice(
            id = "rent_stu_saad_2026-12",
            hostelId = "hst_margalla_isb",
            studentUid = "stu_saad_isb",
            period = "2026-12",
            lines = listOf(InvoiceLine("Monthly Rent (A-01)", 1_500_000L, "rent")),
            totalMinor = 1_500_000L,
            paidMinor = 1_500_000L,
            dueAt = "2026-12-10",
            state = InvoiceState.PAID,
        ),
    ),
    payments = listOf(
        Payment(
            id = "pay_1",
            hostelId = "hst_alnoor_lhr",
            invoiceId = "rent_stu_hamza_2026-12",
            studentUid = "stu_hamza",
            method = PaymentMethod.BANK_TRANSFER,
            amountMinor = 1_000_000L,
            referenceKey = "MEEZAN-20261208-9912",
            proofNote = "Meezan Bank transfer slip verified against statement",
            state = PaymentState.VERIFIED,
            createdAt = "2026-12-08",
            verifiedAt = "2026-12-08",
            receiptSerial = "ALN-2026-0041",
        ),
        Payment(
            id = "pay_2",
            hostelId = "hst_alnoor_lhr",
            invoiceId = "rent_stu_bilal_2026-12",
            studentUid = "stu_bilal",
            method = PaymentMethod.EASYPAISA_MANUAL,
            amountMinor = 1_950_000L,
            referenceKey = "EP-20261215-4410",
            proofNote = "Student uploaded EasyPaisa transfer screenshot (awaiting bank check)",
            state = PaymentState.SUBMITTED,
            createdAt = "2026-12-15",
        ),
    ),
    deposits = listOf(
        DepositAccount("stu_hamza", "hst_alnoor_lhr", 500_000L, 500_000L, 0L, 0L),
        DepositAccount("stu_bilal", "hst_alnoor_lhr", 500_000L, 500_000L, 0L, 0L),
        DepositAccount("stu_saad_isb", "hst_margalla_isb", 1_000_000L, 1_000_000L, 0L, 0L),
    ),
    ledger = listOf(
        LedgerEntry(
            id = "led_1",
            hostelId = "hst_alnoor_lhr",
            sourceType = "invoice",
            sourceId = "rent_stu_hamza_2026-12",
            description = "Dec 2026 Rent + Approved Fine (Hamza Tariq)",
            effectiveAt = "2026-12-01",
            postings = listOf(
                LedgerPosting("Accounts Receivable", 1_250_000L, 0L),
                LedgerPosting("Rent Revenue", 0L, 1_250_000L),
            ),
        ),
        LedgerEntry(
            id = "led_2",
            hostelId = "hst_alnoor_lhr",
            sourceType = "payment",
            sourceId = "pay_1",
            description = "Verified Partial Rent Payment (ALN-2026-0041)",
            effectiveAt = "2026-12-08",
            postings = listOf(
                LedgerPosting("Cash", 1_000_000L, 0L),
                LedgerPosting("Accounts Receivable", 0L, 1_000_000L),
            ),
        ),
        LedgerEntry(
            id = "led_3",
            hostelId = "hst_alnoor_lhr",
            sourceType = "deposit",
            sourceId = "dep_hamza",
            description = "Security Deposit Held (Hamza Tariq, Liability)",
            effectiveAt = "2026-11-02",
            postings = listOf(
                LedgerPosting("Cash", 500_000L, 0L),
                LedgerPosting("Deposit Liability", 0L, 500_000L),
            ),
        ),
        LedgerEntry(
            id = "led_4",
            hostelId = "hst_alnoor_lhr",
            sourceType = "invoice",
            sourceId = "rent_stu_bilal_2026-12",
            description = "Dec 2026 Rent + Mess (Bilal Ahmed)",
            effectiveAt = "2026-12-01",
            postings = listOf(
                LedgerPosting("Accounts Receivable", 1_950_000L, 0L),
                LedgerPosting("Rent Revenue", 0L, 1_200_000L),
                LedgerPosting("Mess Revenue", 0L, 750_000L),
            ),
        ),
        LedgerEntry(
            id = "led_5",
            hostelId = "hst_alnoor_lhr",
            sourceType = "expense",
            sourceId = "exp_wapda_dec",
            description = "LESCO / Generator Diesel Expense",
            effectiveAt = "2026-12-11",
            postings = listOf(
                LedgerPosting("Operating Expense", 420_000L, 0L),
                LedgerPosting("Cash", 0L, 420_000L),
            ),
        ),
    ),
    messSubscriptions = listOf(
        MessSubscription("msub_1", "hst_alnoor_lhr", "stu_bilal", "Full Monthly Mess (2 Meals)", "active", 750_000L),
    ),
    mealOrders = listOf(
        MealOrder("meal_1", "hst_alnoor_lhr", "stu_hamza", "2026-12-16", MealSlot.DINNER, "daily_paid", 35_000L, "SFP-EP-8841-D", paymentReference = "SFP-EP-8841-D", state = MealOrderState.ISSUED),
        MealOrder("meal_2", "hst_alnoor_lhr", "stu_bilal", "2026-12-16", MealSlot.DINNER, "subscription", 0L, "PLAN-SUB-5190-D", state = MealOrderState.ISSUED),
    ),
    requests = listOf(
        HostelRequest(
            id = "req_1",
            hostelId = "hst_alnoor_lhr",
            studentUid = "stu_hamza",
            roomId = "rm_101",
            type = RequestType.COMPLAINT,
            title = "Water heater pressure low in Room 101",
            details = "Geyser hot water pressure drops sharply after 8 PM.",
            confidential = false,
            assignedTo = "Kamran (Maintenance)",
            status = RequestStatus.ASSIGNED,
            version = 2,
            createdAt = "2026-12-15",
        ),
        HostelRequest(
            id = "req_2",
            hostelId = "hst_alnoor_lhr",
            studentUid = "stu_bilal",
            roomId = "rm_201",
            type = RequestType.SUGGESTION,
            title = "Add study lamp socket near Floor 2 corridor",
            details = "Extra UPS-backed power strip for exam week.",
            confidential = false,
            status = RequestStatus.SUBMITTED,
            version = 1,
            createdAt = "2026-12-16",
        ),
        HostelRequest(
            id = "req_3",
            hostelId = "hst_alnoor_lhr",
            studentUid = "stu_hamza",
            roomId = "rm_101",
            type = RequestType.STAFF_COMPLAINT,
            title = "Confidential conduct report (Owner-only)",
            details = "Reported late-night gate rudeness; restricted to Owner/Independent Manager.",
            confidential = true,
            status = RequestStatus.IN_REVIEW,
            version = 1,
            createdAt = "2026-12-16",
        ),
    ),
    rules = listOf(
        HostelRule(
            versionId = "rules_v2_2026",
            hostelId = "hst_alnoor_lhr",
            title = "Hostel Conduct, Gate & Quiet Hours Policy (v2.0)",
            summary = "Main gate closes at 11:30 PM (voluntary check-in available). Guests require prior owner approval. Rent due on the 10th of each month.",
            effectiveAt = "2026-12-01",
            acknowledgedByUids = listOf("stu_hamza"),
        ),
    ),
    announcements = listOf(
        Announcement(
            id = "ann_1",
            hostelId = "hst_alnoor_lhr",
            title = "Generator Maintenance Window",
            body = "Backup generator servicing scheduled Thursday 2:00 PM – 3:30 PM.",
            createdAt = "2026-12-15",
        ),
    ),
    staff = listOf(
        StaffMember("stf_1", "hst_alnoor_lhr", "Aslam Khan", "gate_staff", 3_200_000L, true, "2026-11"),
        StaffMember("stf_2", "hst_alnoor_lhr", "Tariq Chef", "mess_staff", 4_000_000L, true, "2026-11"),
        StaffMember("stf_3", "hst_alnoor_lhr", "Sajid Ali", "accountant", 4_800_000L, true, "2026-11"),
    ),
    checkIns = listOf(
        SafetyCheckIn("chk_1", "hst_alnoor_lhr", "stu_hamza", "Night Curfew (23:30 PKT)", "confirmed", true, "2026-12-15 23:10"),
        SafetyCheckIn("chk_2", "hst_alnoor_lhr", "stu_bilal", "Night Curfew (23:30 PKT)", "unknown", true, "2026-12-15 23:35"),
    ),
    platformAudit = listOf(
        PlatformAuditEvent("pa_1", "platform_admin_01", "PROVISION_HOSTEL", "hst_alnoor_lhr", "PILOT_ONBOARDING", "allowed", "2026-11-01 10:00 UTC"),
        PlatformAuditEvent("pa_2", "owner_alnoor", "CALL_PLATFORM_LIST_TENANTS", null, "ROLE_BOUNDARY_CHECK", "denied", "2026-12-14 08:22 UTC"),
    ),
    supportGrants = listOf(
        PlatformSupportGrant(
            id = "gr_1",
            caseId = "CASE-1042",
            hostelId = "hst_alnoor_lhr",
            requestedBy = "support_agent_02",
            purpose = "Verify failed receipt PDF generation metadata (no CNIC/chat access)",
            status = "pending_approval",
            expiresAt = "2026-12-17 18:00 UTC",
        ),
    ),
    jobs = listOf(
        BackgroundJob("job_inv_dec", "generateMonthlyInvoices (2026-12)", "hst_alnoor_lhr", "healthy", 1, "2026-12-01 00:05 PKT"),
        BackgroundJob("job_rcpt_42", "renderReceiptPdf (outbox)", "hst_alnoor_lhr", "failed", 2, "2026-12-15 16:40 PKT", "STORAGE_TRANSIENT_TIMEOUT (redacted)"),
    ),
)
