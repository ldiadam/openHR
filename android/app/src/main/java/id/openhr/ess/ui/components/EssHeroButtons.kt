package id.openhr.ess.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import id.openhr.ess.ui.theme.LocalEssPalette

/**
 * Standard 36.dp circular translucent hero icon button shared across all ESS subpages.
 */
@Composable
fun EssHeroIconButton(
    onClick: () -> Unit,
    icon: ImageVector,
    contentDescription: String,
    modifier: Modifier = Modifier
) {
    val palette = LocalEssPalette.current
    IconButton(
        onClick = onClick,
        modifier = modifier
            .size(36.dp)
            .clip(CircleShape)
            .background(palette.onHero.copy(alpha = 0.16f))
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = palette.onHero,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
fun EssHeroBackButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    EssHeroIconButton(
        onClick = onClick,
        icon = Icons.AutoMirrored.Filled.ArrowBack,
        contentDescription = "Back",
        modifier = modifier
    )
}

@Composable
fun EssHeroAddButton(
    onClick: () -> Unit,
    contentDescription: String = "New",
    modifier: Modifier = Modifier
) {
    EssHeroIconButton(
        onClick = onClick,
        icon = Icons.Default.Add,
        contentDescription = contentDescription,
        modifier = modifier
    )
}
