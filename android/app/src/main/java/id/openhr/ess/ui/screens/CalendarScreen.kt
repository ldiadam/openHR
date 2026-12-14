package id.openhr.ess.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.model.AttendanceHistoryRecord
import id.openhr.ess.data.model.HolidayItem
import id.openhr.ess.data.model.LeaveRequestItem
import id.openhr.ess.data.model.TaskItem
import id.openhr.ess.data.repository.EssRepository
import id.openhr.ess.ui.components.FeedbackBanner
import id.openhr.ess.ui.components.ListSkeletonCards
import id.openhr.ess.ui.components.StatusPill
import id.openhr.ess.ui.components.claySurface
import id.openhr.ess.ui.components.tr
import id.openhr.ess.ui.theme.LocalEssPalette
import id.openhr.ess.util.Formatters
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
fun CalendarScreen(
    repository: EssRepository,
    sessionStore: SessionStore,
    onHeroHeightChanged: (Int) -> Unit = {},
    onBackToHome: () -> Unit = {}
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val baseUrl by sessionStore.baseUrlFlow.collectAsState()
    val locale = if (lang == "id") Locale("id", "ID") else Locale.US

    var selectedDay by remember { mutableStateOf(LocalDate.now()) }
    var activeMonth by remember { mutableStateOf(YearMonth.now()) }
    val monthKey = remember(activeMonth) { Formatters.localMonthString(activeMonth) }

    var records by remember(monthKey) {
        mutableStateOf(repository.getCachedMyAttendance(monthKey)?.records ?: emptyList())
    }
    var holidays by remember(activeMonth.year) { mutableStateOf<List<HolidayItem>>(emptyList()) }
    var leaves by remember { mutableStateOf(repository.cachedLeaveRequests ?: emptyList()) }
    var tasks by remember { mutableStateOf<List<TaskItem>>(emptyList()) }
    var calToken by remember { mutableStateOf<String?>(null) }
    var loading by remember(monthKey) {
        mutableStateOf(repository.getCachedMyAttendance(monthKey) == null)
    }
    var feedback by remember { mutableStateOf<Pair<String, Boolean>?>(null) }

    LaunchedEffect(monthKey) {
        scope.launch {
            repository.getMyAttendance(monthKey).onSuccess { records = it.records }
            repository.getHolidays(activeMonth.year).onSuccess { holidays = it }
            repository.getLeaveRequests().onSuccess { leaves = it }
            repository.getTasks("all").onSuccess { tasks = it.tasks }
            if (calToken == null) {
                repository.getCalendarToken().onSuccess { calToken = it.token.ifBlank { null } }
            }
            loading = false
        }
    }

    val dayLabels = if (lang == "id") {
        listOf("MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB")
    } else {
        listOf("SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT")
    }

    val firstOfMonth = remember(activeMonth) { activeMonth.atDay(1) }
    val leadingBlanks = remember(firstOfMonth) { firstOfMonth.dayOfWeek.value % 7 }
    val daysInMonth = remember(activeMonth) { activeMonth.lengthOfMonth() }
    val calendarCells = remember(activeMonth) {
        buildList<LocalDate?> {
            repeat(leadingBlanks) { add(null) }
            for (d in 1..daysInMonth) add(activeMonth.atDay(d))
            while (size % 7 != 0) add(null)
        }
    }

    val selectedIso = selectedDay.toString()
    val selectedRecord = records.find { it.date.startsWith(selectedIso) }
    val selectedHoliday = holidays.find { it.date.startsWith(selectedIso) }
    val selectedLeave = leaves.find { lv ->
        lv.status in setOf("approved", "pending") &&
            lv.start_date.take(10) <= selectedIso &&
            lv.end_date.take(10) >= selectedIso
    }
    val selectedTasks = tasks.filter { it.due_at?.take(10) == selectedIso }
    val monthTasks = tasks.filter { it.due_at?.startsWith(monthKey) == true }

    Column(modifier = Modifier.fillMaxSize()) {
        // Hero Header
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .onSizeChanged { onHeroHeightChanged(it.height) }
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    id.openhr.ess.ui.components.EssHeroBackButton(onClick = onBackToHome)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            tr(lang, "Kalender Kerja", "Work Calendar"),
                            style = MaterialTheme.typography.titleLarge,
                            color = palette.onHero
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(palette.onHero.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.CalendarMonth, contentDescription = null, tint = palette.onHero, modifier = Modifier.size(18.dp))
                }
            }
        }

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            feedback?.let { (msg, isErr) ->
                item {
                    FeedbackBanner(message = msg, isError = isErr, onDismiss = { feedback = null })
                }
            }

            // Full Month Grid Card
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .claySurface(cornerRadius = 24.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(
                            onClick = { activeMonth = activeMonth.minusMonths(1) },
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(Icons.Default.ChevronLeft, contentDescription = "Prev month", tint = palette.textSecondary)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                text = Formatters.formatMonthLabel(monthKey, lang),
                                fontSize = 14.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = palette.textPrimary
                            )
                            if (selectedDay != LocalDate.now() || activeMonth != YearMonth.now()) {
                                Surface(
                                    onClick = {
                                        val today = LocalDate.now()
                                        selectedDay = today
                                        activeMonth = YearMonth.from(today)
                                    },
                                    shape = CircleShape,
                                    color = palette.accentSurface
                                ) {
                                    Text(
                                        text = tr(lang, "Hari Ini", "Today"),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.accent,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                            }
                        }
                        IconButton(
                            onClick = { activeMonth = activeMonth.plusMonths(1) },
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(Icons.Default.ChevronRight, contentDescription = "Next month", tint = palette.textSecondary)
                        }
                    }

                    // Weekday headers
                    Row(modifier = Modifier.fillMaxWidth()) {
                        dayLabels.forEach { lbl ->
                            Text(
                                text = lbl,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = palette.textMuted,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    // Calendar weeks
                    calendarCells.chunked(7).forEach { week ->
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            week.forEach { day ->
                                if (day == null) {
                                    Spacer(modifier = Modifier.weight(1f).height(44.dp))
                                } else {
                                    val iso = day.toString()
                                    val isSelected = day == selectedDay
                                    val isToday = day == LocalDate.now()
                                    val rec = records.find { it.date.startsWith(iso) }
                                    val hol = holidays.find { it.date.startsWith(iso) }
                                    val lv = leaves.find {
                                        it.status in setOf("approved", "pending") &&
                                            it.start_date.take(10) <= iso &&
                                            it.end_date.take(10) >= iso
                                    }
                                    val hasTask = tasks.any { it.due_at?.take(10) == iso }

                                    Column(
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(44.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(
                                                when {
                                                    isSelected -> palette.accent
                                                    hol != null -> palette.dangerSurface
                                                    lv != null -> palette.warningSurface
                                                    isToday -> palette.accentSurface
                                                    else -> Color.Transparent
                                                }
                                            )
                                            .then(
                                                if (isToday && !isSelected) Modifier.border(1.dp, palette.accent, RoundedCornerShape(12.dp)) else Modifier
                                            )
                                            .clickable { selectedDay = day },
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.Center
                                    ) {
                                        Text(
                                            text = day.dayOfMonth.toString(),
                                            fontSize = 12.sp,
                                            fontWeight = if (isSelected || isToday) FontWeight.ExtraBold else FontWeight.SemiBold,
                                            color = when {
                                                isSelected -> Color.White
                                                hol != null -> palette.danger
                                                lv != null -> palette.warning
                                                else -> palette.textPrimary
                                            }
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                            if (rec != null) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(5.dp)
                                                        .clip(CircleShape)
                                                        .background(if (isSelected) Color.White else if (rec.status == "late") Color(0xFFD97706) else Color(0xFF10B981))
                                                )
                                            }
                                            if (lv != null) {
                                                Box(modifier = Modifier.size(5.dp).clip(CircleShape).background(if (isSelected) Color.White else Color(0xFFF59E0B)))
                                            }
                                            if (hol != null) {
                                                Box(modifier = Modifier.size(5.dp).clip(CircleShape).background(if (isSelected) Color.White else Color(0xFFEF4444)))
                                            }
                                            if (hasTask) {
                                                Box(modifier = Modifier.size(5.dp).clip(CircleShape).background(if (isSelected) Color.White else Color(0xFF8B5CF6)))
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Legend
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        LegendDot(Color(0xFF10B981), tr(lang, "Hadir", "Present"))
                        LegendDot(Color(0xFFF59E0B), tr(lang, "Cuti", "Leave"))
                        LegendDot(Color(0xFFEF4444), tr(lang, "Libur", "Holiday"))
                        LegendDot(Color(0xFF8B5CF6), tr(lang, "Tugas", "Task"))
                    }
                }
            }

            if (loading && records.isEmpty()) {
                item { ListSkeletonCards(count = 2) }
            }

            // Selected Day Detail Card
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .claySurface(cornerRadius = 22.dp)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = selectedDay.format(DateTimeFormatter.ofPattern("EEEE, dd MMMM yyyy", locale)),
                        fontSize = 14.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = palette.textPrimary
                    )
                    if (selectedHoliday != null) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.dangerSurface,
                            border = BorderStroke(1.dp, palette.danger.copy(alpha = 0.25f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Icon(Icons.Default.Celebration, contentDescription = null, tint = palette.danger, modifier = Modifier.size(16.dp))
                                Text(selectedHoliday.name, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.danger)
                            }
                        }
                    }
                    if (selectedLeave != null) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.warningSurface,
                            border = BorderStroke(1.dp, palette.warning.copy(alpha = 0.25f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(
                                    "${selectedLeave.leave_type_name ?: tr(lang, "Cuti", "Leave")} (${selectedLeave.total_days} ${tr(lang, "hari", "days")})",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.warning
                                )
                                StatusPill(status = selectedLeave.status, lang = lang)
                            }
                        }
                    }
                    if (selectedRecord != null) {
                        Surface(shape = RoundedCornerShape(12.dp), color = palette.accentSurface, modifier = Modifier.fillMaxWidth()) {
                            Row(modifier = Modifier.padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column {
                                    Text(tr(lang, "Presensi Tercatat", "Attendance Recorded"), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                                    Text("${selectedRecord.clock_in_time ?: "--:--"} – ${selectedRecord.clock_out_time ?: "--:--"}", fontSize = 12.sp, color = palette.textPrimary)
                                }
                                StatusPill(status = selectedRecord.status, lang = lang)
                            }
                        }
                    }
                    if (selectedTasks.isNotEmpty()) {
                        Text(tr(lang, "Deadline Tugas", "Task Deadlines"), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
                        selectedTasks.forEach { t ->
                            Surface(shape = RoundedCornerShape(12.dp), color = palette.canvas, modifier = Modifier.fillMaxWidth()) {
                                Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(t.title, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    StatusPill(status = t.status, lang = lang)
                                }
                            }
                        }
                    }
                    if (selectedHoliday == null && selectedLeave == null && selectedRecord == null && selectedTasks.isEmpty()) {
                        Text(
                            tr(lang, "Tidak ada agenda atau catatan pada tanggal ini.", "No events or records on this date."),
                            fontSize = 12.sp,
                            color = palette.textMuted
                        )
                    }
                }
            }

            // Month Task Deadlines Summary
            if (monthTasks.isNotEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .claySurface(cornerRadius = 22.dp)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            tr(lang, "Deadline Tugas Bulan Ini (${monthTasks.size})", "Task Deadlines This Month (${monthTasks.size})"),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = palette.textPrimary
                        )
                        monthTasks.take(5).forEach { t ->
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("• ${t.title}", fontSize = 12.sp, color = palette.textPrimary, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(t.due_at?.take(10) ?: "-", fontSize = 11.sp, color = palette.accent, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }
            }

            // .ics Calendar Subscription Card
            if (!calToken.isNullOrBlank()) {
                item {
                    val cleanBase = baseUrl.trimEnd('/')
                    val icsHttp = "$cleanBase/api/public/holidays.ics?token=$calToken"
                    val webcalUrl = icsHttp.replaceFirst("https://", "webcal://").replaceFirst("http://", "webcal://")
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .claySurface(cornerRadius = 22.dp)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(tr(lang, "Langganan Kalender (.ics)", "Calendar Subscription (.ics)"), fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                        Text(
                            tr(lang, "Sinkronkan jadwal libur & cuti ke Google / Apple Calendar.", "Sync company holidays & leaves to Google / Apple Calendar."),
                            fontSize = 11.sp,
                            color = palette.textSecondary
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(webcalUrl))) }
                                },
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(tr(lang, "Subscribe", "Subscribe"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                            OutlinedButton(
                                onClick = {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                    cm.setPrimaryClip(ClipData.newPlainText("OpenHR Calendar", icsHttp))
                                    feedback = tr(lang, "URL kalender disalin", "Calendar URL copied") to false
                                },
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(tr(lang, "Salin URL", "Copy URL"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LegendDot(color: Color, label: String) {
    val palette = LocalEssPalette.current
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(color))
        Text(label, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
    }
}
