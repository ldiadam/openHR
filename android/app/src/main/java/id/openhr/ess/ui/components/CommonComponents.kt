package id.openhr.ess.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.openhr.ess.ui.theme.LocalEssPalette
import kotlinx.coroutines.delay
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

fun tr(lang: String, id: String, en: String): String = if (lang == "id") id else en

fun Modifier.pressScale(pressedScale: Float = 0.97f): Modifier = composed {
    var pressed by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(
        targetValue = if (pressed) pressedScale else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium),
        label = "press_scale"
    )
    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .pointerInput(Unit) {
            detectTapGestures(
                onPress = {
                    pressed = true
                    tryAwaitRelease()
                    pressed = false
                }
            )
        }
}

@Composable
fun ShimmerBox(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 12.dp
) {
    val palette = LocalEssPalette.current
    val transition = rememberInfiniteTransition(label = "shimmer")
    val translate by transition.animateFloat(
        initialValue = 0f,
        targetValue = 900f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1100, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_x"
    )
    val brush = Brush.linearGradient(
        colors = listOf(palette.shimmerBase, palette.shimmerHighlight, palette.shimmerBase),
        start = Offset(translate - 300f, 0f),
        end = Offset(translate, 200f)
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(brush)
    )
}

@Composable
fun ListSkeletonCards(count: Int = 4) {
    val palette = LocalEssPalette.current
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        repeat(count) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.cardBorder)
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        ShimmerBox(modifier = Modifier.width(120.dp).height(14.dp), cornerRadius = 6.dp)
                        ShimmerBox(modifier = Modifier.width(64.dp).height(18.dp), cornerRadius = 8.dp)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ShimmerBox(modifier = Modifier.weight(1f).height(44.dp), cornerRadius = 10.dp)
                        ShimmerBox(modifier = Modifier.weight(1f).height(44.dp), cornerRadius = 10.dp)
                    }
                }
            }
        }
    }
}

