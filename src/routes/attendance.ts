import { Hono } from 'hono';
import { Bindings, AttendanceStatus } from '../types';
import { AuthContext, authMiddleware, requireRole } from '../middleware/auth';
import { decodeBase64Image, getFile, normalizeStoredImage, putFile } from '../services/storage';
import { resolveAttendanceDateTime, getZonedDateString, getZonedMonthString } from '../utils/date';
import { makeId } from '../utils/id';
import { getEmployeeLevelContext, hasLevelBypassOnly } from '../services/employee-levels';
import {
  ClientSecurityPayload,
  detectTeleportSpeedKmh,
  getSecurityPolicy,
  isIpAllowed,
  logSecurityEvent,
} from '../services/security';

export const attendanceRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

attendanceRoutes.use('*', authMiddleware);

// 0. Branch geofence for the current employee (ESS map)
attendanceRoutes.get('/branch', async (c) => {
  const user = c.get('user');
  if (!user.employeeId) return c.json({ branch: null });

  const branch = await c.env.DB.prepare(
    `SELECT b.id, b.name, b.latitude, b.longitude, b.radius_meters
     FROM employees e
     JOIN branches b ON e.branch_id = b.id
     WHERE e.id = ?`
  )
    .bind(user.employeeId)
    .first<any>();

  return c.json({ branch: branch || null });
});

// Haversine distance in meters
function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// Helper to parse HH:MM[:SS] to minutes from midnight (seconds rounded up)
function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Grace period: a punch that lands within this many seconds after the shift
 * start is still on time. Phone clocks drift by a few seconds, so 08:30:48
 * must not be treated as 88 minutes... nor as zero. See lateMinutesFor().
 */
const PUNCH_GRACE_SECONDS = 60;

function timeToSeconds(timeStr: string): number {
  const [h = 0, m = 0, s = 0] = timeStr.split(':').map(Number);
  return h * 60 * 60 + m * 60 + s;
}

/** Full lateness in minutes, ignoring seconds drift inside the grace window. */
function lateMinutesFor(clockTime: string, shiftStart: string, graceSeconds = PUNCH_GRACE_SECONDS): number {
  const diffSeconds = timeToSeconds(clockTime) - timeToSeconds(shiftStart.slice(0, 5));
  if (diffSeconds <= 0) return 0;
  const effective = diffSeconds <= graceSeconds ? 0 : diffSeconds;
  return Math.floor(effective / 60);
}

