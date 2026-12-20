package com.example.maskan.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apartment
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.maskan.data.model.Bed
import com.example.maskan.data.model.BedStatus
import com.example.maskan.data.model.HostelRequest
import com.example.maskan.data.model.RequestStatus
import com.example.maskan.data.model.Room
import com.example.maskan.ui.theme.JetBrainsMono
import com.example.maskan.ui.theme.MaskanThemeExtras
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

@Composable
fun MaskanMark(
    modifier: Modifier = Modifier.size(24.dp),
    color: Color = MaterialTheme.colorScheme.onBackground,
) {
    Canvas(modifier = modifier) {
        val sx = size.width / 256f
        val sy = size.height / 256f

        val outerRoof = Path().apply {
            moveTo(44f * sx, 204f * sy)
            lineTo(44f * sx, 92f * sy)
            lineTo(128f * sx, 40f * sy)
            lineTo(212f * sx, 92f * sy)
            lineTo(212f * sx, 204f * sy)
        }
        drawPath(
            path = outerRoof,
            color = color,
            style = Stroke(width = 22f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )

        val innerArch = Path().apply {
            moveTo(92f * sx, 204f * sy)
            lineTo(92f * sx, 136f * sy)
            lineTo(128f * sx, 112f * sy)
            lineTo(164f * sx, 136f * sy)
            lineTo(164f * sx, 204f * sy)
        }
        drawPath(
            path = innerArch,
            color = color,
            style = Stroke(width = 20f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )

        drawCircle(
            color = color,
            radius = 10f * sx,
            center = Offset(128f * sx, 76f * sy),
        )
    }
}

/**
 * Matches IntroBackdrop (RibbonGlow + 24px architectural grid with elliptical radial fade)
 * from the original React web app (LandingView.tsx & index.css).
 */
@Composable
fun ArchitecturalBackdrop(modifier: Modifier = Modifier) {
    val ext = MaskanThemeExtras.colors
    val baseBg = if (ext.isDark) Color(0xFF0A0A0A) else Color(0xFFF8FAFC)
    val c1 = if (ext.isDark) Color(0xFF1E1B4B) else Color(0xFF6366F1)
    val c2 = if (ext.isDark) Color(0xFF312E81) else Color(0xFF312E81)

    val transition = rememberInfiniteTransition(label = "ribbon_glow")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 14000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "ribbon_phase",
    )

    Canvas(modifier = modifier.fillMaxSize().background(baseBg)) {
        val w = size.width
        val h = size.height

        // Flowing translucent silk ribbon #1
        val ribbonAlpha1 = if (ext.isDark) 0.55f else 0.14f
        val p1 = Path().apply {
            val baseY = h * 0.18f
            moveTo(0f, baseY + sin(phase) * 32f)
            cubicTo(
                w * 0.30f, baseY - 70f + cos(phase * 0.8f) * 40f,
                w * 0.68f, baseY + 95f + sin(phase * 1.1f) * 36f,
                w, baseY - 25f + cos(phase) * 28f,
            )
            lineTo(w, baseY + 145f + sin(phase) * 24f)
            cubicTo(
                w * 0.65f, baseY + 230f + cos(phase) * 32f,
                w * 0.30f, baseY + 80f + sin(phase * 0.9f) * 35f,
                0f, baseY + 165f + cos(phase) * 28f,
            )
            close()
        }
        drawPath(
            path = p1,
            brush = Brush.linearGradient(
                colors = listOf(c1.copy(alpha = 0f), c1.copy(alpha = ribbonAlpha1), c2.copy(alpha = ribbonAlpha1 * 0.7f), Color.Transparent),
                start = Offset(0f, 0f),
                end = Offset(w, h * 0.45f),
            ),
        )

        // Flowing translucent silk ribbon #2
        val ribbonAlpha2 = if (ext.isDark) 0.38f else 0.10f
        val p2 = Path().apply {
            val baseY = h * 0.32f
            moveTo(0f, baseY + cos(phase * 0.7f) * 26f)
            cubicTo(
                w * 0.36f, baseY + 85f + sin(phase) * 34f,
                w * 0.72f, baseY - 60f + cos(phase * 1.2f) * 30f,
                w, baseY + 35f + sin(phase * 0.8f) * 24f,
            )
            lineTo(w, baseY + 160f)
            cubicTo(
                w * 0.70f, baseY + 80f + sin(phase) * 22f,
                w * 0.35f, baseY + 200f + cos(phase) * 26f,
                0f, baseY + 120f,
            )
            close()
        }
        drawPath(
            path = p2,
            brush = Brush.linearGradient(
                colors = listOf(Color.Transparent, c2.copy(alpha = ribbonAlpha2), c1.copy(alpha = ribbonAlpha2 * 0.8f), Color.Transparent),
                start = Offset(w, h * 0.15f),
                end = Offset(0f, h * 0.65f),
            ),
        )

        // Soft upper radial aura
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(c1.copy(alpha = if (ext.isDark) 0.28f else 0.11f), Color.Transparent),
                center = Offset(w * 0.5f, 0f),
                radius = w * 0.9f,
            ),
            radius = w * 0.9f,
            center = Offset(w * 0.5f, 0f),
        )

        // 24dp architectural grid fading elliptically from top-center
        val step = 24.dp.toPx()
        val maxY = h * 0.55f
        val gridBase = if (ext.isDark) Color(0x22FFFFFF) else Color(0x160F172A)
        var x = 0f
        while (x < w) {
            drawLine(
                brush = Brush.verticalGradient(
                    colors = listOf(gridBase, Color.Transparent),
                    startY = 0f,
                    endY = maxY,
                ),
                start = Offset(x, 0f),
                end = Offset(x, maxY),
                strokeWidth = 1f,
            )
            x += step
        }
        var y = 0f
        while (y < maxY) {
            val fade = (1f - (y / maxY)).coerceIn(0f, 1f)
            drawLine(
                color = gridBase.copy(alpha = gridBase.alpha * fade),
                start = Offset(0f, y),
                end = Offset(w, y),
                strokeWidth = 1f,
            )
            y += step
        }
    }
}

