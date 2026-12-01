package id.openhr.ess.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.model.*
import id.openhr.ess.data.repository.EssRepository
import id.openhr.ess.ui.components.AppDatePickerDialog
import id.openhr.ess.ui.components.ListSkeletonCards
import id.openhr.ess.ui.components.StatusPill
import id.openhr.ess.ui.components.pressScale
import id.openhr.ess.ui.components.tr
import id.openhr.ess.ui.theme.LocalEssPalette
import id.openhr.ess.util.Formatters
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TravelSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    showNewSheet: Boolean = false,
    onDismissSheet: () -> Unit = {},
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var items by remember { mutableStateOf(repository.cachedTravel) }
    var loading by remember { mutableStateOf(repository.cachedTravel.isEmpty()) }
    var refreshing by remember { mutableStateOf(false) }

    var destination by remember { mutableStateOf("") }
    var purpose by remember { mutableStateOf("") }
    var startDate by remember { mutableStateOf(Formatters.localDateString()) }
    var endDate by remember { mutableStateOf(Formatters.localDateString()) }
    var perDiem by remember { mutableStateOf("") }
    var estimatedCost by remember { mutableStateOf("") }
    var dateTarget by remember { mutableStateOf<String?>(null) }
    var submitting by remember { mutableStateOf(false) }

    var activeTravel by remember { mutableStateOf<TravelRequestItem?>(null) }
    var expenses by remember { mutableStateOf<List<TravelExpenseItem>>(emptyList()) }
    var expCategory by remember { mutableStateOf("transport") }
    var expDesc by remember { mutableStateOf("") }
    var expAmount by remember { mutableStateOf("") }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getTravelRequests()
                .onSuccess { items = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    var statusFilter by remember { mutableStateOf("all") }
    val filteredItems = remember(items, statusFilter) {
        when (statusFilter) {
            "pending" -> items.filter { it.status == "pending" || it.status == "submitted" }
            "approved" -> items.filter { it.status == "approved" || it.status == "completed" }
            else -> items
        }
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // Summary KPI Card
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            color = palette.card,
            border = BorderStroke(1.dp, palette.cardBorder)
        ) {
            Row(modifier = Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("${items.size}", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = palette.accent)
                    Text(tr(lang, "Total SPPD", "Total Trips"), fontSize = 10.sp, color = palette.textMuted)
                }
                HorizontalDivider(modifier = Modifier.width(1.dp).height(28.dp), color = palette.cardBorder)
                Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        Formatters.formatRupiah(items.sumOf { it.per_diem_amount + it.estimated_cost }),
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 14.sp,
                        color = palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(tr(lang, "Total Estimasi", "Est. Budget"), fontSize = 10.sp, color = palette.textMuted)
                }
            }
        }

        // Filter Chips
        Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "all" to tr(lang, "Semua", "All"),
                "pending" to tr(lang, "Menunggu", "Pending"),
                "approved" to tr(lang, "Disetujui", "Approved")
            ).forEach { (key, label) ->
                FilterChip(
                    selected = statusFilter == key,
                    onClick = { statusFilter = key },
                    label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                )
            }
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else if (filteredItems.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.cardBorder)
                ) {
                    Column(modifier = Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Default.FlightTakeoff, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(tr(lang, "Belum ada pengajuan SPPD.", "No business travel requests."), color = palette.textSecondary, fontSize = 12.sp)
                    }
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 24.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(filteredItems, key = { it.id }) { item ->
                        Surface(
                            onClick = {
                                activeTravel = item
                                scope.launch {
                                    repository.getTravelExpenses(item.id).onSuccess { expenses = it }
                                }
                            },
                            modifier = Modifier.fillMaxWidth().pressScale(),
                            shape = RoundedCornerShape(18.dp),
                            color = palette.card,
                            border = BorderStroke(1.dp, palette.cardBorder)
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(shape = RoundedCornerShape(8.dp), color = palette.accentSurface) {
                                        Text(
                                            item.sppd_number,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = palette.accent,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                        )
                                    }
                                    StatusPill(status = item.status, lang = lang)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Default.LocationOn, contentDescription = null, tint = palette.accent, modifier = Modifier.size(16.dp))
                                    Text(item.destination, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = palette.textPrimary)
                                }
                                Text(item.purpose, fontSize = 12.sp, color = palette.textSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                HorizontalDivider(color = palette.cardBorder.copy(alpha = 0.6f))
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("${item.start_date} – ${item.end_date}", fontSize = 11.sp, color = palette.textMuted)
                                    Text(
                                        Formatters.formatRupiah(item.per_diem_amount + item.estimated_cost),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.accent
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showNewSheet) {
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
                Text(tr(lang, "Ajukan SPPD", "New Business Travel (SPPD)"), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = palette.textPrimary)
                OutlinedTextField(value = destination, onValueChange = { destination = it }, label = { Text(tr(lang, "Tujuan *", "Destination *")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = purpose, onValueChange = { purpose = it }, label = { Text(tr(lang, "Keperluan *", "Purpose *")) }, minLines = 2, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(onClick = { dateTarget = "start" }, modifier = Modifier.weight(1f)) {
                        Text("${tr(lang, "Mulai", "Start")}: $startDate", fontSize = 11.sp)
                    }
                    OutlinedButton(onClick = { dateTarget = "end" }, modifier = Modifier.weight(1f)) {
                        Text("${tr(lang, "Selesai", "End")}: $endDate", fontSize = 11.sp)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedTextField(
                        value = perDiem,
                        onValueChange = { perDiem = it },
                        label = { Text(tr(lang, "Uang Saku", "Per Diem")) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = estimatedCost,
                        onValueChange = { estimatedCost = it },
                        label = { Text(tr(lang, "Estimasi Biaya", "Est. Cost")) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                }
                Button(
                    enabled = destination.isNotBlank() && purpose.isNotBlank() && !submitting,
                    onClick = {
                        submitting = true
                        scope.launch {
                            repository.createTravelRequest(
                                CreateTravelBody(
                                    destination = destination.trim(),
                                    purpose = purpose.trim(),
                                    start_date = startDate,
                                    end_date = endDate,
                                    per_diem_amount = perDiem.toDoubleOrNull() ?: 0.0,
                                    estimated_cost = estimatedCost.toDoubleOrNull() ?: 0.0
                                )
                            ).onSuccess {
                                onFeedback(tr(lang, "SPPD diajukan", "Travel request submitted"), false)
                                destination = ""; purpose = ""; perDiem = ""; estimatedCost = ""
                                onDismissSheet()
                                load()
                            }.onFailure { onFeedback(it.message ?: "Error", true) }
                            submitting = false
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(if (submitting) tr(lang, "Mengirim...", "Submitting...") else tr(lang, "Kirim Pengajuan", "Submit SPPD"), fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    activeTravel?.let { trv ->
        ModalBottomSheet(
            onDismissRequest = { activeTravel = null },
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
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("${trv.sppd_number} · ${trv.destination}", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, color = palette.textPrimary)
                Text(trv.purpose, fontSize = 12.sp, color = palette.textSecondary)
                HorizontalDivider(color = palette.cardBorder)
                Text(tr(lang, "REALISASI BIAYA PERJALANAN", "TRIP EXPENSES"), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
                if (expenses.isEmpty()) {
                    Text(tr(lang, "Belum ada rincian biaya.", "No expenses added yet."), fontSize = 12.sp, color = palette.textMuted)
                } else {
                    expenses.forEach { ex ->
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${ex.category} · ${ex.description}", fontSize = 12.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                            Text(Formatters.formatRupiah(ex.amount), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                        }
                    }
                }
                OutlinedTextField(value = expDesc, onValueChange = { expDesc = it }, label = { Text(tr(lang, "Keterangan Biaya", "Expense Description")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = expAmount, onValueChange = { expAmount = it }, label = { Text(tr(lang, "Nominal (Rp)", "Amount")) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = expDesc.isNotBlank() && (expAmount.toDoubleOrNull() ?: 0.0) > 0.0,
                    onClick = {
                        val amt = expAmount.toDoubleOrNull() ?: 0.0
                        val d = expDesc.trim()
                        scope.launch {
                            repository.addTravelExpense(trv.id, AddTravelExpenseBody(expCategory, d, amt, Formatters.localDateString()))
                                .onSuccess {
                                    expDesc = ""; expAmount = ""
                                    repository.getTravelExpenses(trv.id).onSuccess { expenses = it }
                                    onFeedback(tr(lang, "Biaya ditambahkan", "Expense added"), false)
                                }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) { Text(tr(lang, "Tambah Biaya", "Add Expense"), fontWeight = FontWeight.Bold) }
            }
        }
    }

    dateTarget?.let { target ->
        AppDatePickerDialog(
            initialDate = if (target == "start") startDate else endDate,
            lang = lang,
            onDismiss = { dateTarget = null },
            onConfirm = { picked ->
                if (target == "start") startDate = picked else endDate = picked
                dateTarget = null
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HelpdeskSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    showNewSheet: Boolean = false,
    onDismissSheet: () -> Unit = {},
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var tickets by remember { mutableStateOf(repository.cachedTickets) }
    var loading by remember { mutableStateOf(repository.cachedTickets.isEmpty()) }
    var refreshing by remember { mutableStateOf(false) }

    var subject by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("hr") }
    var message by remember { mutableStateOf("") }
    var submitting by remember { mutableStateOf(false) }

    var detail by remember { mutableStateOf<TicketDetailResponse?>(null) }
    var replyText by remember { mutableStateOf("") }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getTickets()
                .onSuccess { tickets = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    var statusFilter by remember { mutableStateOf("all") }
    val filteredTickets = remember(tickets, statusFilter) {
        when (statusFilter) {
            "open" -> tickets.filter { it.status in setOf("open", "in_progress", "waiting_employee") }
            "resolved" -> tickets.filter { it.status in setOf("resolved", "closed") }
            else -> tickets
        }
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "all" to tr(lang, "Semua (${tickets.size})", "All (${tickets.size})"),
                "open" to tr(lang, "Aktif", "Active"),
                "resolved" to tr(lang, "Selesai", "Resolved")
            ).forEach { (key, label) ->
                FilterChip(
                    selected = statusFilter == key,
                    onClick = { statusFilter = key },
                    label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                )
            }
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else if (filteredTickets.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.cardBorder)
                ) {
                    Column(modifier = Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Default.SupportAgent, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(tr(lang, "Belum ada tiket bantuan.", "No support tickets."), color = palette.textSecondary, fontSize = 12.sp)
                    }
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 24.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(filteredTickets, key = { it.id }) { t ->
                        Surface(
                            onClick = {
                                scope.launch {
                                    repository.getTicketDetail(t.id)
                                        .onSuccess { detail = it }
                                        .onFailure { onFeedback(it.message ?: "Error", true) }
                                }
                            },
                            modifier = Modifier.fillMaxWidth().pressScale(),
                            shape = RoundedCornerShape(18.dp),
                            color = palette.card,
                            border = BorderStroke(1.dp, palette.cardBorder)
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Surface(shape = RoundedCornerShape(8.dp), color = palette.accentSurface) {
                                            Text(t.category.uppercase(), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.accent, modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp))
                                        }
                                        Text(t.ticket_no, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = palette.textMuted)
                                    }
                                    StatusPill(status = t.status, lang = lang)
                                }
                                Text(t.subject, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(t.created_at.replace("T", " ").take(16), fontSize = 11.sp, color = palette.textMuted)
                                    Text(tr(lang, "Buka percakapan →", "Open thread →"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = palette.accent)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showNewSheet) {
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
                Text(tr(lang, "Buat Tiket Bantuan", "Open Support Ticket"), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = palette.textPrimary)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("hr" to "HR", "it" to "IT", "finance" to "Finance").forEach { (k, lbl) ->
                        FilterChip(selected = category == k, onClick = { category = k }, label = { Text(lbl, fontSize = 11.sp) })
                    }
                }
                OutlinedTextField(value = subject, onValueChange = { subject = it }, label = { Text(tr(lang, "Subjek *", "Subject *")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = message, onValueChange = { message = it }, label = { Text(tr(lang, "Pesan / Kendala *", "Message *")) }, minLines = 3, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = subject.isNotBlank() && message.isNotBlank() && !submitting,
                    onClick = {
                        submitting = true
                        scope.launch {
                            repository.createTicket(CreateTicketBody(subject.trim(), category, "medium", message.trim()))
                                .onSuccess {
                                    onFeedback(tr(lang, "Tiket dikirim", "Ticket opened"), false)
                                    subject = ""; message = ""
                                    onDismissSheet()
                                    load()
                                }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                            submitting = false
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(tr(lang, "Kirim Tiket", "Submit Ticket"), fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    detail?.let { d ->
        ModalBottomSheet(
            onDismissRequest = { detail = null },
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
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(d.ticket.ticket_no, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                    StatusPill(status = d.ticket.status, lang = lang)
                }
                Text(d.ticket.subject, fontSize = 17.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                HorizontalDivider(color = palette.cardBorder)
                d.messages.forEach { m ->
                    Surface(shape = RoundedCornerShape(12.dp), color = palette.subtleSurface, modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(m.sender_name ?: "-", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text(m.created_at.replace("T", " ").take(16), fontSize = 10.sp, color = palette.textMuted)
                            }
                            Text(m.message, fontSize = 12.sp, color = palette.textSecondary)
                        }
                    }
                }
                OutlinedTextField(value = replyText, onValueChange = { replyText = it }, label = { Text(tr(lang, "Balas pesan...", "Reply...")) }, minLines = 2, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = replyText.isNotBlank(),
                    onClick = {
                        val txt = replyText.trim()
                        scope.launch {
                            repository.replyTicket(d.ticket.id, txt)
                                .onSuccess {
                                    replyText = ""
                                    repository.getTicketDetail(d.ticket.id).onSuccess { detail = it }
                                }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) { Text(tr(lang, "Kirim Balasan", "Send Reply"), fontWeight = FontWeight.Bold) }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SurveysSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var surveys by remember { mutableStateOf(repository.cachedSurveys) }
    var loading by remember { mutableStateOf(repository.cachedSurveys.isEmpty()) }
    var refreshing by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getSurveys()
                .onSuccess { surveys = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    var surveyTab by remember { mutableStateOf("pending") }
    val filteredSurveys = remember(surveys, surveyTab) {
        when (surveyTab) {
            "pending" -> surveys.filter { !it.has_responded }
            "done" -> surveys.filter { it.has_responded }
            else -> surveys
        }
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "pending" to tr(lang, "Belum Diisi", "Pending"),
                "done" to tr(lang, "Selesai", "Completed"),
                "all" to tr(lang, "Semua", "All")
            ).forEach { (key, label) ->
                FilterChip(
                    selected = surveyTab == key,
                    onClick = { surveyTab = key },
                    label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                )
            }
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 3)
            } else if (filteredSurveys.isEmpty()) {
                Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                    Column(modifier = Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Default.Poll, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(tr(lang, "Tidak ada survei pada kategori ini.", "No surveys in this category."), color = palette.textSecondary, fontSize = 12.sp)
                    }
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp), modifier = Modifier.fillMaxSize()) {
                    items(filteredSurveys, key = { it.id }) { s ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(s.title, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                    StatusPill(status = if (s.has_responded) "approved" else s.status, lang = lang)
                                }
                                if (!s.description.isNullOrBlank()) {
                                    Text(s.description, fontSize = 12.sp, color = palette.textSecondary)
                                }
                                if (s.has_responded) {
                                    Surface(shape = RoundedCornerShape(12.dp), color = palette.success.copy(alpha = 0.12f), modifier = Modifier.fillMaxWidth()) {
                                        Row(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = palette.success, modifier = Modifier.size(16.dp))
                                            Text(
                                                tr(lang, "Anda sudah mengisi survei ini.", "Response submitted."),
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = palette.success
                                            )
                                        }
                                    }
                                } else if (s.options.isNotEmpty()) {
                                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        s.options.forEach { opt ->
                                            Surface(
                                                onClick = {
                                                    scope.launch {
                                                        repository.respondSurvey(s.id, SurveyRespondBody(choice = opt))
                                                            .onSuccess { onFeedback(tr(lang, "Terima kasih!", "Response recorded"), false); load() }
                                                            .onFailure { onFeedback(it.message ?: "Error", true) }
                                                    }
                                                },
                                                shape = RoundedCornerShape(12.dp),
                                                color = palette.canvas,
                                                border = BorderStroke(1.dp, palette.cardBorder),
                                                modifier = Modifier.fillMaxWidth().pressScale()
                                            ) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.SpaceBetween
                                                ) {
                                                    Text(opt, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = palette.accent, modifier = Modifier.size(16.dp))
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        (1..5).forEach { score ->
                                            Surface(
                                                onClick = {
                                                    scope.launch {
                                                        repository.respondSurvey(s.id, SurveyRespondBody(score = score))
                                                            .onSuccess { onFeedback(tr(lang, "Terima kasih!", "Response recorded"), false); load() }
                                                            .onFailure { onFeedback(it.message ?: "Error", true) }
                                                    }
                                                },
                                                shape = RoundedCornerShape(12.dp),
                                                color = palette.accentSurface,
                                                modifier = Modifier.weight(1f).pressScale()
                                            ) {
                                                Column(modifier = Modifier.padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                                    Icon(Icons.Default.Star, contentDescription = null, tint = palette.accent, modifier = Modifier.size(16.dp))
                                                    Text("$score", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.accent)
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
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun FeedSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    showNewSheet: Boolean = false,
    onDismissSheet: () -> Unit = {},
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var posts by remember { mutableStateOf(repository.cachedFeed) }
    var loading by remember { mutableStateOf(repository.cachedFeed.isEmpty()) }
    var refreshing by remember { mutableStateOf(false) }
    var newContent by remember { mutableStateOf("") }
    var submitting by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getFeed()
                .onSuccess { posts = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    var feedFilter by remember { mutableStateOf("all") }
    var reactorsDialogPost by remember { mutableStateOf<FeedPostItem?>(null) }
    val filteredPosts = remember(posts, feedFilter) {
        when (feedFilter) {
            "kudos" -> posts.filter { !it.recipient_name.isNullOrBlank() || it.post_type == "kudos" }
            "updates" -> posts.filter { it.recipient_name.isNullOrBlank() && it.post_type != "kudos" }
            else -> posts
        }
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "all" to tr(lang, "Semua", "All"),
                "kudos" to tr(lang, "Kudos", "Kudos"),
                "updates" to tr(lang, "Update", "Updates")
            ).forEach { (key, label) ->
                FilterChip(
                    selected = feedFilter == key,
                    onClick = { feedFilter = key },
                    label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                )
            }
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else if (filteredPosts.isEmpty()) {
                Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                    Column(modifier = Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Default.Forum, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(tr(lang, "Belum ada postingan tim.", "No feed posts yet."), color = palette.textSecondary, fontSize = 12.sp)
                    }
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp), modifier = Modifier.fillMaxSize()) {
                    items(filteredPosts, key = { it.id }) { p ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                                        Box(
                                            modifier = Modifier.size(34.dp).clip(CircleShape).background(palette.accentSurface),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                (p.author_name ?: "T").firstOrNull()?.uppercase() ?: "T",
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 13.sp,
                                                color = palette.accent
                                            )
                                        }
                                        Column {
                                            Text(p.author_name ?: "Team", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.textPrimary)
                                            Text(p.created_at.replace("T", " ").take(16), fontSize = 10.sp, color = palette.textMuted)
                                        }
                                    }
                                    if (p.is_pinned) {
                                        Surface(shape = RoundedCornerShape(50), color = palette.accentSurface) {
                                            Text(tr(lang, "Disematkan", "Pinned"), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.accent, modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp))
                                        }
                                    }
                                }
                                if (!p.recipient_name.isNullOrBlank()) {
                                    Surface(shape = RoundedCornerShape(12.dp), color = palette.accentSurface, modifier = Modifier.fillMaxWidth()) {
                                        Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = palette.accent, modifier = Modifier.size(15.dp))
                                            Text(
                                                "Kudos → ${p.recipient_name}${p.badge?.let { " · $it" } ?: ""}",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = palette.accent
                                            )
                                        }
                                    }
                                }
                                Text(p.content, fontSize = 13.sp, color = palette.textPrimary, lineHeight = 19.sp)
                                HorizontalDivider(color = palette.cardBorder.copy(alpha = 0.6f))
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    val displayCount = p.reaction_counts["like"] ?: if (p.total_reactions > 0) p.total_reactions else p.like_count
                                    Surface(
                                        shape = RoundedCornerShape(50),
                                        color = if (p.my_reaction != null) palette.accentSurface else palette.canvas,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(50))
                                            .combinedClickable(
                                                onClick = {
                                                    scope.launch {
                                                        repository.reactFeedPost(p.id, "like").onSuccess { res ->
                                                            posts = posts.map { item ->
                                                                if (item.id == p.id) {
                                                                    item.copy(
                                                                        my_reaction = res.my_reaction,
                                                                        total_reactions = res.total_reactions,
                                                                        like_count = res.reaction_counts["like"] ?: res.total_reactions,
                                                                        reaction_counts = res.reaction_counts,
                                                                        reactors = res.reactors
                                                                    )
                                                                } else {
                                                                    item
                                                                }
                                                            }
                                                        }
                                                    }
                                                },
                                                onLongClick = {
                                                    if (p.reactors.isNotEmpty()) reactorsDialogPost = p
                                                }
                                            )
                                    ) {
                                        Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Icon(Icons.Default.ThumbUp, contentDescription = null, modifier = Modifier.size(14.dp), tint = if (p.my_reaction != null) palette.accent else palette.textMuted)
                                            Text("$displayCount", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = if (p.my_reaction != null) palette.accent else palette.textMuted)
                                        }
                                    }
                                    if (p.reactors.isNotEmpty()) {
                                        Text(
                                            text = tr(lang, "Lihat (${p.reactors.size})", "Who (${p.reactors.size})"),
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Medium,
                                            color = palette.textMuted,
                                            modifier = Modifier.clickable { reactorsDialogPost = p }
                                        )
                                    }
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Icon(Icons.Default.ChatBubbleOutline, contentDescription = null, modifier = Modifier.size(14.dp), tint = palette.textMuted)
                                        Text("${p.comment_count}", fontSize = 11.sp, color = palette.textMuted)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showNewSheet) {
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
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(tr(lang, "Buat Postingan", "New Post"), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = palette.textPrimary)
                OutlinedTextField(value = newContent, onValueChange = { newContent = it }, label = { Text(tr(lang, "Tulis kabar atau apresiasi...", "Share an update or kudos...")) }, minLines = 3, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = newContent.isNotBlank() && !submitting,
                    onClick = {
                        submitting = true
                        scope.launch {
                            repository.createFeedPost(CreateFeedPostBody("update", newContent.trim()))
                                .onSuccess {
                                    onFeedback(tr(lang, "Diposting", "Posted"), false)
                                    newContent = ""
                                    onDismissSheet()
                                    load()
                                }
                                .onFailure { onFeedback(it.message ?: "Error", true) }
                            submitting = false
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) { Text(tr(lang, "Posting", "Publish"), fontWeight = FontWeight.Bold) }
            }
        }
    }

    reactorsDialogPost?.let { dialogPost ->
        AlertDialog(
            onDismissRequest = { reactorsDialogPost = null },
            title = {
                Text(
                    tr(lang, "Reaksi (${dialogPost.reactors.size})", "Reactions (${dialogPost.reactors.size})"),
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    dialogPost.reactors.forEach { reactor ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(reactor.name, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                            Text(reactor.reaction.replaceFirstChar { it.uppercase() }, fontSize = 11.sp, color = palette.textMuted)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { reactorsDialogPost = null }) {
                    Text(tr(lang, "Tutup", "Close"))
                }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DirectorySection(
    repository: EssRepository,
    sessionStore: SessionStore,
    onFeedback: (String, Boolean) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val baseUrl by sessionStore.baseUrlFlow.collectAsState()
    val token by sessionStore.tokenFlow.collectAsState()

    var employees by remember { mutableStateOf(repository.cachedDirectory) }
    var search by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(repository.cachedDirectory.isEmpty()) }
    var refreshing by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getDirectory()
                .onSuccess { employees = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    var selectedDept by remember { mutableStateOf("ALL") }
    val departments = remember(employees) {
        employees.mapNotNull { it.department_name?.takeIf { d -> d.isNotBlank() } }.distinct().sorted()
    }

    val filtered = remember(employees, search, selectedDept) {
        val q = search.trim().lowercase()
        employees.filter { e ->
            val matchesDept = selectedDept == "ALL" || e.department_name == selectedDept
            val matchesQuery = q.isEmpty() ||
                e.full_name.lowercase().contains(q) ||
                (e.job_title ?: "").lowercase().contains(q) ||
                (e.department_name ?: "").lowercase().contains(q) ||
                (e.branch_name ?: "").lowercase().contains(q)
            matchesDept && matchesQuery
        }
    }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text(tr(lang, "Cari nama, jabatan, divisi...", "Search name, role, dept..."), fontSize = 12.sp) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
            trailingIcon = {
                if (search.isNotEmpty()) {
                    IconButton(onClick = { search = "" }) {
                        Icon(Icons.Default.Close, contentDescription = null, modifier = Modifier.size(16.dp))
                    }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )

        if (departments.isNotEmpty()) {
            Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = selectedDept == "ALL",
                    onClick = { selectedDept = "ALL" },
                    label = { Text(tr(lang, "Semua (${employees.size})", "All (${employees.size})"), fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                )
                departments.forEach { dept ->
                    FilterChip(
                        selected = selectedDept == dept,
                        onClick = { selectedDept = dept },
                        label = { Text(dept, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
                    )
                }
            }
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(isPull = true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else if (filtered.isEmpty()) {
                Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                    Column(modifier = Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Default.PeopleOutline, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(tr(lang, "Tidak ada rekan yang cocok.", "No matching colleagues."), color = palette.textSecondary, fontSize = 12.sp)
                    }
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 24.dp), modifier = Modifier.fillMaxSize()) {
                    items(filtered, key = { it.id }) { e ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                Box(
                                    modifier = Modifier.size(44.dp).clip(CircleShape).background(palette.accentSurface),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (!e.photo_url.isNullOrBlank()) {
                                        AsyncImage(
                                            model = ImageRequest.Builder(context).data("$baseUrl${e.photo_url}&token=${token.orEmpty()}").crossfade(true).build(),
                                            contentDescription = e.full_name,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    } else {
                                        Text(e.full_name.firstOrNull()?.uppercase() ?: "U", fontWeight = FontWeight.Bold, color = palette.accent)
                                    }
                                }
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(e.full_name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                    Text(
                                        listOfNotNull(e.job_title, e.department_name, e.branch_name).joinToString(" · ").ifBlank { "-" },
                                        fontSize = 11.sp,
                                        color = palette.textSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    if (!e.phone.isNullOrBlank()) {
                                        IconButton(
                                            onClick = {
                                                runCatching {
                                                    context.startActivity(android.content.Intent(android.content.Intent.ACTION_DIAL, android.net.Uri.parse("tel:${e.phone}")))
                                                }
                                            },
                                            modifier = Modifier.size(32.dp).clip(CircleShape).background(palette.accentSurface)
                                        ) {
                                            Icon(Icons.Default.Phone, contentDescription = "Call", tint = palette.accent, modifier = Modifier.size(15.dp))
                                        }
                                    }
                                    if (!e.company_email.isNullOrBlank()) {
                                        IconButton(
                                            onClick = {
                                                runCatching {
                                                    context.startActivity(android.content.Intent(android.content.Intent.ACTION_SENDTO, android.net.Uri.parse("mailto:${e.company_email}")))
                                                }
                                            },
                                            modifier = Modifier.size(32.dp).clip(CircleShape).background(palette.accentSurface)
                                        ) {
                                            Icon(Icons.Default.Email, contentDescription = "Email", tint = palette.accent, modifier = Modifier.size(15.dp))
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
}

@Composable
fun PersonalHrRecordsSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    mode: String, // "BENEFITS" | "TRAINING" | "DISCIPLINARY"
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var loading by remember { mutableStateOf(true) }
    var benefits by remember { mutableStateOf<List<BenefitPlanItem>>(emptyList()) }
    var trainings by remember { mutableStateOf<List<TrainingItem>>(emptyList()) }
    var disciplinary by remember { mutableStateOf<List<DisciplinaryItem>>(emptyList()) }

    LaunchedEffect(mode) {
        loading = true
        scope.launch {
            when (mode) {
                "BENEFITS" -> repository.getBenefitPlans().onSuccess { benefits = it }.onFailure { onFeedback(it.message ?: "Error", true) }
                "TRAINING" -> repository.getTrainings().onSuccess { trainings = it }.onFailure { onFeedback(it.message ?: "Error", true) }
                "DISCIPLINARY" -> repository.getDisciplinary().onSuccess { disciplinary = it }.onFailure { onFeedback(it.message ?: "Error", true) }
            }
            loading = false
        }
    }

    if (loading) {
        ListSkeletonCards(count = 3)
        return
    }

    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp), modifier = Modifier.fillMaxSize()) {
        when (mode) {
            "BENEFITS" -> {
                if (benefits.isEmpty()) {
                    item { EmptyRecordCard(tr(lang, "Belum ada program benefit.", "No benefit plans available.")) }
                } else {
                    items(benefits, key = { it.id }) { b ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(b.name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                    Text(Formatters.formatRupiah(b.annual_cap), fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.accent)
                                }
                                Text(b.category.uppercase(), fontSize = 10.sp, color = palette.textMuted)
                                if (!b.description.isNullOrBlank()) Text(b.description, fontSize = 12.sp, color = palette.textSecondary)
                            }
                        }
                    }
                }
            }
            "TRAINING" -> {
                if (trainings.isEmpty()) {
                    item { EmptyRecordCard(tr(lang, "Belum ada pelatihan terdaftar.", "No trainings assigned.")) }
                } else {
                    items(trainings, key = { it.id }) { t ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(t.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                    StatusPill(status = t.status, lang = lang)
                                }
                                Text("${t.provider ?: "Internal"} · ${t.start_date ?: "-"}", fontSize = 11.sp, color = palette.textMuted)
                            }
                        }
                    }
                }
            }
            "DISCIPLINARY" -> {
                if (disciplinary.isEmpty()) {
                    item { EmptyRecordCard(tr(lang, "Tidak ada catatan SP. Pertahankan!", "No disciplinary records.")) }
                } else {
                    items(disciplinary, key = { it.id }) { d ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(d.warning_level, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = palette.danger)
                                    StatusPill(status = d.status, lang = lang)
                                }
                                Text(d.reason, fontSize = 12.sp, color = palette.textPrimary)
                                Text("${tr(lang, "Diterbitkan", "Issued")}: ${d.issued_date}", fontSize = 11.sp, color = palette.textMuted)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EmptyRecordCard(text: String) {
    val palette = LocalEssPalette.current
    Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
        Text(text, color = palette.textSecondary, fontSize = 12.sp, modifier = Modifier.padding(20.dp))
    }
}
