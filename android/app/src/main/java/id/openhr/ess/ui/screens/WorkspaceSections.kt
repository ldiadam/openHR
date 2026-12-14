package id.openhr.ess.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.ImageLoader
import coil.compose.AsyncImage
import coil.request.ImageRequest
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.model.*
import id.openhr.ess.data.remote.ApiClient
import id.openhr.ess.data.repository.EssRepository
import id.openhr.ess.ui.components.AppDatePickerDialog
import id.openhr.ess.ui.components.AppTimePickerDialog
import id.openhr.ess.ui.components.ListSkeletonCards
import id.openhr.ess.ui.components.StatusPill
import id.openhr.ess.ui.components.pressScale
import id.openhr.ess.ui.components.tr
import id.openhr.ess.ui.theme.LocalEssPalette
import id.openhr.ess.util.Formatters
import kotlinx.coroutines.launch
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeamApprovalsSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    apiClient: ApiClient,
    onFeedback: (String, Boolean) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val user by sessionStore.userFlow.collectAsState()
    val modules by sessionStore.modulesFlow.collectAsState()
    val baseUrl by sessionStore.baseUrlFlow.collectAsState()
    val token by sessionStore.tokenFlow.collectAsState()

    val role = user?.role ?: "employee"
    val lvlCaps = user?.level?.capabilities
    val canManagePeople = role == "owner_admin" || role == "manager" ||
        lvlCaps?.can_approve_leave == true || lvlCaps?.can_approve_overtime == true
    val canManageFinance = role == "owner_admin" || role == "finance" ||
        lvlCaps?.can_approve_claims == true || lvlCaps?.can_approve_petty_cash == true || lvlCaps?.can_approve_kasbon == true

    val availableTabs = buildList {
        if (canManagePeople && modules.leave) add("leave")
        if (canManagePeople && modules.attendance) {
            add("overtime")
            add("corrections")
        }
        if ((canManagePeople || canManageFinance) && modules.claims) add("claims")
        if (canManageFinance && modules.claims) add("kasbon")
        if (canManageFinance && modules.petty_cash) add("petty_cash")
    }

    var activeTab by remember(availableTabs) { mutableStateOf(availableTabs.firstOrNull() ?: "leave") }
    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }

    var leaveItems by remember { mutableStateOf<List<LeaveRequestItem>>(emptyList()) }
    var otItems by remember { mutableStateOf<List<OvertimeRequestItem>>(emptyList()) }
    var corrItems by remember { mutableStateOf<List<AttendanceCorrectionItem>>(emptyList()) }
    var claimItems by remember { mutableStateOf<List<ReimbursementItem>>(emptyList()) }
    var kasbonItems by remember { mutableStateOf<List<KasbonItem>>(emptyList()) }
    var pettyCashItems by remember { mutableStateOf<List<PettyCashRequestItem>>(emptyList()) }

    var rejectDialog by remember { mutableStateOf<Pair<String, String>?>(null) } // tab to id
    var rejectNote by remember { mutableStateOf("") }
    var processingId by remember { mutableStateOf<String?>(null) }
    var previewReceiptUrl by remember { mutableStateOf<String?>(null) }
    var openPettyCashId by remember { mutableStateOf<String?>(null) }

    val imageLoader = remember(apiClient.okHttpClient) {
        ImageLoader.Builder(context).okHttpClient(apiClient.okHttpClient).build()
    }

    fun refreshApprovals(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        val month = Formatters.localMonthString(YearMonth.now())
        scope.launch {
            if (canManagePeople && modules.leave) {
                repository.getTeamLeaveRequests().onSuccess { leaveItems = it.filter { r -> r.status == "pending" } }
            }
            if (canManagePeople && modules.attendance) {
                repository.getTeamOvertimeRequests().onSuccess { otItems = it.filter { r -> r.status == "pending" } }
                repository.getTeamAttendanceCorrections().onSuccess { corrItems = it.filter { r -> r.status == "pending" } }
            }
            if ((canManagePeople || canManageFinance) && modules.claims) {
                repository.getTeamReimbursements(month).onSuccess { claimItems = it.filter { r -> r.status == "pending" } }
            }
            if (canManageFinance && modules.claims) {
                repository.getKasbonRequests().onSuccess { kasbonItems = it.filter { r -> r.status == "pending" } }
            }
            if (canManageFinance && modules.petty_cash) {
                repository.getTeamPettyCash().onSuccess {
                    pettyCashItems = it.filter { r -> r.status == "pending" || r.status == "report_submitted" }
                }
            }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { refreshApprovals() }

    fun submitDecision(tab: String, id: String, status: String, note: String? = null) {
        scope.launch {
            processingId = id
            val res = when (tab) {
                "leave" -> repository.reviewLeaveRequest(id, status, note)
                "overtime" -> repository.reviewOvertimeRequest(id, status, note)
                "corrections" -> repository.reviewAttendanceCorrection(id, status, note)
                "claims" -> repository.reviewReimbursement(id, status, note)
                else -> repository.reviewKasbonRequest(id, status, note)
            }
            res.onSuccess { msg ->
                onFeedback(msg, false)
                refreshApprovals()
            }.onFailure { err ->
                onFeedback(err.message ?: "Error", true)
            }
            processingId = null
        }
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = palette.subtleSurface,
            border = BorderStroke(1.dp, palette.cardBorder)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                availableTabs.forEach { tab ->
                    val count = when (tab) {
                        "leave" -> leaveItems.size
                        "overtime" -> otItems.size
                        "corrections" -> corrItems.size
                        "claims" -> claimItems.size
                        "kasbon" -> kasbonItems.size
                        else -> pettyCashItems.size
                    }
                    val label = when (tab) {
                        "leave" -> tr(lang, "Cuti", "Leave")
                        "overtime" -> tr(lang, "Lembur", "Overtime")
                        "corrections" -> tr(lang, "Koreksi", "Corrections")
                        "claims" -> tr(lang, "Klaim", "Claims")
                        "kasbon" -> "Kasbon"
                        else -> "Petty Cash"
                    }
                    val selected = activeTab == tab
                    Surface(
                        onClick = { activeTab = tab },
                        shape = RoundedCornerShape(10.dp),
                        color = if (selected) palette.card else Color.Transparent,
                        shadowElevation = if (selected) 1.dp else 0.dp
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.sp,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                color = if (selected) palette.textPrimary else palette.textSecondary
                            )
                            if (count > 0) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(if (selected) palette.accent else palette.cardBorder)
                                        .padding(horizontal = 6.dp, vertical = 1.dp)
                                ) {
                                    Text(
                                        text = count.toString(),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (selected) Color.White else palette.textPrimary
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        PullToRefreshBox(
            isRefreshing = refreshing,
            onRefresh = { refreshApprovals(isPull = true) },
            modifier = Modifier.weight(1f)
        ) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 24.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    when (activeTab) {
                        "leave" -> {
                            if (leaveItems.isEmpty()) item { EmptyApprovalCard(lang) }
                            items(leaveItems, key = { it.id }, contentType = { "app_leave" }) { item ->
                                ApprovalCard(
                                    employeeName = item.full_name ?: "-",
                                    employeeMeta = listOfNotNull(item.nik, item.department_name).joinToString(" · "),
                                    title = item.leave_type_name ?: tr(lang, "Cuti", "Leave"),
                                    subtitle = "${Formatters.formatDisplayDate(item.start_date, lang)} – ${Formatters.formatDisplayDate(item.end_date, lang)} (${item.total_days} ${tr(lang, "hari", "d")})",
                                    reason = item.reason,
                                    busy = processingId == item.id,
                                    lang = lang,
                                    onApprove = { submitDecision("leave", item.id, "approved") },
                                    onReject = { rejectNote = ""; rejectDialog = "leave" to item.id }
                                )
                            }
                        }

                        "overtime" -> {
                            if (otItems.isEmpty()) item { EmptyApprovalCard(lang) }
                            items(otItems, key = { it.id }, contentType = { "app_ot" }) { item ->
                                ApprovalCard(
                                    employeeName = item.full_name ?: "-",
                                    employeeMeta = listOfNotNull(item.nik, item.department_name).joinToString(" · "),
                                    title = "${item.planned_hours} ${tr(lang, "jam lembur", "hrs overtime")}",
                                    subtitle = "${Formatters.formatDisplayDate(item.date, lang)} · ${item.start_time ?: ""}–${item.end_time ?: ""}",
                                    reason = item.reason,
                                    busy = processingId == item.id,
                                    lang = lang,
                                    onApprove = { submitDecision("overtime", item.id, "approved") },
                                    onReject = { rejectNote = ""; rejectDialog = "overtime" to item.id }
                                )
                            }
                        }

                        "corrections" -> {
                            if (corrItems.isEmpty()) item { EmptyApprovalCard(lang) }
                            items(corrItems, key = { it.id }, contentType = { "app_corr" }) { item ->
                                ApprovalCard(
                                    employeeName = item.full_name ?: "-",
                                    employeeMeta = listOfNotNull(item.nik, item.department_name).joinToString(" · "),
                                    title = Formatters.formatDisplayDate(item.correction_date, lang),
                                    subtitle = "${tr(lang, "Masuk", "In")}: ${item.requested_clock_in ?: "--:--"} → ${tr(lang, "Pulang", "Out")}: ${item.requested_clock_out ?: "--:--"}",
                                    reason = item.reason,
                                    busy = processingId == item.id,
                                    lang = lang,
                                    onApprove = { submitDecision("corrections", item.id, "approved") },
                                    onReject = { rejectNote = ""; rejectDialog = "corrections" to item.id }
                                )
                            }
                        }

                        "claims" -> {
                            if (claimItems.isEmpty()) item { EmptyApprovalCard(lang) }
                            items(claimItems, key = { it.id }, contentType = { "app_claim" }) { item ->
                                val thumbUrl = if (item.has_receipt && !item.receipt_url.isNullOrBlank()) {
                                    "$baseUrl${item.receipt_url}?token=$token"
                                } else null
                                ApprovalCard(
                                    employeeName = item.full_name ?: "-",
                                    employeeMeta = listOfNotNull(item.nik, item.department_name).joinToString(" · "),
                                    title = "${Formatters.formatRupiah(item.amount)} · ${item.category}",
                                    subtitle = Formatters.formatDisplayDate(item.expense_date ?: item.created_at, lang),
                                    reason = item.description,
                                    thumbUrl = thumbUrl,
                                    imageLoader = imageLoader,
                                    onPreviewThumb = { previewReceiptUrl = thumbUrl },
                                    busy = processingId == item.id,
                                    lang = lang,
                                    onApprove = { submitDecision("claims", item.id, "approved") },
                                    onReject = { rejectNote = ""; rejectDialog = "claims" to item.id }
                                )
                            }
                        }

                        "kasbon" -> {
                            if (kasbonItems.isEmpty()) item { EmptyApprovalCard(lang) }
                            items(kasbonItems, key = { it.id }, contentType = { "app_kasbon" }) { item ->
                                ApprovalCard(
                                    employeeName = item.full_name ?: "-",
                                    employeeMeta = listOfNotNull(item.nik, item.department_name).joinToString(" · "),
                                    title = Formatters.formatRupiah(item.amount),
                                    subtitle = "${item.total_instalments}x ${tr(lang, "cicilan", "instalments")}",
                                    reason = item.reason,
                                    busy = processingId == item.id,
                                    lang = lang,
                                    onApprove = { submitDecision("kasbon", item.id, "approved") },
                                    onReject = { rejectNote = ""; rejectDialog = "kasbon" to item.id }
                                )
                            }
                        }

                        else -> {
                            if (pettyCashItems.isEmpty()) item { EmptyApprovalCard(lang) }
                            items(pettyCashItems, key = { it.id }, contentType = { "app_pc" }) { item ->
                                Surface(
                                    onClick = { openPettyCashId = item.id },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(18.dp),
                                    color = palette.card,
                                    border = BorderStroke(1.dp, palette.cardBorder),
                                    shadowElevation = 0.dp
                                ) {
                                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(item.reference_no, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                                            StatusPill(status = item.status, lang = lang)
                                        }
                                        Text(item.full_name ?: "-", fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = palette.textPrimary)
                                        Text(item.purpose, fontSize = 12.sp, color = palette.textSecondary)
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(
                                                "${tr(lang, "Diajukan", "Requested")}: ${Formatters.formatRupiah(item.requested_amount)}",
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = palette.textPrimary
                                            )
                                            Text(
                                                "${tr(lang, "Realisasi", "Realized")}: ${Formatters.formatRupiah(item.total_realized)}",
                                                fontSize = 11.sp,
                                                color = palette.accent,
                                                fontWeight = FontWeight.SemiBold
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
    }

    rejectDialog?.let { (tab, id) ->
        AlertDialog(
            onDismissRequest = { rejectDialog = null },
            containerColor = palette.card,
            title = { Text(tr(lang, "Tolak Pengajuan", "Reject Request"), fontWeight = FontWeight.Bold, color = palette.textPrimary) },
            text = {
                OutlinedTextField(
                    value = rejectNote,
                    onValueChange = { rejectNote = it },
                    label = { Text(tr(lang, "Catatan penolakan", "Rejection note")) },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        rejectDialog = null
                        submitDecision(tab, id, "rejected", rejectNote.trim().ifBlank { null })
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.danger, contentColor = Color.White)
                ) {
                    Text(tr(lang, "Tolak", "Reject"), fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { rejectDialog = null }) {
                    Text(tr(lang, "Batal", "Cancel"))
                }
            }
        )
    }

    previewReceiptUrl?.let { url ->
        AlertDialog(
            onDismissRequest = { previewReceiptUrl = null },
            containerColor = palette.card,
            title = { Text(tr(lang, "Bukti Struk", "Receipt Proof"), fontWeight = FontWeight.Bold) },
            text = {
                AsyncImage(
                    model = ImageRequest.Builder(context).data(url).crossfade(true).build(),
                    imageLoader = imageLoader,
                    contentDescription = "Receipt",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.fillMaxWidth().height(300.dp).clip(RoundedCornerShape(12.dp)).background(Color.Black)
                )
            },
            confirmButton = {
                TextButton(onClick = { previewReceiptUrl = null }) { Text(tr(lang, "Tutup", "Close")) }
            }
        )
    }

    openPettyCashId?.let { pcId ->
        PettyCashRealizationSheet(
            requestId = pcId,
            repository = repository,
            sessionStore = sessionStore,
            apiClient = apiClient,
            onDismiss = { openPettyCashId = null },
            onMutated = { refreshApprovals() },
            onFeedback = onFeedback
        )
    }
}

@Composable
private fun EmptyApprovalCard(lang: String) {
    val palette = LocalEssPalette.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.cardBorder),
        shadowElevation = 0.dp
    ) {
        Column(
            modifier = Modifier.padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(Icons.Default.DoneAll, contentDescription = null, tint = palette.success, modifier = Modifier.size(28.dp))
            Text(
                tr(lang, "Semua antrean persetujuan sudah bersih.", "No pending approvals left."),
                fontSize = 12.sp,
                color = palette.textSecondary
            )
        }
    }
}

@Composable
private fun ApprovalCard(
    employeeName: String,
    employeeMeta: String,
    title: String,
    subtitle: String,
    reason: String?,
    busy: Boolean,
    lang: String,
    thumbUrl: String? = null,
    imageLoader: ImageLoader? = null,
    onPreviewThumb: (() -> Unit)? = null,
    onApprove: () -> Unit,
    onReject: () -> Unit
) {
    val palette = LocalEssPalette.current
    val context = LocalContext.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.cardBorder),
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(employeeName, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = palette.textPrimary)
                    if (employeeMeta.isNotBlank()) {
                        Text(employeeMeta, fontSize = 10.sp, color = palette.textMuted)
                    }
                }
                if (thumbUrl != null && imageLoader != null) {
                    AsyncImage(
                        model = ImageRequest.Builder(context).data(thumbUrl).crossfade(true).build(),
                        imageLoader = imageLoader,
                        contentDescription = "Receipt",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .border(1.dp, palette.cardBorder, RoundedCornerShape(10.dp))
                            .clickable { onPreviewThumb?.invoke() }
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(palette.subtleSurface)
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(title, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.accent)
                Text(subtitle, fontSize = 11.sp, color = palette.textSecondary)
                if (!reason.isNullOrBlank()) {
                    Text(reason, fontSize = 12.sp, color = palette.textPrimary, modifier = Modifier.padding(top = 2.dp))
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onReject,
                    enabled = !busy,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, palette.danger.copy(alpha = 0.45f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = palette.danger),
                    modifier = Modifier.weight(1f).height(38.dp),
                    contentPadding = PaddingValues(0.dp)
                ) {
                    Text(tr(lang, "Tolak", "Reject"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                Button(
                    onClick = onApprove,
                    enabled = !busy,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.success, contentColor = Color.White),
                    modifier = Modifier.weight(1f).height(38.dp),
                    contentPadding = PaddingValues(0.dp)
                ) {
                    Text(tr(lang, "Setujui", "Approve"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun TasksSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    showNewSheet: Boolean = false,
    onDismissSheet: () -> Unit = {},
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val user by sessionStore.userFlow.collectAsState()

    var tab by remember { mutableStateOf("inbox") }
    var priorityFilter by remember { mutableStateOf("") }
    var priorityFilterMenu by remember { mutableStateOf(false) }
    var categoryFilter by remember { mutableStateOf("") }
    var categoryFilterMenu by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }
    var tasks by remember { mutableStateOf<List<TaskItem>>(emptyList()) }
    var counts by remember { mutableStateOf(TaskCounts()) }
    var employees by remember { mutableStateOf<List<TaskEmployeeOption>>(emptyList()) }
    var referenceFields by remember { mutableStateOf<List<String>>(emptyList()) }
    var canAssignOnBehalf by remember { mutableStateOf(false) }
    var onBehalfEmployeeIds by remember { mutableStateOf<List<String>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }

    var actionDialog by remember { mutableStateOf<Pair<TaskItem, String>?>(null) } // "action" | "close" | "return"
    var noteInput by remember { mutableStateOf("") }

    var detailTask by remember { mutableStateOf<TaskDetailResponse?>(null) }
    var detailLoading by remember { mutableStateOf(false) }

    // Handover / Reschedule sheets
    var handoverTaskTarget by remember { mutableStateOf<TaskItem?>(null) }
    var handoverEmployeeId by remember { mutableStateOf("") }
    var handoverEmployeeMenu by remember { mutableStateOf(false) }
    var handoverReason by remember { mutableStateOf("") }

    var rescheduleTaskTarget by remember { mutableStateOf<TaskItem?>(null) }
    var rescheduleDate by remember { mutableStateOf(Formatters.localDateString()) }
    var rescheduleTime by remember { mutableStateOf("18:00") }
    var rescheduleReason by remember { mutableStateOf("") }
    var activeDateTarget by remember { mutableStateOf<String?>(null) } // "create" | "reschedule"
    var activeTimeTarget by remember { mutableStateOf<String?>(null) } // "create" | "reschedule"

    // Create Task sheet state
    var newTitle by remember { mutableStateOf("") }
    var newDesc by remember { mutableStateOf("") }
    var newCategory by remember { mutableStateOf("general") }
    var newCategoryMenu by remember { mutableStateOf(false) }
    var newRouter by remember { mutableStateOf("adhoc") }
    var newRouterMenu by remember { mutableStateOf(false) }
    var newPriority by remember { mutableStateOf("medium") }
    var newAssigneeId by remember { mutableStateOf(user?.employeeId ?: "") }
    var newAssigneeMenu by remember { mutableStateOf(false) }
    var newOnBehalfOfId by remember { mutableStateOf("") }
    var newOnBehalfMenu by remember { mutableStateOf(false) }
    var newWatchers by remember { mutableStateOf<List<String>>(emptyList()) }
    var newWatcherMenu by remember { mutableStateOf(false) }
    var newRefMeta by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var newRemarks by remember { mutableStateOf("") }
    var newDueDate by remember { mutableStateOf(Formatters.localDateString()) }
    var newDueTime by remember { mutableStateOf("18:00") }
    var showNewReminders by remember { mutableStateOf(false) }
    var newReminderMin by remember { mutableStateOf(30) }
    var newAlert1Min by remember { mutableStateOf(30) }
    var newAlert2Min by remember { mutableStateOf(60) }
    var newWarningMin by remember { mutableStateOf(120) }
    var creatingTask by remember { mutableStateOf(false) }

    fun loadTasks(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getTasks(tab = tab, priority = priorityFilter, category = categoryFilter, search = searchQuery)
                .onSuccess { res ->
                    tasks = res.tasks
                    counts = res.counts
                }
                .onFailure { err -> onFeedback(err.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    fun openTaskDetail(task: TaskItem) {
        detailLoading = true
        detailTask = TaskDetailResponse(task = task)
        scope.launch {
            repository.getTaskDetail(task.id)
                .onSuccess { detailTask = it }
                .onFailure { err -> onFeedback(err.message ?: "Error", true) }
            detailLoading = false
        }
    }

    LaunchedEffect(Unit) {
        repository.getTaskMeta().onSuccess { meta ->
            employees = meta.employees
            referenceFields = meta.referenceFields
            canAssignOnBehalf = meta.canAssignOnBehalf
            onBehalfEmployeeIds = meta.onBehalfEmployeeIds
            if (newAssigneeId.isBlank() && meta.employees.isNotEmpty()) {
                newAssigneeId = meta.employees.first().id
            }
        }
    }

    LaunchedEffect(tab, priorityFilter, categoryFilter, searchQuery) { loadTasks() }

    val nowIsoPrefix = remember {
        LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"))
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // 1. Pill Tabs (matching Web ESS layout)
        val tabs = listOf(
            Triple("inbox", tr(lang, "Tugas Saya", "Inbox"), counts.inbox),
            Triple("assigned", tr(lang, "Diberikan", "Assigned"), counts.assigned),
            Triple("approvals", tr(lang, "Approval", "Approvals"), counts.approvals),
            Triple("all", tr(lang, "Semua", "All"), counts.total),
            Triple("results", tr(lang, "Selesai", "Done"), counts.results)
        )
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            tabs.forEach { (key, label, c) ->
                val selected = tab == key
                Surface(
                    onClick = { tab = key },
                    shape = RoundedCornerShape(50),
                    color = if (selected) palette.accent else palette.card,
                    border = if (selected) null else BorderStroke(1.dp, palette.cardBorder),
                    shadowElevation = if (selected) 2.dp else 0.dp
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = label,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (selected) Color.White else palette.textPrimary
                        )
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = if (selected) Color.White.copy(alpha = 0.22f) else palette.subtleSurface
                        ) {
                            Text(
                                text = c.toString(),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (selected) Color.White else palette.textPrimary,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                            )
                        }
                    }
                }
            }
        }

        // 2. Search Bar
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text(tr(lang, "Cari no. ref, judul, atau nama...", "Search ref no, title, or person..."), fontSize = 12.sp) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Default.Close, contentDescription = "Clear", modifier = Modifier.size(16.dp))
                    }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = palette.card,
                unfocusedContainerColor = palette.card
            ),
            modifier = Modifier.fillMaxWidth(),
            textStyle = TextStyle(fontSize = 13.sp)
        )

        // 3. Priority & Category Dropdowns side-by-side (matching Web ESS)
        val priorityOptions = listOf(
            "" to tr(lang, "Semua Prioritas", "All Priorities"),
            "urgent" to "Urgent",
            "high" to "High",
            "medium" to "Medium",
            "low" to "Low"
        )
        val categoryOptions = listOf(
            "" to tr(lang, "Semua Kategori", "All Categories"),
            "general" to "General",
            "technical" to "Technical / IT",
            "operations" to "Operations",
            "finance" to "Finance",
            "hr" to "HR",
            "safety" to "Safety / Compliance"
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(modifier = Modifier.weight(1f)) {
                Surface(
                    onClick = { priorityFilterMenu = true },
                    shape = RoundedCornerShape(14.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.cardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = priorityOptions.firstOrNull { it.first == priorityFilter }?.second ?: priorityFilter,
                            fontSize = 12.sp,
                            color = palette.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Icon(Icons.Default.KeyboardArrowDown, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                    }
                }
                DropdownMenu(expanded = priorityFilterMenu, onDismissRequest = { priorityFilterMenu = false }) {
                    priorityOptions.forEach { (key, label) ->
                        DropdownMenuItem(
                            text = { Text(label, fontSize = 12.sp) },
                            onClick = { priorityFilter = key; priorityFilterMenu = false }
                        )
                    }
                }
            }

            Box(modifier = Modifier.weight(1f)) {
                Surface(
                    onClick = { categoryFilterMenu = true },
                    shape = RoundedCornerShape(14.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.cardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = categoryOptions.firstOrNull { it.first == categoryFilter }?.second ?: categoryFilter,
                            fontSize = 12.sp,
                            color = palette.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Icon(Icons.Default.KeyboardArrowDown, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                    }
                }
                DropdownMenu(expanded = categoryFilterMenu, onDismissRequest = { categoryFilterMenu = false }) {
                    categoryOptions.forEach { (key, label) ->
                        DropdownMenuItem(
                            text = { Text(label, fontSize = 12.sp) },
                            onClick = { categoryFilter = key; categoryFilterMenu = false }
                        )
                    }
                }
            }
        }

        if (counts.overdue > 0) {
            Surface(
                shape = RoundedCornerShape(50),
                color = palette.dangerSurface,
                border = BorderStroke(1.dp, palette.danger.copy(alpha = 0.3f))
            ) {
                Text(
                    text = "${counts.overdue} ${tr(lang, "tugas terlambat", "overdue task(s)")}",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.danger,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                )
            }
        }

        PullToRefreshBox(
            isRefreshing = refreshing,
            onRefresh = { loadTasks(isPull = true) },
            modifier = Modifier.weight(1f)
        ) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else if (tasks.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(Icons.Default.TaskAlt, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(
                            tr(lang, "Belum ada tugas pada filter ini.", "No tasks match this filter."),
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                    }
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 24.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(tasks, key = { it.id }, contentType = { "tms_task" }) { t ->
                        val isAssignee = t.assignee_id == user?.employeeId
                        val canApprove = t.status == "pending_approval" &&
                            (t.assignor_id == user?.employeeId || user?.role == "owner_admin" || user?.role == "manager" || user?.hasTaskApprovalBypass() == true) &&
                            (!isAssignee || user?.role == "owner_admin")
                        val isEditable = isAssignee && t.status !in setOf("pending_approval", "approved", "rejected")
                        val isOverdue = t.due_at.isNotBlank() &&
                            t.due_at.replace("T", " ").take(16) < nowIsoPrefix &&
                            t.status !in setOf("approved", "rejected")

                        val (prioColor, prioBg) = when (t.priority.lowercase()) {
                            "urgent" -> palette.danger to palette.dangerSurface
                            "high" -> palette.warning to palette.warningSurface
                            "medium" -> palette.accent to palette.accentSurface
                            else -> palette.textSecondary to palette.subtleSurface
                        }

                        Surface(
                            onClick = { openTaskDetail(t) },
                            modifier = Modifier.fillMaxWidth().pressScale(),
                            shape = RoundedCornerShape(18.dp),
                            color = palette.card,
                            border = BorderStroke(1.dp, if (isOverdue) palette.danger.copy(alpha = 0.45f) else palette.cardBorder)
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(t.reference_no, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                                        Surface(shape = RoundedCornerShape(6.dp), color = prioBg) {
                                            Text(
                                                t.priority.uppercase(),
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = prioColor,
                                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                            )
                                        }
                                    }
                                    StatusPill(status = t.status, lang = lang)
                                }

                                Text(t.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)

                                if (!t.description.isNullOrBlank()) {
                                    Text(t.description, fontSize = 12.sp, color = palette.textSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${t.assignor_name ?: "-"} → ${t.assignee_name ?: "-"}",
                                        fontSize = 11.sp,
                                        color = palette.textSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = t.due_at.replace("T", " ").take(16),
                                        fontSize = 11.sp,
                                        fontWeight = if (isOverdue) FontWeight.Bold else FontWeight.Medium,
                                        color = if (isOverdue) palette.danger else palette.textMuted
                                    )
                                }
                                if (!t.created_by_id.isNullOrBlank() && t.created_by_id != t.assignor_id && !t.created_by_name.isNullOrBlank()) {
                                    Text(
                                        text = "${tr(lang, "Dicatat oleh", "Logged by")}: ${t.created_by_name}",
                                        fontSize = 10.sp,
                                        color = palette.textMuted
                                    )
                                }

                                if (isEditable) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        OutlinedButton(
                                            onClick = { noteInput = ""; actionDialog = t to "action" },
                                            shape = RoundedCornerShape(10.dp),
                                            modifier = Modifier.weight(1f).height(36.dp),
                                            contentPadding = PaddingValues(0.dp)
                                        ) {
                                            Text(tr(lang, "Progres", "Progress"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                        }
                                        Button(
                                            onClick = { noteInput = ""; actionDialog = t to "close" },
                                            shape = RoundedCornerShape(10.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                                            modifier = Modifier.weight(1f).height(36.dp),
                                            contentPadding = PaddingValues(0.dp)
                                        ) {
                                            Text(tr(lang, "Selesaikan", "Complete"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                } else if (canApprove) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        OutlinedButton(
                                            onClick = { noteInput = ""; actionDialog = t to "return" },
                                            shape = RoundedCornerShape(10.dp),
                                            modifier = Modifier.weight(1f).height(36.dp),
                                            contentPadding = PaddingValues(0.dp)
                                        ) {
                                            Text(tr(lang, "Kembalikan", "Return"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                        }
                                        Button(
                                            onClick = {
                                                scope.launch {
                                                    repository.approveTask(t.id, "approve")
                                                        .onSuccess { onFeedback(tr(lang, "Tugas disetujui", "Task approved"), false); loadTasks() }
                                                        .onFailure { onFeedback(it.message ?: "Error", true) }
                                                }
                                            },
                                            shape = RoundedCornerShape(10.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = palette.success, contentColor = Color.White),
                                            modifier = Modifier.weight(1f).height(36.dp),
                                            contentPadding = PaddingValues(0.dp)
                                        ) {
                                            Text(tr(lang, "Setujui", "Approve"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Task Detail & Activity Timeline Sheet
    detailTask?.let { d ->
        val t = d.task
        val isAssignee = t.assignee_id == user?.employeeId
        val canApprove = t.status == "pending_approval" &&
            (t.assignor_id == user?.employeeId || user?.role == "owner_admin" || user?.role == "manager" || user?.hasTaskApprovalBypass() == true) &&
            (!isAssignee || user?.role == "owner_admin")
        val isEditable = isAssignee && t.status !in setOf("pending_approval", "approved", "rejected")

        ModalBottomSheet(
            onDismissRequest = { detailTask = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(t.reference_no, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                    StatusPill(status = t.status, lang = lang)
                }
                Text(t.title, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                if (!t.description.isNullOrBlank()) {
                    Text(t.description, fontSize = 13.sp, color = palette.textSecondary)
                }
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.subtleSurface,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${tr(lang, "Pemberi", "Assignor")}: ${t.assignor_name ?: "-"}", fontSize = 12.sp, color = palette.textPrimary)
                        Text("${tr(lang, "Penerima", "Assignee")}: ${t.assignee_name ?: "-"}", fontSize = 12.sp, color = palette.textPrimary)
                        Text("${tr(lang, "Prioritas", "Priority")}: ${t.priority.uppercase()} · ${tr(lang, "Tenggat", "Due")}: ${t.due_at.replace("T", " ").take(16)}", fontSize = 12.sp, color = palette.textSecondary)
                    }
                }

                if (isEditable) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(
                            onClick = {
                                detailTask = null
                                handoverEmployeeId = employees.firstOrNull { it.id != user?.employeeId }?.id ?: ""
                                handoverReason = ""
                                handoverTaskTarget = t
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(tr(lang, "Serah Terima", "Handover"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedButton(
                            onClick = {
                                detailTask = null
                                rescheduleDate = t.due_at.take(10).ifBlank { Formatters.localDateString() }
                                rescheduleTime = t.due_at.drop(11).take(5).ifBlank { "18:00" }
                                rescheduleReason = ""
                                rescheduleTaskTarget = t
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(tr(lang, "Jadwal Ulang", "Reschedule"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(
                            onClick = { detailTask = null; noteInput = ""; actionDialog = t to "action" },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(tr(lang, "Catat Progres", "Log Progress"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Button(
                            onClick = { detailTask = null; noteInput = ""; actionDialog = t to "close" },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(tr(lang, "Selesaikan", "Complete"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                } else if (canApprove) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(
                            onClick = { detailTask = null; noteInput = ""; actionDialog = t to "return" },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(tr(lang, "Kembalikan", "Return"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Button(
                            onClick = {
                                detailTask = null
                                scope.launch {
                                    repository.approveTask(t.id, "approve")
                                        .onSuccess { onFeedback(tr(lang, "Tugas disetujui", "Task approved"), false); loadTasks() }
                                        .onFailure { onFeedback(it.message ?: "Error", true) }
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = palette.success, contentColor = Color.White),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(tr(lang, "Setujui", "Approve"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                Text(tr(lang, "RIWAYAT AKTIVITAS", "ACTIVITY TIMELINE"), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
                if (detailLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                } else if (d.activities.isEmpty()) {
                    Text(tr(lang, "Belum ada aktivitas.", "No activity yet."), fontSize = 12.sp, color = palette.textMuted)
                } else {
                    d.activities.forEach { act ->
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.subtleSurface,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(act.actor_name ?: "-", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text(act.created_at.replace("T", " ").take(16), fontSize = 10.sp, color = palette.textMuted)
                                }
                                Text(act.action_type.replace("_", " ").uppercase(), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = palette.accent)
                                if (!act.note.isNullOrBlank()) {
                                    Text(act.note, fontSize = 12.sp, color = palette.textSecondary)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Create Task Sheet
    if (showNewSheet) {
        fun fmtDur(min: Int): String = when {
            min <= 0 -> tr(lang, "Nonaktif", "Off")
            min % 1440 == 0 -> {
                val d = min / 1440
                if (d == 1) tr(lang, "1 hari", "1 day") else tr(lang, "$d hari", "$d days")
            }
            min % 60 == 0 -> {
                val h = min / 60
                if (h == 1) tr(lang, "1 jam", "1 hour") else tr(lang, "$h jam", "$h hours")
            }
            else -> tr(lang, "$min menit", "$min min")
        }
        fun fmtShort(min: Int): String = when {
            min <= 0 -> "Off"
            min % 1440 == 0 -> "${min / 1440}d"
            min % 60 == 0 -> "${min / 60}h"
            else -> "${min}m"
        }
        val remSummary = if (newReminderMin == 0 && newAlert1Min == 0 && newAlert2Min == 0 && newWarningMin == 0) {
            tr(lang, "Nonaktif", "Off")
        } else {
            val parts = mutableListOf<String>()
            if (newReminderMin > 0) parts += "${fmtShort(newReminderMin)} ${tr(lang, "sebelum", "before")}"
            val ov = listOf(newAlert1Min, newAlert2Min, newWarningMin).filter { it > 0 }.map(::fmtShort)
            if (ov.isNotEmpty()) parts += "${tr(lang, "telat", "overdue")}: ${ov.joinToString(" → ")}"
            parts.joinToString(" · ")
        }
        val categories = listOf(
            "general" to "General",
            "technical" to "Technical / IT",
            "operations" to "Operations",
            "finance" to "Finance",
            "hr" to "HR",
            "safety" to "Safety / Compliance"
        )
        val routines = listOf(
            "adhoc" to "Adhoc",
            "daily" to "Daily",
            "weekly" to "Weekly",
            "monthly" to "Monthly"
        )
        val upperCandidates = remember(employees, onBehalfEmployeeIds) {
            employees.filter { it.id in onBehalfEmployeeIds }
        }

        ModalBottomSheet(
            onDismissRequest = onDismissSheet,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .imePadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(tr(lang, "Buat Tugas Baru", "Create New Task"), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)

                OutlinedTextField(
                    value = newTitle,
                    onValueChange = { newTitle = it },
                    label = { Text(tr(lang, "Subjek / Judul Tugas *", "Subject / Task Title *")) },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                // On Behalf Of Upper (Optional) — only shown when permitted and upper candidates exist
                if (canAssignOnBehalf && upperCandidates.isNotEmpty()) {
                    val selectedUpper = upperCandidates.firstOrNull { it.id == newOnBehalfOfId }
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = palette.subtleSurface,
                        border = BorderStroke(1.dp, palette.cardBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            ExposedDropdownMenuBox(
                                expanded = newOnBehalfMenu,
                                onExpandedChange = { newOnBehalfMenu = !newOnBehalfMenu }
                            ) {
                                OutlinedTextField(
                                    value = selectedUpper?.full_name ?: tr(lang, "Diri Sendiri (Normal)", "Myself (Normal)"),
                                    onValueChange = {},
                                    readOnly = true,
                                    label = { Text(tr(lang, "Atas Nama Atasan (Opsional)", "On Behalf Of Upper (Optional)")) },
                                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = newOnBehalfMenu) },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                                )
                                ExposedDropdownMenu(
                                    expanded = newOnBehalfMenu,
                                    onDismissRequest = { newOnBehalfMenu = false }
                                ) {
                                    DropdownMenuItem(
                                        text = { Text(tr(lang, "Diri Sendiri (Normal)", "Myself (Normal)"), fontSize = 12.sp) },
                                        onClick = {
                                            newOnBehalfOfId = ""
                                            newOnBehalfMenu = false
                                        }
                                    )
                                    upperCandidates.forEach { emp ->
                                        DropdownMenuItem(
                                            text = { Text("${emp.full_name}${emp.department_name?.let { " · $it" } ?: ""}", fontSize = 12.sp) },
                                            onClick = {
                                                newOnBehalfOfId = emp.id
                                                newOnBehalfMenu = false
                                            }
                                        )
                                    }
                                }
                            }
                            Text(
                                text = tr(
                                    lang,
                                    "Persetujuan akhir tetap di atasan yang dipilih (termasuk jika menugaskan ke diri sendiri).",
                                    "Final approval stays with the selected upper (even if assigned to yourself)."
                                ),
                                fontSize = 10.sp,
                                color = palette.textMuted
                            )
                        }
                    }
                }

                // Assignee
                if (employees.isNotEmpty()) {
                    val selectedEmp = employees.firstOrNull { it.id == newAssigneeId }
                    ExposedDropdownMenuBox(
                        expanded = newAssigneeMenu,
                        onExpandedChange = { newAssigneeMenu = !newAssigneeMenu }
                    ) {
                        OutlinedTextField(
                            value = selectedEmp?.full_name ?: "",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text(tr(lang, "Ditugaskan ke (Assignee) *", "Assign to (Assignee) *")) },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = newAssigneeMenu) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(
                            expanded = newAssigneeMenu,
                            onDismissRequest = { newAssigneeMenu = false }
                        ) {
                            employees.forEach { emp ->
                                DropdownMenuItem(
                                    text = { Text("${emp.full_name}${emp.department_name?.let { " · $it" } ?: ""}", fontSize = 12.sp) },
                                    onClick = {
                                        newAssigneeId = emp.id
                                        newAssigneeMenu = false
                                    }
                                )
                            }
                        }
                    }

                    // Watchers / CC (Optional)
                    val availableWatchers = employees.filter { it.id != newAssigneeId && it.id !in newWatchers }
                    ExposedDropdownMenuBox(
                        expanded = newWatcherMenu,
                        onExpandedChange = { if (availableWatchers.isNotEmpty()) newWatcherMenu = !newWatcherMenu }
                    ) {
                        OutlinedTextField(
                            value = if (newWatchers.isEmpty()) "" else tr(lang, "${newWatchers.size} pemantau dipilih", "${newWatchers.size} watcher(s) selected"),
                            onValueChange = {},
                            readOnly = true,
                            label = { Text(tr(lang, "CC / Pemantau (Opsional)", "Watchers / CC (Optional)")) },
                            placeholder = { Text(tr(lang, "Tambah pemantau...", "Add watcher..."), fontSize = 12.sp) },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = newWatcherMenu) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(
                            expanded = newWatcherMenu,
                            onDismissRequest = { newWatcherMenu = false }
                        ) {
                            availableWatchers.forEach { emp ->
                                DropdownMenuItem(
                                    text = { Text("${emp.full_name}${emp.department_name?.let { " · $it" } ?: ""}", fontSize = 12.sp) },
                                    onClick = {
                                        newWatchers = newWatchers + emp.id
                                        newWatcherMenu = false
                                    }
                                )
                            }
                        }
                    }
                    if (newWatchers.isNotEmpty()) {
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            newWatchers.forEach { wId ->
                                val wName = employees.firstOrNull { it.id == wId }?.full_name ?: wId
                                InputChip(
                                    selected = true,
                                    onClick = { newWatchers = newWatchers.filterNot { it == wId } },
                                    label = { Text(wName, fontSize = 11.sp) },
                                    trailingIcon = { Icon(Icons.Default.Close, contentDescription = null, modifier = Modifier.size(14.dp)) }
                                )
                            }
                        }
                    }
                }

                // Category & Routine side-by-side
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    ExposedDropdownMenuBox(
                        expanded = newCategoryMenu,
                        onExpandedChange = { newCategoryMenu = !newCategoryMenu },
                        modifier = Modifier.weight(1f)
                    ) {
                        OutlinedTextField(
                            value = categories.firstOrNull { it.first == newCategory }?.second ?: newCategory,
                            onValueChange = {},
                            readOnly = true,
                            label = { Text(tr(lang, "Kategori", "Category"), fontSize = 11.sp) },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = newCategoryMenu) },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(expanded = newCategoryMenu, onDismissRequest = { newCategoryMenu = false }) {
                            categories.forEach { (key, label) ->
                                DropdownMenuItem(
                                    text = { Text(label, fontSize = 12.sp) },
                                    onClick = { newCategory = key; newCategoryMenu = false }
                                )
                            }
                        }
                    }

                    ExposedDropdownMenuBox(
                        expanded = newRouterMenu,
                        onExpandedChange = { newRouterMenu = !newRouterMenu },
                        modifier = Modifier.weight(1f)
                    ) {
                        OutlinedTextField(
                            value = routines.firstOrNull { it.first == newRouter }?.second ?: newRouter,
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Routine", fontSize = 11.sp) },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = newRouterMenu) },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                        )
                        ExposedDropdownMenu(expanded = newRouterMenu, onDismissRequest = { newRouterMenu = false }) {
                            routines.forEach { (key, label) ->
                                DropdownMenuItem(
                                    text = { Text(label, fontSize = 12.sp) },
                                    onClick = { newRouter = key; newRouterMenu = false }
                                )
                            }
                        }
                    }
                }

                // Priority chips
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    listOf("low", "medium", "high", "urgent").forEach { p ->
                        FilterChip(
                            selected = newPriority == p,
                            onClick = { newPriority = p },
                            label = { Text(p.uppercase(), fontSize = 10.sp) }
                        )
                    }
                }

                // Due Date & Time
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { activeDateTarget = "create" },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("${tr(lang, "Tanggal", "Date")}: $newDueDate", fontSize = 11.sp)
                    }
                    OutlinedButton(
                        onClick = { activeTimeTarget = "create" },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("${tr(lang, "Jam", "Time")}: $newDueTime", fontSize = 11.sp)
                    }
                }

                // Reference / Asset fields (if configured in Company Settings)
                if (referenceFields.isNotEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = palette.subtleSurface,
                        border = BorderStroke(1.dp, palette.cardBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                tr(lang, "Referensi / Aset (Opsional)", "Reference / Asset Details (Optional)"),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = palette.textPrimary
                            )
                            referenceFields.forEach { field ->
                                OutlinedTextField(
                                    value = newRefMeta[field] ?: "",
                                    onValueChange = { v -> newRefMeta = newRefMeta + (field to v) },
                                    label = { Text(field, fontSize = 11.sp) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = newDesc,
                    onValueChange = { newDesc = it },
                    label = { Text(tr(lang, "Detail Tugas", "Task Details")) },
                    minLines = 2,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = newRemarks,
                    onValueChange = { newRemarks = it },
                    label = { Text(tr(lang, "Catatan (Opsional)", "Remarks (Optional)")) },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                // Collapsible Reminders & Escalation
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.subtleSurface,
                    border = BorderStroke(1.dp, palette.cardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { showNewReminders = !showNewReminders },
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    tr(lang, "Pengingat & Eskalasi", "Reminders & Escalation"),
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.textPrimary
                                )
                                Text(remSummary, fontSize = 10.sp, color = palette.textMuted)
                            }
                            Icon(
                                if (showNewReminders) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                                contentDescription = null,
                                tint = palette.textSecondary
                            )
                        }

                        if (showNewReminders) {
                            val presets = listOf(
                                Triple(tr(lang, "Standar", "Standard"), listOf(30, 30, 60, 120), "std"),
                                Triple(tr(lang, "Mendesak", "Urgent"), listOf(15, 15, 30, 60), "urg"),
                                Triple(tr(lang, "Santai", "Relaxed"), listOf(120, 120, 360, 1440), "rel"),
                                Triple(tr(lang, "Nonaktif", "Off"), listOf(0, 0, 0, 0), "off")
                            )
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                presets.forEach { (label, vals, _) ->
                                    val selected = newReminderMin == vals[0] && newAlert1Min == vals[1] && newAlert2Min == vals[2] && newWarningMin == vals[3]
                                    FilterChip(
                                        selected = selected,
                                        onClick = {
                                            newReminderMin = vals[0]
                                            newAlert1Min = vals[1]
                                            newAlert2Min = vals[2]
                                            newWarningMin = vals[3]
                                        },
                                        label = { Text(label, fontSize = 10.sp) }
                                    )
                                }
                            }

                            @Composable
                            fun StageSelect(
                                title: String,
                                subtitle: String,
                                value: Int,
                                options: List<Int>,
                                onSelected: (Int) -> Unit
                            ) {
                                var expanded by remember { mutableStateOf(false) }
                                ExposedDropdownMenuBox(expanded = expanded, onExpandedChange = { expanded = !expanded }) {
                                    OutlinedTextField(
                                        value = fmtDur(value),
                                        onValueChange = {},
                                        readOnly = true,
                                        label = { Text("$title · $subtitle", fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
                                        singleLine = true,
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable)
                                    )
                                    ExposedDropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
                                        options.forEach { m ->
                                            DropdownMenuItem(
                                                text = { Text(fmtDur(m), fontSize = 12.sp) },
                                                onClick = { onSelected(m); expanded = false }
                                            )
                                        }
                                    }
                                }
                            }

                            StageSelect(
                                title = tr(lang, "Pengingat Awal", "Heads-up Reminder"),
                                subtitle = tr(lang, "Sebelum tenggat", "Before due"),
                                value = newReminderMin,
                                options = listOf(0, 15, 30, 60, 120, 240, 1440),
                                onSelected = { newReminderMin = it }
                            )
                            StageSelect(
                                title = tr(lang, "Peringatan 1", "1st Overdue Alert"),
                                subtitle = tr(lang, "Setelah terlambat", "After overdue"),
                                value = newAlert1Min,
                                options = listOf(0, 15, 30, 60, 120, 240, 1440),
                                onSelected = { newAlert1Min = it }
                            )
                            StageSelect(
                                title = tr(lang, "Peringatan 2", "2nd Overdue Alert"),
                                subtitle = tr(lang, "Setelah terlambat", "After overdue"),
                                value = newAlert2Min,
                                options = listOf(0, 30, 45, 60, 120, 360, 1440),
                                onSelected = { newAlert2Min = it }
                            )
                            StageSelect(
                                title = tr(lang, "Peringatan Akhir", "Final Warning"),
                                subtitle = tr(lang, "Eskalasi ke atasan", "Escalate to assignor"),
                                value = newWarningMin,
                                options = listOf(0, 60, 120, 240, 720, 1440, 2880),
                                onSelected = { newWarningMin = it }
                            )
                        }
                    }
                }

                Button(
                    enabled = newTitle.isNotBlank() && newAssigneeId.isNotBlank() && !creatingTask,
                    onClick = {
                        creatingTask = true
                        scope.launch {
                            repository.createTask(
                                CreateTaskBody(
                                    title = newTitle.trim(),
                                    description = newDesc.trim().ifBlank { null },
                                    category = newCategory,
                                    router = newRouter,
                                    priority = newPriority,
                                    assignee_id = newAssigneeId,
                                    on_behalf_of_id = newOnBehalfOfId.ifBlank { null },
                                    watchers = newWatchers,
                                    reference_meta = newRefMeta.filterValues { it.isNotBlank() },
                                    due_at = "$newDueDate $newDueTime",
                                    reminder_minutes = newReminderMin,
                                    alert1_minutes = newAlert1Min,
                                    alert2_minutes = newAlert2Min,
                                    warning_minutes = newWarningMin,
                                    remarks = newRemarks.trim().ifBlank { null }
                                )
                            ).onSuccess {
                                onFeedback(tr(lang, "Tugas dibuat", "Task created"), false)
                                newTitle = ""
                                newDesc = ""
                                newRemarks = ""
                                newOnBehalfOfId = ""
                                newWatchers = emptyList()
                                newRefMeta = emptyMap()
                                onDismissSheet()
                                loadTasks()
                            }.onFailure { err ->
                                onFeedback(err.message ?: "Error", true)
                            }
                            creatingTask = false
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(if (creatingTask) tr(lang, "Menyimpan...", "Creating...") else tr(lang, "Simpan Tugas", "Create Task"), fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    // Handover Dialog
    handoverTaskTarget?.let { task ->
        AlertDialog(
            onDismissRequest = { handoverTaskTarget = null },
            containerColor = palette.card,
            title = { Text(tr(lang, "Serah Terima Tugas", "Handover Task"), fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (employees.isNotEmpty()) {
                        val selected = employees.firstOrNull { it.id == handoverEmployeeId }
                        ExposedDropdownMenuBox(
                            expanded = handoverEmployeeMenu,
                            onExpandedChange = { handoverEmployeeMenu = !handoverEmployeeMenu }
                        ) {
                            OutlinedTextField(
                                value = selected?.full_name ?: "",
                                onValueChange = {},
                                readOnly = true,
                                label = { Text(tr(lang, "Serahkan ke *", "Handover to *")) },
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = handoverEmployeeMenu) },
                                modifier = Modifier.fillMaxWidth().menuAnchor()
                            )
                            ExposedDropdownMenu(
                                expanded = handoverEmployeeMenu,
                                onDismissRequest = { handoverEmployeeMenu = false }
                            ) {
                                employees.forEach { emp ->
                                    DropdownMenuItem(
                                        text = { Text(emp.full_name, fontSize = 12.sp) },
                                        onClick = { handoverEmployeeId = emp.id; handoverEmployeeMenu = false }
                                    )
                                }
                            }
                        }
                    }
                    OutlinedTextField(
                        value = handoverReason,
                        onValueChange = { handoverReason = it },
                        label = { Text(tr(lang, "Alasan serah terima *", "Reason *")) },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = handoverEmployeeId.isNotBlank() && handoverReason.isNotBlank(),
                    onClick = {
                        val toId = handoverEmployeeId
                        val r = handoverReason.trim()
                        handoverTaskTarget = null
                        scope.launch {
                            repository.handoverTask(task.id, toId, r)
                                .onSuccess { onFeedback(tr(lang, "Tugas diserahkan", "Task handed over"), false); loadTasks() }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                        }
                    }
                ) { Text(tr(lang, "Kirim", "Submit"), fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { handoverTaskTarget = null }) { Text(tr(lang, "Batal", "Cancel")) } }
        )
    }

    // Reschedule Dialog
    rescheduleTaskTarget?.let { task ->
        AlertDialog(
            onDismissRequest = { rescheduleTaskTarget = null },
            containerColor = palette.card,
            title = { Text(tr(lang, "Jadwal Ulang Tugas", "Reschedule Task"), fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(onClick = { activeDateTarget = "reschedule" }, modifier = Modifier.weight(1f)) {
                            Text(rescheduleDate, fontSize = 11.sp)
                        }
                        OutlinedButton(onClick = { activeTimeTarget = "reschedule" }, modifier = Modifier.weight(1f)) {
                            Text(rescheduleTime, fontSize = 11.sp)
                        }
                    }
                    OutlinedTextField(
                        value = rescheduleReason,
                        onValueChange = { rescheduleReason = it },
                        label = { Text(tr(lang, "Alasan jadwal ulang *", "Reason *")) },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = rescheduleReason.isNotBlank(),
                    onClick = {
                        val due = "$rescheduleDate $rescheduleTime"
                        val r = rescheduleReason.trim()
                        rescheduleTaskTarget = null
                        scope.launch {
                            repository.rescheduleTask(task.id, due, r)
                                .onSuccess { onFeedback(tr(lang, "Jadwal diperbarui", "Rescheduled"), false); loadTasks() }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                        }
                    }
                ) { Text(tr(lang, "Simpan", "Save"), fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { rescheduleTaskTarget = null }) { Text(tr(lang, "Batal", "Cancel")) } }
        )
    }

    activeDateTarget?.let { target ->
        AppDatePickerDialog(
            initialDate = if (target == "create") newDueDate else rescheduleDate,
            lang = lang,
            onDismiss = { activeDateTarget = null },
            onConfirm = { picked ->
                if (target == "create") newDueDate = picked else rescheduleDate = picked
                activeDateTarget = null
            }
        )
    }

    activeTimeTarget?.let { target ->
        AppTimePickerDialog(
            initialTime = if (target == "create") newDueTime else rescheduleTime,
            title = tr(lang, "Pilih Jam", "Select Time"),
            lang = lang,
            onDismiss = { activeTimeTarget = null },
            onConfirm = { picked ->
                if (target == "create") newDueTime = picked else rescheduleTime = picked
                activeTimeTarget = null
            }
        )
    }

    actionDialog?.let { (task, mode) ->
        AlertDialog(
            onDismissRequest = { actionDialog = null },
            containerColor = palette.card,
            title = {
                Text(
                    text = when (mode) {
                        "action" -> tr(lang, "Catat Progres Tugas", "Log Task Progress")
                        "close" -> tr(lang, "Selesaikan Tugas", "Complete Task")
                        else -> tr(lang, "Kembalikan Tugas", "Return Task")
                    },
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                OutlinedTextField(
                    value = noteInput,
                    onValueChange = { noteInput = it },
                    label = { Text(tr(lang, "Catatan *", "Notes *")) },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    enabled = noteInput.isNotBlank(),
                    onClick = {
                        val txt = noteInput.trim()
                        actionDialog = null
                        scope.launch {
                            val res = when (mode) {
                                "action" -> repository.takeTaskAction(task.id, "in_progress", txt)
                                "close" -> repository.closeTask(task.id, txt)
                                else -> repository.approveTask(task.id, "return", txt)
                            }
                            res.onSuccess {
                                onFeedback(tr(lang, "Tugas diperbarui", "Task updated"), false)
                                loadTasks()
                            }.onFailure { onFeedback(it.message ?: "Error", true) }
                        }
                    }
                ) {
                    Text(tr(lang, "Kirim", "Submit"), fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { actionDialog = null }) { Text(tr(lang, "Batal", "Cancel")) }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PettyCashSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    apiClient: ApiClient,
    showNewSheet: Boolean,
    onDismissSheet: () -> Unit,
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    var items by remember { mutableStateOf<List<PettyCashRequestItem>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }
    var selectedRequestId by remember { mutableStateOf<String?>(null) }

    var purpose by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var submitting by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getMyPettyCash()
                .onSuccess { items = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.fillMaxSize()) {
        if (loading) {
            ListSkeletonCards(count = 4)
        } else if (items.isEmpty()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.cardBorder)
            ) {
                Text(tr(lang, "Belum ada pengajuan petty cash.", "No petty cash requests yet."), fontSize = 12.sp, color = palette.textSecondary, modifier = Modifier.padding(24.dp))
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 84.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(items, key = { it.id }, contentType = { "petty_cash" }) { p ->
                    val needsRealization = p.status == "approved" || p.status == "report_rejected"
                    Surface(
                        onClick = { selectedRequestId = p.id },
                        modifier = Modifier.fillMaxWidth().pressScale(),
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(
                            1.dp,
                            if (needsRealization) palette.accent.copy(alpha = 0.45f) else palette.cardBorder
                        )
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(p.reference_no, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                                StatusPill(status = p.status, lang = lang)
                            }
                            Text(
                                Formatters.formatRupiah(p.disbursed_amount ?: p.approved_amount ?: p.requested_amount),
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Black,
                                color = palette.textPrimary,
                                style = TextStyle(fontFeatureSettings = "tnum")
                            )
                            Text(p.purpose, fontSize = 12.sp, color = palette.textSecondary)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "${p.expense_count} ${tr(lang, "pengeluaran", "expenses")} · ${p.receipt_count} ${tr(lang, "struk", "receipts")}",
                                    fontSize = 11.sp,
                                    color = palette.textMuted
                                )
                                if (p.total_realized > 0) {
                                    Text(
                                        "${tr(lang, "Realisasi", "Realized")}: ${Formatters.formatRupiah(p.total_realized)}",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.success,
                                        style = TextStyle(fontFeatureSettings = "tnum")
                                    )
                                }
                            }
                            if (needsRealization) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(palette.accentSurface)
                                        .padding(horizontal = 10.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        tr(lang, "Ketuk untuk catat pengeluaran & kirim realisasi", "Tap to record expenses & submit realization"),
                                        fontSize = 10.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.accent
                                    )
                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = palette.accent, modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    selectedRequestId?.let { pcId ->
        PettyCashRealizationSheet(
            requestId = pcId,
            repository = repository,
            sessionStore = sessionStore,
            apiClient = apiClient,
            onDismiss = { selectedRequestId = null },
            onMutated = { load() },
            onFeedback = onFeedback
        )
    }

    if (showNewSheet) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = onDismissSheet,
            sheetState = sheetState,
            containerColor = palette.card,
            shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .imePadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(tr(lang, "Ajukan Petty Cash", "Request Petty Cash"), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = palette.textPrimary)
                OutlinedTextField(
                    value = amount,
                    onValueChange = { amount = it },
                    label = { Text(tr(lang, "Nominal (Rp) *", "Amount (IDR) *")) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = purpose,
                    onValueChange = { purpose = it },
                    label = { Text(tr(lang, "Tujuan penggunaan *", "Purpose *")) },
                    minLines = 2,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    enabled = !submitting && purpose.isNotBlank() && (amount.toDoubleOrNull() ?: 0.0) > 0,
                    onClick = {
                        scope.launch {
                            submitting = true
                            repository.createPettyCash(purpose.trim(), amount.toDouble())
                                .onSuccess { msg ->
                                    onFeedback(msg, false)
                                    purpose = ""
                                    amount = ""
                                    onDismissSheet()
                                    load()
                                }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                            submitting = false
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp).pressScale(),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White)
                ) {
                    Text(tr(lang, "Kirim Pengajuan Petty Cash", "Submit Petty Cash Request"), fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyAssetsSection(
    repository: EssRepository,
    lang: String,
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    var assets by remember { mutableStateOf<List<AssignedAssetItem>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getMyAssets()
                .onSuccess { assets = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.fillMaxSize()) {
        if (loading) {
            ListSkeletonCards(count = 3)
        } else if (assets.isEmpty()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.cardBorder)
            ) {
                Text(tr(lang, "Belum ada aset perusahaan yang dipinjamkan.", "No company assets currently assigned."), fontSize = 12.sp, color = palette.textSecondary, modifier = Modifier.padding(24.dp))
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 24.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(assets, key = { it.id }, contentType = { "asset_item" }) { a ->
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.cardBorder)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(a.asset_tag, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                                StatusPill(status = a.condition_out ?: a.condition, lang = lang)
                            }
                            Text(a.name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                            Text(
                                listOfNotNull(a.category.uppercase(), a.serial_number?.let { "SN: $it" }).joinToString(" · "),
                                fontSize = 11.sp,
                                color = palette.textSecondary
                            )
                            Text(
                                "${tr(lang, "Diserahkan", "Assigned")}: ${Formatters.formatDisplayDate(a.assigned_at, lang)}" +
                                    (a.expected_return_at?.let { " · ${tr(lang, "Kembali", "Return")}: ${Formatters.formatDisplayDate(it, lang)}" } ?: ""),
                                fontSize = 11.sp,
                                color = palette.textMuted
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyDocumentsSection(
    repository: EssRepository,
    lang: String,
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    var docs by remember { mutableStateOf<List<SigningRequestItem>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getMySigningRequests()
                .onSuccess { docs = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.fillMaxSize()) {
        if (loading) {
            ListSkeletonCards(count = 3)
        } else if (docs.isEmpty()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.cardBorder)
            ) {
                Text(tr(lang, "Belum ada dokumen atau pengajuan tanda tangan.", "No signing requests or HR documents yet."), fontSize = 12.sp, color = palette.textSecondary, modifier = Modifier.padding(24.dp))
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 24.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(docs, key = { it.id }, contentType = { "doc_item" }) { d ->
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.cardBorder)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(
                                    (d.workflow ?: d.template_code ?: "DOCUMENT").replace("_", " ").uppercase(),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.accent
                                )
                                StatusPill(status = d.status, lang = lang)
                            }
                            if (!d.employee_name.isNullOrBlank()) {
                                Text(d.employee_name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.textPrimary)
                            }
                            Text(
                                "${tr(lang, "Penanda tangan", "Signers")}: ${d.signer_signed}/${d.signer_total} · ${d.document_count} ${tr(lang, "berkas", "files")}",
                                fontSize = 11.sp,
                                color = palette.textSecondary
                            )
                            Text(
                                "${tr(lang, "Dibuat", "Created")}: ${Formatters.formatDisplayDate(d.created_at, lang)}",
                                fontSize = 10.sp,
                                color = palette.textMuted
                            )
                        }
                    }
                }
            }
        }
    }
}
