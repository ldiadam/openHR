import React, { useState, useEffect } from 'react';
import {
  Settings,
  Building,
  MapPin,
  DollarSign,
  ShieldAlert,
  Save,
  CheckCircle2,
  AlertCircle,
  Mail,
  FileText,
  Clock,
  Camera,
  Plus,
  Trash2,
  Edit2,
  Navigation,
  Upload,
  Image as ImageIcon,
  Layers,
  Download,
  Smartphone,
  Webhook,
} from 'lucide-react';
import { apiFetch, downloadFile, invalidateApiMeta } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { FormTemplatesManager } from '../components/FormTemplatesManager';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import {
  DEFAULT_PRIMARY_COLOR,
  generateThemePalette,
  normalizeHexColor,
  PRESET_THEME_COLORS,
} from '../utils/themePalette';
import {
  DEFAULT_MODULES_CONFIG,
  MODULE_DEFINITIONS,
  ModulesConfig,
  TASK_REFERENCE_PRESETS,
  TaskReferencePreset,
  parseModulesConfig,
} from '../../../shared/modules';

export const HRSettings: React.FC = () => {
  const { t, tr, formatCurrency, formatDate } = useLanguage();
  const { refreshCompany, updateCompanyLocal } = useCompany();
  const [activeTab, setActiveTab] = useState<'payroll' | 'attendance' | 'branches' | 'company' | 'modules' | 'templates' | 'audit' | 'departments' | 'notifications'>('payroll');
  const [modulesConfig, setModulesConfig] = useState<ModulesConfig>({ ...DEFAULT_MODULES_CONFIG });
  const [required2faRoles, setRequired2faRoles] = useState<string[]>([]);
  const [docusealConfigured, setDocusealConfigured] = useState(false);
  const [purelymailConfigured, setPurelymailConfigured] = useState(false);
  const [savingModules, setSavingModules] = useState(false);
  const [payrollSettings, setPayrollSettings] = useState<any>(null);
  const [attendancePolicy, setAttendancePolicy] = useState<{ require_selfie: boolean; require_location: boolean }>({
    require_selfie: false,
    require_location: true,
  });
  const [securityPolicy, setSecurityPolicy] = useState<{
    anti_fake_gps_mode: 'off' | 'warn_and_log' | 'block';
    block_rooted_devices: boolean;
    enforce_device_binding: boolean;
    max_travel_speed_kmh: number;
    require_office_ip: boolean;
  }>({
    anti_fake_gps_mode: 'block',
    block_rooted_devices: false,
    enforce_device_binding: false,
    max_travel_speed_kmh: 250,
    require_office_ip: false,
  });
  const [securityEvents, setSecurityEvents] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [company, setCompany] = useState<any>(null);
  const [appVersion, setAppVersion] = useState({
    version_code: 3,
    version_name: '1.2.0',
    apk_url: '',
    release_notes: '',
  });
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [whDeliveries, setWhDeliveries] = useState<Record<string, any[]>>({});
  const [newWh, setNewWh] = useState({ name: '', target_url: '', events: '*' });
  const [taxEntities, setTaxEntities] = useState<any[]>([]);
  const [newTax, setNewTax] = useState({ name: '', npwp: '', address: '' });
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [newBank, setNewBank] = useState({ bank_name: '', account_number: '', account_holder: '' });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [deptForm, setDeptForm] = useState({ id: '', name: '', code: '' });
  const [deptBusy, setDeptBusy] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingCompany, setSavingCompany] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [testingPurelymailApi, setTestingPurelymailApi] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ status: string; message: string } | null>(null);
  const [apiTestResult, setApiTestResult] = useState<{ status: string; message: string } | null>(null);
  const [smtpTestRecipient, setSmtpTestRecipient] = useState('');
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit branch modal state
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [deletingBranchId, setDeletingBranchId] = useState<string | null>(null);
  const [gettingGps, setGettingGps] = useState(false);

  const [newBranch, setNewBranch] = useState({
    name: '',
    address: '',
    latitude: -6.2088,
    longitude: 106.8456,
    radius_meters: 100,
    umk_amount: 5067381,
    timezone: 'Asia/Jakarta',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, bRes, cRes, aRes, attRes, dRes, mRes, secRes, secEvRes, avRes, whRes, txRes, bkRes, tfaRes] = await Promise.all([
        apiFetch('/settings/payroll'),
        apiFetch('/settings/branches'),
        apiFetch('/settings/company'),
        apiFetch('/settings/audit-logs'),
        apiFetch('/settings/attendance').catch(() => ({ require_selfie: false, require_location: true })),
        apiFetch('/settings/departments').catch(() => ({ departments: [] })),
        apiFetch('/settings/modules').catch(() => ({ modules: DEFAULT_MODULES_CONFIG })),
        apiFetch('/settings/security').catch(() => ({ policy: null })),
        apiFetch('/settings/security/events').catch(() => ({ events: [] })),
        apiFetch('/settings/app-version').catch(() => null),
        apiFetch('/settings/webhooks').catch(() => ({ webhooks: [] })),
        apiFetch('/settings/tax-entities').catch(() => ({ taxEntities: [] })),
        apiFetch('/settings/bank-accounts').catch(() => ({ bankAccounts: [] })),
        apiFetch('/settings/2fa-policy').catch(() => ({ requiredRoles: [] })),
      ]);
      setPayrollSettings(pRes.settings || {});
      setBranches(bRes.branches || []);
      setCompany(cRes.company || {});
      setAuditLogs(aRes.logs || []);
      setAttendancePolicy(attRes);
      if (secRes?.policy) setSecurityPolicy(secRes.policy);
      setSecurityEvents(secEvRes?.events || []);
      if (avRes) {
        setAppVersion({
          version_code: Number(avRes.version_code || 1),
          version_name: avRes.version_name || '1.0.0',
          apk_url: avRes.apk_url || '',
          release_notes: avRes.release_notes || '',
        });
      }
      setWebhooks(whRes?.webhooks || []);
      setTaxEntities(txRes?.taxEntities || []);
      setBankAccounts(bkRes?.bankAccounts || []);
      setDepartments(dRes.departments || []);
      setModulesConfig(parseModulesConfig(mRes.modules));
      setRequired2faRoles(Array.isArray(tfaRes?.requiredRoles) ? tfaRes.requiredRoles : []);
      setDocusealConfigured(Boolean(mRes.integrations?.docusealConfigured));
      setPurelymailConfigured(Boolean(mRes.integrations?.purelymailConfigured));
    } catch (err: any) {
      console.warn('Settings load err:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const refreshBranches = async () => {
    invalidateApiMeta('/settings/branches');
    const bRes = await apiFetch('/settings/branches');
    setBranches(bRes.branches || []);
  };

  const refreshWebhooks = async () => {
    const whRes = await apiFetch('/settings/webhooks').catch(() => ({ webhooks: [] }));
    setWebhooks(whRes?.webhooks || []);
  };

  const refreshTaxEntities = async () => {
    const txRes = await apiFetch('/settings/tax-entities').catch(() => ({ taxEntities: [] }));
    setTaxEntities(txRes?.taxEntities || []);
  };

  const refreshBankAccounts = async () => {
    const bkRes = await apiFetch('/settings/bank-accounts').catch(() => ({ bankAccounts: [] }));
    setBankAccounts(bkRes?.bankAccounts || []);
  };

  const refreshSecurityEvents = async () => {
    const secEvRes = await apiFetch('/settings/security/events').catch(() => ({ events: [] }));
    setSecurityEvents(secEvRes?.events || []);
  };

  const handleSavePayrollSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch('/settings/payroll', {
        method: 'PUT',
        body: JSON.stringify(payrollSettings),
      });
      setMsg({ type: 'success', text: res.message });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleSaveAppVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch('/settings/app-version', {
        method: 'PUT',
        body: JSON.stringify(appVersion),
      });
      setMsg({ type: 'success', text: res.message });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleAddWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const events = newWh.events.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await apiFetch('/settings/webhooks', {
        method: 'POST',
        body: JSON.stringify({ name: newWh.name, target_url: newWh.target_url, events }),
      });
      setNewWh({ name: '', target_url: '', events: '*' });
      setMsg({ type: 'success', text: `${res.message} Secret: ${res.secret_key}` });
      await refreshWebhooks();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleTestWebhook = async (id: string) => {
    try {
      const res = await apiFetch(`/settings/webhooks/${id}/test`, { method: 'POST' });
      const d = await apiFetch(`/settings/webhooks/${id}/deliveries`);
      setWhDeliveries((prev) => ({ ...prev, [id]: d.deliveries || [] }));
      setMsg({
        type: res.result?.success ? 'success' : 'error',
        text: `Test delivery HTTP ${res.result?.status ?? 'ERR'}: ${res.result?.body || (res.result?.success ? 'OK' : 'Failed')}`,
      });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    await apiFetch(`/settings/webhooks/${id}`, { method: 'DELETE' });
    setWebhooks((prev) => prev.filter((w) => w.id !== id));
  };

  const handleAddTaxEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/settings/tax-entities', { method: 'POST', body: JSON.stringify(newTax) });
    setNewTax({ name: '', npwp: '', address: '' });
    await refreshTaxEntities();
  };

  const handleAddBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/settings/bank-accounts', { method: 'POST', body: JSON.stringify(newBank) });
    setNewBank({ bank_name: '', account_number: '', account_holder: '' });
    await refreshBankAccounts();
  };

  const handleSaveModules = async () => {
    setSavingModules(true);
    setMsg(null);
    try {
      const res = await apiFetch('/settings/modules', {
        method: 'PUT',
        body: JSON.stringify({ modules: modulesConfig }),
      });
      setModulesConfig(parseModulesConfig(res.modules));
      updateCompanyLocal({ modules: res.modules, modules_json: JSON.stringify(res.modules) });
      await refreshCompany();
      setMsg({ type: 'success', text: res.message || tr('Konfigurasi modul disimpan.', 'Module settings saved.') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSavingModules(false);
    }
  };

  const handleSaveDepartment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!deptForm.name.trim()) return;
    setDeptBusy(true);
    setMsg(null);
    try {
      if (deptForm.id) {
        await apiFetch(`/settings/departments/${deptForm.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: deptForm.name.trim(), code: deptForm.code.trim() || null }),
        });
      } else {
        await apiFetch('/settings/departments', {
          method: 'POST',
          body: JSON.stringify({ name: deptForm.name.trim(), code: deptForm.code.trim() || null }),
        });
      }
      setDeptForm({ id: '', name: '', code: '' });
      const res = await apiFetch('/settings/departments');
      setDepartments(res.departments || []);
      setMsg({ type: 'success', text: tr('Departemen berhasil disimpan', 'Department saved successfully') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menyimpan departemen', 'Failed to save department') });
    } finally {
      setDeptBusy(false);
    }
  };

  const handleDeleteDepartment = async (dept: any) => {
    if (!window.confirm(tr(`Hapus departemen "${dept.name}"?`, `Delete department "${dept.name}"?`))) return;
    setDeptBusy(true);
    try {
      await apiFetch(`/settings/departments/${dept.id}`, { method: 'DELETE' });
      const res = await apiFetch('/settings/departments');
      setDepartments(res.departments || []);
      setMsg({ type: 'success', text: tr('Departemen berhasil dihapus', 'Department deleted') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghapus departemen', 'Failed to delete department') });
    } finally {
      setDeptBusy(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'notifications') return;
    apiFetch('/settings/notifications')
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => setNotifications([]));
  }, [activeTab]);

  const handleSaveAttendancePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const [res] = await Promise.all([
        apiFetch('/settings/attendance', {
          method: 'PUT',
          body: JSON.stringify(attendancePolicy),
        }),
        apiFetch('/settings/security', {
          method: 'PUT',
          body: JSON.stringify(securityPolicy),
        }),
      ]);
      setMsg({ type: 'success', text: res.message });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    setMsg(null);
    try {
      const res = await apiFetch('/settings/company', {
        method: 'PUT',
        body: JSON.stringify(company),
      });
      updateCompanyLocal(company);
      await refreshCompany();
      setMsg({ type: 'success', text: res.message || tr('Profil perusahaan & branding berhasil disimpan!', 'Company profile & branding saved successfully!') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menyimpan profil perusahaan', 'Failed to save company profile') });
    } finally {
      setSavingCompany(false);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<any>('/settings/company/logo', {
        method: 'POST',
        body: formData,
      });
      const updated = { ...company, logo_url: res.logo_url };
      setCompany(updated);
      updateCompanyLocal({ logo_url: res.logo_url });
      await refreshCompany();
      setMsg({ type: 'success', text: res.message || tr('Logo perusahaan berhasil diunggah.', 'Company logo uploaded successfully.') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal mengunggah logo.', 'Failed to upload logo.') });
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setUploadingLogo(true);
    setMsg(null);
    try {
      const res = await apiFetch<any>('/settings/company/logo', { method: 'DELETE' });
      const updated = { ...company, logo_url: null };
      setCompany(updated);
      updateCompanyLocal({ logo_url: undefined });
      await refreshCompany();
      setMsg({ type: 'success', text: res.message || tr('Logo perusahaan berhasil dihapus.', 'Company logo removed successfully.') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghapus logo.', 'Failed to remove logo.') });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleTestSmtp = async () => {
    setTestingSmtp(true);
    setSmtpTestResult(null);
    try {
      const res = await apiFetch<any>('/settings/test-smtp', {
        method: 'POST',
        body: JSON.stringify({
          smtp_host: company.smtp_host,
          smtp_port: company.smtp_port,
          smtp_user: company.smtp_user,
          purelymail_from_address: company.purelymail_from_address,
          purelymail_smtp_pass: company.purelymail_smtp_pass,
          test_recipient: smtpTestRecipient.trim() || undefined,
        }),
      });
      setSmtpTestResult(res);
    } catch (err: any) {
      setSmtpTestResult({
        status: 'error',
        message: err.message || tr('Gagal menghubungi server', 'Failed to contact the server'),
      });
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleTestPurelymailApi = async () => {
    setTestingPurelymailApi(true);
    setApiTestResult(null);
    try {
      const res = await apiFetch<any>('/settings/test-purelymail-api', {
        method: 'POST',
        body: JSON.stringify({
          purelymail_api_token: company.purelymail_api_token,
          purelymail_domain: company.purelymail_domain,
        }),
      });
      setApiTestResult(res);
    } catch (err: any) {
      setApiTestResult({
        status: 'error',
        message: err.message || tr('Gagal menghubungi server', 'Failed to contact the server'),
      });
    } finally {
      setTestingPurelymailApi(false);
    }
  };

  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch) return;
    try {
      const res = await apiFetch(`/settings/branches/${selectedBranch.id}`, {
        method: 'PUT',
        body: JSON.stringify(selectedBranch),
      });
      setMsg({ type: 'success', text: res.message });
      setSelectedBranch(null);
      await refreshBranches();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBranch(true);
    setMsg(null);
    try {
      const res = await apiFetch('/settings/branches', {
        method: 'POST',
        body: JSON.stringify(newBranch),
      });
      setMsg({ type: 'success', text: res.message || tr('Cabang baru berhasil ditambahkan', 'New branch added successfully') });
      setShowAddBranchModal(false);
      setNewBranch({
        name: '',
        address: '',
        latitude: -6.2088,
        longitude: 106.8456,
        radius_meters: 100,
        umk_amount: 5067381,
        timezone: 'Asia/Jakarta',
      });
      await refreshBranches();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menambahkan cabang baru', 'Failed to add new branch') });
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleDeleteBranch = async (branchId: string, branchName: string) => {
    if (!window.confirm(tr(`Apakah Anda yakin ingin menghapus cabang "${branchName}"?`, `Are you sure you want to delete the branch "${branchName}"?`))) {
      return;
    }
    setDeletingBranchId(branchId);
    setMsg(null);
    try {
      const res = await apiFetch(`/settings/branches/${branchId}`, {
        method: 'DELETE',
      });
      setMsg({ type: 'success', text: res.message || tr(`Cabang "${branchName}" berhasil dihapus`, `Branch "${branchName}" deleted successfully`) });
      invalidateApiMeta('/settings/branches');
      setBranches((prev) => prev.filter((b) => b.id !== branchId));
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghapus cabang', 'Failed to delete branch') });
    } finally {
      setDeletingBranchId(null);
    }
  };

  const handleGetGps = (target: 'new' | 'edit') => {
    if (!navigator.geolocation) {
      alert(tr('Geolokasi tidak didukung oleh peramban Anda.', 'Geolocation is not supported by your browser.'));
      return;
    }
    setGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        if (target === 'new') {
          setNewBranch((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        } else if (selectedBranch) {
          setSelectedBranch((prev: any) => ({ ...prev, latitude: lat, longitude: lng }));
        }
        setGettingGps(false);
      },
      (err) => {
        alert(tr(`Gagal mengambil koordinat GPS: ${err.message}`, `Failed to get GPS coordinates: ${err.message}`));
        setGettingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const settingsNavGroups: Array<{
    groupLabel: string;
    items: Array<{
      id: typeof activeTab;
      label: string;
      hint: string;
      icon: React.FC<{ size?: number; className?: string }>;
    }>;
  }> = [
    {
      groupLabel: tr('Organisasi', 'Organization'),
      items: [
        {
          id: 'company',
          label: t.settings.tabCompany,
          hint: tr('Logo, identitas & SMTP', 'Logo, branding & SMTP'),
          icon: Building,
        },
        {
          id: 'branches',
          label: t.settings.tabBranches,
          hint: tr('Lokasi GPS & UMK', 'GPS geofence & UMK'),
          icon: MapPin,
        },
        {
          id: 'departments',
          label: tr('Departemen', 'Departments'),
          hint: tr('Divisi & kode unit', 'Teams & unit codes'),
          icon: Building,
        },
      ],
    },
    {
      groupLabel: tr('Kebijakan & Kepatuhan', 'Policies & Compliance'),
      items: [
        {
          id: 'payroll',
          label: t.settings.tabPayroll,
          hint: tr('BPJS, PPh 21 TER & lembur', 'BPJS, PPh 21 TER & OT'),
          icon: DollarSign,
        },
        {
          id: 'attendance',
          label: t.settings.tabAttendance,
          hint: tr('Selfie & validasi lokasi', 'Selfie & GPS policy'),
          icon: Clock,
        },
      ],
    },
    {
      groupLabel: tr('Platform & Tata Kelola', 'Platform & Governance'),
      items: [
        {
          id: 'modules',
          label: tr('Modul & Fitur', 'Modules & Features'),
          hint: tr('Fitur aktif & label dasar', 'Feature toggles & defaults'),
          icon: Layers,
        },
        {
          id: 'templates',
          label: tr('Template Formulir', 'Form Templates'),
          hint: tr('Format Claim Excel & Form Cuti', 'Claim Excel & Leave PDF'),
          icon: FileText,
        },
        {
          id: 'notifications',
          label: tr('Notifikasi', 'Notifications'),
          hint: tr('Riwayat pengiriman email', 'Email delivery history'),
          icon: Mail,
        },
        {
          id: 'audit',
          label: t.settings.tabAudit,
          hint: tr('Log aktivitas & keamanan', 'Security & change log'),
          icon: ShieldAlert,
        },
      ],
    },
  ];

  const activeNavMeta =
    settingsNavGroups.flatMap((g) => g.items).find((i) => i.id === activeTab) ||
    settingsNavGroups[0].items[0];

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white shadow-2xs">
              <Settings size={18} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-950">{t.settings.title}</h1>
              <p className="text-xs text-zinc-500">{t.settings.subtitle}</p>
            </div>
          </div>
          <Badge variant="outline" className="gap-2 px-3 py-1.5 text-xs font-semibold">
            <activeNavMeta.icon size={14} className="text-zinc-700" />
            <span>{activeNavMeta.label}</span>
          </Badge>
        </CardContent>
      </Card>

      {msg && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 shadow-2xs ${
            msg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span className="flex-1 font-medium">{msg.text}</span>
          <button onClick={() => setMsg(null)}>✕</button>
        </div>
      )}

      {/* Mobile horizontal pill nav */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {settingsNavGroups.flatMap((g) => g.items).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon size={14} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[264px_1fr]">
        {/* Desktop Grouped Sidebar */}
        <Card className="hidden p-3 lg:sticky lg:top-20 lg:block">
          <div className="space-y-4">
            {settingsNavGroups.map((group) => (
              <div key={group.groupLabel} className="space-y-1">
                <div className="px-3 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group.groupLabel}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex w-full items-start gap-2.5 rounded-2xl px-3 py-2.5 text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        size={15}
                        className={`mt-0.5 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{item.label}</div>
                        <div
                          className={`truncate text-[10px] ${
                            active ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {item.hint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </Card>

        <div className="min-w-0 space-y-6">

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          {[0, 1].map((block) => (
            <div
              key={block}
              className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="h-4 w-56 max-w-[70%] animate-pulse rounded bg-slate-200" />
                <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {[0, 1, 2, 3, 4, 5].map((field) => (
                  <div key={field} className="space-y-1.5">
                    <div className="h-2.5 w-28 animate-pulse rounded bg-slate-200" />
                    <div className="h-9 w-full animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                <div className="h-9 w-40 animate-pulse rounded-xl bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: PAYROLL RULES */}
      {!loading && activeTab === 'payroll' && payrollSettings && (
        <form onSubmit={handleSavePayrollSettings} className="space-y-5">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-sm text-slate-900">{tr('Tarif & Batas Upah BPJS Indonesia', 'BPJS Indonesia Wage Rates & Caps')}</h3>
                <p className="text-xs text-slate-400">
                  {tr('Dapat disesuaikan sewaktu-waktu sesuai ketentuan peraturan pemerintah terbaru tanpa mengubah kode', 'Adjustable at any time to match the latest government regulations without changing code')}
                </p>
              </div>
              <span className="text-xs bg-slate-100 text-slate-700 font-mono px-2 py-1 rounded">
                {tr('Efektif: ', 'Effective: ')}{payrollSettings.effective_date}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS Kesehatan - Perusahaan (%)', 'BPJS Kesehatan - Employer (%)')}</label>
                <input
                  type="number"
                  step="0.001"
                  value={payrollSettings.bpjs_kesehatan_employer_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_kesehatan_employer_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 4.0%', 'Standard: 4.0%')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS Kesehatan - Pegawai (%)', 'BPJS Kesehatan - Employee (%)')}</label>
                <input
                  type="number"
                  step="0.001"
                  value={payrollSettings.bpjs_kesehatan_employee_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_kesehatan_employee_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 1.0%', 'Standard: 1.0%')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('Batas Maksimal Upah BPJS Kes (Rp)', 'BPJS Kesehatan Max Wage Cap (Rp)')}</label>
                <input
                  type="number"
                  value={payrollSettings.bpjs_kesehatan_wage_cap}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_kesehatan_wage_cap: parseFloat(e.target.value),
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: Rp 12.000.000', 'Standard: Rp 12.000.000')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS TK JHT - Perusahaan (%)', 'BPJS TK JHT - Employer (%)')}</label>
                <input
                  type="number"
                  step="0.001"
                  value={payrollSettings.bpjs_tk_jht_employer_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_tk_jht_employer_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 3.7%', 'Standard: 3.7%')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS TK JHT - Pegawai (%)', 'BPJS TK JHT - Employee (%)')}</label>
                <input
                  type="number"
                  step="0.001"
                  value={payrollSettings.bpjs_tk_jht_employee_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_tk_jht_employee_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 2.0%', 'Standard: 2.0%')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS TK JP (Pensiun) - Pegawai (%)', 'BPJS TK JP (Pension) - Employee (%)')}</label>
                <input
                  type="number"
                  step="0.001"
                  value={payrollSettings.bpjs_tk_jp_employee_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_tk_jp_employee_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 1.0%', 'Standard: 1.0%')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('Batas Maksimal Upah JP (Rp)', 'JP Max Wage Cap (Rp)')}</label>
                <input
                  type="number"
                  value={payrollSettings.bpjs_tk_jp_wage_cap}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_tk_jp_wage_cap: parseFloat(e.target.value),
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Batas 2026: Rp 10.042.300', '2026 Cap: Rp 10.042.300')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS TK JKK - Perusahaan (%)', 'BPJS TK JKK - Employer (%)')}</label>
                <input
                  type="number"
                  step="0.0001"
                  value={payrollSettings.bpjs_tk_jkk_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_tk_jkk_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar Kelompok 1: 0.24%', 'Standard Group 1: 0.24%')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('BPJS TK JKM - Perusahaan (%)', 'BPJS TK JKM - Employer (%)')}</label>
                <input
                  type="number"
                  step="0.001"
                  value={payrollSettings.bpjs_tk_jkm_rate * 100}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      bpjs_tk_jkm_rate: parseFloat(e.target.value) / 100,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 0.30%', 'Standard: 0.30%')}</span>
              </div>
            </div>
          </div>

          {/* Overtime & Deduction Rules */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
              {tr('Perhitungan Lembur (UU Ketenagakerjaan / PP 35/2021) & Pemotong Keterlambatan', 'Overtime Calculation (Labor Law / PP 35/2021) & Late Deduction')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('Pembagi Upah Lembur (Divider)', 'Overtime Wage Divider')}</label>
                <input
                  type="number"
                  value={payrollSettings.overtime_divider}
                  onChange={(e) =>
                    setPayrollSettings({ ...payrollSettings, overtime_divider: parseFloat(e.target.value) })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 173 (Upah Sejam = Gaji / 173)', 'Standard: 173 (Hourly Wage = Salary / 173)')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('Lembur Jam Pertama (Hari Kerja)', 'Overtime First Hour (Workday)')}</label>
                <input
                  type="number"
                  step="0.1"
                  value={payrollSettings.overtime_weekday_first_hour_mult}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      overtime_weekday_first_hour_mult: parseFloat(e.target.value),
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 1.5x upah sejam', 'Standard: 1.5x hourly wage')}</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">{tr('Lembur Jam Berikutnya (Hari Kerja)', 'Overtime Subsequent Hours (Workday)')}</label>
                <input
                  type="number"
                  step="0.1"
                  value={payrollSettings.overtime_weekday_next_hour_mult}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      overtime_weekday_next_hour_mult: parseFloat(e.target.value),
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                />
                <span className="text-[10px] text-slate-400">{tr('Standar: 2.0x upah sejam', 'Standard: 2.0x hourly wage')}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="lateDed"
                  checked={payrollSettings.late_deduction_enabled === 1}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      late_deduction_enabled: e.target.checked ? 1 : 0,
                    })
                  }
                  className="rounded text-blue-600"
                />
                <label htmlFor="lateDed" className="text-slate-800 font-semibold">
                  {tr('Aktifkan Pemotongan Gaji untuk Keterlambatan', 'Enable Salary Deduction for Lateness')}
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="cbDeduct"
                  checked={payrollSettings.cuti_bersama_deducts_annual === 1}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      cuti_bersama_deducts_annual: e.target.checked ? 1 : 0,
                    })
                  }
                  className="rounded text-blue-600"
                />
                <label htmlFor="cbDeduct" className="text-slate-800 font-semibold">
                  {tr('Cuti Bersama Pemerintah Memotong Saldo Cuti Tahunan', 'Government Collective Leave Deducts Annual Leave Balance')}
                </label>
              </div>
            </div>
          </div>

          {/* THR Progressif & Tunjangan Cuti */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
              {tr('THR Progressif & Tunjangan Cuti Tahunan', 'Progressive THR & Annual Leave Allowance')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {tr('Tier THR Progressif (JSON: min_years, multiplier)', 'Progressive THR Tiers (JSON array)')}
                </label>
                <textarea
                  rows={3}
                  value={payrollSettings.thr_progressive_tiers_json || ''}
                  onChange={(e) =>
                    setPayrollSettings({ ...payrollSettings, thr_progressive_tiers_json: e.target.value })
                  }
                  placeholder='[{"min_years": 3, "multiplier": 1.25}, {"min_years": 5, "multiplier": 1.5}]'
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-[11px]"
                />
              </div>
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-slate-800 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(payrollSettings.leave_allowance_enabled)}
                    onChange={(e) =>
                      setPayrollSettings({ ...payrollSettings, leave_allowance_enabled: e.target.checked ? 1 : 0 })
                    }
                    className="rounded text-blue-600"
                  />
                  {tr('Aktifkan Tunjangan Cuti Tahunan (Uang Cuti)', 'Enable Annual Leave Allowance')}
                </label>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {tr('Pengali Uang Cuti (x Gaji Pokok)', 'Leave Allowance Multiplier (x Base Salary)')}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={payrollSettings.leave_allowance_multiplier ?? 0.5}
                    onChange={(e) =>
                      setPayrollSettings({ ...payrollSettings, leave_allowance_multiplier: parseFloat(e.target.value) })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition"
            >
              <Save size={16} />
              <span>{tr('Simpan Konfigurasi Payroll', 'Save Payroll Configuration')}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: BRANCHES & GEOFENCE (FULL CRUD) */}
      {!loading && activeTab === 'branches' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">{tr('Kelola Kantor Cabang & Geofence', 'Manage Branch Offices & Geofence')}</h3>
              <p className="text-xs text-slate-400">
                {tr('Atur titik koordinat GPS presensi, radius validasi geofence, dan standar UMK/UMP per cabang.', 'Set attendance GPS coordinates, geofence validation radius, and UMK/UMP standards per branch.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddBranchModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
            >
              <Plus size={15} />
              <span>{tr('Tambah Cabang Baru', 'Add New Branch')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {branches.map((b) => (
              <div key={b.id} className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin size={18} className="text-blue-600 shrink-0" />
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-sm">{b.name}</h3>
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono font-semibold">
                        {b.timezone || 'Asia/Jakarta'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setSelectedBranch({ ...b })}
                      className="px-2.5 py-1 text-xs text-blue-600 font-bold hover:bg-blue-50 rounded-lg transition flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 size={13} />
                      <span>{tr('Ubah', 'Edit')}</span>
                    </button>
                    <button
                      onClick={() => handleDeleteBranch(b.id, b.name)}
                      disabled={deletingBranchId === b.id}
                      className="px-2 py-1 text-xs text-rose-600 font-bold hover:bg-rose-50 rounded-lg transition flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 size={13} />
                      <span>{deletingBranchId === b.id ? '...' : tr('Hapus', 'Delete')}</span>
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-500">{b.address || tr('Alamat Cabang belum diatur', 'Branch address is not set')}</p>

                <div className="bg-slate-50 p-3 rounded-2xl grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">{tr('Koordinat GPS', 'GPS Coordinates')}</span>
                    <span className="font-mono font-bold text-slate-800 text-[11px] block truncate">
                      {Number(b.radius_meters) === 0
                        ? tr('Online / Remote', 'Online / Remote')
                        : `${typeof b.latitude === 'number' ? b.latitude.toFixed(4) : b.latitude}, ${typeof b.longitude === 'number' ? b.longitude.toFixed(4) : b.longitude}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">{tr('Radius Geofence', 'Geofence Radius')}</span>
                    <span className="font-bold text-slate-800">
                      {Number(b.radius_meters) === 0 ? tr('Online Workforce (WFA)', 'Online Workforce (WFA)') : `${b.radius_meters} Meter`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">{tr('UMK Wilayah', 'Regional UMK')}</span>
                    <span className="font-bold text-slate-800">{formatCurrency(b.umk_amount)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* CREATE BRANCH MODAL */}
          {showAddBranchModal && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={(event) => {
                if (event.target === event.currentTarget) setShowAddBranchModal(false);
              }}
            >
              <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-base text-slate-900">{tr('Tambah Cabang Baru', 'Add New Branch')}</h3>
                  <button
                    onClick={() => setShowAddBranchModal(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleCreateBranch} className="space-y-3 text-xs max-h-[75vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setNewBranch((prev) => ({
                          ...prev,
                          radius_meters: prev.radius_meters === 0 ? 100 : prev.radius_meters,
                        }))
                      }
                      className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                        newBranch.radius_meters > 0 ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      {tr('Kantor Fisik (GPS)', 'Physical Office (GPS)')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setNewBranch((prev) => ({
                          ...prev,
                          name: prev.name.trim() ? prev.name : 'Online Workforce',
                          address: prev.address.trim() ? prev.address : 'Remote / Work From Anywhere',
                          radius_meters: 0,
                        }))
                      }
                      className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                        newBranch.radius_meters === 0 ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      {tr('Online Workforce', 'Online Workforce')}
                    </button>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Nama Cabang *', 'Branch Name *')}</label>
                    <input
                      type="text"
                      required
                      placeholder={tr('Contoh: Kantor Cabang Bandung atau Online Workforce', 'Example: Bandung Office or Online Workforce')}
                      value={newBranch.name}
                      onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Alamat / Keterangan', 'Address / Notes')}</label>
                    <input
                      type="text"
                      placeholder={tr('Contoh: Jl. Dago Atas No. 88 atau Remote (WFA)', 'Example: Office address or Remote (WFA)')}
                      value={newBranch.address}
                      onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>

                  {newBranch.radius_meters === 0 ? (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-[11px] text-blue-900">
                      {tr(
                        'Mode Online Workforce: Karyawan di cabang ini dapat presensi dari mana saja (WFA) tanpa batasan radius geofence kantor.',
                        'Online Workforce mode: Employees assigned to this branch can clock in/out from anywhere (WFA) without office geofence restrictions.'
                      )}
                    </div>
                  ) : (
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-[11px]">{tr('Koordinat Titik Presensi', 'Attendance Point Coordinates')}</span>
                      <button
                        type="button"
                        onClick={() => handleGetGps('new')}
                        disabled={gettingGps}
                        className="flex items-center gap-1 text-[11px] text-blue-600 font-bold hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <Navigation size={12} />
                        <span>{gettingGps ? tr('Mendeteksi...', 'Detecting...') : tr('Ambil Lokasi Saat Ini (GPS)', 'Get Current Location (GPS)')}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-600 text-[10px] mb-0.5">Latitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          required
                          value={newBranch.latitude}
                          onChange={(e) => setNewBranch({ ...newBranch, latitude: parseFloat(e.target.value) || 0 })}
                          className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 text-[10px] mb-0.5">Longitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          required
                          value={newBranch.longitude}
                          onChange={(e) => setNewBranch({ ...newBranch, longitude: parseFloat(e.target.value) || 0 })}
                          className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                    </div>

                    <LocationPickerMap
                      lat={newBranch.latitude}
                      lng={newBranch.longitude}
                      radius={newBranch.radius_meters}
                      onChange={(la, ln) =>
                        setNewBranch({
                          ...newBranch,
                          latitude: Number(la.toFixed(6)),
                          longitude: Number(ln.toFixed(6)),
                        })
                      }
                      className="h-52 w-full overflow-hidden rounded-xl border border-slate-200"
                    />
                    <p className="text-[10px] text-slate-500">
                      {tr('Klik peta atau geser pin untuk memilih titik presensi.', 'Click the map or drag the pin to choose the attendance point.')}
                    </p>
                  </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {newBranch.radius_meters > 0 && (
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">{tr('Radius Geofence (Meter)', 'Geofence Radius (Meters)')}</label>
                      <input
                        type="number"
                        min="10"
                        max="5000"
                        required
                        value={newBranch.radius_meters}
                        onChange={(e) => setNewBranch({ ...newBranch, radius_meters: parseInt(e.target.value, 10) || 100 })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                      />
                    </div>
                    )}
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">{tr('Zona Waktu (Timezone)', 'Time Zone (Timezone)')}</label>
                      <select
                        value={newBranch.timezone}
                        onChange={(e) => setNewBranch({ ...newBranch, timezone: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl"
                      >
                        <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                        <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                        <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Standar UMK / UMP Wilayah (Rp)', 'Regional UMK / UMP Standard (Rp)')}</label>
                    <input
                      type="number"
                      step="50000"
                      required
                      value={newBranch.umk_amount}
                      onChange={(e) => setNewBranch({ ...newBranch, umk_amount: parseFloat(e.target.value) || 0 })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('IP / CIDR Wi-Fi Kantor (Opsional)', 'Allowed Office IP / CIDR (Optional)')}</label>
                    <input
                      type="text"
                      placeholder="e.g. 203.0.113.10, 192.168.1.0/24"
                      value={(newBranch as any).allowed_ips || ''}
                      onChange={(e) => setNewBranch({ ...newBranch, allowed_ips: e.target.value } as any)}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowAddBranchModal(false)}
                      className="px-4 py-2 text-slate-600 font-semibold rounded-xl hover:bg-slate-100 cursor-pointer"
                    >
                      {tr('Batal', 'Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={creatingBranch}
                      className="px-5 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-md hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                    >
                      {creatingBranch ? tr('Menyimpan...', 'Saving...') : tr('Simpan Cabang Baru', 'Save New Branch')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* EDIT BRANCH MODAL */}
          {selectedBranch && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={(event) => {
                if (event.target === event.currentTarget) setSelectedBranch(null);
              }}
            >
              <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-base text-slate-900">{tr('Ubah Lokasi & Geofence Cabang', 'Edit Branch Location & Geofence')}</h3>
                  <button
                    onClick={() => setSelectedBranch(null)}
                    className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleUpdateBranch} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Nama Cabang', 'Branch Name')}</label>
                    <input
                      type="text"
                      required
                      value={selectedBranch.name}
                      onChange={(e) => setSelectedBranch({ ...selectedBranch, name: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Alamat Lengkap', 'Full Address')}</label>
                    <input
                      type="text"
                      value={selectedBranch.address || ''}
                      onChange={(e) => setSelectedBranch({ ...selectedBranch, address: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-[11px]">{tr('Koordinat Titik Presensi', 'Attendance Point Coordinates')}</span>
                      <button
                        type="button"
                        onClick={() => handleGetGps('edit')}
                        disabled={gettingGps}
                        className="flex items-center gap-1 text-[11px] text-blue-600 font-bold hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <Navigation size={12} />
                        <span>{gettingGps ? tr('Mendeteksi...', 'Detecting...') : tr('Ambil Lokasi Saat Ini (GPS)', 'Get Current Location (GPS)')}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-600 text-[10px] mb-0.5">Latitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          required
                          value={selectedBranch.latitude}
                          onChange={(e) => setSelectedBranch({ ...selectedBranch, latitude: parseFloat(e.target.value) || 0 })}
                          className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 text-[10px] mb-0.5">Longitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          required
                          value={selectedBranch.longitude}
                          onChange={(e) => setSelectedBranch({ ...selectedBranch, longitude: parseFloat(e.target.value) || 0 })}
                          className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                    </div>

                    <LocationPickerMap
                      lat={selectedBranch.latitude}
                      lng={selectedBranch.longitude}
                      radius={selectedBranch.radius_meters}
                      onChange={(la, ln) =>
                        setSelectedBranch({
                          ...selectedBranch,
                          latitude: Number(la.toFixed(6)),
                          longitude: Number(ln.toFixed(6)),
                        })
                      }
                      className="h-52 w-full overflow-hidden rounded-xl border border-slate-200"
                    />
                    <p className="text-[10px] text-slate-500">
                      {tr('Klik peta atau geser pin untuk memilih titik presensi.', 'Click the map or drag the pin to choose the attendance point.')}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">{tr('Radius Geofence (Meter)', 'Geofence Radius (Meters)')}</label>
                      <input
                        type="number"
                        min="10"
                        max="5000"
                        required
                        value={selectedBranch.radius_meters}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, radius_meters: parseInt(e.target.value, 10) || 100 })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">{tr('Zona Waktu', 'Time Zone')}</label>
                      <select
                        value={selectedBranch.timezone || 'Asia/Jakarta'}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, timezone: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-xl"
                      >
                        <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                        <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                        <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('Standar UMK / UMP Wilayah (Rp)', 'Regional UMK / UMP Standard (Rp)')}</label>
                    <input
                      type="number"
                      step="50000"
                      required
                      value={selectedBranch.umk_amount}
                      onChange={(e) => setSelectedBranch({ ...selectedBranch, umk_amount: parseFloat(e.target.value) || 0 })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">{tr('IP / CIDR Wi-Fi Kantor (Opsional)', 'Allowed Office IP / CIDR (Optional)')}</label>
                    <input
                      type="text"
                      placeholder="e.g. 203.0.113.10, 192.168.1.0/24"
                      value={selectedBranch.allowed_ips || ''}
                      onChange={(e) => setSelectedBranch({ ...selectedBranch, allowed_ips: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedBranch(null)}
                      className="px-4 py-2 text-slate-600 font-semibold rounded-xl hover:bg-slate-100 cursor-pointer"
                    >
                      {tr('Batal', 'Cancel')}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-md hover:bg-blue-700 cursor-pointer"
                    >
                      {tr('Simpan Perubahan', 'Save Changes')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: DEPARTMENTS */}
      {!loading && activeTab === 'departments' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900">{tr('Manajemen Departemen', 'Department Management')}</h3>
              <p className="text-xs text-slate-500">
                {tr('Tambah, ubah, dan hapus departemen perusahaan.', 'Add, edit, and delete company departments.')}
              </p>
            </div>

            <form onSubmit={handleSaveDepartment} className="flex flex-col sm:flex-row gap-2 text-xs">
              <input
                type="text"
                required
                placeholder={tr('Nama departemen', 'Department name')}
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder={tr('Kode (opsional)', 'Code (optional)')}
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                className="w-full sm:w-40 rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
              <button
                type="submit"
                disabled={deptBusy}
                className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {deptForm.id ? tr('Simpan', 'Save') : tr('Tambah', 'Add')}
              </button>
              {deptForm.id && (
                <button
                  type="button"
                  onClick={() => setDeptForm({ id: '', name: '', code: '' })}
                  className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  {tr('Batal', 'Cancel')}
                </button>
              )}
            </form>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {departments.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-400">
                  {tr('Belum ada departemen.', 'No departments yet.')}
                </p>
              ) : (
                departments.map((dept) => (
                  <div key={dept.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800">{dept.name}</span>
                      {dept.code && <span className="ml-1.5 text-slate-400">· {dept.code}</span>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDeptForm({ id: dept.id, name: dept.name, code: dept.code || '' })}
                        className="rounded-lg px-2 py-1 font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                      >
                        {tr('Ubah', 'Edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDepartment(dept)}
                        className="rounded-lg px-2 py-1 font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        {tr('Hapus', 'Delete')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ATTENDANCE & SELFIE POLICY */}
      {!loading && activeTab === 'attendance' && (
        <form onSubmit={handleSaveAttendancePolicy} className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-6">
            <div>
              <h3 className="font-bold text-base text-slate-900">{t.settings.selfiePolicyTitle}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {t.settings.selfiePolicySubtitle}
              </p>
            </div>

            <div className="space-y-4">
              {/* Option 1: Selfie Requirement (Toggleable by Admin) */}
              <div className="flex items-start gap-4 p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 shrink-0">
                  <Camera size={20} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="selfie_toggle" className="font-bold text-sm text-slate-900 cursor-pointer">
                      {t.settings.requireSelfieLabel}
                    </label>
                    <input
                      id="selfie_toggle"
                      type="checkbox"
                      checked={attendancePolicy.require_selfie}
                      onChange={(e) =>
                        setAttendancePolicy({ ...attendancePolicy, require_selfie: e.target.checked })
                      }
                      className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900 cursor-pointer"
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {attendancePolicy.require_selfie ? (
                      <span className="text-emerald-700 font-medium">
                        {t.settings.requireSelfieActive}
                      </span>
                    ) : (
                      <span className="text-slate-600">
                        {t.settings.requireSelfieOptional}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Option 2: Location Requirement (Strict - Cannot be disabled) */}
              <div className="flex items-start gap-4 p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 shrink-0">
                  <MapPin size={20} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">
                      {t.settings.gpsPolicyTitle}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                      {t.settings.gpsAlwaysMandatory}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {t.settings.gpsPolicyDesc}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    {tr('Anti-Fake GPS & Keamanan Perangkat', 'Anti-Fake GPS & Device Security')}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {tr(
                      'Deteksi mock location, aplikasi Fake GPS, perangkat root, anomali kecepatan GPS (teleport), dan pengikatan perangkat.',
                      'Detect mock locations, Fake GPS apps, rooted devices, GPS speed jumps (teleport), and device binding.'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Mode Anti-Fake GPS', 'Anti-Fake GPS Mode')}
                  </label>
                  <select
                    value={securityPolicy.anti_fake_gps_mode}
                    onChange={(e) =>
                      setSecurityPolicy({ ...securityPolicy, anti_fake_gps_mode: e.target.value as any })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="block">{tr('Blokir & Catat (Rekomendasi)', 'Block & Log (Recommended)')}</option>
                    <option value="warn_and_log">{tr('Izinkan tapi Catat Peringatan', 'Allow & Flag Alert')}</option>
                    <option value="off">{tr('Nonaktif', 'Off')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Batas Kecepatan Perpindahan GPS (km/jam)', 'Max GPS Travel Speed (km/h)')}
                  </label>
                  <input
                    type="number"
                    min={50}
                    value={securityPolicy.max_travel_speed_kmh}
                    onChange={(e) =>
                      setSecurityPolicy({ ...securityPolicy, max_travel_speed_kmh: Number(e.target.value) || 250 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={securityPolicy.block_rooted_devices}
                    onChange={(e) => setSecurityPolicy({ ...securityPolicy, block_rooted_devices: e.target.checked })}
                  />
                  <span>{tr('Blokir perangkat Root / Modifikasi', 'Block Rooted Devices')}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={securityPolicy.enforce_device_binding}
                    onChange={(e) => setSecurityPolicy({ ...securityPolicy, enforce_device_binding: e.target.checked })}
                  />
                  <span>{tr('Ikat 1 Perangkat per Karyawan (Anti-Titip Absen)', 'Enforce 1 Device per Employee')}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={securityPolicy.require_office_ip}
                    onChange={(e) => setSecurityPolicy({ ...securityPolicy, require_office_ip: e.target.checked })}
                  />
                  <span>{tr('Wajibkan IP / Wi-Fi Kantor (Cabang dengan daftar IP)', 'Require Office IP / Wi-Fi (Branches with IP allowlist)')}</span>
                </label>
              </div>
            </div>

            {securityEvents.length > 0 && (
              <div className="p-4 rounded-2xl border border-red-200 bg-red-50/40 space-y-2">
                <div className="text-xs font-bold text-red-800 uppercase tracking-wider">
                  {tr('Log Peringatan Keamanan Terbaru', 'Recent Security Alerts')} ({securityEvents.length})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {securityEvents.slice(0, 10).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-2 text-xs bg-white px-3 py-2 rounded-xl border border-red-100">
                      <div>
                        <span className="font-bold text-slate-900">{ev.full_name || ev.employee_id || '-'}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">
                          {ev.event_type}
                        </span>
                        {ev.device_label && <span className="ml-2 text-slate-500">{ev.device_label}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        {ev.event_type === 'DEVICE_MISMATCH' && ev.employee_id && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/employees/${ev.employee_id}/unbind-device`, { method: 'POST' });
                              setMsg({ type: 'success', text: tr('Perangkat karyawan direset.', 'Employee device unbound.') });
                              refreshSecurityEvents();
                            }}
                            className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-bold text-red-700 hover:bg-red-100"
                          >
                            {tr('Reset Perangkat', 'Unbind Device')}
                          </button>
                        )}
                        <span className="text-[11px] text-slate-400">{String(ev.created_at || '').slice(0, 16)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Save size={15} />
                <span>{t.settings.saveAttendancePolicy}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: COMPANY & PURELYMAIL */}
      {!loading && activeTab === 'company' && company && (
        <form onSubmit={handleSaveCompany} className="space-y-4">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900">{tr('Identitas & Branding Badan Usaha', 'Company Identity & Branding')}</h3>
                <p className="text-xs text-slate-400">
                  {tr('Nama perusahaan di bawah ini akan menggantikan branding openHR pada seluruh antarmuka aplikasi.', 'The company name below replaces the openHR branding across the entire application interface.')}
                </p>
              </div>
              <button
                type="submit"
                disabled={savingCompany}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Save size={14} />
                <span>{savingCompany ? tr('Menyimpan...', 'Saving...') : tr('Simpan Profil Perusahaan', 'Save Company Profile')}</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-14 min-w-[120px] max-w-[220px] px-3 bg-white rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {company.logo_url ? (
                    <img src={company.logo_url} alt={company.name || 'Company Logo'} className="max-h-10 w-auto object-contain" />
                  ) : (
                    <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                      <ImageIcon size={16} />
                      <span>{tr('Belum ada logo', 'No logo')}</span>
                    </div>
                  )}
                </div>
                <div className="min-w-0 text-xs">
                  <p className="font-bold text-slate-800">{tr('Logo Perusahaan', 'Company Logo')}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr(
                      'Ditampilkan di Sidebar, Halaman Login, Slip Gaji (PDF), dan Favicon. Maks 2 MB (PNG, JPG, WEBP, SVG).',
                      'Displayed on the Sidebar, Login screen, Payslip PDF, and Favicon. Max 2 MB (PNG, JPG, WEBP, SVG).'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer">
                  <Upload size={14} />
                  <span>{uploadingLogo ? tr('Mengunggah...', 'Uploading...') : tr('Unggah Logo', 'Upload Logo')}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleUploadLogo}
                    disabled={uploadingLogo}
                    className="hidden"
                  />
                </label>
                {company.logo_url && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    disabled={uploadingLogo}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    <span>{tr('Hapus', 'Remove')}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Nama Brand Perusahaan (Tampil di Aplikasi / Navbar / Login) *', 'Company Brand Name (Shown in App / Navbar / Login) *')}
                </label>
                <input
                  type="text"
                  required
                  value={company.name || ''}
                  onChange={(e) => setCompany({ ...company, name: e.target.value })}
                  placeholder={tr('Contoh: PT Maju Jaya Sentosa', 'Example: PT Maju Jaya Sentosa')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Nama Legal Badan Usaha (PT / CV / Firma)', 'Legal Entity Name (PT / CV / Firm)')}
                </label>
                <input
                  type="text"
                  value={company.legal_name || ''}
                  onChange={(e) => setCompany({ ...company, legal_name: e.target.value })}
                  placeholder={tr('Contoh: PT Maju Jaya Sentosa Tbk', 'Example: PT Maju Jaya Sentosa Tbk')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('NPWP Perusahaan', 'Company NPWP')}
                </label>
                <input
                  type="text"
                  value={company.npwp || ''}
                  onChange={(e) => setCompany({ ...company, npwp: e.target.value })}
                  placeholder="01.234.567.8-012.000"
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Email Resmi Perusahaan', 'Official Company Email')}
                </label>
                <input
                  type="email"
                  value={company.email || ''}
                  onChange={(e) => setCompany({ ...company, email: e.target.value })}
                  placeholder="hr@perusahaan.co.id"
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Kode Badan Usaha BPJS Kesehatan', 'BPJS Kesehatan Company Code')}
                </label>
                <input
                  type="text"
                  value={company.bpjs_kesehatan_code || ''}
                  onChange={(e) => setCompany({ ...company, bpjs_kesehatan_code: e.target.value })}
                  placeholder="00012345"
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Kode Pendaftaran BPJS Ketenagakerjaan', 'BPJS Ketenagakerjaan Registration Code')}
                </label>
                <input
                  type="text"
                  value={company.bpjs_tk_code || ''}
                  onChange={(e) => setCompany({ ...company, bpjs_tk_code: e.target.value })}
                  placeholder="99887766"
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Nomor Telepon Kantor', 'Office Phone Number')}
                </label>
                <input
                  type="text"
                  value={company.phone || ''}
                  onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                  placeholder="+62 21 555 1234"
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="text-slate-600 block text-xs font-semibold mb-1">
                  {tr('Alamat Kantor Pusat', 'Head Office Address')}
                </label>
                <input
                  type="text"
                  value={company.address || ''}
                  onChange={(e) => setCompany({ ...company, address: e.target.value })}
                  placeholder="Jl. Jend. Sudirman Kav. 52, Jakarta"
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            {/* Primary Brand / Mobile Theme Color */}
            {(() => {
              const activeHex = normalizeHexColor(company.primary_color || DEFAULT_PRIMARY_COLOR);
              const previewPalette = generateThemePalette(activeHex);
              return (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-slate-800 block text-xs font-bold">
                        {tr('Warna Utama Aplikasi & Mobile ESS', 'Primary Brand & Mobile ESS Theme Color')}
                      </label>
                      <p className="text-[11px] text-slate-500">
                        {tr(
                          'Pilih satu warna utama — sistem akan membuat palet gelap, lembut, dan teks kontras secara otomatis.',
                          'Pick one primary color — the system automatically generates darker, soft, and accessible contrast shades.'
                        )}
                      </p>
                    </div>
                    <div
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold shadow-xs"
                      style={{ background: previewPalette.gradient, color: previewPalette.onPrimary }}
                    >
                      <span>{company.name || 'openHR'}</span>
                      <span className="opacity-80 font-mono">{activeHex}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_THEME_COLORS.map((preset) => {
                      const selected = activeHex === preset.hex;
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => setCompany({ ...company, primary_color: preset.hex })}
                          title={preset.name}
                          className={`h-8 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                            selected
                              ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: preset.hex }}
                          />
                          <span>{preset.name}</span>
                        </button>
                      );
                    })}

                    <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1">
                      <input
                        type="color"
                        value={activeHex}
                        onChange={(e) => setCompany({ ...company, primary_color: e.target.value.toUpperCase() })}
                        className="w-6 h-6 rounded-full border-0 bg-transparent cursor-pointer p-0"
                        aria-label={tr('Pilih warna kustom', 'Pick custom color')}
                      />
                      <input
                        type="text"
                        value={company.primary_color || activeHex}
                        onChange={(e) => setCompany({ ...company, primary_color: e.target.value })}
                        placeholder="#E12D53"
                        maxLength={7}
                        className="w-20 bg-transparent text-xs font-mono font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 1. Custom Web App Domain */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
              <Building size={18} className="text-blue-600" />
              <span>{tr('Domain Aplikasi Web (App Domain)', 'Web App Custom Domain (App Domain)')}</span>
            </div>
            <div className="text-xs">
              <label className="text-slate-700 block text-xs font-semibold mb-1">
                {tr('Custom Domain Aplikasi Web', 'Web App Custom Domain')}
              </label>
              <input
                type="text"
                value={company.custom_domain || ''}
                onChange={(e) => setCompany({ ...company, custom_domain: e.target.value })}
                placeholder={tr('Contoh: hr.company.com', 'Example: hr.company.com')}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                {tr(
                  'Digunakan untuk tautan aktivasi karyawan, reset kata sandi, QR Connect aplikasi mobile, dan slip gaji.',
                  'Used for employee activation links, password resets, mobile QR Connect, and payslips.'
                )}
              </span>
            </div>
          </div>

          {/* 2. Email Delivery (SMTP) — Independent of Purelymail API */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
              <Mail size={18} className="text-blue-600" />
              <span>{tr('Pengiriman Email (SMTP)', 'Email Delivery (SMTP)')}</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {tr(
                'Konfigurasikan server SMTP (Purelymail SMTP, Gmail, Zoho, Microsoft 365, atau SMTP lain) untuk mengirim undangan aktivasi, reset kata sandi, dan notifikasi HR.',
                'Configure your SMTP server (Purelymail SMTP, Gmail, Zoho, Microsoft 365, or any custom SMTP) for activation invites, password resets, and HR notifications.'
              )}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-700 block text-xs font-semibold mb-1">
                  {tr('Alamat Email Pengirim (From Address)', 'Sender Email Address (From Address)')}
                </label>
                <input
                  type="email"
                  value={company.purelymail_from_address || ''}
                  onChange={(e) => setCompany({ ...company, purelymail_from_address: e.target.value })}
                  placeholder={tr('Contoh: hr@company.com', 'Example: hr@company.com')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="text-slate-700 block text-xs font-semibold mb-1">
                  {tr('Password SMTP / App Password', 'SMTP Password / App Password')}
                </label>
                <input
                  type="password"
                  value={company.purelymail_smtp_pass || ''}
                  onChange={(e) => setCompany({ ...company, purelymail_smtp_pass: e.target.value })}
                  placeholder={tr('Password mailbox pengirim atau App Password', 'Sender mailbox password or App Password')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="text-slate-700 block text-xs font-semibold mb-1">
                  {tr('SMTP Host', 'SMTP Host')}
                </label>
                <input
                  type="text"
                  value={company.smtp_host || ''}
                  onChange={(e) => setCompany({ ...company, smtp_host: e.target.value })}
                  placeholder="smtp.purelymail.com"
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block text-xs font-semibold mb-1">
                    {tr('SMTP Port', 'SMTP Port')}
                  </label>
                  <select
                    value={String(company.smtp_port || 465)}
                    onChange={(e) => setCompany({ ...company, smtp_port: Number(e.target.value) })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900 bg-white"
                  >
                    <option value="465">465 (SSL/TLS)</option>
                    <option value="587">587 (STARTTLS)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-700 block text-xs font-semibold mb-1">
                    {tr('SMTP Username (Opsional)', 'SMTP Username (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={company.smtp_user || ''}
                    onChange={(e) => setCompany({ ...company, smtp_user: e.target.value })}
                    placeholder={tr('Default: From Address', 'Default: From Address')}
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <h4 className="font-bold text-xs text-slate-800">{tr('Uji Pengiriman SMTP', 'Test SMTP Delivery')}</h4>
                  <p className="text-[11px] text-slate-500">
                    {tr('Kirim email uji coba melalui server SMTP Anda.', 'Send a test email through your configured SMTP server.')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    value={smtpTestRecipient}
                    onChange={(e) => setSmtpTestRecipient(e.target.value)}
                    placeholder={tr('Email penerima (opsional)', 'Test recipient (optional)')}
                    className="p-2 border border-slate-300 rounded-xl text-xs bg-white font-mono w-48"
                  />
                  <button
                    type="button"
                    onClick={handleTestSmtp}
                    disabled={testingSmtp}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Mail size={14} />
                    <span>{testingSmtp ? tr('Mengirim...', 'Sending...') : tr('Uji Koneksi SMTP', 'Test SMTP Connection')}</span>
                  </button>
                </div>
              </div>

              {smtpTestResult && (
                <div className={`p-3 rounded-xl border text-xs ${
                  smtpTestResult.status === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : smtpTestResult.status === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  <div className="font-bold mb-0.5">
                    {smtpTestResult.status === 'ok'
                      ? tr('✓ SMTP Pengiriman Berhasil', '✓ SMTP Delivery Successful')
                      : smtpTestResult.status === 'warning'
                      ? tr('⚠ SMTP Info', '⚠ SMTP Info')
                      : tr('✕ SMTP Gagal', '✕ SMTP Failed')}
                  </div>
                  <div className="text-[11px]">{smtpTestResult.message}</div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Purelymail Mailbox Provisioning API (Optional Module) */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <Mail size={18} className="text-indigo-600" />
                <span>{tr('Purelymail Mailbox API (Modul Opsional)', 'Purelymail Mailbox API (Optional Module)')}</span>
              </div>
              <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modulesConfig.purelymail}
                  onChange={async (e) => {
                    const nextVal = e.target.checked;
                    const nextModules = { ...modulesConfig, purelymail: nextVal };
                    setModulesConfig(nextModules);
                    try {
                      const res = await apiFetch('/settings/modules', {
                        method: 'PUT',
                        body: JSON.stringify({ modules: nextModules }),
                      });
                      setModulesConfig(parseModulesConfig(res.modules));
                      updateCompanyLocal({ modules: res.modules, modules_json: JSON.stringify(res.modules) });
                      await refreshCompany();
                      setMsg({
                        type: 'success',
                        text: nextVal
                          ? tr('Modul Purelymail Mailbox API diaktifkan.', 'Purelymail Mailbox API module enabled.')
                          : tr('Modul Purelymail Mailbox API dinonaktifkan.', 'Purelymail Mailbox API module disabled.'),
                      });
                    } catch (err: any) {
                      setMsg({ type: 'error', text: err.message });
                    }
                  }}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>
                  {modulesConfig.purelymail
                    ? tr('Purelymail API Aktif', 'Purelymail API Enabled')
                    : tr('Purelymail API Nonaktif (Opsional)', 'Purelymail API Disabled (Optional)')}
                </span>
              </label>
            </div>

            {!modulesConfig.purelymail && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                {tr(
                  'Opsional (rekomendasi): aktifkan modul ini hanya jika Anda ingin openHR otomatis membuatkan akun email karyawan baru via Purelymail API v0. Pengiriman SMTP di atas tetap berjalan normal meski modul ini nonaktif.',
                  'Optional (recommended): enable this module only if you want openHR to auto-create employee mailboxes via Purelymail API v0. SMTP email delivery above continues working normally when disabled.'
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-700 block text-xs font-semibold mb-1">
                  {tr('Domain Email Karyawan di Purelymail', 'Employee Email Domain on Purelymail')}
                </label>
                <input
                  type="text"
                  value={company.purelymail_domain || ''}
                  onChange={(e) => setCompany({ ...company, purelymail_domain: e.target.value })}
                  placeholder={tr('Contoh: company.com', 'Example: company.com')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {tr('Domain resmi untuk membuat kotak surat karyawan (contoh: ', 'Official domain for creating employee mailboxes (example: ')}<code>nama@domain.com</code>).
                </span>
              </div>

              <div>
                <label className="text-slate-700 block text-xs font-semibold mb-1">
                  Purelymail API Token / API Key
                </label>
                <input
                  type="password"
                  value={company.purelymail_api_token || ''}
                  onChange={(e) => setCompany({ ...company, purelymail_api_token: e.target.value })}
                  placeholder={tr('Token API dari Purelymail Panel > Account > API', 'API Token from Purelymail Panel > Account > API')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {tr('Token API resmi Purelymail untuk membuat mailbox karyawan via API v0.', 'Official Purelymail API token for creating employee mailboxes via API v0.')}
                </span>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-xs text-slate-800">{tr('Uji Token API Purelymail', 'Test Purelymail API Token')}</h4>
                  <p className="text-[11px] text-slate-500">
                    {tr('Validasi API Token ke server Purelymail tanpa mengirim email SMTP.', 'Validate your Purelymail API token against Purelymail without sending an SMTP email.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleTestPurelymailApi}
                  disabled={testingPurelymailApi}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Mail size={14} />
                  <span>{testingPurelymailApi ? tr('Memeriksa API...', 'Checking API...') : tr('Uji Purelymail API', 'Test Purelymail API')}</span>
                </button>
              </div>

              {apiTestResult && (
                <div className={`p-3 rounded-xl border text-xs ${
                  apiTestResult.status === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : apiTestResult.status === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  <div className="font-bold mb-0.5">
                    {apiTestResult.status === 'ok'
                      ? tr('✓ API Token Valid', '✓ API Token Valid')
                      : apiTestResult.status === 'warning'
                      ? tr('⚠ API Token Info', '⚠ API Token Info')
                      : tr('✕ API Token Gagal', '✕ API Token Failed')}
                  </div>
                  <div className="text-[11px]">{apiTestResult.message}</div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                {tr('Kebijakan 2FA Opsional per Role', 'Optional 2FA Requirement by Role')}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tr(
                  'Centang role yang diwajibkan mengaktifkan Autentikasi Dua Faktor (Authenticator).',
                  'Select roles required to enable Two-Factor Authentication (Authenticator).'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {[
                { id: 'owner_admin', label: 'Owner / HR Admin' },
                { id: 'finance', label: 'Finance' },
                { id: 'manager', label: 'Manager' },
                { id: 'employee', label: 'Employee' },
              ].map((r) => {
                const checked = required2faRoles.includes(r.id);
                return (
                  <label key={r.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={async (e) => {
                        const next = e.target.checked
                          ? [...required2faRoles, r.id]
                          : required2faRoles.filter((x) => x !== r.id);
                        setRequired2faRoles(next);
                        await apiFetch('/settings/2fa-policy', {
                          method: 'PUT',
                          body: JSON.stringify({ requiredRoles: next }),
                        }).catch(() => {});
                      }}
                    />
                    <span>{r.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingCompany}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Save size={15} />
                <span>{savingCompany ? tr('Menyimpan...', 'Saving...') : tr('Simpan Profil, SMTP & API', 'Save Profile, SMTP & API')}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Company Tab Enterprise Extensions: Android Update, Webhooks, Multi-NPWP/Bank, Backup */}
      {!loading && activeTab === 'company' && company && (
        <div className="space-y-6 mt-6">
          {/* Android ESS Auto-Update Release Manager */}
          <form onSubmit={handleSaveAppVersion} className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Smartphone size={16} className="text-emerald-600" />
                  {tr('Rilis Aplikasi Android ESS (Auto-Update)', 'Android ESS App Release (In-App Update)')}
                </h3>
                <p className="text-xs text-slate-500">
                  {tr('Aplikasi Android akan memeriksa versi ini saat dibuka dan menampilkan dialog unduh APK baru.', 'Android clients compare against this versionCode on launch to prompt updates.')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Latest Version Code (int)</label>
                <input
                  type="number"
                  min={1}
                  value={appVersion.version_code}
                  onChange={(e) => setAppVersion({ ...appVersion, version_code: Number(e.target.value) })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Version Name</label>
                <input
                  type="text"
                  value={appVersion.version_name}
                  onChange={(e) => setAppVersion({ ...appVersion, version_name: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">APK Download URL</label>
                <input
                  type="url"
                  placeholder="https://.../openHR-ESS.apk"
                  value={appVersion.apk_url}
                  onChange={(e) => setAppVersion({ ...appVersion, apk_url: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">{tr('Catatan Rilis', 'Release Notes')}</label>
              <input
                type="text"
                value={appVersion.release_notes}
                onChange={(e) => setAppVersion({ ...appVersion, release_notes: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer">
                {tr('Simpan Versi Android', 'Save Android Release')}
              </button>
            </div>
          </form>

          {/* Outbound Webhooks */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Webhook size={16} className="text-indigo-600" />
              {tr('Webhook Keluar & Integrasi Event (HMAC-SHA256)', 'Outbound Event Webhooks (HMAC-SHA256)')}
            </h3>
            <form onSubmit={handleAddWebhook} className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
              <input
                type="text"
                required
                placeholder={tr('Nama Integrasi (Slack/ERP)', 'Name')}
                value={newWh.name}
                onChange={(e) => setNewWh({ ...newWh, name: e.target.value })}
                className="p-2.5 border border-slate-300 rounded-xl"
              />
              <input
                type="url"
                required
                placeholder="https://example.com/webhook"
                value={newWh.target_url}
                onChange={(e) => setNewWh({ ...newWh, target_url: e.target.value })}
                className="p-2.5 border border-slate-300 rounded-xl md:col-span-2"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="*,employee.created,leave.approved"
                  value={newWh.events}
                  onChange={(e) => setNewWh({ ...newWh, events: e.target.value })}
                  className="flex-1 p-2.5 border border-slate-300 rounded-xl font-mono text-[11px]"
                />
                <button type="submit" className="rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white cursor-pointer">
                  +
                </button>
              </div>
            </form>
            <div className="space-y-2">
              {webhooks.map((wh) => (
                <div key={wh.id} className="rounded-2xl border border-slate-200 p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{wh.name}</span>{' '}
                      <span className="font-mono text-[11px] text-slate-500">{wh.target_url}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTestWebhook(wh.id)}
                        className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWebhook(wh.id)}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {(whDeliveries[wh.id] || []).slice(0, 3).map((d: any) => (
                    <div key={d.id} className="text-[11px] font-mono bg-slate-50 rounded-lg px-2.5 py-1 flex justify-between">
                      <span>{d.event_name}</span>
                      <span className={d.success ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                        HTTP {d.response_status ?? 'ERR'}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Multi-NPWP & Multi-Bank + JSON Backup */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-2xs space-y-3 text-xs">
              <h4 className="font-bold text-sm text-slate-900">{tr('Multi-Entitas NPWP Pajak', 'Multi-NPWP Tax Entities')}</h4>
              <form onSubmit={handleAddTaxEntity} className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder={tr('Nama Badan/Cabang', 'Entity Name')} value={newTax.name} onChange={(e) => setNewTax({ ...newTax, name: e.target.value })} className="p-2 border border-slate-300 rounded-xl" />
                <div className="flex gap-1">
                  <input type="text" required placeholder="NPWP" value={newTax.npwp} onChange={(e) => setNewTax({ ...newTax, npwp: e.target.value })} className="flex-1 p-2 border border-slate-300 rounded-xl font-mono" />
                  <button type="submit" className="rounded-xl bg-slate-900 px-3 text-white font-bold cursor-pointer">+</button>
                </div>
              </form>
              {taxEntities.map((te) => (
                <div key={te.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                  <div>
                    <p className="font-bold text-slate-800">{te.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">{te.npwp}</p>
                  </div>
                  <button type="button" onClick={async () => { await apiFetch(`/settings/tax-entities/${te.id}`, { method: 'DELETE' }); setTaxEntities((prev) => prev.filter((item) => item.id !== te.id)); }} className="text-rose-500 cursor-pointer"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-2xs space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900">{tr('Multi-Rekening Payroll & Backup DB', 'Multi-Bank Accounts & Backup')}</h4>
                <button
                  type="button"
                  onClick={() => downloadFile('/settings/backup', `openhr-backup-${new Date().toISOString().slice(0, 10)}.json`)}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                >
                  <Download size={12} /> JSON Backup
                </button>
              </div>
              <form onSubmit={handleAddBankAccount} className="grid grid-cols-3 gap-1.5">
                <input type="text" required placeholder="Bank" value={newBank.bank_name} onChange={(e) => setNewBank({ ...newBank, bank_name: e.target.value })} className="p-2 border border-slate-300 rounded-xl" />
                <input type="text" required placeholder="No. Rek" value={newBank.account_number} onChange={(e) => setNewBank({ ...newBank, account_number: e.target.value })} className="p-2 border border-slate-300 rounded-xl font-mono" />
                <div className="flex gap-1">
                  <input type="text" required placeholder="Atas Nama" value={newBank.account_holder} onChange={(e) => setNewBank({ ...newBank, account_holder: e.target.value })} className="w-full p-2 border border-slate-300 rounded-xl" />
                  <button type="submit" className="rounded-xl bg-slate-900 px-2.5 text-white font-bold cursor-pointer">+</button>
                </div>
              </form>
              {bankAccounts.map((ba) => (
                <div key={ba.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                  <div>
                    <p className="font-bold text-slate-800">{ba.bank_name} · {ba.account_number}</p>
                    <p className="text-[11px] text-slate-500">{ba.account_holder}</p>
                  </div>
                  <button type="button" onClick={async () => { await apiFetch(`/settings/bank-accounts/${ba.id}`, { method: 'DELETE' }); setBankAccounts((prev) => prev.filter((item) => item.id !== ba.id)); }} className="text-rose-500 cursor-pointer"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: MODULAR FEATURE TOGGLES */}
      {activeTab === 'modules' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs p-6 space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-bold text-slate-900 text-sm">
              {tr('Modul & Fitur Perusahaan', 'Company Modules & Features')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {tr(
                'Aktifkan atau nonaktifkan modul sesuai kebutuhan perusahaan Anda. Modul yang dinonaktifkan disembunyikan dari menu dan API.',
                'Enable or disable modules to match your company workflow. Disabled modules are hidden from navigation and guarded at the API.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {MODULE_DEFINITIONS.map((mod) => {
              const enabled = modulesConfig[mod.id] !== false;
              return (
                <label
                  key={mod.id}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-4 cursor-pointer transition ${
                    enabled ? 'border-blue-200 bg-blue-50/30' : 'border-slate-200 bg-slate-50/60 opacity-75'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900">{tr(mod.nameId, mod.nameEn)}</span>
                      {mod.requiresExternalCreds && (() => {
                        const isConfigured =
                          mod.id === 'signing'
                            ? docusealConfigured
                            : mod.id === 'purelymail'
                            ? purelymailConfigured
                            : false;
                        const label =
                          mod.id === 'signing'
                            ? isConfigured
                              ? tr('DocuSeal Terhubung', 'DocuSeal Connected')
                              : tr('Perlu Kredensial Eksternal', 'External Creds Required')
                            : isConfigured
                            ? tr('Purelymail Terhubung', 'Purelymail Connected')
                            : tr('Opsional / Rekomendasi', 'Optional / Recommended');
                        return (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              isConfigured
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {label}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{tr(mod.descId, mod.descEn)}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) =>
                      setModulesConfig((prev) => ({ ...prev, [mod.id]: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600"
                  />
                </label>
              );
            })}
          </div>

          {modulesConfig.leave && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
              <div className="font-bold text-slate-900">
                {tr('Mode Alur Persetujuan Cuti', 'Leave Approval Workflow Mode')}
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="leave_workflow"
                    checked={modulesConfig.leave_workflow === 'three_stage'}
                    onChange={() => setModulesConfig((prev) => ({ ...prev, leave_workflow: 'three_stage' }))}
                  />
                  <span className="font-semibold text-slate-800">
                    {tr('3-Tahap Resmi + PDF (Fleksibel)', '3-Stage Official + PDF (Flexible)')}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="leave_workflow"
                    checked={modulesConfig.leave_workflow === 'simple'}
                    onChange={() => setModulesConfig((prev) => ({ ...prev, leave_workflow: 'simple' }))}
                  />
                  <span className="font-semibold text-slate-800">
                    {tr('Persetujuan 1-Langkah Sederhana', 'Simple 1-Step Approval')}
                  </span>
                </label>
              </div>
            </div>
          )}

          {modulesConfig.tasks && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2.5">
              <div className="font-bold text-slate-900">
                {tr('Field Referensi / Aset Tugas (TMS)', 'Task (TMS) Reference / Asset Fields')}
              </div>
              <p className="text-[11px] text-slate-500">
                {tr(
                  'Opsional: tambahkan kolom metadata khusus pada tugas sesuai industri perusahaan.',
                  'Optional: attach domain-specific metadata fields to tasks based on your industry.'
                )}
              </p>
              <div className="flex flex-wrap gap-3">
                {(
                  [
                    { id: 'none', label: tr('Umum (Tanpa Field Tambahan)', 'Generic (None)') },
                    { id: 'project', label: tr('Klien & Proyek', 'Client & Project') },
                    { id: 'maritime', label: tr('Maritim (Vessel / Company / IMO / Call Sign)', 'Maritime (Vessel / Company / IMO / Call Sign)') },
                    { id: 'custom', label: tr('Kustom', 'Custom') },
                  ] as Array<{ id: TaskReferencePreset; label: string }>
                ).map((preset) => (
                  <label key={preset.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="task_reference_preset"
                      checked={modulesConfig.task_reference_preset === preset.id}
                      onChange={() =>
                        setModulesConfig((prev) => ({
                          ...prev,
                          task_reference_preset: preset.id,
                          task_reference_fields:
                            preset.id === 'custom'
                              ? prev.task_reference_fields
                              : [...TASK_REFERENCE_PRESETS[preset.id]],
                        }))
                      }
                    />
                    <span className="font-semibold text-slate-800">{preset.label}</span>
                  </label>
                ))}
              </div>
              {modulesConfig.task_reference_preset === 'custom' && (
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    {tr('Nama Field (pisahkan dengan koma)', 'Field Names (comma-separated)')}
                  </label>
                  <input
                    type="text"
                    value={modulesConfig.task_reference_fields.join(', ')}
                    onChange={(e) =>
                      setModulesConfig((prev) => ({
                        ...prev,
                        task_reference_fields: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }))
                    }
                    placeholder="Site Name, Ticket ID, Equipment"
                    className="w-full rounded-xl border border-slate-300 bg-white p-2 text-xs font-semibold"
                  />
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-slate-900">
                {tr('Desainer Template Ekspor (Claim Excel & Leave PDF)', 'Export Template Studio (Claim Excel & Leave PDF)')}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tr(
                  'Atur kolom Claim Sheet, unggah file .xlsx custom, ubah checklist & catatan Leave Form di tab Template Formulir.',
                  'Customize Claim Sheet columns, upload a custom .xlsx, or edit Leave Form checklists & notes in the Form Templates tab.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <FileText size={14} />
              <span>{tr('Buka Template Formulir', 'Open Form Templates')}</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                {tr('Kebijakan 2FA Opsional per Role', 'Optional 2FA Requirement by Role')}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {tr(
                  'Centang role yang diwajibkan mengaktifkan Autentikasi Dua Faktor (Authenticator).',
                  'Select roles required to enable Two-Factor Authentication (Authenticator).'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {[
                { id: 'owner_admin', label: 'Owner / HR Admin' },
                { id: 'finance', label: 'Finance' },
                { id: 'manager', label: 'Manager' },
                { id: 'employee', label: 'Employee' },
              ].map((r) => {
                const checked = required2faRoles.includes(r.id);
                return (
                  <label key={r.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={async (e) => {
                        const next = e.target.checked
                          ? [...required2faRoles, r.id]
                          : required2faRoles.filter((x) => x !== r.id);
                        setRequired2faRoles(next);
                        await apiFetch('/settings/2fa-policy', {
                          method: 'PUT',
                          body: JSON.stringify({ requiredRoles: next }),
                        }).catch(() => {});
                      }}
                    />
                    <span>{r.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSaveModules}
              disabled={savingModules}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              <span>{savingModules ? tr('Menyimpan...', 'Saving...') : tr('Simpan Konfigurasi Modul', 'Save Module Settings')}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB: FORM TEMPLATES */}
      {!loading && activeTab === 'templates' && <FormTemplatesManager />}

      {/* TAB: NOTIFICATIONS */}
      {!loading && activeTab === 'notifications' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-900">{tr('Notifikasi Email', 'Email Notifications')}</h3>
            <p className="text-xs text-slate-500">
              {tr('Status pengiriman email sistem terbaru.', 'Latest system email delivery status.')}
            </p>
          </div>
          {notifications.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">
              {tr('Belum ada notifikasi.', 'No notifications yet.')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.map((notification) => (
                <div key={notification.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">{notification.subject}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {notification.to_email} · {notification.notification_type}
                    </p>
                    <p className="text-[10px] text-slate-400">{formatDate(notification.created_at)}</p>
                    {notification.error_message && (
                      <p className="text-[10px] text-rose-600">{notification.error_message}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      notification.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-700'
                        : notification.status === 'failed'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {notification.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AUDIT LOGS */}
      {!loading && activeTab === 'audit' && (
        <Card>
          <CardHeader className="border-b border-zinc-100 pb-4">
            <CardTitle className="text-sm">{tr('Jejak Audit Sistem (Audit Log)', 'System Audit Trail (Audit Log)')}</CardTitle>
            <CardDescription className="text-xs">
              {tr('Pencatatan perubahan gaji, koreksi presensi, dan penguncian payroll', 'Record of salary changes, attendance corrections, and payroll locking')}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <DataTable
              data={auditLogs}
              getRowKey={(log) => log.id}
              searchPlaceholder={tr('Cari pengguna, aksi, atau entitas...', 'Search user, action, or entity...')}
              searchText={(log) => `${log.user_email || ''} ${log.action || ''} ${log.entity_type || ''} ${log.new_values || ''} ${log.old_values || ''}`}
              emptyMessage={tr('Belum ada log audit.', 'No audit logs yet.')}
              columns={[
                {
                  id: 'time',
                  header: tr('Waktu', 'Time'),
                  sortValue: (log) => log.created_at || '',
                  cell: (log) => (
                    <span className="text-zinc-500 font-mono text-[11px] whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </span>
                  ),
                },
                {
                  id: 'user',
                  header: tr('Pengguna', 'User'),
                  sortValue: (log) => log.user_email || '',
                  cell: (log) => <span className="font-semibold text-zinc-900">{log.user_email || 'System'}</span>,
                },
                {
                  id: 'action',
                  header: tr('Aksi', 'Action'),
                  sortValue: (log) => log.action || '',
                  cell: (log) => <Badge variant="info" className="font-mono text-[10px]">{log.action}</Badge>,
                },
                {
                  id: 'entity',
                  header: tr('Entitas', 'Entity'),
                  sortValue: (log) => log.entity_type || '',
                  cell: (log) => <span className="text-zinc-700">{log.entity_type}</span>,
                },
                {
                  id: 'details',
                  header: tr('Detail Perubahan', 'Change Details'),
                  cell: (log) => (
                    <span className="font-mono text-[10px] text-zinc-500 max-w-xs block truncate">
                      {log.new_values || log.old_values || '-'}
                    </span>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      )}
        </div>
      </div>
    </div>
  );
};
