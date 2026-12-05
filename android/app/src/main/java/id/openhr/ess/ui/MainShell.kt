package id.openhr.ess.ui

import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.openhr.ess.BuildConfig
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.model.OfflineClockRecord
import id.openhr.ess.data.model.PublicAppVersionResponse
import id.openhr.ess.data.remote.ApiClient
import id.openhr.ess.data.repository.EssRepository
import id.openhr.ess.ui.components.OfflineQueueBanner
import id.openhr.ess.ui.components.pressScale
import id.openhr.ess.ui.components.tr
import id.openhr.ess.ui.screens.*
import id.openhr.ess.ui.theme.LocalEssPalette
import id.openhr.ess.util.Formatters
import kotlinx.coroutines.launch

private enum class EssTab(
    val route: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val idLabel: String,
    val enLabel: String
) {
    HOME("home", Icons.Filled.Home, Icons.Outlined.Home, "Beranda", "Home"),
    ATTENDANCE("attendance", Icons.Filled.Schedule, Icons.Outlined.Schedule, "Presensi", "Attendance"),
    CALENDAR("calendar", Icons.Filled.CalendarMonth, Icons.Outlined.CalendarMonth, "Kalender", "Calendar"),
    REQUESTS("requests", Icons.Filled.AssignmentTurnedIn, Icons.Outlined.AssignmentTurnedIn, "Pengajuan", "Requests"),
    PAYSLIPS("payslips", Icons.Filled.Receipt, Icons.Outlined.Receipt, "Slip Gaji", "Payslips"),
    PROFILE("profile", Icons.Filled.Person, Icons.Outlined.Person, "Profil", "Profile")
}

