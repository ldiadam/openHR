package id.openhr.ess.ui.screens

import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.model.PayslipDetail
import id.openhr.ess.data.repository.EssRepository
import id.openhr.ess.ui.components.FeedbackBanner
import id.openhr.ess.ui.components.ListSkeletonCards
import id.openhr.ess.ui.components.pressScale
import id.openhr.ess.ui.components.tr
import id.openhr.ess.ui.theme.LocalEssPalette
import id.openhr.ess.util.Formatters
import id.openhr.ess.util.PayslipPdfExporter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PayslipsScreen(
    repository: EssRepository,
    sessionStore: SessionStore,
    onHeroHeightChanged: (Int) -> Unit = {},
    onBackToHome: () -> Unit = {}
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val hideSalary by sessionStore.hideSalaryFlow.collectAsState()

    var selectedYear by remember { mutableStateOf(LocalDate.now().year) }
    var payslips by remember { mutableStateOf(repository.cachedPayslips ?: emptyList()) }
    var selectedDetail by remember { mutableStateOf<PayslipDetail?>(null) }
    var loading by remember { mutableStateOf(repository.cachedPayslips == null) }
    var refreshing by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<Pair<String, Boolean>?>(null) }

    fun loadPayslips(isPullRefresh: Boolean = false) {
        if (isPullRefresh) refreshing = true else if (payslips.isEmpty()) loading = true
        scope.launch {
            repository.getMyPayslips()
                .onSuccess { payslips = it }
                .onFailure { err ->
                    if (payslips.isEmpty() || isPullRefresh) {
                        feedback = (err.message ?: tr(lang, "Gagal memuat slip gaji", "Failed to load payslips")) to true
                    }
                }
            loading = false
            refreshing = false
        }
    }

    LaunchedEffect(Unit) {
        loadPayslips()
    }

    val filtered = remember(payslips, selectedYear) {
        payslips.filter {
            (it.period_end.ifBlank { it.period_start }).startsWith(selectedYear.toString())
        }
    }

    fun maskedMoney(amount: Double): String {
        return if (hideSalary) "Rp •••••••" else Formatters.formatRupiah(amount)
    }

    fun openDetail(id: String, exportPdfImmediately: Boolean = false) {
        scope.launch {
            repository.getPayslipDetail(id)
                .onSuccess { detail ->
                    if (exportPdfImmediately) {
                        runCatching { PayslipPdfExporter.exportAndOpen(context, detail, lang) }
                            .onFailure { err ->
                                feedback = (err.message ?: tr(lang, "Gagal membuat PDF", "Failed to generate PDF")) to true
                            }
                    } else {
                        selectedDetail = detail
                    }
                }
                .onFailure { err ->
                    feedback = (err.message ?: tr(lang, "Gagal membuka slip gaji", "Failed to open payslip")) to true
                }
        }
    }

    fun openTaxSlip1721() {
        scope.launch {
            repository.getTaxSlips(selectedYear)
                .onSuccess { slips ->
                    val slip = slips.firstOrNull()
                    if (slip == null) {
                        feedback = tr(
                            lang,
                            "Belum ada data penggajian terkunci untuk tahun pajak $selectedYear.",
                            "No locked payroll data for tax year $selectedYear yet."
                        ) to true
                    } else {
                        runCatching { PayslipPdfExporter.exportTaxSlip1721AndOpen(context, slip, lang) }
                            .onFailure { err ->
                                feedback = (err.message ?: tr(lang, "Gagal membuat PDF 1721-A1", "Failed to generate 1721-A1 PDF")) to true
                            }
                    }
                }
                .onFailure { err ->
                    feedback = (err.message ?: tr(lang, "Gagal mengunduh Bukti Potong 1721-A1", "Failed to download 1721-A1 tax slip")) to true
                }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Colored Hero Header + Eye Toggle + Year Selector (transparent over shared morphing hero backdrop)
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
                            tr(lang, "Slip Gaji", "Payslips"),
                            style = MaterialTheme.typography.titleLarge,
                            color = palette.onHero
                        )
                    }
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        onClick = { openTaxSlip1721() },
                        shape = RoundedCornerShape(12.dp),
                        color = palette.onHero.copy(alpha = 0.16f)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Description,
                                contentDescription = "1721-A1",
                                tint = palette.onHero,
                                modifier = Modifier.size(14.dp)
                            )
                            Text(
                                text = "1721-A1",
                                color = palette.onHero,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        }
                    }

                    Surface(
                        onClick = { sessionStore.setHideSalary(!hideSalary) },
                        shape = RoundedCornerShape(12.dp),
                        color = palette.onHero.copy(alpha = 0.16f),
                        modifier = Modifier.size(36.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = if (hideSalary) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                contentDescription = "Toggle salary privacy",
                                tint = palette.onHero,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(palette.onHero.copy(alpha = 0.16f))
                    ) {
                        IconButton(onClick = { selectedYear -= 1 }, modifier = Modifier.size(34.dp)) {
                            Icon(Icons.Default.ChevronLeft, contentDescription = "Prev year", tint = palette.onHero)
                        }
                        Text(
                            text = selectedYear.toString(),
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = palette.onHero,
                            style = TextStyle(fontFeatureSettings = "tnum"),
                            modifier = Modifier.padding(horizontal = 4.dp)
                        )
                        IconButton(onClick = { selectedYear += 1 }, modifier = Modifier.size(34.dp)) {
                            Icon(Icons.Default.ChevronRight, contentDescription = "Next year", tint = palette.onHero)
                        }
                    }
                }
            }
        }

        feedback?.let { (msg, isErr) ->
            Box(modifier = Modifier.padding(horizontal = 16.dp)) {
                FeedbackBanner(message = msg, isError = isErr, onDismiss = { feedback = null })
            }
        }

        PullToRefreshBox(
            isRefreshing = refreshing,
            onRefresh = { loadPayslips(isPullRefresh = true) },
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 16.dp)
        ) {
            if (loading) {
                ListSkeletonCards(count = 4)
            } else if (filtered.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.padding(28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(Icons.Default.ReceiptLong, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(28.dp))
                        Text(
                            text = if (payslips.isEmpty()) {
                                tr(lang, "Belum ada slip gaji yang diterbitkan.", "No payslips issued yet.")
                            } else {
                                tr(lang, "Tidak ada slip gaji pada tahun $selectedYear.", "No payslips in $selectedYear.")
                            },
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                    }
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 16.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(filtered, key = { it.id }, contentType = { "payslip_row" }) { item ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .pressScale()
                                .clickable { openDetail(item.id) },
                            shape = RoundedCornerShape(22.dp),
                            color = palette.card,
                            border = BorderStroke(1.dp, palette.cardBorder),
                            shadowElevation = 1.dp
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        item.period_title,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp,
                                        color = palette.textPrimary
                                    )
                                    Text(
                                        "${Formatters.formatDisplayDate(item.period_start, lang)} – ${Formatters.formatDisplayDate(item.period_end, lang)}",
                                        fontSize = 11.sp,
                                        color = palette.textMuted
                                    )
                                }
                                Surface(
                                    shape = CircleShape,
                                    color = Color(0xFF10B981)
                                ) {
                                    Text(
                                        text = maskedMoney(item.take_home_pay),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = Color.White,
                                        style = TextStyle(fontFeatureSettings = "tnum"),
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                    )
                                }
                                Icon(
                                    Icons.Default.ChevronRight,
                                    contentDescription = null,
                                    tint = palette.textMuted,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    selectedDetail?.let { detail ->
        PayslipDetailDialog(
            payslip = detail,
            lang = lang,
            onDismiss = { selectedDetail = null },
            onDownloadPdf = {
                runCatching {
                    PayslipPdfExporter.exportAndOpen(context, detail, lang)
                }.onFailure { err ->
                    feedback = (err.message ?: tr(lang, "Gagal membuat PDF", "Failed to generate PDF")) to true
                }
            }
        )
    }
}

@Composable
private fun PayslipDetailDialog(
    payslip: PayslipDetail,
    lang: String,
    onDismiss: () -> Unit,
    onDownloadPdf: () -> Unit
) {
    val palette = LocalEssPalette.current
    val context = LocalContext.current
    var pdfBitmaps by remember(payslip.id, lang) { mutableStateOf<List<Bitmap>>(emptyList()) }
    var rendering by remember(payslip.id, lang) { mutableStateOf(true) }

    LaunchedEffect(payslip.id, lang) {
        rendering = true
        pdfBitmaps = withContext(Dispatchers.IO) {
            runCatching {
                val file = PayslipPdfExporter.generatePdfFile(context, payslip, lang)
                val pages = mutableListOf<Bitmap>()
                ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { pfd ->
                    PdfRenderer(pfd).use { renderer ->
                        for (i in 0 until renderer.pageCount) {
                            renderer.openPage(i).use { page ->
                                val width = (page.width * 2).coerceAtLeast(1080)
                                val height = (width * page.height.toFloat() / page.width.toFloat()).toInt()
                                val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                                bmp.eraseColor(android.graphics.Color.WHITE)
                                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                                pages.add(bmp)
                            }
                        }
                    }
                }
                pages
            }.getOrDefault(emptyList())
        }
        rendering = false
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .padding(10.dp),
            shape = RoundedCornerShape(22.dp),
            color = palette.card
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                var showPdfPreview by remember { mutableStateOf(false) }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(palette.subtleSurface)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(tr(lang, "Detail Slip Gaji", "Payslip Details"), fontWeight = FontWeight.Bold, fontSize = 15.sp, color = palette.textPrimary)
                        Text(payslip.run_title ?: "-", fontSize = 11.sp, color = palette.textSecondary)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Button(
                            onClick = onDownloadPdf,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = palette.onHero),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(tr(lang, "Unduh PDF", "Download PDF"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = palette.textPrimary)
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilterChip(
                        selected = !showPdfPreview,
                        onClick = { showPdfPreview = false },
                        label = { Text(tr(lang, "Rincian", "Breakdown"), fontSize = 11.sp) }
                    )
                    FilterChip(
                        selected = showPdfPreview,
                        onClick = { showPdfPreview = true },
                        label = { Text(tr(lang, "Pratinjau PDF", "PDF Preview"), fontSize = 11.sp) }
                    )
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .background(palette.subtleSurface),
                    contentAlignment = Alignment.Center
                ) {
                    if (!showPdfPreview) {
                        val breakdown = remember(payslip, lang) { id.openhr.ess.util.PayslipCalculator.compute(payslip, lang) }
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .verticalScroll(rememberScrollState())
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            // Net Take Home Banner
                            Surface(
                                shape = RoundedCornerShape(18.dp),
                                color = Color(0xFF0F172A),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(tr(lang, "GAJI BERSIH (TAKE HOME PAY)", "NET TAKE HOME PAY"), fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF94A3B8))
                                    Text(Formatters.formatRupiah(payslip.take_home_pay), fontSize = 22.sp, fontWeight = FontWeight.Black, color = Color(0xFF34D399))
                                    Text("${payslip.employee_name ?: "-"} · ${payslip.employee_nik ?: "-"}", fontSize = 11.sp, color = Color(0xFFCBD5E1))
                                }
                            }
                            // Earnings
                            Surface(shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder), modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(tr(lang, "PENDAPATAN (EARNINGS)", "EARNINGS"), fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = palette.accent)
                                    breakdown.earnings.forEach { row ->
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(row.label, fontSize = 12.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                            Text(Formatters.formatRupiah(row.amount), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                        }
                                    }
                                    HorizontalDivider(color = palette.cardBorder)
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(tr(lang, "Total Bruto", "Total Gross"), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        Text(Formatters.formatRupiah(breakdown.grossEarningsDisplay), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = palette.accent)
                                    }
                                }
                            }
                            // Deductions
                            Surface(shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder), modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(tr(lang, "POTONGAN (DEDUCTIONS)", "DEDUCTIONS"), fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = palette.danger)
                                    if (breakdown.deductions.isEmpty()) {
                                        Text("-", fontSize = 12.sp, color = palette.textMuted)
                                    } else {
                                        breakdown.deductions.forEach { row ->
                                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text(row.label, fontSize = 12.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                                Text(Formatters.formatRupiah(row.amount), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.danger)
                                            }
                                        }
                                    }
                                }
                            }
                            if (breakdown.employerContributions.isNotEmpty()) {
                                Surface(shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.cardBorder), modifier = Modifier.fillMaxWidth()) {
                                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text(tr(lang, "KONTRIBUSI PERUSAHAAN", "EMPLOYER CONTRIBUTIONS"), fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = palette.textSecondary)
                                        breakdown.employerContributions.forEach { row ->
                                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text(row.label, fontSize = 12.sp, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                                Text(Formatters.formatRupiah(row.amount), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    } else if (rendering) {
                        CircularProgressIndicator(color = palette.accent)
                    } else if (pdfBitmaps.isEmpty()) {
                        Text(
                            tr(lang, "Gagal merender pratinjau PDF", "Unable to render PDF preview"),
                            fontSize = 13.sp,
                            color = palette.textSecondary
                        )
                    } else {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .verticalScroll(rememberScrollState())
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            pdfBitmaps.forEach { bmp ->
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    shadowElevation = 3.dp,
                                    color = Color.White,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Image(
                                        bitmap = bmp.asImageBitmap(),
                                        contentDescription = "Payslip PDF Page",
                                        contentScale = ContentScale.FillWidth,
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
