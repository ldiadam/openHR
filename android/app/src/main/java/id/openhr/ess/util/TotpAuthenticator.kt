package id.openhr.ess.util

import android.content.Context
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.nio.ByteBuffer
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

@Serializable
data class TotpAccountEntry(
    val id: String = UUID.randomUUID().toString(),
    val issuer: String,
    val account: String,
    val secret: String,
    val isOpenHr: Boolean = false
)

object TotpGenerator {
    private const val BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

    fun base32Decode(input: String): ByteArray {
        val clean = input.uppercase().filter { it in BASE32 }
        var bits = 0
        var value = 0
        val out = ArrayList<Byte>(clean.length * 5 / 8)
        for (ch in clean) {
            val idx = BASE32.indexOf(ch)
            if (idx < 0) continue
            value = (value shl 5) or idx
            bits += 5
            if (bits >= 8) {
                out.add(((value ushr (bits - 8)) and 0xFF).toByte())
                bits -= 8
            }
        }
        return out.toByteArray()
    }

    fun generateCode(secretBase32: String, nowMillis: Long = System.currentTimeMillis()): String {
        val keyBytes = base32Decode(secretBase32)
        if (keyBytes.isEmpty()) return "------"
        val counter = (nowMillis / 1000L) / 30L
        val data = ByteBuffer.allocate(8).putLong(counter).array()
        val mac = Mac.getInstance("HmacSHA1")
        mac.init(SecretKeySpec(keyBytes, "HmacSHA1"))
        val hash = mac.doFinal(data)
        val offset = hash[hash.size - 1].toInt() and 0x0F
        val binary =
            ((hash[offset].toInt() and 0x7F) shl 24) or
                ((hash[offset + 1].toInt() and 0xFF) shl 16) or
                ((hash[offset + 2].toInt() and 0xFF) shl 8) or
                (hash[offset + 3].toInt() and 0xFF)
        return (binary % 1_000_000).toString().padStart(6, '0')
    }

    fun remainingSeconds(nowMillis: Long = System.currentTimeMillis()): Int {
        val sec = (nowMillis / 1000L) % 30L
        return (30L - sec).toInt()
    }

    fun parseOtpAuthUri(raw: String): TotpAccountEntry? {
        val trimmed = raw.trim()
        if (!trimmed.startsWith("otpauth://totp/", ignoreCase = true)) return null
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return null
        val secret = uri.getQueryParameter("secret")?.trim()?.uppercase()?.filter { it in BASE32 }
        if (secret.isNullOrBlank()) return null
        val rawLabel = uri.path?.removePrefix("/") ?: ""
        val parts = rawLabel.split(":", limit = 2)
        val issuer = uri.getQueryParameter("issuer")?.takeIf { it.isNotBlank() }
            ?: if (parts.size == 2) parts[0].trim() else "Authenticator"
        val account = if (parts.size == 2) parts[1].trim() else rawLabel.ifBlank { issuer }
        return TotpAccountEntry(
            issuer = issuer,
            account = account,
            secret = secret,
            isOpenHr = issuer.equals("openHR", ignoreCase = true)
        )
    }
}

class AuthenticatorVault(context: Context) {
    private val prefs = context.getSharedPreferences("openhr_totp_vault", Context.MODE_PRIVATE)
    private val json = Json { ignoreUnknownKeys = true }
    private val keyAlias = "openhr_totp_aes_key"

    private fun getOrCreateKey(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = ks.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(
            KeyGenParameterSpec.Builder(
                keyAlias,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return gen.generateKey()
    }

    fun loadAccounts(): List<TotpAccountEntry> {
        val encoded = prefs.getString("vault_blob", null) ?: return emptyList()
        return runCatching {
            val parts = encoded.split(":", limit = 2)
            val iv = Base64.decode(parts[0], Base64.NO_WRAP)
            val cipherBytes = Base64.decode(parts[1], Base64.NO_WRAP)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
            val plain = String(cipher.doFinal(cipherBytes), Charsets.UTF_8)
            json.decodeFromString<List<TotpAccountEntry>>(plain)
        }.getOrDefault(emptyList())
    }

    fun saveAccounts(accounts: List<TotpAccountEntry>) {
        runCatching {
            val plain = json.encodeToString(accounts).toByteArray(Charsets.UTF_8)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
            val ivB64 = Base64.encodeToString(cipher.iv, Base64.NO_WRAP)
            val dataB64 = Base64.encodeToString(cipher.doFinal(plain), Base64.NO_WRAP)
            prefs.edit().putString("vault_blob", "$ivB64:$dataB64").apply()
        }
    }

    fun upsertOpenHrAccount(account: String, secret: String): List<TotpAccountEntry> {
        val current = loadAccounts().filterNot { it.isOpenHr }
        val updated = listOf(
            TotpAccountEntry(
                issuer = "openHR",
                account = account,
                secret = secret,
                isOpenHr = true
            )
        ) + current
        saveAccounts(updated)
        return updated
    }

    fun addAccount(entry: TotpAccountEntry): List<TotpAccountEntry> {
        val updated = loadAccounts() + entry
        saveAccounts(updated)
        return updated
    }

    fun removeAccount(id: String): List<TotpAccountEntry> {
        val updated = loadAccounts().filterNot { it.id == id }
        saveAccounts(updated)
        return updated
    }
}
