package com.example.maskan.data

import com.example.maskan.data.model.DemoAccount
import com.example.maskan.data.model.PortalRole

val BUILT_IN_DEMO_ACCOUNTS = listOf(
    DemoAccount(
        email = "student@maskan.demo",
        password = "student123",
        role = PortalRole.STUDENT,
        displayName = "Hamza Tariq",
        hostelId = "hst_alnoor_lhr",
        studentUid = "stu_hamza",
        builtIn = true,
    ),
    DemoAccount(
        email = "admin@maskan.demo",
        password = "admin123",
        role = PortalRole.OWNER,
        displayName = "Al-Noor Hostel Admin",
        hostelId = "hst_alnoor_lhr",
        builtIn = true,
    ),
    DemoAccount(
        email = "dev@maskan.demo",
        password = "dev123",
        role = PortalRole.DEVELOPER,
        displayName = "Platform Developer",
        builtIn = true,
    ),
)

sealed class AuthOutcome {
    data class Success(val account: DemoAccount) : AuthOutcome()
    data class Error(val message: String) : AuthOutcome()
}

fun normalizeEmail(email: String): String = email.trim().lowercase()

fun isValidEmail(email: String): Boolean = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$").matches(email)
