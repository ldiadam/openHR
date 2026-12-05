import React from 'react';
import { Link } from 'react-router-dom';

const LegalShell: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="min-h-screen bg-white text-slate-900 px-5 py-10">
    <main className="max-w-3xl mx-auto space-y-5 text-[15px] leading-relaxed text-slate-700">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
        <p className="text-xs text-slate-500 mt-1">
          Effective Date: December 5, 2026 · Application: openHR &amp; openHR ESS
        </p>
      </div>
      {children}
      <nav className="pt-6 border-t border-slate-200 flex flex-wrap gap-5 text-xs font-medium text-blue-600">
        <Link to="/privacy-policy" className="hover:underline">Privacy Policy</Link>
        <Link to="/terms" className="hover:underline">Terms of Service</Link>
        <Link to="/data-deletion" className="hover:underline">Data Deletion</Link>
        <Link to="/login" className="ml-auto text-slate-500 hover:underline">Back to Login</Link>
      </nav>
    </main>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => (
  <LegalShell title="openHR Privacy Policy">
    <p>
      openHR (&quot;we&quot;, &quot;our&quot;, or &quot;the Platform&quot;) provides Human Resources Information System
      (HRIS) and Employee Self-Service (ESS) software for organizations and their employees. This Privacy Policy
      describes how openHR collects, uses, stores, and protects personal data processed through our web portal and
      Android mobile application.
    </p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">1. Information We Collect</h2>
    <ul className="list-disc pl-5 space-y-1.5">
      <li>
        <strong>Account &amp; Employment Information:</strong> Name, employee ID (NIK), work and personal email, phone
        number, department, branch, job title, payroll/tax identifiers, and bank account details entered by you or your
        employer&apos;s HR administrator.
      </li>
      <li>
        <strong>Location Data (GPS):</strong> Precise foreground location collected only when you clock in, clock out, or
        log a client visit, to verify attendance geofencing and visit records. openHR does not track background location
        when you are not submitting attendance or visit actions.
      </li>
      <li>
        <strong>Camera &amp; Photos:</strong> Selfie photos captured during attendance clock-in/out (when required by
        company policy), QR code scans for server pairing or kiosk check-in, and receipt/supporting document uploads.
      </li>
      <li>
        <strong>Device &amp; Security Metadata:</strong> Device identifiers, app version, IP address, and
        mock-location/integrity checks used strictly for attendance anti-spoofing and account security.
      </li>
    </ul>
    <h2 className="text-lg font-bold text-slate-900 pt-2">2. How We Use Information</h2>
    <ul className="list-disc pl-5 space-y-1.5">
      <li>Provide attendance tracking, leave management, shift scheduling, expense claims, payslip access, and HR self-service workflows.</li>
      <li>Calculate payroll, statutory deductions (such as BPJS and income tax), and company reports authorized by your employer.</li>
      <li>Maintain audit logs, prevent fraudulent punches, and deliver transactional notifications.</li>
    </ul>
    <h2 className="text-lg font-bold text-slate-900 pt-2">3. Data Sharing &amp; Storage</h2>
    <p>
      Your employment data is accessible only to you and authorized HR, manager, and finance personnel within your
      organization&apos;s openHR workspace. We do not sell, rent, or trade personal data to third parties or advertisers.
      Data is transmitted over encrypted HTTPS/TLS connections and stored securely on cloud infrastructure.
    </p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">4. Data Retention &amp; Deletion</h2>
    <p>
      Data is retained for as long as your organization maintains an active HR workspace or as required by applicable
      labor and tax regulations. Employees or workspace administrators may request account deactivation or data deletion
      as described on our <Link to="/data-deletion" className="text-blue-600 underline">Data Deletion page</Link>.
    </p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">5. Contact Us</h2>
    <p>
      If you have questions about this Privacy Policy or your personal data, please contact your company HR
      administrator or email <a href="mailto:adam@shautomationpl.com" className="text-blue-600 underline">adam@shautomationpl.com</a>.
    </p>
  </LegalShell>
);

export const TermsPage: React.FC = () => (
  <LegalShell title="openHR Terms of Service">
    <p>
      By accessing or using the openHR web portal or mobile application, you agree to comply with these Terms of
      Service and your organization&apos;s workplace policies.
    </p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">1. Authorized Use</h2>
    <p>
      openHR is provided for legitimate HR, attendance, payroll, and employee self-service operations. You are
      responsible for keeping your login credentials secure and ensuring the accuracy of attendance, leave, and
      reimbursement submissions.
    </p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">2. Prohibited Conduct</h2>
    <ul className="list-disc pl-5 space-y-1.5">
      <li>Using mock GPS tools, falsified photos, or unauthorized devices to bypass attendance verification.</li>
      <li>Attempting to access another employee&apos;s confidential records, payslips, or administrative endpoints.</li>
    </ul>
    <h2 className="text-lg font-bold text-slate-900 pt-2">3. Service Availability</h2>
    <p>
      We strive to keep openHR available and reliable. Features enabled in your workspace depend on the modules
      configured by your organization&apos;s administrator.
    </p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">4. Contact</h2>
    <p>
      Questions regarding these Terms may be directed to your HR administrator or{' '}
      <a href="mailto:adam@shautomationpl.com" className="text-blue-600 underline">adam@shautomationpl.com</a>.
    </p>
  </LegalShell>
);

export const DataDeletionPage: React.FC = () => (
  <LegalShell title="openHR Account & Data Deletion">
    <p>openHR processes employee records on behalf of your employer (the data controller).</p>
    <h2 className="text-lg font-bold text-slate-900 pt-2">How to Request Account or Data Deletion</h2>
    <ul className="list-disc pl-5 space-y-1.5">
      <li>
        <strong>Employees:</strong> Contact your organization&apos;s HR Administrator to deactivate your ESS account and
        initiate record deletion or anonymization in accordance with company policy and statutory retention laws.
      </li>
      <li>
        <strong>Workspace Administrators:</strong> Email{' '}
        <a href="mailto:adam@shautomationpl.com" className="text-blue-600 underline">adam@shautomationpl.com</a> from your registered
        administrator email address with your organization name and deletion scope. Verified requests are processed
        within 14 business days.
      </li>
    </ul>
  </LegalShell>
);
