package id.openhr.ess.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.openhr.ess.R

@Composable
private fun IsoDrawableIcon(
    @DrawableRes resId: Int,
    contentDescription: String,
    size: Dp
) {
    Image(
        painter = painterResource(id = resId),
        contentDescription = contentDescription,
        contentScale = ContentScale.Fit,
        modifier = Modifier.size(size)
    )
}

@Composable
fun IsoAttendanceIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_attendance, "Attendance", size)

@Composable
fun IsoLeavePlaneIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_leave, "Leave", size)

@Composable
fun IsoWalletIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_payslip, "Payslips", size)

@Composable
fun IsoTimesheetIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_timesheet, "Timesheets", size)

@Composable
fun IsoCalendarIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_calendar, "Calendar", size)

@Composable
fun IsoClaimReceiptIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_claim, "Claims", size)

@Composable
fun IsoOvertimeIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_overtime, "Overtime", size)

@Composable
fun IsoProfileIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_profile, "Profile", size)

@Composable
fun IsoPettyCashIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_petty_cash, "Petty Cash", size)

@Composable
fun IsoTasksIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_tasks, "Tasks", size)

@Composable
fun IsoTravelIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_travel, "Travel", size)

@Composable
fun IsoHelpdeskIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_helpdesk, "Helpdesk", size)

@Composable
fun IsoSurveyIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_survey, "Surveys", size)

@Composable
fun IsoFeedIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_feed, "Feed", size)

@Composable
fun IsoDirectoryIcon(size: Dp = 44.dp) =
    IsoDrawableIcon(R.drawable.iso_directory, "Directory", size)

@Composable
fun IsoRefreshIcon(size: Dp = 44.dp) {
    Canvas(modifier = Modifier.size(size)) {
        val s = this.size.minDimension / 64f
        drawOval(Color(0x333B82F6), Offset(15f * s, 52f * s), Size(34f * s, 8f * s))
        drawCircle(Color(0xFF1D4ED8), radius = 17f * s, center = Offset(32f * s, 35.5f * s))
        drawCircle(
            brush = Brush.linearGradient(listOf(Color(0xFF93C5FD), Color(0xFF3B82F6), Color(0xFF1D4ED8))),
            radius = 17f * s,
            center = Offset(32f * s, 33f * s)
        )
        drawArc(
            color = Color.White,
            startAngle = -45f,
            sweepAngle = 260f,
            useCenter = false,
            topLeft = Offset(23f * s, 24f * s),
            size = Size(18f * s, 18f * s),
            style = Stroke(width = 3.2f * s, cap = StrokeCap.Round)
        )
    }
}

@Composable
fun IsoKasbonIcon(size: Dp = 44.dp) {
    Canvas(modifier = Modifier.size(size)) {
        val s = this.size.minDimension / 64f
        drawOval(Color(0x3810B981), Offset(14f * s, 50f * s), Size(36f * s, 8f * s))
        drawRoundRect(Color(0xFF047857), Offset(13f * s, 23f * s), Size(38f * s, 24f * s), CornerRadius(6f * s))
        drawRoundRect(
            brush = Brush.linearGradient(listOf(Color(0xFF6EE7B7), Color(0xFF10B981), Color(0xFF047857))),
            topLeft = Offset(13f * s, 19f * s),
            size = Size(38f * s, 24f * s),
            cornerRadius = CornerRadius(6f * s)
        )
        drawCircle(Color(0xE6ECFDF5), radius = 6.5f * s, center = Offset(32f * s, 31f * s))
    }
}

@Composable
fun IsoApprovalIcon(size: Dp = 44.dp) {
    Canvas(modifier = Modifier.size(size)) {
        val s = this.size.minDimension / 64f
        drawOval(Color(0x38F43F5E), Offset(16f * s, 51f * s), Size(32f * s, 8f * s))
        drawCircle(Color(0xFFBE123C), radius = 17f * s, center = Offset(32f * s, 35f * s))
        drawCircle(
            brush = Brush.linearGradient(listOf(Color(0xFFFDA4AF), Color(0xFFF43F5E), Color(0xFFBE123C))),
            radius = 17f * s,
            center = Offset(32f * s, 32f * s)
        )
        drawLine(Color.White, Offset(24.5f * s, 32.5f * s), Offset(29.5f * s, 37.5f * s), strokeWidth = 3.2f * s, cap = StrokeCap.Round)
        drawLine(Color.White, Offset(29.5f * s, 37.5f * s), Offset(40f * s, 27f * s), strokeWidth = 3.2f * s, cap = StrokeCap.Round)
    }
}