@Composable
fun MainShell(
    repository: EssRepository,
    sessionStore: SessionStore,
    apiClient: ApiClient
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val modules by sessionStore.modulesFlow.collectAsState()
    val offlineQueue by sessionStore.offlineQueueFlow.collectAsState()

    val visibleTabs = remember(modules) {
        EssTab.entries.filter { tab ->
            when (tab) {
                EssTab.HOME, EssTab.CALENDAR, EssTab.PROFILE -> true
                EssTab.ATTENDANCE -> modules.attendance
                EssTab.REQUESTS -> modules.leave || modules.attendance || modules.claims
                EssTab.PAYSLIPS -> modules.payroll
            }
        }
    }

    val density = LocalDensity.current
    var activeTab by remember { mutableStateOf(EssTab.HOME) }
    var requestedRequestsSection by remember { mutableStateOf<String?>(null) }
    var requestsReturnTab by remember { mutableStateOf(EssTab.HOME) }
    var targetHeroHeightPx by remember { mutableIntStateOf(0) }
    var heroScrollOffsetPx by remember { mutableIntStateOf(0) }
    val animatedHeroHeightPx by animateIntAsState(
        targetValue = targetHeroHeightPx,
        animationSpec = spring(dampingRatio = 0.88f, stiffness = Spring.StiffnessMediumLow),
        label = "shared_hero_height"
    )

    val navigateToTab: (EssTab) -> Unit = { target ->
        if (target in visibleTabs && target != activeTab) {
            heroScrollOffsetPx = 0
            if (target != EssTab.REQUESTS) {
                requestsReturnTab = EssTab.HOME
            }
            activeTab = target
        }
    }

    BackHandler(enabled = activeTab != EssTab.HOME) {
        if (activeTab == EssTab.REQUESTS && requestsReturnTab != EssTab.HOME) {
            val dest = requestsReturnTab
            requestsReturnTab = EssTab.HOME
            navigateToTab(dest)
        } else {
            navigateToTab(EssTab.HOME)
        }
    }

    var isOnline by remember { mutableStateOf(Formatters.isNetworkConnected(context)) }
    var syncing by remember { mutableStateOf(false) }
    var geofenceSyncQueue by remember { mutableStateOf<List<OfflineClockRecord>>(emptyList()) }
    var geofenceReasonText by remember { mutableStateOf("") }
    var availableUpdate by remember { mutableStateOf<PublicAppVersionResponse?>(null) }

    DisposableEffect(context) {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                isOnline = true
                if (sessionStore.offlineQueueFlow.value.isNotEmpty() && !syncing) {
                    scope.launch {
                        syncing = true
                        val result = repository.syncOfflineQueue()
                        syncing = false
                        if (result.geofenceBlockedItems.isNotEmpty()) {
                            geofenceReasonText = ""
                            geofenceSyncQueue = result.geofenceBlockedItems
                        }
                    }
                }
            }

            override fun onLost(network: Network) {
                isOnline = Formatters.isNetworkConnected(context)
            }

            override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                isOnline = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            }
        }
        cm.registerDefaultNetworkCallback(callback)
        onDispose { runCatching { cm.unregisterNetworkCallback(callback) } }
    }

    LaunchedEffect(Unit) {
        repository.getPublicCompany()
        repository.getPublicAppVersion().onSuccess { ver ->
            if (ver.version_code > BuildConfig.VERSION_CODE && !ver.apk_url.isNullOrBlank()) {
                availableUpdate = ver
            }
        }
        if (isOnline && offlineQueue.isNotEmpty()) {
            syncing = true
            val result = repository.syncOfflineQueue()
            syncing = false
            if (result.geofenceBlockedItems.isNotEmpty()) {
                geofenceReasonText = ""
                geofenceSyncQueue = result.geofenceBlockedItems
            }
        }
    }

    Scaffold(
        containerColor = palette.canvas,
        bottomBar = {
            Column(modifier = Modifier.navigationBarsPadding()) {
                OfflineQueueBanner(
                    isOnline = isOnline,
                    pendingCount = offlineQueue.size,
                    syncing = syncing,
                    lang = lang,
                    onSyncNow = {
                        scope.launch {
                            syncing = true
                            val result = repository.syncOfflineQueue()
                            syncing = false
                            if (result.geofenceBlockedItems.isNotEmpty()) {
                                geofenceReasonText = ""
                                geofenceSyncQueue = result.geofenceBlockedItems
                            }
                        }
                    }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(palette.canvas)
                .padding(bottom = innerPadding.calculateBottomPadding())
        ) {
            // Shared Persistent Morphing Hero Backdrop
            if (animatedHeroHeightPx > 0) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(with(density) { animatedHeroHeightPx.toDp() })
                        .graphicsLayer { translationY = -heroScrollOffsetPx.toFloat() }
                        .clip(RoundedCornerShape(bottomStart = 28.dp, bottomEnd = 28.dp))
                        .background(Brush.linearGradient(listOf(palette.heroStart, palette.heroEnd)))
                        .drawWithContent {
                            drawContent()
                            drawRoundRect(
                                color = Color(0x280F172A),
                                topLeft = Offset(0f, size.height - 4.dp.toPx()),
                                size = Size(size.width, 4.dp.toPx()),
                                cornerRadius = CornerRadius(28.dp.toPx(), 28.dp.toPx())
                            )
                        }
                )
            }

            AnimatedContent(
                targetState = activeTab,
                transitionSpec = {
                    (fadeIn(tween(220)) + slideInVertically(tween(240)) { it / 28 }) togetherWith
                        fadeOut(tween(150))
                },
                modifier = Modifier.fillMaxSize(),
                label = "ess_tab_content"
            ) { tab ->
                when (tab) {
                    EssTab.HOME -> HomeScreen(
                        repository = repository,
                        sessionStore = sessionStore,
                        isVisible = (activeTab == EssTab.HOME),
                        onHeroHeightChanged = { targetHeroHeightPx = it },
                        onHeroScrollChanged = { heroScrollOffsetPx = it },
                        onNavigateToTab = { targetRoute ->
                            when {
                                targetRoute == "calendar" -> navigateToTab(EssTab.CALENDAR)
                                targetRoute == "attendance" -> navigateToTab(EssTab.ATTENDANCE)
                                targetRoute.startsWith("requests:") -> {
                                    requestsReturnTab = EssTab.HOME
                                    requestedRequestsSection = targetRoute.removePrefix("requests:")
                                    navigateToTab(EssTab.REQUESTS)
                                }
                                else -> {
                                    visibleTabs.firstOrNull { it.route == targetRoute }?.let { navigateToTab(it) }
                                }
                            }
                        }
                    )
                    EssTab.ATTENDANCE -> AttendanceScreen(
                        repository = repository,
                        sessionStore = sessionStore,
                        apiClient = apiClient,
                        onHeroHeightChanged = { targetHeroHeightPx = it },
                        onBackToHome = { navigateToTab(EssTab.HOME) },
                        onNavigateToRequests = {
                            requestsReturnTab = EssTab.ATTENDANCE
                            requestedRequestsSection = "LEAVE"
                            navigateToTab(EssTab.REQUESTS)
                        }
                    )
                    EssTab.CALENDAR -> CalendarScreen(
                        repository = repository,
                        sessionStore = sessionStore,
                        onHeroHeightChanged = { targetHeroHeightPx = it },
                        onBackToHome = { navigateToTab(EssTab.HOME) }
                    )
                    EssTab.REQUESTS -> RequestsScreen(
                        repository = repository,
                        sessionStore = sessionStore,
                        apiClient = apiClient,
                        isVisible = (activeTab == EssTab.REQUESTS),
                        requestedSectionName = requestedRequestsSection,
                        onConsumedRequestedSection = { requestedRequestsSection = null },
                        onHeroHeightChanged = { targetHeroHeightPx = it },
                        onBackToHome = {
                            val dest = requestsReturnTab
                            requestsReturnTab = EssTab.HOME
                            navigateToTab(dest)
                        }
                    )
                    EssTab.PAYSLIPS -> PayslipsScreen(
                        repository = repository,
                        sessionStore = sessionStore,
                        onHeroHeightChanged = { targetHeroHeightPx = it },
                        onBackToHome = { navigateToTab(EssTab.HOME) }
                    )
                    EssTab.PROFILE -> ProfileScreen(
                        repository = repository,
                        sessionStore = sessionStore,
                        onHeroHeightChanged = { targetHeroHeightPx = it },
                        onHeroScrollChanged = { heroScrollOffsetPx = it },
                        onNavigateToSection = { sec ->
                            requestsReturnTab = EssTab.PROFILE
                            requestedRequestsSection = sec
                            navigateToTab(EssTab.REQUESTS)
                        },
                        onBackToHome = { navigateToTab(EssTab.HOME) }
                    )
                }
            }
        }
    }

    geofenceSyncQueue.firstOrNull()?.let { pendingItem ->
        AlertDialog(
            onDismissRequest = { geofenceSyncQueue = emptyList() },
            title = { Text(tr(lang, "Alasan Presensi Luar Kantor", "Out-of-Geofence Reason"), fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = tr(
                            lang,
                            "Presensi offline ${pendingItem.local_date} ${pendingItem.local_time} berada di luar radius kantor. Masukkan alasan untuk melanjutkan sinkronisasi.",
                            "Offline punch ${pendingItem.local_date} ${pendingItem.local_time} was outside the office radius. Enter a reason to sync."
                        ),
                        fontSize = 12.sp
                    )
                    OutlinedTextField(
                        value = geofenceReasonText,
                        onValueChange = { geofenceReasonText = it },
                        label = { Text(tr(lang, "Alasan", "Reason")) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = geofenceReasonText.isNotBlank(),
                    onClick = {
                        val reason = geofenceReasonText.trim()
                        geofenceSyncQueue = geofenceSyncQueue.drop(1)
                        scope.launch {
                            syncing = true
                            repository.syncOfflineQueue(mapOf(pendingItem.id to reason))
                            syncing = false
                        }
                    }
                ) {
                    Text(tr(lang, "Sinkronkan", "Sync"))
                }
            },
            dismissButton = {
                TextButton(onClick = { geofenceSyncQueue = emptyList() }) {
                    Text(tr(lang, "Batal", "Cancel"))
                }
            }
        )
    }

    availableUpdate?.let { upd ->
        AlertDialog(
            onDismissRequest = { availableUpdate = null },
            title = {
                Text(
                    tr(lang, "Pembaruan Tersedia (v${upd.version_name})", "Update Available (v${upd.version_name})"),
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = tr(
                            lang,
                            "Versi terbaru aplikasi openHR ESS sudah tersedia.",
                            "A newer version of openHR ESS is available to download."
                        ),
                        fontSize = 12.sp
                    )
                    if (!upd.release_notes.isNullOrBlank()) {
                        Text(
                            text = upd.release_notes,
                            fontSize = 12.sp,
                            color = palette.textSecondary
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val url = upd.apk_url
                        availableUpdate = null
                        if (!url.isNullOrBlank()) {
                            runCatching {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                            }
                        }
                    }
                ) {
                    Text(tr(lang, "Unduh Pembaruan", "Download Update"))
                }
            },
            dismissButton = {
                TextButton(onClick = { availableUpdate = null }) {
                    Text(tr(lang, "Nanti", "Later"))
                }
            }
        )
    }
}