/**
 * Translucent LiquidGlassPill matching liquid-glass-button.tsx
 */
@Composable
fun LiquidGlassPill(
    modifier: Modifier = Modifier,
    content: @Composable RowScope.() -> Unit,
) {
    val ext = MaskanThemeExtras.colors
    val fill = if (ext.isDark) Color(0x99171717) else Color(0xCCFFFFFF)
    val rim = if (ext.isDark) Color(0x33FFFFFF) else Color(0x1F0A0A0A)
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(50),
        color = fill,
        contentColor = MaterialTheme.colorScheme.onBackground,
        border = BorderStroke(1.dp, rim),
        shadowElevation = if (ext.isDark) 0.dp else 2.dp,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(2.dp),
            content = content,
        )
    }
}

/**
 * Crisp LiquidButton matching the web app's monochrome liquid-glass CTA styling
 */
@Composable
fun LiquidGlassButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    outline: Boolean = false,
    shape: RoundedCornerShape = RoundedCornerShape(50),
    contentPadding: PaddingValues = PaddingValues(horizontal = 18.dp, vertical = 10.dp),
    content: @Composable RowScope.() -> Unit,
) {
    val ext = MaskanThemeExtras.colors
    val bgBrush = when {
        outline && ext.isDark -> Brush.verticalGradient(listOf(Color(0x5527272A), Color(0x33171717)))
        outline -> Brush.verticalGradient(listOf(Color(0xE6FFFFFF), Color(0xCCF4F4F5)))
        ext.isDark -> Brush.verticalGradient(listOf(Color(0xFFF5F5F5), Color(0xFFD4D4D8)))
        else -> Brush.verticalGradient(listOf(Color(0xFF262626), Color(0xFF0A0A0A)))
    }
    val borderColor = when {
        outline && ext.isDark -> Color(0x3DFFFFFF)
        outline -> Color(0x260A0A0A)
        ext.isDark -> Color(0x66FFFFFF)
        else -> Color(0x33000000)
    }
    val contentColor = when {
        outline -> MaterialTheme.colorScheme.onBackground
        ext.isDark -> Color(0xFF0A0A0A)
        else -> Color(0xFFFAFAFA)
    }

    Box(
        modifier = modifier
            .heightIn(min = 48.dp)
            .clip(shape)
            .background(bgBrush)
            .border(1.dp, borderColor, shape)
            .clickable(onClick = onClick)
            .padding(contentPadding),
        contentAlignment = Alignment.Center,
    ) {
        CompositionLocalProvider(LocalContentColor provides contentColor) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                content = content,
            )
        }
    }
}

