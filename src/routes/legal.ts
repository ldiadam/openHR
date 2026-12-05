import { Hono } from 'hono';
import { Bindings } from '../types';

export const legalRoutes = new Hono<{ Bindings: Bindings }>();

function renderLegalPage(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — openHR ESS</title>
  <style>
    body { background: #ffffff; color: #111827; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 0; padding: 32px 20px 64px; line-height: 1.65; }
    main { max-width: 760px; margin: 0 auto; }
    h1 { font-size: 28px; margin: 0 0 6px; }
    h2 { font-size: 18px; margin: 28px 0 8px; }
    p, li { font-size: 15px; color: #374151; }
    .meta { font-size: 13px; color: #6b7280; margin-bottom: 24px; }
    nav { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 13px; }
    nav a { color: #2563eb; text-decoration: none; margin-right: 16px; }
  </style>
</head>
<body>
  <main>
    ${bodyHtml}
    <nav>
      <a href="/privacy-policy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="/data-deletion">Data Deletion</a>
    </nav>
  </main>
</body>
</html>`;
}

const PRIVACY_HTML = renderLegalPage(
  'Privacy Policy',
  `<h1>openHR ESS Privacy Policy</h1>
  <p class="meta">Effective Date: December 5, 2026 &middot; Open-Source Self-Hosted Companion App</p>
  <p><strong>openHR ESS</strong> is an open-source Employee Self-Service (ESS) companion mobile application for organizations that self-host openHR. The app developer and publisher do <strong>not</strong> operate a central server, do <strong>not</strong> collect analytics or telemetry, and do <strong>not</strong> receive, store, or have access to any of your personal data.</p>
  <h2>1. Direct Connection to Your Organization's Server</h2>
  <p>When you scan a Server QR Code inside the app, openHR ESS connects directly to the self-hosted openHR server operated and controlled by your employer or organization. All employee records, attendance logs, leave requests, claims, and payslips reside exclusively on your organization's own server—never on developer-owned servers.</p>
  <h2>2. Permissions &amp; On-Device Data</h2>
  <ul>
    <li><strong>Location (GPS):</strong> Foreground location accessed only when you tap Clock In, Clock Out, or Client Visit, sent directly to your organization's server for geofence verification. No background location tracking is performed.</li>
    <li><strong>Camera &amp; Files:</strong> Used to scan your organization's Server QR Code, capture attendance verification selfies (if required by your employer), or attach receipts/certificates to HR requests.</li>
    <li><strong>Local Storage:</strong> Your configured server URL, authentication session token, and pending offline attendance queue are stored locally on your device until synced or signed out.</li>
  </ul>
  <h2>3. No Third-Party Tracking or Data Sales</h2>
  <p>openHR ESS contains no third-party advertising SDKs, no behavioral analytics, and does not sell, share, or transfer any user data to the app developer or external third parties.</p>
  <h2>4. Data Retention &amp; Deletion</h2>
  <p>Because the app developer holds no user data, all data retention, export, and deletion requests are managed by your organization's HR or IT administrator who operates your openHR server. You can remove all locally stored session data at any time by signing out or uninstalling the app. See our <a href="/data-deletion">Data Deletion page</a> for details.</p>
  <h2>5. Contact</h2>
  <p>For questions about your employment data, contact your company's HR/IT administrator. For questions about the open-source mobile app itself, contact <a href="mailto:adam@shautomationpl.com">adam@shautomationpl.com</a>.</p>`
);

const TERMS_HTML = renderLegalPage(
  'Terms of Service',
  `<h1>openHR ESS Terms of Service</h1>
  <p class="meta">Effective Date: December 5, 2026 &middot; Open-Source Self-Hosted Companion App</p>
  <p><strong>openHR ESS</strong> is an open-source companion mobile application designed to connect to self-hosted openHR servers operated by independent organizations.</p>
  <h2>1. Companion Software Only</h2>
  <p>The app publisher provides the client software "as is" without hosting or managing your organization's HR data. Your organization's administrator is solely responsible for operating their server, managing user accounts, and enforcing workplace policies.</p>
  <h2>2. Authorized Use</h2>
  <p>Use this app only with an openHR workspace you are authorized by your organization to access, and comply with your employer's attendance, leave, and security policies.</p>
  <h2>3. Contact</h2>
  <p>Questions regarding the open-source mobile client may be sent to <a href="mailto:adam@shautomationpl.com">adam@shautomationpl.com</a>. Account or workplace questions should be directed to your organization's HR administrator.</p>`
);

const DELETION_HTML = renderLegalPage(
  'Account & Data Deletion',
  `<h1>openHR ESS Account &amp; Data Deletion</h1>
  <p class="meta">Effective Date: December 5, 2026 &middot; Open-Source Self-Hosted Companion App</p>
  <p><strong>openHR ESS</strong> is an open-source companion app that connects directly to your employer's self-hosted openHR server. The app developer does not store, collect, or have access to any user accounts or employee records.</p>
  <h2>1. Deleting Local App Data</h2>
  <p>To immediately erase your server URL, login token, and cached data from your device, sign out inside the app, clear app storage in Android Settings, or uninstall the app.</p>
  <h2>2. Deleting Server-Side Employment Records</h2>
  <p>Because all employment, attendance, and payroll data is hosted on your organization's own openHR server, please contact your company's <strong>HR or IT Administrator</strong> to request account deactivation or record deletion on that server.</p>
  <h2>3. App Support Contact</h2>
  <p>If you have general questions about the open-source mobile application, email <a href="mailto:adam@shautomationpl.com">adam@shautomationpl.com</a>.</p>`
);

legalRoutes.get('/privacy', (c) => c.html(PRIVACY_HTML));
legalRoutes.get('/privacy-policy', (c) => c.html(PRIVACY_HTML));
legalRoutes.get('/terms', (c) => c.html(TERMS_HTML));
legalRoutes.get('/data-deletion', (c) => c.html(DELETION_HTML));