// 1. Clock In / Out (Phone Mobile with GPS + Selfie Photo)
attendanceRoutes.post('/clock', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const {
    type, // 'in' | 'out'
    latitude,
    longitude,
    photo_base64,
    device_timestamp,
    is_offline_sync,
  } = body;

  const employeeId = body.employee_id || user.employeeId;
  if (!employeeId) {
    return c.json({ error: 'Data karyawan tidak ditemukan' }, 400);
  }

  // Location is strictly required: if GPS is blocked or missing, cannot clock in
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null || latitude === '' || longitude === '') {
    return c.json({ error: 'Akses GPS diblokir atau tidak aktif. Lokasi GPS wajib disertakan untuk melakukan presensi.' }, 400);
  }

  const latNum = parseFloat(latitude);
  const lngNum = parseFloat(longitude);
  if (isNaN(latNum) || isNaN(lngNum) || (latNum === 0 && lngNum === 0)) {
    return c.json({ error: 'Koordinat lokasi GPS tidak valid. Izin lokasi wajib diaktifkan pada browser.' }, 400);
  }

  // Check admin settings for selfie requirement (optional set by admin)
  const settings = await c.env.DB.prepare(
    `SELECT attendance_require_selfie FROM payroll_settings LIMIT 1`
  ).first<any>();
  const requireSelfie = settings ? settings.attendance_require_selfie === 1 : false;

  if (type === 'in' && requireSelfie && !photo_base64) {
    return c.json({ error: 'Admin mewajibkan pengambilan foto selfie untuk presensi masuk.' }, 400);
  }

  // Get employee and branch info for geofence and shift
  const emp = await c.env.DB.prepare(
    `SELECT e.*, b.latitude as branch_lat, b.longitude as branch_lng, b.radius_meters as branch_radius,
            b.timezone as branch_timezone, b.allowed_ips as branch_allowed_ips,
            sp.start_time, sp.end_time, sp.break_minutes
     FROM employees e
     LEFT JOIN branches b ON e.branch_id = b.id
     LEFT JOIN shift_patterns sp ON e.shift_pattern_id = sp.id
     WHERE e.id = ?`
  )
    .bind(employeeId)
    .first<any>();

  if (!emp) {
    return c.json({ error: 'Karyawan tidak valid' }, 404);
  }

  const { todayDate, clockTime } = resolveAttendanceDateTime(body, emp.branch_timezone);
  const ipAddress = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || null;
  const sec: ClientSecurityPayload = (body.security && typeof body.security === 'object') ? body.security : {};
  const deviceId = typeof sec.device_id === 'string' && sec.device_id.trim() ? sec.device_id.trim() : null;
  const deviceLabel = typeof sec.device_label === 'string' && sec.device_label.trim() ? sec.device_label.trim() : null;
  const secFlags: string[] = [];

  const securityPolicy = await getSecurityPolicy(c.env.DB);

  if (securityPolicy.require_office_ip && emp.branch_allowed_ips && String(emp.branch_allowed_ips).trim()) {
    if (!isIpAllowed(ipAddress, emp.branch_allowed_ips)) {
      secFlags.push('IP_MISMATCH');
      await logSecurityEvent(c.env.DB, {
        employeeId,
        userId: user.userId,
        eventType: 'IP_MISMATCH',
        severity: 'high',
        actionTaken: 'blocked',
        deviceId,
        deviceLabel,
        ipAddress,
        latitude: latNum,
        longitude: lngNum,
        details: { allowed_ips: emp.branch_allowed_ips, type },
      });
      return c.json(
        {
          error: `Presensi wajib dari jaringan/Wi-Fi kantor yang diizinkan (IP Anda: ${ipAddress || 'unknown'}).`,
          code: 'OFFICE_IP_REQUIRED',
        },
        403
      );
    }
  }

  const spoofApps = Array.isArray(sec.spoof_apps) ? sec.spoof_apps.filter((s) => typeof s === 'string' && s.trim()) : [];

  if (sec.is_mock_location || spoofApps.length > 0) {
    const eventType = sec.is_mock_location ? 'MOCK_LOCATION' : 'SPOOF_APP';
    secFlags.push(eventType);
    if (securityPolicy.anti_fake_gps_mode !== 'off') {
      const blocked = securityPolicy.anti_fake_gps_mode === 'block';
      await logSecurityEvent(c.env.DB, {
        employeeId,
        userId: user.userId,
        eventType,
        severity: 'critical',
        actionTaken: blocked ? 'blocked' : 'flagged',
        deviceId,
        deviceLabel,
        ipAddress,
        latitude: latNum,
        longitude: lngNum,
        details: { spoofApps, isMock: Boolean(sec.is_mock_location), type },
      });
      if (blocked) {
        return c.json(
          {
            error: 'Fake GPS / Mock Location terdeteksi. Nonaktifkan aplikasi lokasi palsu untuk presensi.',
            code: 'MOCK_LOCATION_BLOCKED',
          },
          403
        );
      }
    }
  }

  if (sec.is_rooted) {
    secFlags.push('ROOT_DETECTED');
    if (securityPolicy.block_rooted_devices) {
      await logSecurityEvent(c.env.DB, {
        employeeId,
        userId: user.userId,
        eventType: 'ROOT_DETECTED',
        severity: 'high',
        actionTaken: 'blocked',
        deviceId,
        deviceLabel,
        ipAddress,
        latitude: latNum,
        longitude: lngNum,
      });
      return c.json(
        {
          error: 'Perangkat terdeteksi root / dimodifikasi dan diblokir oleh kebijakan perusahaan.',
          code: 'ROOTED_DEVICE_BLOCKED',
        },
        403
      );
    }
  }

  if (deviceId) {
    if (securityPolicy.enforce_device_binding && emp.bound_device_id && emp.bound_device_id !== deviceId) {
      await logSecurityEvent(c.env.DB, {
        employeeId,
        userId: user.userId,
        eventType: 'DEVICE_MISMATCH',
        severity: 'high',
        actionTaken: 'blocked',
        deviceId,
        deviceLabel,
        ipAddress,
        latitude: latNum,
        longitude: lngNum,
        details: { expectedDeviceId: emp.bound_device_id },
      });
      return c.json(
        {
          error: 'Akun ini terikat ke perangkat lain. Hubungi HR untuk reset perangkat.',
          code: 'DEVICE_MISMATCH',
        },
        403
      );
    }
    if (!emp.bound_device_id) {
      await c.env.DB.prepare(
        `UPDATE employees SET bound_device_id = ?, bound_device_label = ?, bound_device_at = CURRENT_TIMESTAMP WHERE id = ?`
      )
        .bind(deviceId, deviceLabel, employeeId)
        .run()
        .catch(() => {});
    }
  }

  if (is_offline_sync && typeof body.device_timestamp === 'string' && body.device_timestamp.trim()) {
    const devMs = Date.parse(body.device_timestamp.trim());
    const nowMs = Date.now();
    if (!Number.isFinite(devMs) || devMs > nowMs + 5 * 60 * 1000 || nowMs - devMs > 72 * 3600 * 1000) {
      await logSecurityEvent(c.env.DB, {
        employeeId,
        userId: user.userId,
        eventType: 'OFFLINE_TIMESTAMP_ANOMALY',
        severity: 'medium',
        actionTaken: 'blocked',
        deviceId,
        deviceLabel,
        ipAddress,
        latitude: latNum,
        longitude: lngNum,
        details: { device_timestamp: body.device_timestamp },
      });
      return c.json(
        {
          error: 'Waktu perangkat untuk sinkronisasi offline tidak valid atau sudah kedaluwarsa.',
          code: 'INVALID_OFFLINE_TIMESTAMP',
        },
        400
      );
    }
  }

  // Geofence calculation
  let distanceMeters = 0;
  let geofenceStatus = 'in_geofence';
  if (Number(emp.branch_radius ?? 150) > 0 && emp.branch_lat && emp.branch_lng && latitude && longitude) {
    distanceMeters = calculateDistanceMeters(
      parseFloat(latitude),
      parseFloat(longitude),
      emp.branch_lat,
      emp.branch_lng
    );
    if (distanceMeters > Number(emp.branch_radius ?? 150)) {
      geofenceStatus = 'out_of_geofence';
    }
  }

  let geofenceReason =
    typeof body.geofence_reason === 'string' ? body.geofence_reason.trim() : '';

  if (geofenceStatus === 'out_of_geofence' && !geofenceReason) {
    const actorCtx = await getEmployeeLevelContext(c.env.DB, user);
    if (hasLevelBypassOnly(actorCtx, 'bypass_geofence')) {
      geofenceReason = `Level bypass (${actorCtx.level?.code || 'LVL'})`;
    } else {
      return c.json(
        {
          error: 'Anda berada di luar radius kantor. Mohon isi alasan presensi.',
          code: 'OUT_OF_GEOFENCE',
          distanceMeters,
        },
        400
      );
    }
  }

  // Save photo to R2 / Storage if present (decode base64 / data URL into binary image bytes)
  let photoKey = null;
  if (typeof photo_base64 === 'string' && photo_base64.trim()) {
    photoKey = `attendance/${employeeId}/${todayDate}-${type}-${Date.now()}.jpg`;
    const decoded = decodeBase64Image(photo_base64);
    await putFile(c.env, {
      key: photoKey,
      data: decoded && decoded.bytes.byteLength > 0 ? decoded.bytes : photo_base64,
      contentType: decoded?.contentType || 'image/jpeg',
    });
  }

  // Check existing attendance today
  let record = await c.env.DB.prepare(
    `SELECT * FROM attendance WHERE employee_id = ? AND date = ?`
  )
    .bind(employeeId, todayDate)
    .first<any>();

  const shiftStart = emp.start_time || '08:30';
  const shiftEnd = emp.end_time || '17:30';

  if (type === 'in') {
    const lateMinutes = lateMinutesFor(clockTime, shiftStart);
    const derivedStatus: AttendanceStatus = lateMinutes > 0 ? 'late' : 'present';

    if (record) {
      if (record.clock_in_time) {
        return c.json(
          {
            error: `Presensi masuk hari ini sudah tercatat pada ${record.clock_in_time}.`,
            code: 'ALREADY_CLOCKED_IN',
            clockInTime: record.clock_in_time,
          },
          400
        );
      }
      // Update existing clock-in
      await c.env.DB.prepare(
        `UPDATE attendance SET
          clock_in_time = ?,
          clock_in_lat = ?,
          clock_in_lng = ?,
          clock_in_photo_key = COALESCE(?, clock_in_photo_key),
          clock_in_distance_meters = ?,
          clock_in_status = ?,
          clock_in_geofence_reason = ?,
          status = ?,
          late_minutes = ?,
          is_offline_sync = ?,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
        .bind(
          clockTime,
          latitude || null,
          longitude || null,
          photoKey,
          distanceMeters,
          geofenceStatus,
          geofenceReason || null,
          derivedStatus,
          lateMinutes,
          is_offline_sync ? 1 : 0,
          record.id
        )
        .run();
    } else {
      const attId = `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      await c.env.DB.prepare(
        `INSERT INTO attendance (
          id, tenant_id, employee_id, date, clock_in_time,
          clock_in_lat, clock_in_lng, clock_in_photo_key, clock_in_distance_meters, clock_in_status, clock_in_geofence_reason,
          status, late_minutes, is_offline_sync, source
        ) VALUES (
          ?, 'default', ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, 'mobile'
        )`
      )
        .bind(
          attId,
          employeeId,
          todayDate,
          clockTime,
          latitude || null,
          longitude || null,
          photoKey,
          distanceMeters,
          geofenceStatus,
          geofenceReason || null,
          derivedStatus,
          lateMinutes,
          is_offline_sync ? 1 : 0
        )
        .run();
    }

    return c.json({
      message: `Presensi Masuk berhasil pada ${clockTime}`,
      status: derivedStatus,
      lateMinutes,
      distanceMeters,
      geofenceStatus,
      isOfflineSync: !!is_offline_sync,
    });
  } else {
    // Clock out
    if (record?.clock_in_lat && record?.clock_in_lng && record?.clock_in_time && securityPolicy.anti_fake_gps_mode !== 'off') {
      const teleport = detectTeleportSpeedKmh(
        Number(record.clock_in_lat),
        Number(record.clock_in_lng),
        String(record.clock_in_time),
        latNum,
        lngNum,
        clockTime
      );
      if (teleport && teleport.distanceMeters > 2000 && teleport.speedKmh > securityPolicy.max_travel_speed_kmh) {
        secFlags.push('TELEPORT');
        const blocked = securityPolicy.anti_fake_gps_mode === 'block';
        await logSecurityEvent(c.env.DB, {
          employeeId,
          userId: user.userId,
          eventType: 'TELEPORT',
          severity: 'high',
          actionTaken: blocked ? 'blocked' : 'flagged',
          deviceId,
          deviceLabel,
          ipAddress,
          latitude: latNum,
          longitude: lngNum,
          details: { distanceMeters: Math.round(teleport.distanceMeters), speedKmh: Math.round(teleport.speedKmh) },
        });
        if (blocked) {
          return c.json(
            {
              error: 'Perpindahan lokasi terlalu cepat (anomali GPS terdeteksi).',
              code: 'SUSPICIOUS_TELEPORT',
            },
            403
          );
        }
      }
    }
    const clockOutMinutes = timeToMinutes(clockTime);
    const shiftEndMinutes = timeToMinutes(shiftEnd);
    const earlyMinutes = Math.max(0, shiftEndMinutes - clockOutMinutes);

    let actualWorkMinutes = 0;
    if (record && record.clock_in_time) {
      const inMins = timeToMinutes(record.clock_in_time);
      actualWorkMinutes = Math.max(0, clockOutMinutes - inMins - (emp.break_minutes || 60));
    }

    const currentStatus = record ? record.status : 'present';
    const finalStatus = earlyMinutes > 0 && currentStatus === 'present' ? 'early_leave' : currentStatus;

    if (record) {
      if (!record.clock_in_time) {
        return c.json(
          { error: 'Belum ada presensi masuk hari ini. Silakan presensi masuk terlebih dahulu.', code: 'NOT_CLOCKED_IN' },
          400
        );
      }
      if (record.clock_out_time) {
        return c.json(
          {
            error: `Presensi pulang hari ini sudah tercatat pada ${record.clock_out_time}.`,
            code: 'ALREADY_CLOCKED_OUT',
            clockOutTime: record.clock_out_time,
          },
          400
        );
      }
      await c.env.DB.prepare(
        `UPDATE attendance SET
          clock_out_time = ?,
          clock_out_lat = ?,
          clock_out_lng = ?,
          clock_out_photo_key = COALESCE(?, clock_out_photo_key),
          clock_out_distance_meters = ?,
          clock_out_status = ?,
          clock_out_geofence_reason = ?,
          status = ?,
          early_minutes = ?,
          actual_work_minutes = ?,
          is_offline_sync = ?,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
        .bind(
          clockTime,
          latitude || null,
          longitude || null,
          photoKey,
          distanceMeters,
          geofenceStatus,
          geofenceReason || null,
          finalStatus,
          earlyMinutes,
          actualWorkMinutes,
          is_offline_sync ? 1 : 0,
          record.id
        )
        .run();
    } else {
      return c.json(
        { error: 'Belum ada presensi masuk hari ini. Silakan presensi masuk terlebih dahulu.', code: 'NOT_CLOCKED_IN' },
        400
      );
    }

    return c.json({
      message: `Presensi Pulang berhasil pada ${clockTime}`,
      earlyMinutes,
      actualWorkMinutes,
      distanceMeters,
      geofenceStatus,
    });
  }
});

// 2. Daily View for HR: Who is in, late, absent, or on leave today
attendanceRoutes.get('/today', async (c) => {
  const user = c.get('user');
  const targetDate = c.req.query('date') || getZonedDateString();

  let empFilter = ``;
  const params: any[] = [targetDate];

  if (user.role === 'manager') {
    empFilter = `AND (e.manager_id = ? OR e.id = ?)`;
    params.push(user.employeeId, user.employeeId);
  }

  const query = `
    SELECT e.id as employee_id, e.nik, e.full_name, e.job_title,
           d.name as department_name, b.name as branch_name,
           b.latitude as branch_lat, b.longitude as branch_lng, b.radius_meters as branch_radius,
           e.shift_pattern_id, sp.name as shift_name,
           sp.start_time as shift_start_time, sp.end_time as shift_end_time,
           a.id as attendance_id, a.clock_in_time, a.clock_out_time,
           COALESCE(a.status, 'absent') as status,
           COALESCE(a.late_minutes, 0) as late_minutes,
           COALESCE(a.early_minutes, 0) as early_minutes,
           a.clock_in_status, COALESCE(a.is_offline_sync, 0) as is_offline_sync, a.clock_in_photo_key, a.clock_out_photo_key,
           a.clock_in_lat, a.clock_in_lng, a.clock_in_distance_meters,
           a.clock_out_lat, a.clock_out_lng, a.clock_out_distance_meters,
           a.clock_out_status,
           a.clock_in_geofence_reason, a.clock_out_geofence_reason, a.source
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN branches b ON e.branch_id = b.id
    LEFT JOIN shift_patterns sp ON e.shift_pattern_id = sp.id
    LEFT JOIN attendance a ON e.id = a.employee_id AND a.date = ?
    WHERE e.lifecycle_status IN ('active', 'probation') ${empFilter}
    ORDER BY a.clock_in_time DESC, e.full_name ASC
  `;

  const rows = await c.env.DB.prepare(query).bind(...params).all<any>();
  const list = rows.results || [];

  const summary = {
    total: list.length,
    present: list.filter((r) => r.status === 'present').length,
    late: list.filter((r) => r.status === 'late').length,
    on_leave: list.filter((r) => r.status === 'on_leave' || r.status === 'sick').length,
    absent: list.filter((r) => r.status === 'absent').length,
  };

  return c.json({ date: targetDate, summary, records: list });
});

// 3b. Serve attendance selfie (HR or the employee themselves)
attendanceRoutes.get('/:id/photo', async (c) => {
  const user = c.get('user');
  const record = await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`)
    .bind(c.req.param('id'))
    .first<any>();

  if (!record) return c.json({ error: 'Data presensi tidak ditemukan' }, 404);
  if (user.role === 'employee' && record.employee_id !== user.employeeId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const type = c.req.query('type') === 'out' ? 'out' : 'in';
  const key = type === 'out' ? record.clock_out_photo_key : record.clock_in_photo_key;
  if (!key) return c.json({ error: 'Foto tidak ditemukan' }, 404);

  const stored = await getFile(c.env, key);
  if (!stored) return c.json({ error: 'File fisik tidak ditemukan' }, 404);

  const normalized = normalizeStoredImage(stored);
  if (!normalized) return c.json({ error: 'Format foto tidak valid' }, 422);

  c.header('Content-Type', normalized.contentType || 'image/jpeg');
  c.header('Content-Disposition', 'inline');
  return c.body(normalized.data as any);
});

// 3. Employee Self-Service: My Attendance this month
attendanceRoutes.get('/my', async (c) => {
  const user = c.get('user');
  if (!user.employeeId) {
    return c.json({ error: 'User tidak terhubung ke karyawan' }, 400);
  }

  const month = c.req.query('month') || getZonedMonthString(); // YYYY-MM

  const records = await c.env.DB.prepare(
    `SELECT * FROM attendance
     WHERE employee_id = ? AND date LIKE ?
     ORDER BY date DESC`
  )
    .bind(user.employeeId, `${month}%`)
    .all<any>();

  const list = records.results || [];
  const summary = {
    present: list.filter((r) => r.status === 'present').length,
    late: list.filter((r) => r.status === 'late').length,
    totalLateMinutes: list.reduce((acc, r) => acc + (r.late_minutes || 0), 0),
    totalWorkMinutes: list.reduce((acc, r) => acc + (r.actual_work_minutes || 0), 0),
  };

  return c.json({ month, summary, records: list });
});

// 4. Request Attendance Correction
attendanceRoutes.post('/correction', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { date, requested_clock_in, requested_clock_out, reason } = body;

  const employeeId = body.employee_id || user.employeeId;
  if (!employeeId || !date || !reason) {
    return c.json({ error: 'Tanggal dan alasan koreksi wajib diisi' }, 400);
  }

  const existingAtt = await c.env.DB.prepare(
    `SELECT id FROM attendance WHERE employee_id = ? AND date = ?`
  )
    .bind(employeeId, date)
    .first<any>();

  const corrId = `corr-${Date.now()}`;
  await c.env.DB.prepare(
    `INSERT INTO attendance_corrections (
      id, tenant_id, attendance_id, employee_id, correction_date,
      requested_clock_in, requested_clock_out, reason, status
    ) VALUES (
      ?, 'default', ?, ?, ?,
      ?, ?, ?, 'pending'
    )`
  )
    .bind(
      corrId,
      existingAtt?.id || null,
      employeeId,
      date,
      requested_clock_in || null,
      requested_clock_out || null,
      reason
    )
    .run();

  return c.json({ message: 'Pengajuan koreksi presensi berhasil dikirim.', correctionId: corrId });
});

// 5. Corrections Inbox (For Managers and HR)
attendanceRoutes.get('/corrections', async (c) => {
  const user = c.get('user');
  let query = `
    SELECT ac.*, e.nik, e.full_name, e.job_title, d.name as department_name
    FROM attendance_corrections ac
    JOIN employees e ON ac.employee_id = e.id
    LEFT JOIN departments d ON e.department_id = d.id
  `;
  const params: any[] = [];

  if (user.role === 'manager') {
    query += ` WHERE e.manager_id = ? OR e.id = ?`;
    params.push(user.employeeId, user.employeeId);
  } else if (user.role === 'employee') {
    query += ` WHERE ac.employee_id = ?`;
    params.push(user.employeeId);
  }

  query += ` ORDER BY ac.created_at DESC`;
  const rows = await c.env.DB.prepare(query).bind(...params).all<any>();

  return c.json({ corrections: rows.results || [] });
});

// 6. Review Attendance Correction (Approve/Reject with Audit Log)
attendanceRoutes.post('/corrections/:id/review', requireRole(['owner_admin', 'manager']), async (c) => {
  const corrId = c.req.param('id');
  const user = c.get('user');
  const { status, note } = await c.req.json();

  if (!['approved', 'rejected'].includes(status)) {
    return c.json({ error: 'Status harus approved atau rejected' }, 400);
  }

  const corr = await c.env.DB.prepare(
    `SELECT ac.*, e.shift_pattern_id, sp.start_time, sp.end_time, sp.break_minutes
     FROM attendance_corrections ac
     JOIN employees e ON ac.employee_id = e.id
     LEFT JOIN shift_patterns sp ON e.shift_pattern_id = sp.id
     WHERE ac.id = ?`
  )
    .bind(corrId)
    .first<any>();

  if (!corr) {
    return c.json({ error: 'Data koreksi tidak ditemukan' }, 404);
  }

  await c.env.DB.prepare(
    `UPDATE attendance_corrections SET
      status = ?,
      reviewed_by = ?,
      reviewed_at = CURRENT_TIMESTAMP,
      reviewer_note = ?
     WHERE id = ?`
  )
    .bind(status, user.userId, note || null, corrId)
    .run();

  // If approved, update or insert attendance record
  if (status === 'approved') {
    const shiftStart = corr.start_time || '08:30';
    const shiftEnd = corr.end_time || '17:30';

    const existing = corr.attendance_id
      ? await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(corr.attendance_id).first<any>()
      : null;

    const finalIn = corr.requested_clock_in || existing?.clock_in_time || null;
    const finalOut = corr.requested_clock_out || existing?.clock_out_time || null;

    const lateMinutes = finalIn ? lateMinutesFor(finalIn, shiftStart) : 0;
    const earlyMinutes = finalOut ? Math.max(0, timeToMinutes(shiftEnd) - timeToMinutes(finalOut)) : 0;

    let actualWorkMinutes = 0;
    if (finalIn && finalOut) {
      const breakMinutes = corr.break_minutes ?? 60;
      actualWorkMinutes = Math.max(0, timeToMinutes(finalOut) - timeToMinutes(finalIn) - breakMinutes);
    }

    let finalStatus: AttendanceStatus = 'present';
    if (lateMinutes > 0) finalStatus = 'late';
    else if (earlyMinutes > 0) finalStatus = 'early_leave';

    if (corr.attendance_id) {
      await c.env.DB.prepare(
        `UPDATE attendance SET
          clock_in_time = COALESCE(?, clock_in_time),
          clock_out_time = COALESCE(?, clock_out_time),
          status = ?,
          late_minutes = ?,
          early_minutes = ?,
          actual_work_minutes = ?,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
        .bind(finalIn, finalOut, finalStatus, lateMinutes, earlyMinutes, actualWorkMinutes, corr.attendance_id)
        .run();
    } else {
      await c.env.DB.prepare(
        `INSERT INTO attendance (id, tenant_id, employee_id, date, clock_in_time, clock_out_time, status, late_minutes, early_minutes, actual_work_minutes, source)
         VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?, 'manual')`
      )
        .bind(
          `att-correction-${Date.now()}`,
          corr.employee_id,
          corr.correction_date,
          finalIn,
          finalOut,
          finalStatus,
          lateMinutes,
          earlyMinutes,
          actualWorkMinutes
        )
        .run();
    }

    // Audit log
    await c.env.DB.prepare(
      `INSERT INTO audit_logs (id, tenant_id, user_id, action, entity_type, entity_id, new_values)
       VALUES (?, 'default', ?, 'APPROVE_ATTENDANCE_CORRECTION', 'attendance_corrections', ?, ?)`
    )
      .bind(
        makeId('aud'),
        user.userId,
        corrId,
        JSON.stringify({ in: corr.requested_clock_in, out: corr.requested_clock_out })
      )
      .run();
  }

  return c.json({ message: `Koreksi presensi berhasil di-${status}.` });
});

// 7. Fingerprint CSV Import
attendanceRoutes.post('/import-fingerprint', requireRole(['owner_admin']), async (c) => {
  const { logs } = await c.req.json();
  if (!Array.isArray(logs) || logs.length === 0) {
    return c.json({ error: 'Data fingerprint kosong' }, 400);
  }

  // Format: [{ nik: "EMP001", date: "2026-10-05", time: "08:25:00", type: "in" }]
  let importedCount = 0;
  for (const log of logs) {
    const emp = await c.env.DB.prepare(`SELECT id, shift_pattern_id FROM employees WHERE nik = ?`)
      .bind(log.nik)
      .first<any>();

    if (emp) {
      const existing = await c.env.DB.prepare(
        `SELECT id, clock_in_time, clock_out_time FROM attendance WHERE employee_id = ? AND date = ?`
      )
        .bind(emp.id, log.date)
        .first<any>();

      if (log.type === 'in' || !existing) {
        await c.env.DB.prepare(
          `INSERT OR REPLACE INTO attendance (id, tenant_id, employee_id, date, clock_in_time, status, source)
           VALUES (?, 'default', ?, ?, ?, 'present', 'fingerprint')`
        )
          .bind(existing?.id || `att-fp-${Date.now()}-${importedCount}`, emp.id, log.date, log.time)
          .run();
      } else {
        await c.env.DB.prepare(
          `UPDATE attendance SET clock_out_time = ?, source = 'fingerprint', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        )
          .bind(log.time, existing.id)
          .run();
      }
      importedCount++;
    }
  }

  return c.json({ message: `Berhasil mengimpor ${importedCount} log presensi fingerprint.` });
});

