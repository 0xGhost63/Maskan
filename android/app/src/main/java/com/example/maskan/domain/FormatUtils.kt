package com.example.maskan.domain

import com.example.maskan.data.model.FinanceSummary
import com.example.maskan.data.model.LedgerEntry
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

fun formatPkrFromMinor(amountMinor: Long): String {
    val negative = amountMinor < 0
    val pkr = (abs(amountMinor) / 100.0).roundToLong()
    val formatter = NumberFormat.getNumberInstance(Locale.US)
    return "${if (negative) "-" else ""}PKR ${formatter.format(pkr)}"
}

fun isValidCnicFormat(input: String): Boolean {
    val digits = input.filter { it.isDigit() }
    return digits.length == 13
}

fun maskCnic(input: String): String {
    val digits = input.filter { it.isDigit() }
    if (digits.length != 13) return input
    return "${digits.substring(0, 5)}-****${digits.substring(9, 12)}-${digits.substring(12)}"
}

fun normalizePlate(plate: String): String {
    return plate.uppercase(Locale.US).replace(Regex("[^A-Z0-9]"), "")
}

fun todayIsoDate(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

fun nowIsoTimestamp(): String = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())

fun computeFinanceSummary(ledger: List<LedgerEntry>): FinanceSummary {
    var rentAndMessCredit = 0L
    var rentAndMessDebit = 0L
    var expenseDebit = 0L
    var expenseCredit = 0L
    var arDebit = 0L
    var arCredit = 0L
    var depCredit = 0L
    var depDebit = 0L
    var cashDebit = 0L
    var cashCredit = 0L
    var totalDebits = 0L
    var totalCredits = 0L

    for (entry in ledger) {
        for (p in entry.postings) {
            totalDebits += p.debitMinor
            totalCredits += p.creditMinor
            when (p.account) {
                "Rent Revenue", "Mess Revenue" -> {
                    rentAndMessCredit += p.creditMinor
                    rentAndMessDebit += p.debitMinor
                }
                "Operating Expense", "Salary Expense" -> {
                    expenseDebit += p.debitMinor
                    expenseCredit += p.creditMinor
                }
                "Accounts Receivable" -> {
                    arDebit += p.debitMinor
                    arCredit += p.creditMinor
                }
                "Deposit Liability" -> {
                    depCredit += p.creditMinor
                    depDebit += p.debitMinor
                }
                "Cash" -> {
                    cashDebit += p.debitMinor
                    cashCredit += p.creditMinor
                }
            }
        }
    }

    val accrualRevenue = rentAndMessCredit - rentAndMessDebit
    val totalExpenses = expenseDebit - expenseCredit
    return FinanceSummary(
        accrualRevenueMinor = accrualRevenue,
        totalExpensesMinor = totalExpenses,
        accrualProfitMinor = accrualRevenue - totalExpenses,
        receivableMinor = arDebit - arCredit,
        depositLiabilityMinor = depCredit - depDebit,
        cashNetMinor = cashDebit - cashCredit,
        totalDebitsMinor = totalDebits,
        totalCreditsMinor = totalCredits,
        isBalanced = totalDebits == totalCredits,
    )
}
