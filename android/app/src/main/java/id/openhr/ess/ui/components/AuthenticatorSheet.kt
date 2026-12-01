package id.openhr.ess.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.openhr.ess.data.local.SessionStore
import id.openhr.ess.data.repository.EssRepository
import id.openhr.ess.ui.theme.LocalEssPalette
import id.openhr.ess.util.AuthenticatorVault
import id.openhr.ess.util.TotpAccountEntry
import id.openhr.ess.util.TotpGenerator
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuthenticatorBottomSheet(
    repository: EssRepository,
    sessionStore: SessionStore,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val palette = LocalEssPalette.current
    val lang by sessionStore.langFlow.collectAsState()
    val user by sessionStore.userFlow.collectAsState()
    val vault = remember { AuthenticatorVault(context) }

    var accounts by remember { mutableStateOf(vault.loadAccounts()) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var twoFaEnabled by remember { mutableStateOf(false) }
    var backupRemaining by remember { mutableIntStateOf(0) }
    var loadingStatus by remember { mutableStateOf(true) }
    var busy by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<Pair<String, Boolean>?>(null) }
    var newBackupCodes by remember { mutableStateOf<List<String>?>(null) }

    var showScanner by remember { mutableStateOf(false) }
    var showManualDialog by remember { mutableStateOf(false) }
    var manualIssuer by remember { mutableStateOf("") }
    var manualAccount by remember { mutableStateOf("") }
    var manualSecret by remember { mutableStateOf("") }

    var showDisableForm by remember { mutableStateOf(false) }
    var disablePassword by remember { mutableStateOf("") }
    var disableCode by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        repository.get2faStatus()
            .onSuccess {
                twoFaEnabled = it.enabled
                backupRemaining = it.backupCodesRemaining
            }
        loadingStatus = false
        while (true) {
            delay(1000L)
            nowMs = System.currentTimeMillis()
        }
    }

    val remaining = TotpGenerator.remainingSeconds(nowMs)
    val progress = remaining / 30f

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = palette.card,
        contentColor = palette.textPrimary,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.VerifiedUser, contentDescription = null, tint = palette.accent, modifier = Modifier.size(22.dp))
                    Text(
                        tr(lang, "Authenticator Bawaan", "Built-in Authenticator"),
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 18.sp,
                        color = palette.textPrimary
                    )
                }
                Text("${remaining}s", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (remaining <= 5) palette.danger else palette.accent)
            }

            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth().height(4.dp),
                color = if (remaining <= 5) palette.danger else palette.accent,
                trackColor = palette.accentSurface
            )

            feedback?.let { (msg, isErr) ->
                FeedbackBanner(message = msg, isError = isErr, onDismiss = { feedback = null })
            }

            // openHR 2FA Status / 1-Tap Enrollment Card
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                color = palette.accentSurface,
                border = BorderStroke(1.dp, palette.accent.copy(alpha = 0.25f))
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            tr(lang, "Keamanan Akun openHR (2FA)", "openHR Account 2FA"),
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = palette.textPrimary
                        )
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = if (twoFaEnabled) palette.success.copy(alpha = 0.16f) else palette.card
                        ) {
                            Text(
                                if (twoFaEnabled) tr(lang, "Aktif", "Active") else tr(lang, "Nonaktif", "Off"),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (twoFaEnabled) palette.success else palette.textMuted,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }

                    if (!loadingStatus && !twoFaEnabled) {
                        Text(
                            tr(
                                lang,
                                "Aktifkan 2FA dengan 1 ketukan — kode langsung tersimpan di Authenticator bawaan aplikasi ini.",
                                "Enable 2FA in 1 tap — your secret is stored securely right inside this app."
                            ),
                            fontSize = 11.sp,
                            color = palette.textSecondary
                        )
                        Button(
                            enabled = !busy,
                            onClick = {
                                scope.launch {
                                    busy = true
                                    feedback = null
                                    repository.setup2fa()
                                        .onSuccess { setup ->
                                            val updated = vault.upsertOpenHrAccount(
                                                account = setup.account.ifBlank { user?.email ?: "openHR" },
                                                secret = setup.secret
                                            )
                                            accounts = updated
                                            val liveCode = TotpGenerator.generateCode(setup.secret)
                                            repository.verifySetup2fa(liveCode)
                                                .onSuccess { res ->
                                                    twoFaEnabled = true
                                                    newBackupCodes = res.backupCodes
                                                    backupRemaining = res.backupCodes.size
                                                    feedback = tr(lang, "2FA openHR aktif!", "openHR 2FA enabled!") to false
                                                }
                                                .onFailure { err ->
                                                    feedback = (err.message ?: "Verify error") to true
                                                }
                                        }
                                        .onFailure { err ->
                                            feedback = (err.message ?: "Setup error") to true
                                        }
                                    busy = false
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = palette.accent, contentColor = Color.White),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (busy) "..." else tr(lang, "Aktifkan 2FA di Perangkat Ini", "Enable 2FA on This Device"), fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    } else if (twoFaEnabled) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                tr(lang, "$backupRemaining kode cadangan tersisa", "$backupRemaining backup codes left"),
                                fontSize = 11.sp,
                                color = palette.textSecondary
                            )
                            TextButton(onClick = { showDisableForm = !showDisableForm }) {
                                Text(tr(lang, "Nonaktifkan", "Disable"), fontSize = 11.sp, color = palette.danger, fontWeight = FontWeight.Bold)
                            }
                        }
                        if (showDisableForm) {
                            OutlinedTextField(
                                value = disablePassword,
                                onValueChange = { disablePassword = it },
                                label = { Text(tr(lang, "Kata Sandi", "Password")) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = disableCode,
                                onValueChange = { disableCode = it },
                                label = { Text(tr(lang, "Kode 6 Digit / Cadangan", "6-Digit / Backup Code")) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                enabled = !busy && disablePassword.isNotBlank() && disableCode.isNotBlank(),
                                onClick = {
                                    scope.launch {
                                        busy = true
                                        repository.disable2fa(disablePassword, disableCode)
                                            .onSuccess { msg ->
                                                twoFaEnabled = false
                                                showDisableForm = false
                                                disablePassword = ""
                                                disableCode = ""
                                                feedback = msg to false
                                            }
                                            .onFailure { err -> feedback = (err.message ?: "Error") to true }
                                        busy = false
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = palette.danger, contentColor = Color.White),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(tr(lang, "Konfirmasi Nonaktifkan", "Confirm Disable"), fontSize = 12.sp) }
                        }
                    }
                }
            }

            newBackupCodes?.let { codes ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = palette.canvas,
                    border = BorderStroke(1.dp, palette.cardBorder)
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(tr(lang, "Simpan Kode Cadangan (1x Pakai):", "Save One-Time Backup Codes:"), fontWeight = FontWeight.Bold, fontSize = 12.sp, color = palette.textPrimary)
                        Text(codes.chunked(2).joinToString("\n") { it.joinToString("   ") }, fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = palette.textSecondary)
                        TextButton(onClick = {
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newPlainText("backup_codes", codes.joinToString("\n")))
                            feedback = tr(lang, "Kode cadangan disalin", "Backup codes copied") to false
                        }) {
                            Text(tr(lang, "Salin Kode Cadangan", "Copy Backup Codes"), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // Stored TOTP Vault Accounts
            if (accounts.isEmpty()) {
                Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), color = palette.canvas, border = BorderStroke(1.dp, palette.cardBorder)) {
                    Text(
                        tr(lang, "Belum ada akun Authenticator tersimpan.", "No Authenticator accounts saved yet."),
                        fontSize = 12.sp,
                        color = palette.textMuted,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            } else {
                accounts.forEach { entry ->
                    val code = TotpGenerator.generateCode(entry.secret, nowMs)
                    val formatted = if (code.length == 6) "${code.substring(0, 3)} ${code.substring(3)}" else code
                    Surface(
                        onClick = {
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newPlainText("totp_code", code))
                            feedback = tr(lang, "Kode $formatted disalin", "Copied $formatted") to false
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = palette.canvas,
                        border = BorderStroke(1.dp, palette.cardBorder)
                    ) {
                        Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(entry.issuer, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.textPrimary)
                                Text(entry.account, fontSize = 11.sp, color = palette.textMuted)
                                Text(
                                    formatted,
                                    fontSize = 24.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontFamily = FontFamily.Monospace,
                                    color = palette.accent
                                )
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copy", tint = palette.accent, modifier = Modifier.size(18.dp))
                                if (!entry.isOpenHr) {
                                    IconButton(onClick = { accounts = vault.removeAccount(entry.id) }) {
                                        Icon(Icons.Default.DeleteOutline, contentDescription = "Remove", tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Add External Work Account (Scan QR or Manual Base32)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(
                    onClick = { showScanner = true },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(Icons.Default.QrCodeScanner, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(tr(lang, "Scan QR", "Scan QR"), fontSize = 12.sp)
                }
                OutlinedButton(
                    onClick = { showManualDialog = true },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(Icons.Default.Key, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(tr(lang, "Input Manual", "Enter Key"), fontSize = 12.sp)
                }
            }
        }
    }

    if (showScanner) {
        QrScannerDialog(
            lang = lang,
            onDismiss = { showScanner = false },
            onScanned = {},
            onRawScanned = { raw ->
                showScanner = false
                val parsed = TotpGenerator.parseOtpAuthUri(raw)
                if (parsed != null) {
                    accounts = vault.addAccount(parsed)
                    feedback = tr(lang, "Akun ${parsed.issuer} ditambahkan", "Added ${parsed.issuer}") to false
                } else {
                    feedback = tr(lang, "QR bukan format otpauth://totp yang valid.", "QR is not a valid otpauth://totp URI.") to true
                }
            }
        )
    }

    if (showManualDialog) {
        AlertDialog(
            onDismissRequest = { showManualDialog = false },
            containerColor = palette.card,
            title = { Text(tr(lang, "Tambah Akun Authenticator", "Add Authenticator Account"), fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = manualIssuer, onValueChange = { manualIssuer = it }, label = { Text(tr(lang, "Nama Layanan (mis. Email/VPN)", "Service Name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = manualAccount, onValueChange = { manualAccount = it }, label = { Text(tr(lang, "Akun / Email", "Account / Email")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = manualSecret, onValueChange = { manualSecret = it }, label = { Text(tr(lang, "Kunci Rahasia (Base32)", "Secret Key (Base32)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    enabled = manualSecret.isNotBlank(),
                    onClick = {
                        val cleanSecret = manualSecret.trim().uppercase().replace(" ", "")
                        if (TotpGenerator.base32Decode(cleanSecret).isEmpty()) {
                            feedback = tr(lang, "Kunci Base32 tidak valid.", "Invalid Base32 secret.") to true
                        } else {
                            accounts = vault.addAccount(
                                TotpAccountEntry(
                                    issuer = manualIssuer.trim().ifBlank { "Work Account" },
                                    account = manualAccount.trim().ifBlank { "Account" },
                                    secret = cleanSecret
                                )
                            )
                            manualIssuer = ""
                            manualAccount = ""
                            manualSecret = ""
                            showManualDialog = false
                        }
                    }
                ) { Text(tr(lang, "Simpan", "Save")) }
            },
            dismissButton = {
                TextButton(onClick = { showManualDialog = false }) { Text(tr(lang, "Batal", "Cancel")) }
            }
        )
    }
}
