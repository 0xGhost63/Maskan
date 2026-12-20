package com.example.maskan.ui.screens

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Bed
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.maskan.data.model.PortalRole
import com.example.maskan.ui.components.ArchitecturalBackdrop
import com.example.maskan.ui.components.LiquidGlassButton
import com.example.maskan.ui.components.LiquidGlassPill
import com.example.maskan.ui.components.MaskanCard
import com.example.maskan.ui.components.MaskanMark
import com.example.maskan.ui.theme.MaskanThemeExtras
import com.example.maskan.ui.theme.PlayfairDisplay

private data class FeatureSpec(val icon: ImageVector, val title: String, val desc: String)
private data class FaqSpec(val q: String, val a: String)

private val LANDING_FEATURES = listOf(
    FeatureSpec(
        Icons.Rounded.Shield,
        "Residents & Identity",
        "Structured student registration with 13-digit CNIC verification, guardian & institute details, and private roommate directories.",
    ),
    FeatureSpec(
        Icons.Rounded.Bed,
        "Rooms & Atomic Occupancy",
        "Organize floors, rooms, and individual beds with transactional occupancy locks so two admins never double-book the last bed.",
    ),
    FeatureSpec(
        Icons.Rounded.Payments,
        "Rent, Receipts & Deposits",
        "Deterministic monthly invoices in integer PKR paisa, Safepay or manual proof verification, serial receipts, and separate deposit liability.",
    ),
    FeatureSpec(
        Icons.Rounded.Restaurant,
        "Mess & Safepay Dining",
        "Collect daily meal payments or monthly mess plans straight through Safepay Pakistan checkout, with one-click payment undo.",
    ),
    FeatureSpec(
        Icons.Rounded.ReceiptLong,
        "Requests & 3D Floor Alerts",
        "Inspect room maintenance queries directly on a customizable 3D hostel model with confidential staff-complaint isolation.",
    ),
    FeatureSpec(
        Icons.Rounded.AccountBalanceWallet,
        "Staff, Payroll & Ledger",
        "One payroll obligation per employee-period, hostel expenses, cash vs. accrual profit reporting, and formula-safe exports.",
    ),
)

private val LANDING_FAQS = listOf(
    FaqSpec(
        "How does Maskan prevent double-booking a bed?",
        "Every bed assignment and transfer runs inside an atomic transaction that verifies per-student occupancy locks and updates the bed, assignment history, and occupancy summary together.",
    ),
    FaqSpec(
        "Are security deposits counted as operating rent revenue?",
        "No. Security deposits sit in a dedicated Deposit Liability account. Refunds and evidence-backed deductions adjust liability cleanly without inflating operating rent revenue.",
    ),
    FaqSpec(
        "How do students pay rent and daily mess bills?",
        "Students pay rent invoices and daily or monthly mess charges via Maskan Safepay Pakistan Checkout supporting JazzCash, Easypaisa, Raast, and Visa/Mastercard/PayPak, or upload manual bank proof.",
    ),
    FaqSpec(
        "Can staff view confidential complaints filed against them?",
        "No. Staff complaints are marked confidential and routed to a restricted owner/manager collection, blocking assignment or visibility for any named staff member.",
    ),
    FaqSpec(
        "Can we test Admin, Student, and Dev roles before going live?",
        "Yes. Log in as a Student, Hostel Admin or Developer with the demo accounts shown on the login page (student@maskan.demo / student123, admin@maskan.demo / admin123, dev@maskan.demo / dev123), or sign up with your own details.",
    ),
)

