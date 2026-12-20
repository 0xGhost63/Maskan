package com.example.maskan.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.maskan.data.AuthOutcome
import com.example.maskan.data.BUILT_IN_DEMO_ACCOUNTS
import com.example.maskan.data.model.DemoAccount
import com.example.maskan.data.model.Hostel
import com.example.maskan.data.model.PortalRole
import com.example.maskan.ui.components.ArchitecturalBackdrop
import com.example.maskan.ui.components.LiquidGlassButton
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.MaskanMark
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PortalAuthScreen(
    isDark: Boolean,
    initialSignUp: Boolean,
    initialRole: PortalRole,
    hostels: List<Hostel>,
    onToggleTheme: () -> Unit,
    onBack: () -> Unit,
    onLogin: (email: String, password: String, role: PortalRole) -> AuthOutcome,
    onSignUp: (name: String, email: String, password: String, role: PortalRole, hostelId: String) -> AuthOutcome,
    onEnterDemoAccount: (DemoAccount) -> Unit,
) {
    BackHandler(onBack = onBack)

    var isSignUp by remember { mutableStateOf(initialSignUp) }
    var role by remember { mutableStateOf(initialRole) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var selectedHostelId by remember { mutableStateOf(hostels.firstOrNull()?.id.orEmpty()) }
    var hostelMenuOpen by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val ext = MaskanThemeExtras.colors
    val selectedHostel = hostels.find { it.id == selectedHostelId } ?: hostels.firstOrNull()

    Box(modifier = Modifier.fillMaxSize()) {
        ArchitecturalBackdrop()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing),
        ) {
            Surface(
                color = MaterialTheme.colorScheme.background.copy(alpha = 0.78f),
                contentColor = MaterialTheme.colorScheme.onBackground,
                border = BorderStroke(0.5.dp, ext.cardBorder),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(60.dp)
                        .padding(horizontal = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("auth_back_button")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back to Maskan")
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        MaskanMark(modifier = Modifier.size(20.dp))
                        Text("Maskan", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                    }
                    IconButton(onClick = onToggleTheme) {
                        Icon(if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode, contentDescription = "Toggle theme")
                    }
                }
            }

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = 560.dp)
                    .align(Alignment.CenterHorizontally),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                item {
                    MaskanCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = if (isSignUp) "Create an account" else "Log in",
                                style = MaterialTheme.typography.headlineMedium,
                            )
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(MaterialTheme.colorScheme.secondary)
                                    .padding(3.dp),
                            ) {
                                listOf(false to "Log in", true to "Sign up").forEach { (signupFlag, label) ->
                                    val active = isSignUp == signupFlag
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.secondary)
                                            .clickable {
                                                isSignUp = signupFlag
                                                errorMsg = null
                                            }
                                            .padding(horizontal = 12.dp, vertical = 7.dp),
                                    ) {
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                            color = if (active) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(16.dp))

                        // Role Selector
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(IntrinsicSize.Max),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            val roleOptions = listOf(
                                PortalRole.STUDENT to Icons.Rounded.School,
                                PortalRole.OWNER to Icons.Rounded.Business,
                                PortalRole.DEVELOPER to Icons.Rounded.Terminal,
                            )
                            roleOptions.forEach { (opt, icon) ->
                                val active = role == opt
                                Surface(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .clickable {
                                            role = opt
                                            errorMsg = null
                                        }
                                        .testTag("auth_role_${opt.name.lowercase()}"),
                                    shape = RoundedCornerShape(12.dp),
                                    color = if (active) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.background,
                                    contentColor = if (active) MaterialTheme.colorScheme.onSecondary else MaterialTheme.colorScheme.onBackground,
                                    border = BorderStroke(
                                        width = if (active) 1.5.dp else 1.dp,
                                        color = if (active) MaterialTheme.colorScheme.primary else ext.cardBorder,
                                    ),
                                ) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Icon(icon, contentDescription = null, modifier = Modifier.size(20.dp))
                                        Spacer(Modifier.height(6.dp))
                                        Text(opt.label, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(14.dp))

                        if (isSignUp) {
                            OutlinedTextField(
                                value = name,
                                onValueChange = { name = it },
                                label = { Text("Full name") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("auth_name_input"),
                            )
                            Spacer(Modifier.height(10.dp))
                        }

                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("Email") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            modifier = Modifier.fillMaxWidth().testTag("auth_email_input"),
                        )
                        Spacer(Modifier.height(10.dp))

                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = { Text("Password") },
                            singleLine = true,
                            visualTransformation = PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                            modifier = Modifier.fillMaxWidth().testTag("auth_password_input"),
                        )

                        if (isSignUp && role != PortalRole.DEVELOPER && hostels.isNotEmpty()) {
                            Spacer(Modifier.height(10.dp))
                            ExposedDropdownMenuBox(
                                expanded = hostelMenuOpen,
                                onExpandedChange = { hostelMenuOpen = it },
                            ) {
                                OutlinedTextField(
                                    value = selectedHostel?.let { "${it.name} (${it.city})" }.orEmpty(),
                                    onValueChange = {},
                                    readOnly = true,
                                    label = { Text(if (role == PortalRole.STUDENT) "Hostel applying to" else "Hostel you manage") },
                                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = hostelMenuOpen) },
                                    modifier = Modifier
                                        .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                                        .fillMaxWidth(),
                                )
                                ExposedDropdownMenu(
                                    expanded = hostelMenuOpen,
                                    onDismissRequest = { hostelMenuOpen = false },
                                ) {
                                    hostels.forEach { h ->
                                        DropdownMenuItem(
                                            text = { Text("${h.name} (${h.city})") },
                                            onClick = {
                                                selectedHostelId = h.id
                                                hostelMenuOpen = false
                                            },
                                        )
                                    }
                                }
                            }
                        }

                        if (!errorMsg.isNullOrBlank()) {
                            Spacer(Modifier.height(10.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(ext.dangerContainer)
                                    .padding(10.dp),
                            ) {
                                Text(errorMsg.orEmpty(), style = MaterialTheme.typography.bodySmall, color = ext.onDangerContainer)
                            }
                        }

                        Spacer(Modifier.height(16.dp))

                        LiquidGlassButton(
                            onClick = {
                                val res = if (isSignUp) {
                                    onSignUp(name, email, password, role, selectedHostelId)
                                } else {
                                    onLogin(email, password, role)
                                }
                                if (res is AuthOutcome.Error) {
                                    errorMsg = res.message
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().testTag("auth_submit_button"),
                        ) {
                            Text(
                                if (isSignUp) "Sign up as ${role.label}" else "Log in as ${role.label}",
                                fontWeight = FontWeight.SemiBold,
                            )
                            Spacer(Modifier.width(6.dp))
                            Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(16.dp))
                        }

                        Spacer(Modifier.height(6.dp))
                        TextButton(
                            onClick = {
                                isSignUp = !isSignUp
                                errorMsg = null
                            },
                            modifier = Modifier.align(Alignment.CenterHorizontally),
                        ) {
                            Text(if (isSignUp) "Already registered? Log in" else "Don't have an account? Sign up")
                        }
                    }
                }

                // Demo logins card
                item {
                    MaskanCard {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.Key, contentDescription = null, modifier = Modifier.size(18.dp))
                            Text("Demo logins", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                        }
                        Spacer(Modifier.height(12.dp))
                        BUILT_IN_DEMO_ACCOUNTS.forEach { acc ->
                            val highlighted = acc.role == role
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp),
                                shape = RoundedCornerShape(12.dp),
                                color = if (highlighted) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.background,
                                contentColor = if (highlighted) MaterialTheme.colorScheme.onSecondary else MaterialTheme.colorScheme.onBackground,
                                border = BorderStroke(1.dp, if (highlighted) MaterialTheme.colorScheme.primary else ext.cardBorder),
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = acc.role.label.uppercase(),
                                            style = MaterialTheme.typography.labelLarge,
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            OutlinedButton(
                                                onClick = {
                                                    isSignUp = false
                                                    role = acc.role
                                                    email = acc.email
                                                    password = acc.password
                                                    errorMsg = null
                                                },
                                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                                shape = RoundedCornerShape(8.dp),
                                            ) {
                                                Text("Fill", style = MaterialTheme.typography.labelMedium)
                                            }
                                            Button(
                                                onClick = { onEnterDemoAccount(acc) },
                                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                                shape = RoundedCornerShape(8.dp),
                                            ) {
                                                Text("Enter", style = MaterialTheme.typography.labelMedium)
                                            }
                                        }
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        text = "${acc.email}  ·  ${acc.password}",
                                        style = MaterialTheme.typography.bodySmall.copy(fontFamily = JetBrainsMono),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