@Composable
fun StatusPill(status: String, lang: String, lateMinutes: Int = 0) {
    val palette = LocalEssPalette.current
    val (bg, fg, label) = when (status.lowercase()) {
        "present" -> Triple(palette.successSurface, palette.success, tr(lang, "Hadir", "Present"))
        "late" -> Triple(
            palette.warningSurface,
            palette.warning,
            tr(lang, "Terlambat", "Late") + if (lateMinutes > 0) " ${lateMinutes}m" else ""
        )
        "early_leave" -> Triple(
            if (palette.isDark) Color(0xFF2E1065) else Color(0xFFF5F3FF),
            if (palette.isDark) Color(0xFFC4B5FD) else Color(0xFF7C3AED),
            tr(lang, "Pulang Awal", "Early Leave")
        )
        "on_leave" -> Triple(palette.accentSurface, palette.accent, tr(lang, "Cuti", "On Leave"))
        "sick" -> Triple(
            if (palette.isDark) Color(0xFF1E1B4B) else Color(0xFFEEF2FF),
            if (palette.isDark) Color(0xFFA5B4FC) else Color(0xFF4F46E5),
            tr(lang, "Sakit", "Sick")
        )
        "absent" -> Triple(palette.dangerSurface, palette.danger, tr(lang, "Alpa", "Absent"))
        "approved" -> Triple(palette.successSurface, palette.success, tr(lang, "Disetujui", "Approved"))
        "report_submitted" -> Triple(palette.accentSurface, palette.accent, tr(lang, "Realisasi Dikirim", "Report Submitted"))
        "report_approved" -> Triple(palette.successSurface, palette.success, tr(lang, "Realisasi Disetujui", "Report Approved"))
        "report_rejected" -> Triple(palette.dangerSurface, palette.danger, tr(lang, "Perlu Revisi", "Report Returned"))
        "cancelled" -> Triple(palette.subtleSurface, palette.textMuted, tr(lang, "Dibatalkan", "Cancelled"))
        "paid" -> Triple(palette.accentSurface, palette.accent, tr(lang, "Dibayar", "Paid"))
        "rejected" -> Triple(palette.dangerSurface, palette.danger, tr(lang, "Ditolak", "Rejected"))
        "pending" -> Triple(palette.warningSurface, palette.warning, tr(lang, "Menunggu", "Pending"))
        else -> Triple(palette.subtleSurface, palette.textSecondary, status)
    }

    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(bg)
            .border(1.dp, fg.copy(alpha = 0.25f), RoundedCornerShape(50))
            .padding(horizontal = 9.dp, vertical = 3.dp)
    ) {
        Text(
            text = label,
            color = fg,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
fun FeedbackBanner(
    message: String,
    isError: Boolean,
    autoDismiss: Boolean = true,
    onDismiss: () -> Unit
) {
    val palette = LocalEssPalette.current
    val bg = if (isError) palette.dangerSurface else palette.successSurface
    val fg = if (isError) palette.danger else palette.success

    LaunchedEffect(message, isError, autoDismiss) {
        if (autoDismiss) {
            delay(2800L)
            onDismiss()
        }
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = autoDismiss) { onDismiss() },
        shape = RoundedCornerShape(16.dp),
        color = bg,
        border = BorderStroke(1.dp, fg.copy(alpha = 0.25f)),
        shadowElevation = 4.dp
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = if (isError) Icons.Default.ErrorOutline else Icons.Default.CheckCircle,
                contentDescription = null,
                tint = fg,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = message,
                color = fg,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
fun OfflineQueueBanner(
    isOnline: Boolean,
    pendingCount: Int,
    syncing: Boolean,
    lang: String,
    onSyncNow: () -> Unit
) {
    if (isOnline && pendingCount == 0) return

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFFD97706))
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.weight(1f)
        ) {
            Icon(
                imageVector = if (!isOnline) Icons.Default.CloudOff else Icons.Default.Sync,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(16.dp)
            )
            Text(
                text = if (!isOnline) {
                    tr(
                        lang,
                        "Mode offline · Presensi akan diantrekan ($pendingCount)",
                        "Offline mode · Punches queued ($pendingCount)"
                    )
                } else {
                    tr(
                        lang,
                        "$pendingCount presensi offline siap disinkron",
                        "$pendingCount offline punches ready to sync"
                    )
                },
                color = Color.White,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold
            )
        }

        if (isOnline && pendingCount > 0) {
            TextButton(
                onClick = onSyncNow,
                enabled = !syncing,
                colors = ButtonDefaults.textButtonColors(
                    containerColor = Color.White,
                    contentColor = Color(0xFFD97706)
                ),
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
                modifier = Modifier.height(28.dp)
            ) {
                Text(
                    text = if (syncing) tr(lang, "Menyinkron...", "Syncing...") else tr(lang, "Sinkron", "Sync"),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppDatePickerDialog(
    initialDate: String,
    lang: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    val initialMillis = remember(initialDate) {
        runCatching {
            LocalDate.parse(initialDate.take(10))
                .atStartOfDay(ZoneOffset.UTC)
                .toInstant()
                .toEpochMilli()
        }.getOrElse { System.currentTimeMillis() }
    }
    val state = rememberDatePickerState(initialSelectedDateMillis = initialMillis)

    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(
                onClick = {
                    val millis = state.selectedDateMillis ?: initialMillis
                    val date = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate().toString()
                    onConfirm(date)
                }
            ) {
                Text(tr(lang, "Pilih", "Select"), fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(tr(lang, "Batal", "Cancel"))
            }
        }
    ) {
        DatePicker(state = state)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppTimePickerDialog(
    initialTime: String,
    title: String,
    lang: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    val parts = initialTime.split(":")
    val initHour = parts.getOrNull(0)?.toIntOrNull()?.coerceIn(0, 23) ?: 8
    val initMin = parts.getOrNull(1)?.toIntOrNull()?.coerceIn(0, 59) ?: 30
    val state = rememberTimePickerState(initialHour = initHour, initialMinute = initMin, is24Hour = true)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, fontWeight = FontWeight.Bold, fontSize = 15.sp) },
        text = {
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                TimePicker(state = state)
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val formatted = "%02d:%02d".format(state.hour, state.minute)
                    onConfirm(formatted)
                }
            ) {
                Text(tr(lang, "Pilih", "Select"), fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(tr(lang, "Batal", "Cancel"))
            }
        }
    )
}

fun Modifier.claySurface(
    cornerRadius: Dp = 24.dp,
    lipDp: Dp = 3.dp,
    shadowDp: Dp = 8.dp
): Modifier = composed {
    val palette = LocalEssPalette.current
    val shape = RoundedCornerShape(cornerRadius)
    val lipColor = if (palette.isDark) Color(0x45000000) else Color(0x180F172A)
    val highlightColor = if (palette.isDark) Color(0x18FFFFFF) else Color(0xF5FFFFFF)
    val borderColor = if (palette.isDark) palette.cardBorder else Color(0xF0FFFFFF)
    this
        .shadow(elevation = shadowDp, shape = shape, ambientColor = Color(0x1F0F172A), spotColor = Color(0x280F172A))
        .clip(shape)
        .background(
            Brush.verticalGradient(
                listOf(
                    palette.card,
                    if (palette.isDark) palette.card else Color(0xFFF8FAFC)
                )
            )
        )
        .border(1.dp, borderColor, shape)
        .drawWithContent {
            drawContent()
            val lipPx = lipDp.toPx()
            val radiusPx = cornerRadius.toPx()
            drawRoundRect(
                color = highlightColor,
                topLeft = Offset(0f, 0f),
                size = Size(size.width, 2.dp.toPx()),
                cornerRadius = CornerRadius(radiusPx, radiusPx)
            )
            drawRoundRect(
                color = lipColor,
                topLeft = Offset(0f, size.height - lipPx),
                size = Size(size.width, lipPx),
                cornerRadius = CornerRadius(radiusPx, radiusPx)
            )
        }
}

fun Modifier.clayTile(
    backgroundColor: Color,
    cornerRadius: Dp = 18.dp
): Modifier = composed {
    val palette = LocalEssPalette.current
    val shape = RoundedCornerShape(cornerRadius)
    val lipColor = if (palette.isDark) Color(0x40000000) else Color(0x160F172A)
    val borderColor = if (palette.isDark) palette.cardBorder else Color(0xF5FFFFFF)
    this
        .pressScale(0.96f)
        .shadow(elevation = 7.dp, shape = shape, ambientColor = Color(0x200F172A), spotColor = Color(0x2E0F172A))
        .clip(shape)
        .background(backgroundColor)
        .border(1.dp, borderColor, shape)
        .drawWithContent {
            drawContent()
            val lipPx = 3.5.dp.toPx()
            val radiusPx = cornerRadius.toPx()
            drawRoundRect(
                color = Color.White.copy(alpha = if (palette.isDark) 0.12f else 0.72f),
                topLeft = Offset(0f, 0f),
                size = Size(size.width, 2.dp.toPx()),
                cornerRadius = CornerRadius(radiusPx, radiusPx)
            )
            drawRoundRect(
                color = lipColor,
                topLeft = Offset(0f, size.height - lipPx),
                size = Size(size.width, lipPx),
                cornerRadius = CornerRadius(radiusPx, radiusPx)
            )
        }
}

@Composable
fun EssClayFab(
    onClick: () -> Unit,
    label: String,
    icon: ImageVector = Icons.Default.Add,
    modifier: Modifier = Modifier
) {
    val palette = LocalEssPalette.current
    val shape = CircleShape
    Row(
        modifier = modifier
            .pressScale(0.96f)
            .shadow(elevation = 10.dp, shape = shape, ambientColor = Color(0x400F172A), spotColor = Color(0x500F172A))
            .clip(shape)
            .background(Brush.linearGradient(listOf(palette.heroStart, palette.heroEnd)))
            .border(1.dp, Color.White.copy(alpha = 0.34f), shape)
            .drawWithContent {
                drawContent()
                val lipPx = 3.5.dp.toPx()
                drawRoundRect(
                    color = Color.White.copy(alpha = 0.30f),
                    topLeft = Offset(0f, 0f),
                    size = Size(size.width, 2.dp.toPx()),
                    cornerRadius = CornerRadius(size.height / 2f, size.height / 2f)
                )
                drawRoundRect(
                    color = Color(0x3D0F172A),
                    topLeft = Offset(0f, size.height - lipPx),
                    size = Size(size.width, lipPx),
                    cornerRadius = CornerRadius(size.height / 2f, size.height / 2f)
                )
            }
            .clickable(onClick = onClick)
            .padding(horizontal = 18.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Icon(icon, contentDescription = label, tint = palette.onHero, modifier = Modifier.size(18.dp))
        Text(label, color = palette.onHero, fontWeight = FontWeight.Bold, fontSize = 13.sp)
    }
}

@Composable
fun EssClayButton(
    onClick: () -> Unit,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    height: Dp = 44.dp,
    cornerRadius: Dp = 99.dp,
    disabledColor: Color = Color(0xFFE2E8F0),
    disabledContentColor: Color = Color(0xFF64748B),
    content: @Composable RowScope.() -> Unit
) {
    val palette = LocalEssPalette.current
    val shape = RoundedCornerShape(cornerRadius)
    Box(
        modifier = modifier
            .height(height)
            .then(if (enabled) Modifier.pressScale(0.97f) else Modifier)
            .then(
                if (enabled) {
                    Modifier.shadow(elevation = 8.dp, shape = shape, ambientColor = Color(0x380F172A), spotColor = Color(0x480F172A))
                } else {
                    Modifier
                }
            )
            .clip(shape)
            .background(
                if (enabled) {
                    Brush.linearGradient(listOf(palette.heroStart, palette.heroEnd))
                } else {
                    Brush.linearGradient(listOf(disabledColor, disabledColor))
                }
            )
            .then(
                if (enabled) {
                    Modifier
                        .border(1.dp, Color.White.copy(alpha = 0.32f), shape)
                        .drawWithContent {
                            drawContent()
                            val lipPx = 3.5.dp.toPx()
                            val r = cornerRadius.toPx()
                            drawRoundRect(
                                color = Color.White.copy(alpha = 0.28f),
                                topLeft = Offset(0f, 0f),
                                size = Size(size.width, 2.dp.toPx()),
                                cornerRadius = CornerRadius(r, r)
                            )
                            drawRoundRect(
                                color = Color(0x3D0F172A),
                                topLeft = Offset(0f, size.height - lipPx),
                                size = Size(size.width, lipPx),
                                cornerRadius = CornerRadius(r, r)
                            )
                        }
                } else {
                    Modifier
                }
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center
    ) {
        CompositionLocalProvider(LocalContentColor provides if (enabled) palette.onHero else disabledContentColor) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                content = content
            )
        }
    }
}