@Composable
private fun EssClayBottomBar(
    activeTab: EssTab,
    lang: String,
    onSelectTab: (EssTab) -> Unit
) {
    val palette = LocalEssPalette.current
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(62.dp)
                .shadow(elevation = 10.dp, shape = RoundedCornerShape(24.dp), ambientColor = Color(0x260F172A), spotColor = Color(0x360F172A))
                .clip(RoundedCornerShape(24.dp))
                .background(palette.card)
                .border(1.dp, if (palette.isDark) palette.cardBorder else Color(0xF5FFFFFF), RoundedCornerShape(24.dp))
                .padding(horizontal = 6.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically
        ) {
            val leftItems = listOf(
                Triple(EssTab.HOME, tr(lang, "Beranda", "Home"), Icons.Default.Home),
                Triple(EssTab.ATTENDANCE, tr(lang, "Presensi", "Attendance"), Icons.Default.AccessTime)
            )
            val rightItems = listOf(
                Triple(EssTab.PAYSLIPS, tr(lang, "Gaji", "Payslips"), Icons.Default.Payments),
                Triple(EssTab.PROFILE, tr(lang, "Profil", "Profile"), Icons.Default.Person)
            )

            leftItems.forEach { (tab, label, icon) ->
                val selected = activeTab == tab
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(16.dp))
                        .clickable { onSelectTab(tab) }
                        .padding(vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = if (selected) palette.accent else palette.textMuted,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = label,
                        fontSize = 10.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        color = if (selected) palette.accent else palette.textMuted,
                        maxLines = 1
                    )
                }
            }

            // Center spacer for raised FAB
            Spacer(modifier = Modifier.weight(1f))

            rightItems.forEach { (tab, label, icon) ->
                val selected = activeTab == tab
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(16.dp))
                        .clickable { onSelectTab(tab) }
                        .padding(vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = if (selected) palette.accent else palette.textMuted,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = label,
                        fontSize = 10.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        color = if (selected) palette.accent else palette.textMuted,
                        maxLines = 1
                    )
                }
            }
        }

        // Raised Center Clay FAB (Pengajuan / Requests)
        Column(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .offset(y = (-14).dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(54.dp)
                    .pressScale(0.95f)
                    .shadow(elevation = 12.dp, shape = CircleShape, ambientColor = Color(0x450F172A), spotColor = Color(0x550F172A))
                    .clip(CircleShape)
                    .background(Brush.linearGradient(listOf(palette.heroStart, palette.heroEnd)))
                    .border(2.dp, Color.White.copy(alpha = 0.85f), CircleShape)
                    .drawWithContent {
                        drawContent()
                        drawRoundRect(
                            color = Color(0x3D0F172A),
                            topLeft = Offset(0f, size.height - 3.5.dp.toPx()),
                            size = Size(size.width, 3.5.dp.toPx()),
                            cornerRadius = CornerRadius(size.height / 2f, size.height / 2f)
                        )
                    }
                    .clickable { onSelectTab(EssTab.REQUESTS) },
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Default.Assignment,
                    contentDescription = tr(lang, "Pengajuan", "Requests"),
                    tint = palette.onHero,
                    modifier = Modifier.size(24.dp)
                )
            }
        }
    }
}
