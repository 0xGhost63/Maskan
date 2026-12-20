package com.example.maskan.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.model.RegistrationState
import com.example.maskan.data.model.TenantStatus
import com.example.maskan.ui.components.ArchitecturalBackdrop
import com.example.maskan.ui.components.KpiTile
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.MaskanMark
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.SectionHeader
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras

@Composable
fun DeveloperConsoleScreen(
    isDark: Boolean,
    state: MaskanState,
    onToggleTheme: () -> Unit,
    onSignOut: () -> Unit,
    onToggleHostelStatus: (hostelId: String, reason: String) -> Unit,
    onRetryJob: (jobId: String) -> Unit,
    onGrantAction: (grantId: String, approve: Boolean) -> Unit,
) {
    BackHandler(onBack = onSignOut)
    var suspendReason by remember { mutableStateOf("BILLING_REVIEW") }
    val ext = MaskanThemeExtras.colors

    Box(modifier = Modifier.fillMaxSize()) {
        ArchitecturalBackdrop()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing),
        ) {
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
                            Text("Platform Developer", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                            Text("Redacted Boundary View", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    Row {
                        IconButton(onClick = onToggleTheme) {
                            Icon(if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode, contentDescription = "Toggle theme", modifier = Modifier.size(20.dp))
                        }
                        IconButton(onClick = onSignOut, modifier = Modifier.testTag("dev_signout_button")) {
                            Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = "Sign out", modifier = Modifier.size(20.dp))
                        }
                    }
                }
            }

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = 720.dp)
                    .align(Alignment.CenterHorizontally),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(ext.indigoContainer)
                            .padding(14.dp),
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Top) {
                            Icon(Icons.Rounded.Lock, contentDescription = null, tint = ext.indigo, modifier = Modifier.size(18.dp))
                            Text(
                                "Restricted Platform Boundary: Operators see only redacted tenant aggregates, job diagnostics, support grants, and audit trails. Student CNICs, private notes, and raw ledgers remain blocked.",
                                style = MaterialTheme.typography.bodySmall,
                                color = ext.onIndigoContainer,
                            )
                        }
                    }
                }

                item {
                    Row(
                        modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Max),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        KpiTile("Hostels", "${state.hostels.size}", "Registered tenants", modifier = Modifier.weight(1f).fillMaxHeight())
                        KpiTile(
                            "Verified Residents",
                            "${state.students.count { it.registrationState == RegistrationState.VERIFIED }}",
                            "Aggregate only",
                            ext.success,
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
                            "Failed Jobs",
                            "${state.jobs.count { it.status == "failed" }}",
                            "Needs retry",
                            if (state.jobs.any { it.status == "failed" }) ext.danger else ext.success,
                            modifier = Modifier.weight(1f).fillMaxHeight(),
                        )
                        KpiTile("Audit Events", "${state.platformAudit.size}", "Immutable trail", modifier = Modifier.weight(1f).fillMaxHeight())
                    }
                }

                // Tenant Lifecycle
                item {
                    MaskanCard {
                        SectionHeader("Tenant Lifecycle Operations")
                        Spacer(Modifier.height(8.dp))
                        OutlinedTextField(
                            value = suspendReason,
                            onValueChange = { suspendReason = it },
                            label = { Text("Audit Reason Code") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Spacer(Modifier.height(10.dp))
                        state.hostels.forEach { h ->
                            val count = state.students.count { it.hostelId == h.id }
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(h.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                    Text("${h.city} · Residents: $count · ${h.status.name}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Button(
                                    onClick = { onToggleHostelStatus(h.id, suspendReason) },
                                    colors = if (h.status == TenantStatus.ACTIVE) {
                                        ButtonDefaults.buttonColors(containerColor = ext.danger)
                                    } else {
                                        ButtonDefaults.buttonColors(containerColor = ext.success)
                                    },
                                    shape = RoundedCornerShape(10.dp),
                                ) {
                                    Text(if (h.status == TenantStatus.ACTIVE) "Suspend" else "Resume")
                                }
                            }
                        }
                    }
                }

                // Background Jobs
                item {
                    MaskanCard {
                        SectionHeader("Redacted Job Diagnostics", "Idempotent recovery")
                        Spacer(Modifier.height(8.dp))
                        state.jobs.forEach { job ->
                            Column(modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(job.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                                        Text("${job.hostelId} · Attempts: ${job.attempts} · ${job.lastRunAt}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    if (job.status == "failed") {
                                        Button(onClick = { onRetryJob(job.id) }, shape = RoundedCornerShape(10.dp)) {
                                            Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(4.dp))
                                            Text("Retry")
                                        }
                                    } else {
                                        StatusPill("HEALTHY", PillTone.SUCCESS)
                                    }
                                }
                                job.redactedError?.let {
                                    Spacer(Modifier.height(4.dp))
                                    Text(it, style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono), color = ext.danger)
                                }
                            }
                        }
                    }
                }

                // Support Grants
                item {
                    MaskanCard {
                        SectionHeader("Dual-Control Support Grants")
                        Spacer(Modifier.height(8.dp))
                        state.supportGrants.forEach { g ->
                            Column(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text("${g.caseId} · ${g.requestedBy}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                    StatusPill(g.status.replace("_", " "), if (g.status == "active") PillTone.SUCCESS else PillTone.INDIGO)
                                }
                                Text(g.purpose, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text("Expires: ${g.expiresAt}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Spacer(Modifier.height(6.dp))
                                if (g.status == "pending_approval") {
                                    Button(onClick = { onGrantAction(g.id, true) }, shape = RoundedCornerShape(10.dp)) { Text("Approve (Independent)") }
                                } else if (g.status == "active") {
                                    OutlinedButton(onClick = { onGrantAction(g.id, false) }, shape = RoundedCornerShape(10.dp)) { Text("Revoke Grant") }
                                }
                            }
                        }
                    }
                }

                // Immutable Audit Log
                item {
                    MaskanCard {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(Icons.Rounded.Shield, contentDescription = null, modifier = Modifier.size(18.dp))
                            Text("Immutable Platform Audit Log", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        }
                        Spacer(Modifier.height(8.dp))
                        state.platformAudit.forEach { ev ->
                            val denied = ev.outcome == "denied"
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (denied) ext.dangerContainer.copy(alpha = 0.6f) else MaterialTheme.colorScheme.secondary.copy(alpha = 0.6f))
                                    .padding(10.dp),
                            ) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(ev.action, style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold))
                                    StatusPill(ev.outcome, if (denied) PillTone.DANGER else PillTone.SUCCESS)
                                }
                                Text("Actor: ${ev.actor} · Reason: ${ev.reasonCode} · ${ev.timestamp}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }
    }
}
