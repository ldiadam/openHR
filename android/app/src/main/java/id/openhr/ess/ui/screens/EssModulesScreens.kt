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
                        Formatters.formatRupiah(items.sumOf { it.per_diem_rate + it.estimated_budget }),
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
                                    Text("${item.departure_date} – ${item.return_date}", fontSize = 11.sp, color = palette.textMuted)
                                    Text(
                                        Formatters.formatRupiah(item.per_diem_rate + item.estimated_budget),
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
                                    departure_date = startDate,
                                    return_date = endDate,
                                    per_diem_rate = perDiem.toDoubleOrNull() ?: 0.0,
                                    estimated_budget = estimatedCost.toDoubleOrNull() ?: 0.0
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
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("transport" to "Transport", "hotel" to "Hotel", "meals" to tr(lang, "Makan", "Meals"), "other" to tr(lang, "Lainnya", "Other")).forEach { (k, lbl) ->
                        FilterChip(selected = expCategory == k, onClick = { expCategory = k }, label = { Text(lbl, fontSize = 11.sp) })
                    }
                }
                var expDate by remember(trv.id) { mutableStateOf(Formatters.localDateString()) }
                var expDatePicker by remember { mutableStateOf(false) }
                OutlinedButton(onClick = { expDatePicker = true }, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Default.CalendarToday, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("${tr(lang, "Tanggal", "Date")}: $expDate", fontSize = 12.sp)
                }
                if (expDatePicker) {
                    AppDatePickerDialog(initialDate = expDate, lang = lang, onDismiss = { expDatePicker = false }, onConfirm = { expDate = it; expDatePicker = false })
                }
                OutlinedTextField(value = expDesc, onValueChange = { expDesc = it }, label = { Text(tr(lang, "Keterangan Biaya", "Expense Description")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = expAmount, onValueChange = { expAmount = it }, label = { Text(tr(lang, "Nominal (Rp)", "Amount")) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = expDesc.isNotBlank() && (expAmount.toDoubleOrNull() ?: 0.0) > 0.0,
                    onClick = {
                        val amt = expAmount.toDoubleOrNull() ?: 0.0
                        val d = expDesc.trim()
                        scope.launch {
                            repository.addTravelExpense(trv.id, AddTravelExpenseBody(expCategory, d, amt, expDate))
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
                var priority by remember { mutableStateOf("normal") }
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("hr" to "HR", "payroll" to "Payroll", "it" to "IT", "finance" to "Finance", "general" to tr(lang, "Umum", "General")).forEach { (k, lbl) ->
                        FilterChip(selected = category == k, onClick = { category = k }, label = { Text(lbl, fontSize = 11.sp) })
                    }
                }
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("low" to "Low", "normal" to "Normal", "high" to "High", "urgent" to "Urgent").forEach { (p, lbl) ->
                        FilterChip(selected = priority == p, onClick = { priority = p }, label = { Text(lbl, fontSize = 11.sp) })
                    }
                }
                OutlinedTextField(value = subject, onValueChange = { subject = it }, label = { Text(tr(lang, "Subjek *", "Subject *")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = message, onValueChange = { message = it }, label = { Text(tr(lang, "Deskripsi / Kendala *", "Description *")) }, minLines = 3, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = subject.isNotBlank() && message.isNotBlank() && !submitting,
                    onClick = {
                        submitting = true
                        scope.launch {
                            repository.createTicket(CreateTicketBody(subject.trim(), category, priority, message.trim()))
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
                if (d.ticket.description.isNotBlank()) {
                    Text(d.ticket.description, fontSize = 12.sp, color = palette.textSecondary)
                }
                if (!d.ticket.sla_due_at.isNullOrBlank()) {
                    Text("SLA: ${d.ticket.sla_due_at.replace("T", " ").take(16)}", fontSize = 11.sp, color = palette.textMuted)
                }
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
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text("${s.survey_type.uppercase()} · ${s.total_responses} ${tr(lang, "respon", "responses")}", fontSize = 10.sp, color = palette.textMuted, fontWeight = FontWeight.SemiBold)
                                    if (s.is_anonymous) {
                                        Text("· ${tr(lang, "Anonim", "Anonymous")}", fontSize = 10.sp, color = palette.accent, fontWeight = FontWeight.SemiBold)
                                    }
                                    s.avg_score?.let { Text("· Avg ${"%.1f".format(it)}", fontSize = 10.sp, color = palette.textSecondary, fontWeight = FontWeight.Bold) }
                                    s.enps_score?.let { Text("· eNPS $it", fontSize = 10.sp, color = palette.accent, fontWeight = FontWeight.Bold) }
                                }
                                if (!s.description.isNullOrBlank()) {
                                    Text(s.description, fontSize = 12.sp, color = palette.textSecondary)
                                }
                                if (s.has_responded || s.status != "active") {
                                    Surface(shape = RoundedCornerShape(12.dp), color = if (s.has_responded) palette.success.copy(alpha = 0.12f) else palette.canvas, modifier = Modifier.fillMaxWidth()) {
                                        Row(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Icon(if (s.has_responded) Icons.Default.CheckCircle else Icons.Default.Lock, contentDescription = null, tint = if (s.has_responded) palette.success else palette.textMuted, modifier = Modifier.size(16.dp))
                                            Text(
                                                if (s.has_responded) tr(lang, "Anda sudah mengisi survei ini.", "Response submitted.") else tr(lang, "Survei telah ditutup.", "Survey closed."),
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = if (s.has_responded) palette.success else palette.textMuted
                                            )
                                        }
                                    }
                                } else {
                                    var commentInput by remember(s.id) { mutableStateOf("") }
                                    if (s.survey_type == "poll" && s.options.isNotEmpty()) {
                                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                            s.options.forEach { opt ->
                                                Surface(
                                                    onClick = {
                                                        scope.launch {
                                                            repository.respondSurvey(s.id, SurveyRespondBody(selected_option = opt, comment = commentInput.trim().ifBlank { null }))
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
                                        val range = if (s.survey_type == "enps") (0..10) else (1..5)
                                        Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            range.forEach { score ->
                                                Surface(
                                                    onClick = {
                                                        scope.launch {
                                                            repository.respondSurvey(s.id, SurveyRespondBody(rating_score = score, comment = commentInput.trim().ifBlank { null }))
                                                                .onSuccess { onFeedback(tr(lang, "Terima kasih!", "Response recorded"), false); load() }
                                                                .onFailure { onFeedback(it.message ?: "Error", true) }
                                                        }
                                                    },
                                                    shape = RoundedCornerShape(12.dp),
                                                    color = palette.accentSurface,
                                                    modifier = Modifier.widthIn(min = 42.dp).pressScale()
                                                ) {
                                                    Column(modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                                        if (s.survey_type != "enps") {
                                                            Icon(Icons.Default.Star, contentDescription = null, tint = palette.accent, modifier = Modifier.size(15.dp))
                                                        }
                                                        Text("$score", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.accent)
                                                    }
                                                }
                                            }
                                        }
                                    }
                                    OutlinedTextField(
                                        value = commentInput,
                                        onValueChange = { commentInput = it },
                                        placeholder = { Text(tr(lang, "Komentar opsional sebelum memilih...", "Optional comment before submitting..."), fontSize = 11.sp) },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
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
            "kudos" -> posts.filter { !it.kudos_recipient_name.isNullOrBlank() || it.post_type == "kudos" }
            "updates" -> posts.filter { it.kudos_recipient_name.isNullOrBlank() && it.post_type != "kudos" }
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
                                if (!p.kudos_recipient_name.isNullOrBlank()) {
                                    Surface(shape = RoundedCornerShape(12.dp), color = palette.accentSurface, modifier = Modifier.fillMaxWidth()) {
                                        Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = palette.accent, modifier = Modifier.size(15.dp))
                                            Text(
                                                "Kudos → ${p.kudos_recipient_name}${p.kudos_badge?.let { " · $it" } ?: ""}",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = palette.accent
                                            )
                                        }
                                    }
                                }
                                Text(p.content, fontSize = 13.sp, color = palette.textPrimary, lineHeight = 19.sp)
                                if (!p.image_url.isNullOrBlank()) {
                                    AsyncImage(
                                        model = ImageRequest.Builder(LocalContext.current).data(p.image_url).crossfade(true).build(),
                                        contentDescription = "Post image",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxWidth().heightIn(max = 220.dp).clip(RoundedCornerShape(14.dp))
                                    )
                                }
                                HorizontalDivider(color = palette.cardBorder.copy(alpha = 0.6f))
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    listOf(
                                        "like" to "👍",
                                        "celebrate" to "🎉",
                                        "love" to "❤️",
                                        "clap" to "👏"
                                    ).forEach { (rxKey, emoji) ->
                                        val count = p.reaction_counts[rxKey] ?: if (rxKey == "like" && p.reaction_counts.isEmpty()) p.like_count else 0
                                        val active = p.my_reaction == rxKey
                                        Surface(
                                            shape = RoundedCornerShape(50),
                                            color = if (active) palette.accentSurface else palette.canvas,
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(50))
                                                .combinedClickable(
                                                    onClick = {
                                                        scope.launch {
                                                            repository.reactFeedPost(p.id, rxKey).onSuccess { res ->
                                                                posts = posts.map { item ->
                                                                    if (item.id == p.id) {
                                                                        item.copy(
                                                                            my_reaction = res.my_reaction,
                                                                            total_reactions = res.total_reactions,
                                                                            like_count = res.reaction_counts["like"] ?: res.total_reactions,
                                                                            reaction_counts = res.reaction_counts,
                                                                            reactors = res.reactors
                                                                        )
                                                                    } else item
                                                                }
                                                            }
                                                        }
                                                    },
                                                    onLongClick = { if (p.reactors.isNotEmpty()) reactorsDialogPost = p }
                                                )
                                        ) {
                                            Row(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                                                Text(emoji, fontSize = 12.sp)
                                                if (count > 0) Text("$count", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = if (active) palette.accent else palette.textMuted)
                                            }
                                        }
                                    }
                                    Spacer(Modifier.weight(1f))
                                    var commentSheetOpen by remember(p.id) { mutableStateOf(false) }
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                                        modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable { commentSheetOpen = true }.padding(4.dp)
                                    ) {
                                        Icon(Icons.Default.ChatBubbleOutline, contentDescription = null, modifier = Modifier.size(14.dp), tint = palette.textMuted)
                                        Text("${p.comment_count}", fontSize = 11.sp, color = palette.textMuted)
                                    }
                                    if (commentSheetOpen) {
                                        var commentDraft by remember { mutableStateOf("") }
                                        AlertDialog(
                                            onDismissRequest = { commentSheetOpen = false },
                                            title = { Text(tr(lang, "Komentar (${p.comments.size})", "Comments (${p.comments.size})"), fontWeight = FontWeight.Bold, fontSize = 16.sp) },
                                            text = {
                                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                                    p.comments.forEach { cm ->
                                                        Column {
                                                            Text(cm.author_name ?: "-", fontWeight = FontWeight.Bold, fontSize = 11.sp, color = palette.textPrimary)
                                                            Text(cm.content, fontSize = 12.sp, color = palette.textSecondary)
                                                        }
                                                    }
                                                    OutlinedTextField(value = commentDraft, onValueChange = { commentDraft = it }, label = { Text(tr(lang, "Tulis komentar...", "Write a comment...")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                                }
                                            },
                                            confirmButton = {
                                                TextButton(
                                                    enabled = commentDraft.isNotBlank(),
                                                    onClick = {
                                                        val txt = commentDraft.trim()
                                                        scope.launch {
                                                            repository.addFeedComment(p.id, txt)
                                                                .onSuccess { commentSheetOpen = false; load() }
                                                                .onFailure { onFeedback(it.message ?: "Error", true) }
                                                        }
                                                    }
                                                ) { Text(tr(lang, "Kirim", "Send")) }
                                            },
                                            dismissButton = { TextButton(onClick = { commentSheetOpen = false }) { Text(tr(lang, "Tutup", "Close")) } }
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
                var postType by remember { mutableStateOf("post") }
                var recipientId by remember { mutableStateOf("") }
                var kudosBadge by remember { mutableStateOf("star") }
                var colleagues by remember { mutableStateOf<List<DirectoryEmployeeItem>>(emptyList()) }
                var colExpanded by remember { mutableStateOf(false) }
                LaunchedEffect(Unit) {
                    repository.getDirectory().onSuccess { colleagues = it }
                }
                Text(tr(lang, "Buat Postingan", "New Post"), fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = palette.textPrimary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = postType == "post", onClick = { postType = "post" }, label = { Text(tr(lang, "Update", "Update")) })
                    FilterChip(selected = postType == "kudos", onClick = { postType = "kudos" }, label = { Text("Kudos 🏆") })
                }
                if (postType == "kudos") {
                    val selectedCol = colleagues.firstOrNull { it.id == recipientId }
                    ExposedDropdownMenuBox(expanded = colExpanded, onExpandedChange = { colExpanded = !colExpanded }) {
                        OutlinedTextField(
                            value = selectedCol?.full_name ?: tr(lang, "Pilih Rekan Kerja", "Select Colleague"),
                            onValueChange = {},
                            readOnly = true,
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = colExpanded) },
                            modifier = Modifier.fillMaxWidth().menuAnchor()
                        )
                        ExposedDropdownMenu(expanded = colExpanded, onDismissRequest = { colExpanded = false }) {
                            colleagues.forEach { c ->
                                DropdownMenuItem(text = { Text(c.full_name) }, onClick = { recipientId = c.id; colExpanded = false })
                            }
                        }
                    }
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("star" to "⭐ Star", "teamwork" to "🤝 Team", "rockstar" to "🚀 Rockstar", "helpful" to "💡 Helpful", "thank_you" to "🙏 Thanks").forEach { (k, lbl) ->
                            FilterChip(selected = kudosBadge == k, onClick = { kudosBadge = k }, label = { Text(lbl, fontSize = 11.sp) })
                        }
                    }
                }
                OutlinedTextField(value = newContent, onValueChange = { newContent = it }, label = { Text(tr(lang, "Tulis kabar atau apresiasi...", "Share an update or kudos...")) }, minLines = 3, modifier = Modifier.fillMaxWidth())
                Button(
                    enabled = newContent.isNotBlank() && (postType != "kudos" || recipientId.isNotBlank()) && !submitting,
                    onClick = {
                        submitting = true
                        scope.launch {
                            repository.createFeedPost(
                                CreateFeedPostBody(
                                    post_type = postType,
                                    content = newContent.trim(),
                                    kudos_recipient_id = if (postType == "kudos") recipientId else null,
                                    kudos_badge = if (postType == "kudos") kudosBadge else null
                                )
                            )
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
                                    Text(
                                        e.full_name,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp,
                                        color = palette.textPrimary,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        listOfNotNull(e.job_title, e.department_name, e.branch_name).joinToString(" · ").ifBlank { "-" },
                                        fontSize = 11.sp,
                                        color = palette.textSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    if (!e.phone.isNullOrBlank()) {
                                        Box(
                                            modifier = Modifier
                                                .size(36.dp)
                                                .clip(CircleShape)
                                                .background(palette.accentSurface)
                                                .clickable {
                                                    runCatching {
                                                        context.startActivity(android.content.Intent(android.content.Intent.ACTION_DIAL, android.net.Uri.parse("tel:${e.phone}")))
                                                    }
                                                },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Default.Phone, contentDescription = "Call", tint = palette.accent, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                    if (!e.company_email.isNullOrBlank()) {
                                        Box(
                                            modifier = Modifier
                                                .size(36.dp)
                                                .clip(CircleShape)
                                                .background(palette.accentSurface)
                                                .clickable {
                                                    runCatching {
                                                        context.startActivity(android.content.Intent(android.content.Intent.ACTION_SENDTO, android.net.Uri.parse("mailto:${e.company_email}")))
                                                    }
                                                },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Default.Email, contentDescription = "Email", tint = palette.accent, modifier = Modifier.size(16.dp))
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PersonalHrRecordsSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    mode: String, // "BENEFITS" | "TRAINING" | "DISCIPLINARY" | "PERFORMANCE"
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val user by sessionStore.userFlow.collectAsState()

    var loading by remember { mutableStateOf(true) }
    var benefits by remember { mutableStateOf<List<BenefitPlanItem>>(emptyList()) }
    var benefitBalances by remember { mutableStateOf<List<BenefitBalanceItem>>(emptyList()) }
    var trainings by remember { mutableStateOf<List<TrainingItem>>(emptyList()) }
    var certifications by remember { mutableStateOf<List<CertificationItem>>(emptyList()) }
    var disciplinary by remember { mutableStateOf<List<DisciplinaryItem>>(emptyList()) }
    var perfCycles by remember { mutableStateOf<List<PerformanceCycleItem>>(emptyList()) }
    var perfGoals by remember { mutableStateOf<List<PerformanceGoalItem>>(emptyList()) }
    var perfReviews by remember { mutableStateOf<List<PerformanceReviewItem>>(emptyList()) }

    var showCertSheet by remember { mutableStateOf(false) }
    var certName by remember { mutableStateOf("") }
    var certOrg by remember { mutableStateOf("") }
    var certNumber by remember { mutableStateOf("") }
    var certIssued by remember { mutableStateOf(java.time.LocalDate.now().toString()) }
    var certExpires by remember { mutableStateOf("") }
    var certSaving by remember { mutableStateOf(false) }

    var showGoalSheet by remember { mutableStateOf(false) }
    var goalCycleId by remember { mutableStateOf("") }
    var goalTitle by remember { mutableStateOf("") }
    var goalMetric by remember { mutableStateOf("") }
    var goalTarget by remember { mutableStateOf("") }
    var goalActual by remember { mutableStateOf("") }
    var goalWeight by remember { mutableStateOf("20") }
    var goalSaving by remember { mutableStateOf(false) }

    fun reload() {
        loading = true
        scope.launch {
            when (mode) {
                "BENEFITS" -> {
                    repository.getBenefitPlans().onSuccess { benefits = it }.onFailure { onFeedback(it.message ?: "Error", true) }
                    repository.getBenefitBalances().onSuccess { benefitBalances = it }
                }
                "TRAINING" -> {
                    repository.getTrainings().onSuccess { trainings = it }.onFailure { onFeedback(it.message ?: "Error", true) }
                    repository.getCertifications().onSuccess { certifications = it }
                }
                "DISCIPLINARY" -> repository.getDisciplinary().onSuccess { disciplinary = it }.onFailure { onFeedback(it.message ?: "Error", true) }
                "PERFORMANCE" -> {
                    repository.getPerformance().onSuccess { res ->
                        perfCycles = res.cycles
                        perfGoals = res.goals
                        perfReviews = res.reviews
                        if (goalCycleId.isBlank() && res.cycles.isNotEmpty()) {
                            goalCycleId = res.cycles.first().id
                        }
                    }.onFailure { onFeedback(it.message ?: "Error", true) }
                }
            }
            loading = false
        }
    }

    LaunchedEffect(mode) {
        reload()
    }

    if (loading) {
        ListSkeletonCards(count = 3)
        return
    }

    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp), modifier = Modifier.fillMaxSize()) {
        when (mode) {
            "BENEFITS" -> {
                if (benefitBalances.isNotEmpty()) {
                    item {
                        Text(tr(lang, "Saldo Plafon Saya", "My Benefit Balances"), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                    }
                    items(benefitBalances, key = { "bal_${it.plan_id}_${it.plan_name}" }) { bal ->
                        val pct = if (bal.annual_limit > 0) (bal.used_amount / bal.annual_limit).toFloat().coerceIn(0f, 1f) else 0f
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(bal.plan_name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                    Text("${Formatters.formatRupiah(bal.remaining_amount)} ${tr(lang, "tersisa", "left")}", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = palette.accent)
                                }
                                LinearProgressIndicator(progress = { pct }, modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(50)), color = palette.accent)
                                Text("${tr(lang, "Terpakai", "Used")}: ${Formatters.formatRupiah(bal.used_amount)} / ${Formatters.formatRupiah(bal.annual_limit)}", fontSize = 11.sp, color = palette.textMuted)
                            }
                        }
                    }
                }
                if (benefits.isEmpty()) {
                    item { EmptyRecordCard(tr(lang, "Belum ada program benefit.", "No benefit plans available.")) }
                } else {
                    items(benefits, key = { it.id }) { b ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(b.name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                    Text(Formatters.formatRupiah(b.annual_limit), fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.accent)
                                }
                                Text(listOfNotNull(b.category.uppercase(), b.level_name ?: b.level_code).joinToString(" · "), fontSize = 10.sp, color = palette.textMuted)
                                if (!b.description.isNullOrBlank()) Text(b.description, fontSize = 12.sp, color = palette.textSecondary)
                            }
                        }
                    }
                }
            }
            "TRAINING" -> {
                item {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(tr(lang, "Sertifikasi & Lisensi", "Certifications & Licenses"), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                        FilledTonalButton(onClick = { showCertSheet = true }, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(tr(lang, "Sertifikat", "Certificate"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                if (certifications.isEmpty()) {
                    item { EmptyRecordCard(tr(lang, "Belum ada sertifikat terdaftar.", "No certifications added yet.")) }
                } else {
                    items(certifications, key = { "cert_${it.id}" }) { c ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                Icon(Icons.Default.WorkspacePremium, contentDescription = null, tint = Color(0xFFF59E0B), modifier = Modifier.size(22.dp))
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(c.name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                    Text(listOfNotNull(c.issuing_org, c.credential_number).filter { it.isNotBlank() }.joinToString(" · ").ifBlank { "-" }, fontSize = 11.sp, color = palette.textSecondary)
                                    Text(
                                        "${tr(lang, "Terbit", "Issued")}: ${c.issued_date ?: "-"} · ${if (c.expires_at.isNullOrBlank()) tr(lang, "Seumur hidup", "No expiry") else "${tr(lang, "Berlaku s/d", "Expires")}: ${c.expires_at}"}",
                                        fontSize = 10.sp,
                                        color = palette.textMuted
                                    )
                                    if (!c.file_key.isNullOrBlank()) {
                                        val ctx = LocalContext.current
                                        val bUrl by sessionStore.baseUrlFlow.collectAsState()
                                        val tok by sessionStore.tokenFlow.collectAsState()
                                        Text(
                                            text = tr(lang, "Lihat File Sertifikat →", "View Certificate File →"),
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = palette.accent,
                                            modifier = Modifier.clickable {
                                                val url = "${bUrl.trimEnd('/')}/api/training/certifications/${c.id}/file?token=${android.net.Uri.encode(tok.orEmpty())}"
                                                runCatching { ctx.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))) }
                                            }
                                        )
                                    }
                                }
                                IconButton(
                                    onClick = {
                                        scope.launch {
                                            repository.deleteCertification(c.id)
                                                .onSuccess { msg -> onFeedback(msg, false); reload() }
                                                .onFailure { onFeedback(it.message ?: "Error", true) }
                                        }
                                    },
                                    modifier = Modifier.size(32.dp)
                                ) {
                                    Icon(Icons.Default.DeleteOutline, contentDescription = "Delete", tint = palette.danger, modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
                item {
                    Spacer(Modifier.height(4.dp))
                    Text(tr(lang, "Program Pelatihan", "Training Programs"), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                }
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
            "PERFORMANCE" -> {
                item {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(tr(lang, "Target KPI Saya", "My KPI Goals"), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                        FilledTonalButton(
                            onClick = { showGoalSheet = true },
                            enabled = perfCycles.isNotEmpty(),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(tr(lang, "Tambah KPI", "Add KPI"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
                if (perfGoals.isEmpty()) {
                    item { EmptyRecordCard(tr(lang, "Belum ada target KPI.", "No KPI goals yet.")) }
                } else {
                    items(perfGoals, key = { it.id }) { g ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text(g.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                        StatusPill(status = g.status, lang = lang)
                                        IconButton(
                                            onClick = {
                                                scope.launch {
                                                    repository.deletePerformanceGoal(g.id)
                                                        .onSuccess { msg -> onFeedback(msg, false); reload() }
                                                        .onFailure { onFeedback(it.message ?: "Error", true) }
                                                }
                                            },
                                            modifier = Modifier.size(28.dp)
                                        ) {
                                            Icon(Icons.Default.DeleteOutline, contentDescription = "Delete", tint = palette.danger, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                }
                                Text(
                                    "${tr(lang, "Metrik", "Metric")}: ${g.metric ?: "-"} · ${tr(lang, "Bobot", "Weight")}: ${g.weight.toInt()}%",
                                    fontSize = 11.sp,
                                    color = palette.textSecondary
                                )
                                Text(
                                    "${tr(lang, "Target", "Target")}: ${g.target_value ?: "-"} · ${tr(lang, "Aktual", "Actual")}: ${g.actual_value ?: "-"}",
                                    fontSize = 11.sp,
                                    color = palette.textMuted
                                )
                            }
                        }
                    }
                }
                if (perfReviews.isNotEmpty()) {
                    item {
                        Spacer(Modifier.height(4.dp))
                        Text(tr(lang, "Penilaian Kinerja", "Performance Reviews"), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                    }
                    items(perfReviews, key = { "rev_${it.id}" }) { r ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Row(modifier = Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(r.cycle_title ?: tr(lang, "Siklus Penilaian", "Review Cycle"), fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.textPrimary)
                                    if (r.final_score != null) {
                                        Text("${tr(lang, "Skor Akhir", "Final Score")}: ${r.final_score}", fontSize = 11.sp, color = palette.accent, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                                StatusPill(status = r.status, lang = lang)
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
                                    Text("${d.level}${if (d.title.isNotBlank()) " · ${d.title}" else ""}", fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = palette.danger, modifier = Modifier.weight(1f))
                                    StatusPill(status = d.effective_status, lang = lang)
                                }
                                Text(d.description, fontSize = 12.sp, color = palette.textPrimary)
                                Text(
                                    "${tr(lang, "Diterbitkan", "Issued")}: ${d.issued_date}${d.expires_at?.let { " · ${tr(lang, "Berlaku s/d", "Expires")}: $it" } ?: ""}",
                                    fontSize = 11.sp,
                                    color = palette.textMuted
                                )
                                if (!d.attachment_key.isNullOrBlank()) {
                                    val ctx = LocalContext.current
                                    val bUrl by sessionStore.baseUrlFlow.collectAsState()
                                    val tok by sessionStore.tokenFlow.collectAsState()
                                    Text(
                                        text = tr(lang, "Lihat Lampiran SP →", "View Attachment →"),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.accent,
                                        modifier = Modifier.clickable {
                                            val url = "${bUrl.trimEnd('/')}/api/disciplinary/${d.id}/attachment?token=${android.net.Uri.encode(tok.orEmpty())}"
                                            runCatching { ctx.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))) }
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCertSheet) {
        ModalBottomSheet(onDismissRequest = { showCertSheet = false }, containerColor = palette.card) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .imePadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                val certCtx = LocalContext.current
                var certFileBase64 by remember { mutableStateOf<String?>(null) }
                var certFileName by remember { mutableStateOf<String?>(null) }
                var certDateTarget by remember { mutableStateOf<String?>(null) }
                val certPicker = androidx.activity.compose.rememberLauncherForActivityResult(
                    androidx.activity.result.contract.ActivityResultContracts.GetContent()
                ) { uri ->
                    uri?.let {
                        certFileBase64 = Formatters.uriToBase64DataUrl(certCtx, it)
                        certFileName = it.lastPathSegment ?: "certificate"
                    }
                }
                Text(tr(lang, "Tambah Sertifikat", "Add Certificate"), fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, color = palette.textPrimary)
                OutlinedTextField(value = certName, onValueChange = { certName = it }, label = { Text(tr(lang, "Nama Sertifikat", "Certificate Name")) }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = certOrg, onValueChange = { certOrg = it }, label = { Text(tr(lang, "Penerbit / Lembaga", "Issuing Organization")) }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = certNumber, onValueChange = { certNumber = it }, label = { Text(tr(lang, "Nomor Kredensial", "Credential Number")) }, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { certDateTarget = "issued" }, shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f)) {
                        Text("${tr(lang, "Terbit", "Issued")}: $certIssued", fontSize = 11.sp, maxLines = 1)
                    }
                    OutlinedButton(onClick = { certDateTarget = "expires" }, shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f)) {
                        Text(if (certExpires.isBlank()) tr(lang, "Kedaluwarsa (-)", "Expires (-)") else certExpires, fontSize = 11.sp, maxLines = 1)
                    }
                }
                OutlinedButton(onClick = { certPicker.launch("*/*") }, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Default.AttachFile, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(certFileName ?: tr(lang, "Unggah File Sertifikat (opsional)", "Upload Certificate File (optional)"), fontSize = 12.sp)
                }
                certDateTarget?.let { target ->
                    AppDatePickerDialog(
                        initialDate = if (target == "issued") certIssued else certExpires.ifBlank { Formatters.localDateString() },
                        lang = lang,
                        onDismiss = { certDateTarget = null },
                        onConfirm = { picked ->
                            if (target == "issued") certIssued = picked else certExpires = picked
                            certDateTarget = null
                        }
                    )
                }
                Button(
                    onClick = {
                        if (certName.isBlank()) return@Button
                        certSaving = true
                        scope.launch {
                            repository.createCertification(
                                CreateCertificationBody(
                                    name = certName.trim(),
                                    issuing_org = certOrg.trim(),
                                    credential_number = certNumber.trim(),
                                    issued_date = certIssued.trim(),
                                    expires_at = certExpires.trim().ifBlank { null },
                                    file_base64 = certFileBase64
                                )
                            ).onSuccess { msg ->
                                showCertSheet = false
                                certName = ""; certOrg = ""; certNumber = ""; certExpires = ""; certFileBase64 = null; certFileName = null
                                onFeedback(msg, false)
                                reload()
                            }.onFailure { onFeedback(it.message ?: "Error", true) }
                            certSaving = false
                        }
                    },
                    enabled = !certSaving && certName.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(if (certSaving) tr(lang, "Menyimpan...", "Saving...") else tr(lang, "Simpan Sertifikat", "Save Certificate"), fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    if (showGoalSheet) {
        ModalBottomSheet(onDismissRequest = { showGoalSheet = false }, containerColor = palette.card) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .imePadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(tr(lang, "Tambah Target KPI", "Add KPI Goal"), fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, color = palette.textPrimary)
                OutlinedTextField(value = goalTitle, onValueChange = { goalTitle = it }, label = { Text(tr(lang, "Judul KPI", "Goal Title")) }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = goalMetric, onValueChange = { goalMetric = it }, label = { Text(tr(lang, "Metrik / Indikator", "Metric")) }, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = goalTarget, onValueChange = { goalTarget = it }, label = { Text(tr(lang, "Target", "Target")) }, modifier = Modifier.weight(1f))
                    OutlinedTextField(value = goalActual, onValueChange = { goalActual = it }, label = { Text(tr(lang, "Aktual", "Actual")) }, modifier = Modifier.weight(1f))
                    OutlinedTextField(
                        value = goalWeight,
                        onValueChange = { goalWeight = it },
                        label = { Text(tr(lang, "Bobot %", "Weight %")) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(0.8f)
                    )
                }
                Button(
                    onClick = {
                        if (goalTitle.isBlank() || goalCycleId.isBlank()) return@Button
                        goalSaving = true
                        scope.launch {
                            repository.createPerformanceGoal(
                                CreatePerformanceGoalBody(
                                    cycle_id = goalCycleId,
                                    employee_id = user?.employeeId,
                                    title = goalTitle.trim(),
                                    metric = goalMetric.trim(),
                                    target_value = goalTarget.trim(),
                                    actual_value = goalActual.trim(),
                                    weight = goalWeight.toDoubleOrNull() ?: 0.0
                                )
                            ).onSuccess { msg ->
                                showGoalSheet = false
                                goalTitle = ""; goalMetric = ""; goalTarget = ""; goalActual = ""
                                onFeedback(msg, false)
                                reload()
                            }.onFailure { onFeedback(it.message ?: "Error", true) }
                            goalSaving = false
                        }
                    },
                    enabled = !goalSaving && goalTitle.isNotBlank() && goalCycleId.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(if (goalSaving) tr(lang, "Menyimpan...", "Saving...") else tr(lang, "Simpan KPI", "Save KPI"), fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TimesheetsSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    showNewSheet: Boolean,
    onDismissSheet: () -> Unit,
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }
    var activeTab by remember { mutableStateOf("entries") }
    var projects by remember { mutableStateOf<List<TimesheetProjectItem>>(emptyList()) }
    var entries by remember { mutableStateOf<List<TimesheetEntryItem>>(emptyList()) }

    var selectedProjectId by remember { mutableStateOf("") }
    var workDate by remember { mutableStateOf(java.time.LocalDate.now().toString()) }
    var hoursText by remember { mutableStateOf("4") }
    var billable by remember { mutableStateOf(true) }
    var description by remember { mutableStateOf("") }
    var submitting by remember { mutableStateOf(false) }
    var projectDropdownOpen by remember { mutableStateOf(false) }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getTimesheetProjects().onSuccess { list ->
                projects = list
                if (selectedProjectId.isBlank() && list.isNotEmpty()) selectedProjectId = list.first().id
            }.onFailure { onFeedback(it.message ?: "Error", true) }
            repository.getTimesheetEntries().onSuccess { entries = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    val totalHours = remember(entries) { entries.sumOf { it.hours } }
    val billableHours = remember(entries) { entries.filter { it.billable }.sumOf { it.hours } }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            Surface(modifier = Modifier.weight(1f), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(tr(lang, "Total Jam", "Total Hours"), fontSize = 11.sp, color = palette.textSecondary)
                    Text("${totalHours}h", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                }
            }
            Surface(modifier = Modifier.weight(1f), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(tr(lang, "Jam Billable", "Billable Hours"), fontSize = 11.sp, color = palette.textSecondary)
                    Text("${billableHours}h", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.accent)
                }
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = activeTab == "entries",
                onClick = { activeTab = "entries" },
                label = { Text(tr(lang, "Catatan Jam (${entries.size})", "Time Entries (${entries.size})"), fontSize = 12.sp) }
            )
            FilterChip(
                selected = activeTab == "projects",
                onClick = { activeTab = "projects" },
                label = { Text(tr(lang, "Proyek (${projects.size})", "Projects (${projects.size})"), fontSize = 12.sp) }
            )
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 3)
            } else if (activeTab == "entries") {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 84.dp), modifier = Modifier.fillMaxSize()) {
                    if (entries.isEmpty()) {
                        item { EmptyRecordCard(tr(lang, "Belum ada catatan jam kerja.", "No timesheet entries yet.")) }
                    } else {
                        items(entries, key = { it.id }) { e ->
                            Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Text("${e.project_code} · ${e.project_name}", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            StatusPill(status = e.status, lang = lang)
                                            IconButton(
                                                onClick = {
                                                    scope.launch {
                                                        repository.deleteTimesheetEntry(e.id)
                                                            .onSuccess { msg -> onFeedback(msg, false); load() }
                                                            .onFailure { onFeedback(it.message ?: "Error", true) }
                                                    }
                                                },
                                                modifier = Modifier.size(28.dp)
                                            ) {
                                                Icon(Icons.Default.DeleteOutline, contentDescription = "Delete", tint = palette.danger, modifier = Modifier.size(16.dp))
                                            }
                                        }
                                    }
                                    Text(
                                        "${Formatters.formatDisplayDate(e.work_date, lang)} · ${e.hours}h · ${if (e.billable) "Billable" else "Non-billable"}",
                                        fontSize = 11.sp,
                                        color = palette.accent,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    if (!e.description.isNullOrBlank()) {
                                        Text(e.description, fontSize = 12.sp, color = palette.textSecondary)
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 84.dp), modifier = Modifier.fillMaxSize()) {
                    if (projects.isEmpty()) {
                        item { EmptyRecordCard(tr(lang, "Belum ada proyek timesheet.", "No timesheet projects yet.")) }
                    } else {
                        items(projects, key = { it.id }) { p ->
                            Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("${p.code} · ${p.name}", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                        Text("${p.logged_hours}/${p.budget_hours}h", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = palette.accent)
                                    }
                                    if (!p.client_name.isNullOrBlank()) {
                                        Text(p.client_name, fontSize = 11.sp, color = palette.textSecondary)
                                    }
                                    if (p.budget_hours > 0.0) {
                                        val pct = (p.logged_hours / p.budget_hours).toFloat().coerceIn(0f, 1f)
                                        LinearProgressIndicator(progress = { pct }, modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(50)), color = palette.accent)
                                    }
                                    if (p.billable_amount > 0.0) {
                                        Text("${tr(lang, "Nilai Billable", "Billable")}: ${Formatters.formatRupiah(p.billable_amount)}", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = palette.success)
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
        ModalBottomSheet(onDismissRequest = onDismissSheet, containerColor = palette.card) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .imePadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(tr(lang, "Catat Jam Kerja", "Log Timesheet Entry"), fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, color = palette.textPrimary)
                val selectedProj = projects.firstOrNull { it.id == selectedProjectId }
                ExposedDropdownMenuBox(expanded = projectDropdownOpen, onExpandedChange = { projectDropdownOpen = !projectDropdownOpen }) {
                    OutlinedTextField(
                        value = selectedProj?.let { "${it.code} · ${it.name}" } ?: tr(lang, "Pilih Proyek", "Select Project"),
                        onValueChange = {},
                        readOnly = true,
                        label = { Text(tr(lang, "Proyek", "Project")) },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = projectDropdownOpen) },
                        modifier = Modifier.fillMaxWidth().menuAnchor()
                    )
                    ExposedDropdownMenu(expanded = projectDropdownOpen, onDismissRequest = { projectDropdownOpen = false }) {
                        projects.forEach { p ->
                            DropdownMenuItem(
                                text = { Text("${p.code} · ${p.name}") },
                                onClick = { selectedProjectId = p.id; projectDropdownOpen = false }
                            )
                        }
                    }
                }
                var tsDatePicker by remember { mutableStateOf(false) }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedButton(onClick = { tsDatePicker = true }, shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f).height(54.dp)) {
                        Icon(Icons.Default.CalendarToday, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(workDate, fontSize = 12.sp)
                    }
                    OutlinedTextField(
                        value = hoursText,
                        onValueChange = { hoursText = it },
                        label = { Text(tr(lang, "Jam (0.25–24)", "Hours (0.25–24)")) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(0.75f)
                    )
                }
                if (tsDatePicker) {
                    AppDatePickerDialog(initialDate = workDate, lang = lang, onDismiss = { tsDatePicker = false }, onConfirm = { workDate = it; tsDatePicker = false })
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Billable", fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = palette.textPrimary)
                    Switch(checked = billable, onCheckedChange = { billable = it })
                }
                OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text(tr(lang, "Deskripsi Pekerjaan", "Work Description")) }, modifier = Modifier.fillMaxWidth(), minLines = 2)
                Button(
                    onClick = {
                        val h = hoursText.toDoubleOrNull() ?: 0.0
                        if (selectedProjectId.isBlank() || h < 0.25 || h > 24.0) {
                            onFeedback(tr(lang, "Jam kerja harus antara 0.25 dan 24.", "Hours must be between 0.25 and 24."), true)
                            return@Button
                        }
                        submitting = true
                        scope.launch {
                            repository.createTimesheetEntry(
                                CreateTimesheetEntryBody(
                                    project_id = selectedProjectId,
                                    work_date = workDate.trim(),
                                    hours = h,
                                    billable = billable,
                                    description = description.trim()
                                )
                            ).onSuccess { msg ->
                                description = ""
                                onDismissSheet()
                                onFeedback(msg, false)
                                load()
                            }.onFailure { onFeedback(it.message ?: "Error", true) }
                            submitting = false
                        }
                    },
                    enabled = !submitting && selectedProjectId.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(if (submitting) tr(lang, "Menyimpan...", "Saving...") else tr(lang, "Simpan Jam Kerja", "Save Entry"), fontWeight = FontWeight.Bold)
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AnnouncementsSection(
    repository: EssRepository,
    sessionStore: SessionStore,
    onFeedback: (String, Boolean) -> Unit
) {
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()

    var loading by remember { mutableStateOf(true) }
    var refreshing by remember { mutableStateOf(false) }
    var items by remember { mutableStateOf<List<AnnouncementItem>>(emptyList()) }
    var search by remember { mutableStateOf("") }
    var catFilter by remember { mutableStateOf("all") }

    fun load(isPull: Boolean = false) {
        if (isPull) refreshing = true else loading = true
        scope.launch {
            repository.getAnnouncements()
                .onSuccess { items = it }
                .onFailure { onFeedback(it.message ?: "Error", true) }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) { load() }

    val filtered = remember(items, search, catFilter) {
        val q = search.trim().lowercase()
        items.filter { a ->
            val matchCat = catFilter == "all" || a.category.equals(catFilter, ignoreCase = true)
            val matchQ = q.isBlank() || a.title.lowercase().contains(q) || a.body.lowercase().contains(q)
            matchCat && matchQ
        }
    }
    val pinnedCount = remember(items) { items.count { it.pinned } }
    val pendingAckCount = remember(items) { items.count { !it.acknowledged } }

    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            Surface(modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                Column(modifier = Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("${items.size}", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = palette.textPrimary)
                    Text(tr(lang, "Total", "Total"), fontSize = 10.sp, color = palette.textMuted)
                }
            }
            Surface(modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                Column(modifier = Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("$pinnedCount", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = palette.accent)
                    Text(tr(lang, "Disematkan", "Pinned"), fontSize = 10.sp, color = palette.textMuted)
                }
            }
            Surface(modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                Column(modifier = Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("$pendingAckCount", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = palette.warning)
                    Text(tr(lang, "Belum Baca", "Pending Ack"), fontSize = 10.sp, color = palette.textMuted)
                }
            }
        }

        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text(tr(lang, "Cari pengumuman...", "Search announcements..."), fontSize = 12.sp) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )

        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("all" to tr(lang, "Semua", "All"), "memo" to "Memo", "policy" to "Policy", "sop" to "SOP", "holiday" to tr(lang, "Libur", "Holiday")).forEach { (k, lbl) ->
                FilterChip(selected = catFilter == k, onClick = { catFilter = k }, label = { Text(lbl, fontSize = 11.sp) })
            }
        }

        PullToRefreshBox(isRefreshing = refreshing, onRefresh = { load(true) }, modifier = Modifier.weight(1f)) {
            if (loading) {
                ListSkeletonCards(count = 3)
            } else if (filtered.isEmpty()) {
                EmptyRecordCard(tr(lang, "Tidak ada pengumuman.", "No announcements found."))
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp), modifier = Modifier.fillMaxSize()) {
                    items(filtered, key = { it.id }) { a ->
                        Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder)) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Surface(shape = RoundedCornerShape(50), color = palette.accentSurface) {
                                            Text(a.category.uppercase(), fontSize = 9.sp, fontWeight = FontWeight.Bold, color = palette.accent, modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp))
                                        }
                                        if (a.pinned) {
                                            Surface(shape = RoundedCornerShape(50), color = Color(0xFFFEF3C7)) {
                                                Text("PINNED", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Color(0xFFB45309), modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp))
                                            }
                                        }
                                    }
                                    if (a.acknowledged) {
                                        Text("✓ ${tr(lang, "Dibaca", "Read")}", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.success)
                                    }
                                }
                                Text(a.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.textPrimary)
                                Text(a.body, fontSize = 12.sp, color = palette.textSecondary, lineHeight = 18.sp)
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("${a.publisher_name ?: "HR"} · ${a.published_at?.take(10) ?: "-"}", fontSize = 10.sp, color = palette.textMuted)
                                    if (!a.acknowledged) {
                                        FilledTonalButton(
                                            onClick = {
                                                scope.launch {
                                                    repository.acknowledgeAnnouncement(a.id)
                                                        .onSuccess { onFeedback(tr(lang, "Pengumuman dikonfirmasi", "Acknowledged"), false); load() }
                                                        .onFailure { onFeedback(it.message ?: "Error", true) }
                                                }
                                            },
                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                                        ) {
                                            Text(tr(lang, "Konfirmasi Baca", "Acknowledge"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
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
