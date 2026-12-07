import React from 'react';
import { Link } from 'react-router-dom';

const LegalShell: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="min-h-screen bg-background text-foreground px-5 py-10">
    <main className="max-w-3xl mx-auto space-y-5 text-[15px] leading-relaxed text-muted-foreground">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{title}</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Effective Date: December 5, 2026 · Open-Source Self-Hosted Companion App
        </p>
      </div>
      {children}
      <nav className="pt-6 border-t border-border flex flex-wrap gap-5 text-xs font-medium text-primary">
        <Link to="/privacy-policy" className="hover:underline">Privacy Policy</Link>
        <Link to="/terms" className="hover:underline">Terms of Service</Link>
        <Link to="/data-deletion" className="hover:underline">Data Deletion</Link>
        <Link to="/login" className="ml-auto text-muted-foreground hover:text-foreground hover:underline">Back to Login</Link>
      </nav>
    </main>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => (
  <LegalShell title="openHR ESS Privacy Policy">
    <p>
      <strong className="text-foreground">openHR ESS</strong> is an open-source Employee Self-Service (ESS) companion mobile application for
      organizations that self-host openHR. The app developer and publisher do <strong className="text-foreground">not</strong> operate a central
      server, do <strong className="text-foreground">not</strong> collect analytics or telemetry, and do <strong className="text-foreground">not</strong> receive, store, or
      have access to any of your personal data.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">1. Direct Connection to Your Organization&apos;s Server</h2>
    <p>
      When you scan a Server QR Code inside the app, openHR ESS connects directly to the self-hosted openHR server
      operated and controlled by your employer or organization. All employee records, attendance logs, leave requests,
      claims, and payslips reside exclusively on your organization&apos;s own server—never on developer-owned servers.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">2. Permissions &amp; On-Device Data</h2>
    <ul className="list-disc pl-5 space-y-1.5">
      <li>
        <strong className="text-foreground">Location (GPS):</strong> Foreground location accessed only when you tap Clock In, Clock Out, or Client
        Visit, sent directly to your organization&apos;s server for geofence verification. No background location
        tracking is performed.
      </li>
      <li>
        <strong className="text-foreground">Camera &amp; Files:</strong> Used to scan your organization&apos;s Server QR Code, capture attendance
        verification selfies (if required by your employer), or attach receipts/certificates to HR requests.
      </li>
      <li>
        <strong className="text-foreground">Local Storage:</strong> Your configured server URL, authentication session token, and pending offline
        attendance queue are stored locally on your device until synced or signed out.
      </li>
    </ul>
    <h2 className="text-lg font-bold text-foreground pt-2">3. No Third-Party Tracking or Data Sales</h2>
    <p>
      openHR ESS contains no third-party advertising SDKs, no behavioral analytics, and does not sell, share, or
      transfer any user data to the app developer or external third parties.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">4. Data Retention &amp; Deletion</h2>
    <p>
      Because the app developer holds no user data, all data retention, export, and deletion requests are managed by
      your organization&apos;s HR or IT administrator who operates your openHR server. You can remove all locally
      stored session data at any time by signing out or uninstalling the app. See our{' '}
      <Link to="/data-deletion" className="text-primary underline">Data Deletion page</Link>.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">5. Contact</h2>
    <p>
      For questions about your employment data, contact your company&apos;s HR/IT administrator. For questions about the
      open-source mobile app itself, contact{' '}
      <a href="mailto:adam@shautomationpl.com" className="text-primary underline">adam@shautomationpl.com</a>.
    </p>
  </LegalShell>
);

export const TermsPage: React.FC = () => (
  <LegalShell title="openHR ESS Terms of Service">
    <p>
      <strong className="text-foreground">openHR ESS</strong> is an open-source companion mobile application designed to connect to self-hosted
      openHR servers operated by independent organizations.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">1. Companion Software Only</h2>
    <p>
      The app publisher provides the client software &quot;as is&quot; without hosting or managing your
      organization&apos;s HR data. Your organization&apos;s administrator is solely responsible for operating their
      server, managing user accounts, and enforcing workplace policies.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">2. Authorized Use</h2>
    <p>
      Use this app only with an openHR workspace you are authorized by your organization to access, and comply with
      your employer&apos;s attendance, leave, and security policies.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">3. Contact</h2>
    <p>
      Questions regarding the open-source mobile client may be sent to{' '}
      <a href="mailto:adam@shautomationpl.com" className="text-primary underline">adam@shautomationpl.com</a>. Account or
      workplace questions should be directed to your organization&apos;s HR administrator.
    </p>
  </LegalShell>
);

export const DataDeletionPage: React.FC = () => (
  <LegalShell title="openHR ESS Account & Data Deletion">
    <p>
      <strong className="text-foreground">openHR ESS</strong> is an open-source companion app that connects directly to your employer&apos;s
      self-hosted openHR server. The app developer does not store, collect, or have access to any user accounts or
      employee records.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">1. Deleting Local App Data</h2>
    <p>
      To immediately erase your server URL, login token, and cached data from your device, sign out inside the app,
      clear app storage in Android Settings, or uninstall the app.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">2. Deleting Server-Side Employment Records</h2>
    <p>
      Because all employment, attendance, and payroll data is hosted on your organization&apos;s own openHR server,
      please contact your company&apos;s <strong className="text-foreground">HR or IT Administrator</strong> to request account deactivation or
      record deletion on that server.
    </p>
    <h2 className="text-lg font-bold text-foreground pt-2">3. App Support Contact</h2>
    <p>
      If you have general questions about the open-source mobile application, email{' '}
      <a href="mailto:adam@shautomationpl.com" className="text-primary underline">adam@shautomationpl.com</a>.
    </p>
  </LegalShell>
);