@Composable
fun LandingScreen(
    isDark: Boolean,
    onToggleTheme: () -> Unit,
    onSignIn: () -> Unit,
    onSignUp: () -> Unit,
    onEnterDemo: (PortalRole) -> Unit,
) {
    var openFaq by remember { mutableIntStateOf(0) }
    val ext = MaskanThemeExtras.colors
    val headerBg = if (ext.isDark) Color(0x8C0A0A0A) else Color(0x99FFFFFF)

    Box(modifier = Modifier.fillMaxSize()) {
        ArchitecturalBackdrop()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing),
        ) {
            // Sticky Glass Header matching LandingView.tsx
            Surface(
                color = headerBg,
                contentColor = MaterialTheme.colorScheme.onBackground,
                border = BorderStroke(0.5.dp, ext.cardBorder.copy(alpha = 0.6f)),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(64.dp)
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        MaskanMark(modifier = Modifier.size(24.dp))
                        Text(
                            text = "Maskan",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp),
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        IconButton(
                            onClick = onToggleTheme,
                            modifier = Modifier.testTag("theme_toggle_button"),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(MaterialTheme.colorScheme.secondary),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode,
                                    contentDescription = "Toggle theme",
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                        LiquidGlassButton(
                            onClick = onSignIn,
                            outline = true,
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                            modifier = Modifier.testTag("landing_login_button"),
                        ) {
                            Text("Log In", style = MaterialTheme.typography.labelLarge)
                        }
                        LiquidGlassButton(
                            onClick = onSignUp,
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                            modifier = Modifier.testTag("landing_signup_button"),
                        ) {
                            Text("Sign Up", style = MaterialTheme.typography.labelLarge)
                            Spacer(Modifier.width(2.dp))
                            Icon(Icons.Rounded.ChevronRight, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = 720.dp)
                    .align(Alignment.CenterHorizontally),
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 28.dp),
                verticalArrangement = Arrangement.spacedBy(24.dp),
            ) {
                // Centered Editorial Monochrome Hero (matches LandingView.tsx)
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        LiquidGlassPill {
                            Box(
                                modifier = Modifier
                                    .padding(start = 8.dp)
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(ext.success),
                            )
                            Text(
                                text = "Hostel Operations & Ledger Platform",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onBackground,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            )
                        }

                        Spacer(Modifier.height(22.dp))

                        Text(
                            text = buildAnnotatedString {
                                append("Calm, ")
                                withStyle(
                                    SpanStyle(
                                        fontFamily = PlayfairDisplay,
                                        fontStyle = FontStyle.Italic,
                                        fontWeight = FontWeight.Normal,
                                    ),
                                ) {
                                    append("organized")
                                }
                                append("\nhostel living in one place.")
                            },
                            fontSize = 36.sp,
                            lineHeight = 42.sp,
                            letterSpacing = (-0.8).sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center,
                            color = MaterialTheme.colorScheme.onBackground,
                        )

                        Spacer(Modifier.height(14.dp))

                        Text(
                            text = "Multi-tenant hostel management for student onboarding, atomic bed occupancy, rent & security deposits, Safepay mess payments, 3D floor alerts, and staff payroll.",
                            style = MaterialTheme.typography.bodyLarge,
                            textAlign = TextAlign.Center,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.widthIn(max = 520.dp),
                        )

                        Spacer(Modifier.height(24.dp))

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            LiquidGlassButton(
                                onClick = onSignUp,
                                contentPadding = PaddingValues(horizontal = 24.dp, vertical = 14.dp),
                            ) {
                                Text("Get Started", style = MaterialTheme.typography.labelLarge)
                                Spacer(Modifier.width(6.dp))
                                Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(16.dp))
                            }
                            LiquidGlassButton(
                                onClick = { onEnterDemo(PortalRole.OWNER) },
                                outline = true,
                                contentPadding = PaddingValues(horizontal = 22.dp, vertical = 14.dp),
                                modifier = Modifier.testTag("demo_owner_hero_button"),
                            ) {
                                Text("Try Demo", style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }

                // Features section
                item {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            text = "FEATURES",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Everything your hostel needs",
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onBackground,
                            textAlign = TextAlign.Center,
                        )
                    }
                }

                itemsIndexed(LANDING_FEATURES) { _, feat ->
                    MaskanCard {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(MaterialTheme.colorScheme.secondary),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    feat.icon,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onBackground,
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    feat.title,
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    feat.desc,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }

                // Why Maskan / Role Portals
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text(
                                text = "WHY MASKAN",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "Dedicated portal for every role",
                                style = MaterialTheme.typography.headlineMedium,
                                color = MaterialTheme.colorScheme.onBackground,
                                textAlign = TextAlign.Center,
                            )
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(IntrinsicSize.Max),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            PortalMiniCard(
                                icon = Icons.Rounded.School,
                                title = "Student",
                                desc = "Rent, Safepay mess & requests",
                                onClick = { onEnterDemo(PortalRole.STUDENT) },
                                modifier = Modifier.weight(1f).fillMaxHeight().testTag("demo_student_button"),
                            )
                            PortalMiniCard(
                                icon = Icons.Rounded.Business,
                                title = "Admin",
                                desc = "Beds, ledger & analytics",
                                onClick = { onEnterDemo(PortalRole.OWNER) },
                                modifier = Modifier.weight(1f).fillMaxHeight().testTag("demo_owner_button"),
                            )
                            PortalMiniCard(
                                icon = Icons.Rounded.Terminal,
                                title = "Developer",
                                desc = "Lifecycle, jobs & audit log",
                                onClick = { onEnterDemo(PortalRole.DEVELOPER) },
                                modifier = Modifier.weight(1f).fillMaxHeight().testTag("demo_dev_button"),
                            )
                        }
                    }
                }

                // FAQs
                item {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            text = "FAQ",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Common questions",
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onBackground,
                            textAlign = TextAlign.Center,
                        )
                    }
                }

                itemsIndexed(LANDING_FAQS) { index, faq ->
                    val expanded = openFaq == index
                    MaskanCard(
                        modifier = Modifier.testTag("faq_item_$index"),
                        onClick = { openFaq = if (expanded) -1 else index },
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = faq.q,
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.weight(1f).padding(end = 8.dp),
                            )
                            Icon(
                                imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                contentDescription = if (expanded) "Collapse answer" else "Expand answer",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        AnimatedVisibility(visible = expanded) {
                            Column(modifier = Modifier.padding(top = 10.dp)) {
                                HorizontalDivider(color = ext.cardBorder)
                                Spacer(Modifier.height(10.dp))
                                Text(
                                    text = faq.a,
                                    style = MaterialTheme.typography.bodySmall.copy(lineHeight = 19.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }

                // Clean Minimal Footer (no docs button)
                item {
                    HorizontalDivider(color = ext.cardBorder)
                    Spacer(Modifier.height(16.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MaskanMark(modifier = Modifier.size(18.dp), color = MaterialTheme.colorScheme.onBackground)
                            Text("Maskan", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onBackground)
                        }
                        Text(
                            "Hostel Operations & Ledger",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                }
            }
        }
    }
}

@Composable
private fun PortalMiniCard(
    icon: ImageVector,
    title: String,
    desc: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MaskanCard(modifier = modifier, onClick = onClick) {
        Icon(icon, contentDescription = title, tint = MaterialTheme.colorScheme.onBackground, modifier = Modifier.size(20.dp))
        Spacer(Modifier.height(8.dp))
        Text(
            title,
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Spacer(Modifier.height(2.dp))
        Text(
            desc,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            minLines = 2,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