// 7B. Tablet Kiosk Mode (Shared QR / NIK + PIN + Photo)
attendanceRoutes.post('/kiosk/lookup', requireRole(['owner_admin', 'manager']), async (c) => {
  const body = await c.req.json();
  let identifier = String(body.identifier || '').trim();
  if (!identifier) return c.json({ error: 'Masukkan NIK atau pindai QR ID Card.' }, 400);

  // Support scanning full card URL like https://.../card/<uuid>?token=...
  const cardMatch = identifier.match(/\/card\/([^/?#]+)/i);
  if (cardMatch?.[1]) identifier = cardMatch[1];

  const emp = await c.env.DB.prepare(
    `SELECT e.id, e.nik, e.full_name, e.job_title, e.card_uuid, e.kiosk_pin,
            b.name as branch_name, b.timezone as branch_timezone, sp.start_time, sp.end_time
     FROM employees e
     LEFT JOIN branches b ON e.branch_id = b.id
     LEFT JOIN shift_patterns sp ON e.shift_pattern_id = sp.id
     WHERE (e.card_uuid = ? OR e.nik = ? OR e.id = ?)
       AND COALESCE(e.lifecycle_status, 'active') IN ('active', 'probation')`
  )
    .bind(identifier, identifier, identifier)
    .first<any>();

  if (!emp) return c.json({ error: 'Karyawan aktif tidak ditemukan.' }, 404);

  const todayDate = getZonedDateString(new Date(), emp.branch_timezone);
  const record = await c.env.DB.prepare(
    `SELECT clock_in_time, clock_out_time, status FROM attendance WHERE employee_id = ? AND date = ?`
  )
    .bind(emp.id, todayDate)
    .first<any>();

  const matchedViaQr = Boolean(emp.card_uuid && emp.card_uuid === identifier);

  return c.json({
    employee: {
      id: emp.id,
      nik: emp.nik,
      full_name: emp.full_name,
      job_title: emp.job_title,
      branch_name: emp.branch_name,
      has_pin: Boolean(emp.kiosk_pin),
      matched_via_qr: matchedViaQr,
      shift_start: emp.start_time || '08:30',
      shift_end: emp.end_time || '17:30',
    },
    todayStatus: record?.clock_out_time
      ? 'completed'
      : record?.clock_in_time
        ? 'clocked_in'
        : 'none',
    clockInTime: record?.clock_in_time || null,
    clockOutTime: record?.clock_out_time || null,
  });
});

attendanceRoutes.post('/kiosk/clock', requireRole(['owner_admin', 'manager']), async (c) => {
  const body = await c.req.json();
  const type = body.type === 'out' ? 'out' : 'in';
  let identifier = String(body.identifier || body.employee_id || '').trim();
  const cardMatch = identifier.match(/\/card\/([^/?#]+)/i);
  if (cardMatch?.[1]) identifier = cardMatch[1];

  const emp = await c.env.DB.prepare(
    `SELECT e.*, b.latitude as branch_lat, b.longitude as branch_lng, b.timezone as branch_timezone,
            sp.start_time, sp.end_time, sp.break_minutes
     FROM employees e
     LEFT JOIN branches b ON e.branch_id = b.id
     LEFT JOIN shift_patterns sp ON e.shift_pattern_id = sp.id
     WHERE (e.id = ? OR e.card_uuid = ? OR e.nik = ?)
       AND COALESCE(e.lifecycle_status, 'active') IN ('active', 'probation')`
  )
    .bind(body.employee_id || identifier, identifier, identifier)
    .first<any>();

  if (!emp) return c.json({ error: 'Karyawan tidak ditemukan.' }, 404);

  const matchedViaQr = Boolean(emp.card_uuid && emp.card_uuid === identifier);
  if (emp.kiosk_pin && !matchedViaQr) {
    const providedPin = String(body.pin || '').trim();
    if (providedPin !== String(emp.kiosk_pin)) {
      return c.json({ error: 'PIN Kiosk tidak sesuai.' }, 403);
    }
  }

  const { todayDate, clockTime } = resolveAttendanceDateTime(body, emp.branch_timezone);

  let photoKey: string | null = null;
  if (typeof body.photo_base64 === 'string' && body.photo_base64.trim()) {
    const decoded = decodeBase64Image(body.photo_base64);
    if (decoded && decoded.bytes.byteLength > 0) {
      photoKey = `attendance/kiosk-${emp.id}-${todayDate}-${type}-${Date.now()}.jpg`;
      await putFile(c.env, { key: photoKey, data: decoded.bytes, contentType: decoded.contentType });
    }
  }

  const record = await c.env.DB.prepare(
    `SELECT * FROM attendance WHERE employee_id = ? AND date = ?`
  )
    .bind(emp.id, todayDate)
    .first<any>();

  if (type === 'in') {
    if (record?.clock_in_time) {
      return c.json({ error: `Sudah presensi masuk hari ini pada ${record.clock_in_time}.` }, 400);
    }
    const shiftStart = emp.start_time || '08:30';
    const lateMinutes = lateMinutesFor(clockTime, shiftStart);
    const derivedStatus: AttendanceStatus = lateMinutes > 0 ? 'late' : 'present';

    if (record) {
      await c.env.DB.prepare(
        `UPDATE attendance
         SET clock_in_time = ?, clock_in_photo_key = COALESCE(?, clock_in_photo_key),
             clock_in_geofence_reason = COALESCE(clock_in_geofence_reason, 'KIOSK'),
             status = ?, late_minutes = ?, source = 'fingerprint', updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
        .bind(clockTime, photoKey, derivedStatus, lateMinutes, record.id)
        .run();
    } else {
      await c.env.DB.prepare(
        `INSERT INTO attendance (
          id, tenant_id, employee_id, date, clock_in_time, clock_in_lat, clock_in_lng,
          clock_in_photo_key, clock_in_distance_meters, clock_in_status, clock_in_geofence_reason, status, late_minutes, source
        ) VALUES (?, 'default', ?, ?, ?, ?, ?, ?, 0, 'in_geofence', 'KIOSK', ?, ?, 'fingerprint')`
      )
        .bind(
          `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          emp.id,
          todayDate,
          clockTime,
          emp.branch_lat || null,
          emp.branch_lng || null,
          photoKey,
          derivedStatus,
          lateMinutes
        )
        .run();
    }

    return c.json({
      message: `${emp.full_name} berhasil Presensi Masuk (${clockTime})`,
      clockInTime: clockTime,
      lateMinutes,
      status: derivedStatus,
    });
  } else {
    if (!record || !record.clock_in_time) {
      return c.json({ error: 'Belum ada presensi masuk hari ini.' }, 400);
    }
    if (record.clock_out_time) {
      return c.json({ error: `Sudah presensi pulang pada ${record.clock_out_time}.` }, 400);
    }
    const shiftEnd = emp.end_time || '17:30';
    const outMins = timeToMinutes(clockTime);
    const earlyMinutes = Math.max(0, timeToMinutes(shiftEnd) - outMins);
    const actualWorkMinutes = Math.max(0, outMins - timeToMinutes(record.clock_in_time) - (emp.break_minutes || 60));
    const finalStatus = earlyMinutes > 0 && record.status === 'present' ? 'early_leave' : record.status;

    await c.env.DB.prepare(
      `UPDATE attendance
       SET clock_out_time = ?, clock_out_photo_key = COALESCE(?, clock_out_photo_key),
           status = ?, early_minutes = ?, actual_work_minutes = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(clockTime, photoKey, finalStatus, earlyMinutes, actualWorkMinutes, record.id)
      .run();

    return c.json({
      message: `${emp.full_name} berhasil Presensi Pulang (${clockTime})`,
      clockOutTime: clockTime,
      earlyMinutes,
      actualWorkMinutes,
    });
  }
});

// 8. Delete Attendance Record (HR/Manager)
attendanceRoutes.delete('/:id', requireRole(['owner_admin', 'manager']), async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');

  const existing = await c.env.DB.prepare(
    `SELECT a.*, e.full_name FROM attendance a LEFT JOIN employees e ON a.employee_id = e.id WHERE a.id = ?`
  )
    .bind(id)
    .first<any>();

  if (!existing) {
    return c.json({ error: 'Data presensi tidak ditemukan' }, 404);
  }

  await c.env.DB.prepare(`DELETE FROM attendance WHERE id = ?`).bind(id).run();

  try {
    await c.env.DB.prepare(
      `INSERT INTO audit_logs (id, tenant_id, user_id, action, entity_type, entity_id, old_values)
       VALUES (?, 'default', ?, 'delete', 'attendance', ?, ?)`
    )
      .bind(makeId('aud'), user.userId, id, JSON.stringify(existing))
      .run();
  } catch (err: any) {
    console.error('Attendance delete audit log failed:', err.message);
  }

  return c.json({
    message: `Data presensi untuk ${existing.full_name || 'karyawan'} tanggal ${existing.date} berhasil dihapus.`,
  });
});
