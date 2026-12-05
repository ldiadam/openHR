import { Hono } from 'hono';
import { Bindings } from '../types';

export const legalRoutes = new Hono<{ Bindings: Bindings }>();

function renderLegalPage(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — openHR</title>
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
  `<h1>openHR Privacy Policy</h1>
  <p class="meta">Effective Date: December 5, 2026 &middot; Application: openHR &amp; openHR ESS</p>
  <p>openHR ("we", "our", or "the Platform") provides Human Resources Information System (HRIS) and Employee Self-Service (ESS) software for organizations and their employees. This Privacy Policy describes how openHR collects, uses, stores, and protects personal data processed through our web portal and Android mobile application.</p>

  <h2>1. Information We Collect</h2>
  <ul>
    <li><strong>Account &amp; Employment Information:</strong> Name, employee ID (NIK), work and personal email, phone number, department, branch, job title, payroll/tax identifiers, and bank account details entered by you or your employer's HR administrator.</li>
    <li><strong>Location Data (GPS):</strong> Precise foreground location collected only when you clock in, clock out, or log a client visit, to verify attendance geofencing and visit records. openHR does not track background location when you are not submitting attendance or visit actions.</li>
    <li><strong>Camera &amp; Photos:</strong> Selfie photos captured during attendance clock-in/out (when required by company policy), QR code scans for server pairing or kiosk check-in, and receipt/supporting document uploads for leave, expense claims, petty cash, or training certificates.</li>
    <li><strong>Device &amp; Security Metadata:</strong> Device identifiers, app version, IP address, and mock-location/integrity checks used strictly for attendance anti-spoofing and account security.</li>
  </ul>

  <h2>2. How We Use Information</h2>
  <ul>
    <li>Provide attendance tracking, leave management, shift scheduling, expense claims, payslip access, and HR self-service workflows.</li>
    <li>Calculate payroll, statutory deductions (such as BPJS and income tax), and company reports authorized by your employer.</li>
    <li>Maintain audit logs, prevent fraudulent punches, and deliver transactional notifications (such as leave approvals, payslip availability, and shift reminders).</li>
  </ul>

  <h2>3. Data Sharing &amp; Storage</h2>
  <p>Your employment data is accessible only to you and authorized HR, manager, and finance personnel within your organization's openHR workspace. We do not sell, rent, or trade personal data to third parties or advertisers. Data is transmitted over encrypted HTTPS/TLS connections and stored securely on cloud infrastructure.</p>

  <h2>4. Data Retention &amp; Deletion</h2>
  <p>Data is retained for as long as your organization maintains an active HR workspace or as required by applicable labor and tax regulations. Employees or workspace administrators may request account deactivation or data deletion as described on our <a href="/data-deletion">Data Deletion page</a>.</p>

  <h2>5. Contact Us</h2>
  <p>If you have questions about this Privacy Policy or your personal data, please contact your company HR administrator or email <a href="mailto:adam@shautomationpl.com">adam@shautomationpl.com</a>.</p>`
);

const TERMS_HTML = renderLegalPage(
  'Terms of Service',
  `<h1>openHR Terms of Service</h1>
  <p class="meta">Effective Date: December 5, 2026 &middot; Application: openHR &amp; openHR ESS</p>
  <p>By accessing or using the openHR web portal or mobile application, you agree to comply with these Terms of Service and your organization's workplace policies.</p>

  <h2>1. Authorized Use</h2>
  <p>openHR is provided for legitimate HR, attendance, payroll, and employee self-service operations. You are responsible for keeping your login credentials secure and ensuring the accuracy of attendance, leave, and reimbursement submissions.</p>

  <h2>2. Prohibited Conduct</h2>
  <ul>
    <li>Using mock GPS tools, falsified photos, or unauthorized devices to bypass attendance verification.</li>
    <li>Attempting to access another employee's confidential records, payslips, or administrative endpoints.</li>
  </ul>

  <h2>3. Service Availability</h2>
  <p>We strive to keep openHR available and reliable. Features enabled in your workspace depend on the modules configured by your organization's administrator.</p>

  <h2>4. Contact</h2>
  <p>Questions regarding these Terms may be directed to your HR administrator or <a href="mailto:adam@shautomationpl.com">adam@shautomationpl.com</a>.</p>`
);

const DELETION_HTML = renderLegalPage(
  'Account & Data Deletion',
  `<h1>openHR Account &amp; Data Deletion</h1>
  <p class="meta">Effective Date: December 5, 2026 &middot; Application: openHR &amp; openHR ESS</p>
  <p>openHR processes employee records on behalf of your employer (the data controller).</p>

  <h2>How to Request Account or Data Deletion</h2>
  <ul>
    <li><strong>Employees:</strong> Contact your organization's HR Administrator to deactivate your ESS account and initiate record deletion or anonymization in accordance with company policy and statutory payroll/tax retention laws.</li>
    <li><strong>Workspace Administrators:</strong> Email <a href="mailto:adam@shautomationpl.com">adam@shautomationpl.com</a> from your registered administrator email address with your organization name and deletion scope. Verified requests are processed within 14 business days.</li>
  </ul>`
);

legalRoutes.get('/privacy', (c) => c.html(PRIVACY_HTML));
legalRoutes.get('/privacy-policy', (c) => c.html(PRIVACY_HTML));
legalRoutes.get('/terms', (c) => c.html(TERMS_HTML));
legalRoutes.get('/data-deletion', (c) => c.html(DELETION_HTML));