@Composable
fun MaskanCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val ext = MaskanThemeExtras.colors
    val cardColor = if (ext.isDark) Color(0xD9171717) else Color(0xEBFFFFFF)
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
        shape = RoundedCornerShape(14.dp),
        color = cardColor,
        contentColor = MaterialTheme.colorScheme.onSurface,
        border = BorderStroke(1.dp, ext.cardBorder),
        shadowElevation = if (ext.isDark) 0.dp else 1.dp,
    ) {
        Column(modifier = Modifier.padding(16.dp), content = content)
    }
}

enum class PillTone { NEUTRAL, SUCCESS, WARNING, DANGER, INDIGO }

@Composable
fun StatusPill(
    text: String,
    tone: PillTone = PillTone.NEUTRAL,
    modifier: Modifier = Modifier,
) {
    val ext = MaskanThemeExtras.colors
    val (bg, fg) = when (tone) {
        PillTone.SUCCESS -> ext.successContainer to ext.onSuccessContainer
        PillTone.WARNING -> ext.warningContainer to ext.onWarningContainer
        PillTone.DANGER -> ext.dangerContainer to ext.onDangerContainer
        PillTone.INDIGO -> ext.indigoContainer to ext.onIndigoContainer
        PillTone.NEUTRAL -> MaterialTheme.colorScheme.secondary to MaterialTheme.colorScheme.onSecondary
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(bg)
            .padding(horizontal = 9.dp, vertical = 3.dp),
    ) {
        Text(
            text = text.uppercase(),
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
            color = fg,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun KpiTile(
    label: String,
    value: String,
    subtitle: String? = null,
    valueColor: Color = MaterialTheme.colorScheme.onSurface,
    icon: ImageVector? = null,
    modifier: Modifier = Modifier,
) {
    MaskanCard(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
        Spacer(Modifier.height(6.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
            color = valueColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (!subtitle.isNullOrBlank()) {
            Spacer(Modifier.height(2.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun SectionHeader(
    title: String,
    subtitle: String? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onBackground,
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        if (trailing != null) {
            Spacer(Modifier.width(8.dp))
            trailing()
        }
    }
}

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    message: String,
) {
    MaskanCard {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(32.dp),
            )
            Spacer(Modifier.height(8.dp))
            Text(title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
            Spacer(Modifier.height(4.dp))
            Text(message, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

/**
 * Clean Safepay-backed meal payment badge replacing dummy QR graphics.
 * Reflects the web version's Safepay Pakistan Checkout / monthly plan dining entitlement flow.
 */
@Composable
fun SafepayDiningBadge(
    isSubscriptionCovered: Boolean,
    isServed: Boolean,
    modifier: Modifier = Modifier,
) {
    val ext = MaskanThemeExtras.colors
    val (bg, fg, icon, label) = when {
        isServed -> listOf(MaterialTheme.colorScheme.secondary, MaterialTheme.colorScheme.onSurfaceVariant, Icons.Rounded.CheckCircle, "SERVED")
        isSubscriptionCovered -> listOf(ext.indigoContainer, ext.onIndigoContainer, Icons.Rounded.VerifiedUser, "PLAN")
        else -> listOf(ext.successContainer, ext.onSuccessContainer, Icons.Rounded.Payments, "SAFEPAY")
    }
    Box(
        modifier = modifier
            .size(64.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(bg as Color)
            .border(1.dp, (fg as Color).copy(alpha = 0.2f), RoundedCornerShape(12.dp)),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                imageVector = icon as ImageVector,
                contentDescription = label as String,
                tint = fg,
                modifier = Modifier.size(24.dp),
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                color = fg,
                maxLines = 1,
            )
        }
    }
}

/**
 * Interactive 3D Isometric Hostel Building Model (drag horizontally to orbit!).
 * Closely mirrors Hostel3DModel.tsx / Hostel3DViewport.tsx using native Compose Canvas 3D projection.
 */
@Composable
fun HostelFloorOverview(
    rooms: List<Room>,
    beds: List<Bed>,
    requests: List<HostelRequest>,
    selectedRoomId: String?,
    onSelectRoom: (Room) -> Unit,
) {
    val ext = MaskanThemeExtras.colors
    if (rooms.isEmpty()) {
        EmptyStateCard(
            icon = Icons.Rounded.Apartment,
            title = "No rooms yet",
            message = "Register rooms to visualize building floor occupancy.",
        )
        return
    }

    var yawDeg by remember { mutableFloatStateOf(-36f) }
    val floors = remember(rooms) { rooms.groupBy { it.floor }.toSortedMap() }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // 3D Orbit Canvas
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(210.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(if (ext.isDark) Color(0xFF0D0D12) else Color(0xFFF4F4F8))
                .border(1.dp, ext.cardBorder, RoundedCornerShape(14.dp))
                .pointerInput(Unit) {
                    detectHorizontalDragGestures { _, dragAmount ->
                        yawDeg = (yawDeg + dragAmount * 0.45f).coerceIn(-75f, 15f)
                    }
                },
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val cx = size.width * 0.5f
                val cy = size.height * 0.78f
                val rad = yawDeg * (PI / 180.0).toFloat()
                val cosA = cos(rad)
                val sinA = sin(rad)
                val scale = size.width.coerceAtMost(size.height * 1.9f) / 6.2f

                fun project(x: Float, y: Float, z: Float): Offset {
                    val rx = x * cosA - z * sinA
                    val rz = x * sinA + z * cosA
                    val px = cx + rx * scale
                    val py = cy + rz * scale * 0.42f - y * scale * 0.72f
                    return Offset(px, py)
                }

                fun drawBox3D(
                    x0: Float,
                    y0: Float,
                    z0: Float,
                    dx: Float,
                    dy: Float,
                    dz: Float,
                    top: Color,
                    left: Color,
                    right: Color,
                    stroke: Color,
                ) {
                    val p000 = project(x0, y0, z0)
                    val p100 = project(x0 + dx, y0, z0)
                    val p101 = project(x0 + dx, y0, z0 + dz)
                    val p001 = project(x0, y0, z0 + dz)
                    val p010 = project(x0, y0 + dy, z0)
                    val p110 = project(x0 + dx, y0 + dy, z0)
                    val p111 = project(x0 + dx, y0 + dy, z0 + dz)
                    val p011 = project(x0, y0 + dy, z0 + dz)

                    // Left face
                    val fLeft = Path().apply { moveTo(p000.x, p000.y); lineTo(p001.x, p001.y); lineTo(p011.x, p011.y); lineTo(p010.x, p010.y); close() }
                    drawPath(fLeft, left)
                    drawPath(fLeft, stroke, style = Stroke(1f))

                    // Front face
                    val fFront = Path().apply { moveTo(p001.x, p001.y); lineTo(p101.x, p101.y); lineTo(p111.x, p111.y); lineTo(p011.x, p011.y); close() }
                    drawPath(fFront, right)
                    drawPath(fFront, stroke, style = Stroke(1f))

                    // Right face
                    val fRight = Path().apply { moveTo(p100.x, p100.y); lineTo(p101.x, p101.y); lineTo(p111.x, p111.y); lineTo(p110.x, p110.y); close() }
                    drawPath(fRight, right.copy(alpha = (right.alpha * 0.85f)))
                    drawPath(fRight, stroke, style = Stroke(1f))

                    // Top face
                    val fTop = Path().apply { moveTo(p010.x, p010.y); lineTo(p110.x, p110.y); lineTo(p111.x, p111.y); lineTo(p011.x, p011.y); close() }
                    drawPath(fTop, top)
                    drawPath(fTop, stroke, style = Stroke(1.2f))
                }

                // Draw ground plinth
                val slabColor = if (ext.isDark) Color(0xFF1F1F28) else Color(0xFFE4E4E7)
                val slabStroke = if (ext.isDark) Color(0x33FFFFFF) else Color(0x220F172A)
                drawBox3D(-2.3f, -0.14f, -1.2f, 4.6f, 0.14f, 2.4f, slabColor, slabColor.copy(alpha = 0.8f), slabColor.copy(alpha = 0.65f), slabStroke)

                floors.entries.forEachIndexed { floorIdx, (_, floorRooms) ->
                    val yBase = floorIdx * 1.15f
                    val count = floorRooms.size.coerceAtLeast(1)
                    val spanX = 4.0f
                    val gap = 0.22f
                    val roomW = (spanX - gap * (count - 1)) / count
                    val startX = -spanX / 2f

                    // Floor slab
                    drawBox3D(-2.15f, yBase, -1.05f, 4.3f, 0.08f, 2.1f, slabColor, slabColor.copy(alpha = 0.7f), slabColor.copy(alpha = 0.55f), slabStroke)

                    floorRooms.forEachIndexed { idx, room ->
                        val roomBeds = beds.filter { it.roomId == room.id }
                        val occupied = roomBeds.count { it.status == BedStatus.OCCUPIED }
                        val total = roomBeds.size
                        val activeAlerts = requests.count {
                            it.roomId == room.id &&
                                it.status != RequestStatus.RESOLVED &&
                                it.status != RequestStatus.CLOSED &&
                                !it.confidential
                        }
                        val isSelected = selectedRoomId == room.id

                        val baseCol = when {
                            activeAlerts > 0 -> Color(0xFFF59E0B)
                            total > 0 && occupied == total -> Color(0xFF6366F1)
                            occupied > 0 -> Color(0xFF10B981)
                            else -> if (ext.isDark) Color(0xFF3F3F46) else Color(0xFFCBD5E1)
                        }
                        val rx = startX + idx * (roomW + gap)
                        drawBox3D(
                            x0 = rx,
                            y0 = yBase + 0.08f,
                            z0 = -0.78f,
                            dx = roomW,
                            dy = 0.78f,
                            dz = 1.56f,
                            top = baseCol.copy(alpha = if (isSelected) 1f else 0.88f),
                            left = baseCol.copy(alpha = 0.62f),
                            right = baseCol.copy(alpha = 0.45f),
                            stroke = if (isSelected) (if (ext.isDark) Color.White else Color(0xFF0F172A)) else Color.White.copy(alpha = 0.25f),
                        )

                        // Floating maintenance alert beacon
                        if (activeAlerts > 0) {
                            val beacon = project(rx + roomW / 2f, yBase + 1.04f, 0f)
                            drawCircle(Color(0x55F59E0B), radius = 10f, center = beacon)
                            drawCircle(Color(0xFFF59E0B), radius = 4.5f, center = beacon)
                        }
                    }
                }
            }

            Text(
                text = "DRAG TO ORBIT · 3D VIEW",
                style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp),
            )
            // Legend
            Row(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                LegendDot("Full", Color(0xFF6366F1))
                LegendDot("Partial", Color(0xFF10B981))
                LegendDot("Alert", Color(0xFFF59E0B))
                LegendDot("Open", if (ext.isDark) Color(0xFF52525B) else Color(0xFFCBD5E1))
            }
        }

        // Interactive Room Chips per Floor
        floors.toSortedMap(reverseOrder()).forEach { (floorNum, floorRooms) ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Max),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "F$floorNum",
                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = JetBrainsMono),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.width(22.dp),
                )
                floorRooms.forEach { room ->
                    val roomBeds = beds.filter { it.roomId == room.id }
                    val occupied = roomBeds.count { it.status == BedStatus.OCCUPIED }
                    val activeAlerts = requests.count {
                        it.roomId == room.id &&
                            it.status != RequestStatus.RESOLVED &&
                            it.status != RequestStatus.CLOSED &&
                            !it.confidential
                    }
                    val isSelected = selectedRoomId == room.id
                    val pct = if (roomBeds.isNotEmpty()) (occupied * 100f / roomBeds.size).roundToInt() else 0
                    val accent = when {
                        activeAlerts > 0 -> ext.warning
                        roomBeds.isNotEmpty() && occupied == roomBeds.size -> ext.indigo
                        occupied > 0 -> ext.success
                        else -> MaterialTheme.colorScheme.onSurfaceVariant
                    }
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clickable { onSelectRoom(room) },
                        shape = RoundedCornerShape(10.dp),
                        color = if (isSelected) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.surface,
                        contentColor = MaterialTheme.colorScheme.onSurface,
                        border = BorderStroke(if (isSelected) 1.5.dp else 1.dp, if (isSelected) MaterialTheme.colorScheme.primary else ext.cardBorder),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Rm ${room.number}", style = MaterialTheme.typography.labelMedium.copy(fontFamily = JetBrainsMono, fontWeight = FontWeight.SemiBold))
                            Text("$pct%", style = MaterialTheme.typography.labelSmall, color = accent)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LegendDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        Box(modifier = Modifier.size(7.dp).clip(RoundedCornerShape(50)).background(color))
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
