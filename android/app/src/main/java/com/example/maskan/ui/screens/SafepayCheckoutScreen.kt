package com.example.maskan.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.CreditCard
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.PhoneAndroid
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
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
import com.example.maskan.data.model.SafepayChannel
import com.example.maskan.data.model.SafepayCheckoutTarget
import com.example.maskan.domain.formatPkrFromMinor
import com.example.maskan.ui.components.ArchitecturalBackdrop
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.PillTone
import com.example.maskan.ui.components.StatusPill
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras

@Composable
fun SafepayCheckoutScreen(
    target: SafepayCheckoutTarget,
    onBack: () -> Unit,
    onAuthorize: (SafepayChannel) -> Unit,
) {
    BackHandler(onBack = onBack)

    var selectedChannel by remember { mutableStateOf(SafepayChannel.EASYPAISA) }
    var accountInput by remember { mutableStateOf("0300-1112233") }
    val ext = MaskanThemeExtras.colors

    val tracker = remember(target.invoiceId) { "track_sfp_${target.invoiceId.takeLast(8).uppercase()}" }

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
                        .padding(horizontal = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("safepay_back_button")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Cancel checkout")
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Safepay Pakistan Checkout", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                        Text("Simulated Sandbox Mode", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    StatusPill(text = "SANDBOX", tone = PillTone.WARNING)
                    Spacer(Modifier.width(8.dp))
                }
            }

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = 560.dp)
                    .align(Alignment.CenterHorizontally),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(ext.warningContainer)
                            .padding(12.dp),
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Shield, contentDescription = null, tint = ext.warning, modifier = Modifier.size(18.dp))
                            Text(
                                text = "Local Sandbox Simulation: No real funds are charged. Authorizing posts a verified receipt and balanced ledger entry.",
                                style = MaterialTheme.typography.bodySmall,
                                color = ext.onWarningContainer,
                            )
                        }
                    }
                }

                item {
                    MaskanCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top,
                        ) {
                            Column {
                                Text("PAYING TO", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(target.hostelName, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                                Text(
                                    text = "${target.studentName} · ${target.period}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text("TOTAL DUE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(
                                    text = formatPkrFromMinor(target.amountMinor),
                                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                                    color = ext.success,
                                )
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = "Tracker: $tracker  ·  Ref: ${target.invoiceId}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }

                item {
                    MaskanCard {
                        Text("Choose Payment Rail", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                        Spacer(Modifier.height(10.dp))
                        SafepayChannel.entries.forEach { channel ->
                            val selected = selectedChannel == channel
                            val icon = when (channel) {
                                SafepayChannel.JAZZCASH, SafepayChannel.EASYPAISA -> Icons.Rounded.PhoneAndroid
                                SafepayChannel.RAAST -> Icons.Rounded.AccountBalance
                                SafepayChannel.CARD -> Icons.Rounded.CreditCard
                            }
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp)
                                    .clickable { selectedChannel = channel }
                                    .testTag("safepay_channel_${channel.name.lowercase()}"),
                                shape = RoundedCornerShape(12.dp),
                                color = if (selected) ext.indigoContainer.copy(alpha = 0.6f) else MaterialTheme.colorScheme.background,
                                contentColor = if (selected) ext.onIndigoContainer else MaterialTheme.colorScheme.onBackground,
                                border = BorderStroke(1.dp, if (selected) ext.indigo else ext.cardBorder),
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    RadioButton(selected = selected, onClick = { selectedChannel = channel })
                                    Icon(icon, contentDescription = null, modifier = Modifier.size(20.dp))
                                    Spacer(Modifier.width(10.dp))
                                    Column {
                                        Text(channel.label, style = MaterialTheme.typography.titleSmall)
                                        Text(channel.subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        OutlinedTextField(
                            value = accountInput,
                            onValueChange = { accountInput = it },
                            label = {
                                Text(
                                    when (selectedChannel) {
                                        SafepayChannel.CARD -> "Test Card Last 4 / Number"
                                        SafepayChannel.RAAST -> "Raast ID / IBAN"
                                        else -> "${selectedChannel.label} Mobile Number"
                                    },
                                )
                            },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }

                item {
                    Button(
                        onClick = { onAuthorize(selectedChannel) },
                        modifier = Modifier.fillMaxWidth().height(52.dp).testTag("safepay_authorize_button"),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Authorize ${formatPkrFromMinor(target.amountMinor)} (Sandbox)",
                            fontWeight = FontWeight.Bold,
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(Icons.Rounded.VerifiedUser, contentDescription = null, tint = ext.success, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = "Idempotent reference key · Balanced double-entry receipt",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}
