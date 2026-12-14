import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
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
  Bug,
} from 'lucide-react';
import { apiFetch, downloadFile, invalidateApiMeta } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { LOGIN_BANNER_PRESETS, isCustomBannerUrl } from '../components/LoginCoverPanel';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { FormTemplatesManager } from '../components/FormTemplatesManager';
import { ErrorLogsPanel } from '../components/ErrorLogsPanel';
import { TmsReminderSchedulerCard } from '../components/TmsReminderSchedulerCard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  const [activeTab, setActiveTab] = useState<'payroll' | 'attendance' | 'branches' | 'company' | 'modules' | 'templates' | 'audit' | 'errors' | 'departments' | 'notifications'>('payroll');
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
  const [uploadingDocLogo, setUploadingDocLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [testingPurelymailApi, setTestingPurelymailApi] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ status: string; message: string } | null>(null);
  const [apiTestResult, setApiTestResult] = useState<{ status: string; message: string } | null>(null);
  const [smtpTestRecipient, setSmtpTestRecipient] = useState('');
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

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
    const ok = await confirmAction({
      title: tr('Hapus Departemen', 'Delete Department'),
      description: tr(`Hapus departemen "${dept.name}"?`, `Delete department "${dept.name}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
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

  const handleUploadLogoVariant = async (
    variant: 'icon' | 'document',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const setBusy = variant === 'document' ? setUploadingDocLogo : setUploadingLogo;
    const endpoint = variant === 'document' ? '/settings/company/document-logo' : '/settings/company/logo';
    const field = variant === 'document' ? 'document_logo_url' : 'logo_url';
    setBusy(true);
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<any>(endpoint, {
        method: 'POST',
        body: formData,
      });
      const updated = { ...company, [field]: res[field] };
      setCompany(updated);
      updateCompanyLocal({ [field]: res[field] });
      await refreshCompany();
      setMsg({
        type: 'success',
        text:
          res.message ||
          (variant === 'document'
            ? tr('Logo dokumen berhasil diunggah.', 'Full document logo uploaded successfully.')
            : tr('Logo perusahaan berhasil diunggah.', 'Company logo uploaded successfully.')),
      });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal mengunggah logo.', 'Failed to upload logo.') });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogoVariant = async (variant: 'icon' | 'document') => {
    const setBusy = variant === 'document' ? setUploadingDocLogo : setUploadingLogo;
    const endpoint = variant === 'document' ? '/settings/company/document-logo' : '/settings/company/logo';
    const field = variant === 'document' ? 'document_logo_url' : 'logo_url';
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<any>(endpoint, { method: 'DELETE' });
      const updated = { ...company, [field]: null };
      setCompany(updated);
      updateCompanyLocal({ [field]: undefined });
      await refreshCompany();
      setMsg({
        type: 'success',
        text:
          res.message ||
          (variant === 'document'
            ? tr('Logo dokumen berhasil dihapus.', 'Full document logo removed successfully.')
            : tr('Logo perusahaan berhasil dihapus.', 'Company logo removed successfully.')),
      });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghapus logo.', 'Failed to remove logo.') });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectBannerPreset = async (presetId: string) => {
    setUploadingBanner(true);
    setMsg(null);
    try {
      await apiFetch('/settings/company', {
        method: 'PUT',
        body: JSON.stringify({ ...company, login_banner_url: presetId || null }),
      });
      const updated = { ...company, login_banner_url: presetId || null };
      setCompany(updated);
      updateCompanyLocal({ login_banner_url: presetId || undefined });
      await refreshCompany();
      toast.success(tr('Banner login diperbarui.', 'Login banner updated.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan banner login.', 'Failed to save login banner.'));
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleUploadLoginBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error(tr('Ukuran gambar maksimal 4 MB.', 'Maximum image size is 4 MB.'));
      e.target.value = '';
      return;
    }
    setUploadingBanner(true);
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<any>('/settings/company/login-banner', {
        method: 'POST',
        body: formData,
      });
      const updated = { ...company, login_banner_url: res.login_banner_url };
      setCompany(updated);
      updateCompanyLocal({ login_banner_url: res.login_banner_url });
      await refreshCompany();
      toast.success(tr('Banner login kustom berhasil diunggah.', 'Custom login banner uploaded.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunggah banner login.', 'Failed to upload login banner.'));
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleRemoveLoginBanner = async () => {
    setUploadingBanner(true);
    try {
      await apiFetch('/settings/company/login-banner', { method: 'DELETE' });
      const updated = { ...company, login_banner_url: null };
      setCompany(updated);
      updateCompanyLocal({ login_banner_url: undefined });
      await refreshCompany();
      toast.success(tr('Banner login dikembalikan ke default.', 'Login banner reset to default.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menghapus banner login.', 'Failed to remove login banner.'));
    } finally {
      setUploadingBanner(false);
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
    const ok = await confirmAction({
      title: tr('Hapus Cabang', 'Delete Branch'),
      description: tr(`Apakah Anda yakin ingin menghapus cabang "${branchName}"?`, `Are you sure you want to delete the branch "${branchName}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) {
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
      toast.error(tr('Geolokasi tidak didukung oleh peramban Anda.', 'Geolocation is not supported by your browser.'));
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
        toast.error(tr(`Gagal mengambil koordinat GPS: ${err.message}`, `Failed to get GPS coordinates: ${err.message}`));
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
        {
          id: 'errors',
          label: tr('Log Error', 'Error Logs'),
          hint: tr('Error server, background & client', 'Server, background & client errors'),
          icon: Bug,
        },
      ],
    },
  ];

  const activeNavMeta =
    settingsNavGroups.flatMap((g) => g.items).find((i) => i.id === activeTab) ||
    settingsNavGroups[0].items[0];

  return (
    <div className="space-y-6">
      {/* Clean shadcn Settings Page Header */}
      <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t.settings.title}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t.settings.subtitle}</p>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5 px-2.5 py-1 text-xs font-medium">
          <activeNavMeta.icon size={13} className="text-muted-foreground" />
          <span>{activeNavMeta.label}</span>
        </Badge>
      </div>

      {/* Clean Horizontal shadcn Tabs (eliminates cramped double-sidebar) */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
          {settingsNavGroups.flatMap((g) => g.items).map((item) => {
            const Icon = item.icon;
            return (
              <TabsTrigger key={item.id} value={item.id} className="gap-1.5 px-3 py-1.5 text-xs">
                <Icon size={13} />
                <span>{item.label}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <div className="min-w-0 space-y-6">

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          {[0, 1].map((block) => (
            <div
              key={block}
              className="rounded-3xl border border-border bg-card p-6 shadow-2xs"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="h-4 w-56 max-w-[70%] animate-pulse rounded bg-muted" />
                <div className="h-6 w-20 animate-pulse rounded-full bg-muted/70" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {[0, 1, 2, 3, 4, 5].map((field) => (
                  <div key={field} className="space-y-1.5">
                    <div className="h-2.5 w-28 animate-pulse rounded bg-muted" />
                    <div className="h-9 w-full animate-pulse rounded-xl bg-muted/70" />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end border-t border-border pt-3">
                <div className="h-9 w-40 animate-pulse rounded-xl bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: PAYROLL RULES */}
      {!loading && activeTab === 'payroll' && payrollSettings && (
        <form onSubmit={handleSavePayrollSettings} className="space-y-5">
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div>
                  <h3 className="font-bold text-sm text-foreground">{tr('Tarif & Batas Upah BPJS Indonesia', 'BPJS Indonesia Wage Rates & Caps')}</h3>
                  <p className="text-xs text-muted-foreground">
                    {tr('Dapat disesuaikan sewaktu-waktu sesuai ketentuan peraturan pemerintah terbaru tanpa mengubah kode', 'Adjustable at any time to match the latest government regulations without changing code')}
                  </p>
                </div>
                <Badge variant="secondary" className="font-mono text-xs">
                  {tr('Efektif: ', 'Effective: ')}{payrollSettings.effective_date}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS Kesehatan - Perusahaan (%)', 'BPJS Kesehatan - Employer (%)')}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={payrollSettings.bpjs_kesehatan_employer_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_kesehatan_employer_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 4.0%', 'Standard: 4.0%')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS Kesehatan - Pegawai (%)', 'BPJS Kesehatan - Employee (%)')}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={payrollSettings.bpjs_kesehatan_employee_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_kesehatan_employee_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 1.0%', 'Standard: 1.0%')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Batas Maksimal Upah BPJS Kes (Rp)', 'BPJS Kesehatan Max Wage Cap (Rp)')}</Label>
                  <Input
                    type="number"
                    value={payrollSettings.bpjs_kesehatan_wage_cap}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_kesehatan_wage_cap: parseFloat(e.target.value),
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: Rp 12.000.000', 'Standard: Rp 12.000.000')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS TK JHT - Perusahaan (%)', 'BPJS TK JHT - Employer (%)')}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={payrollSettings.bpjs_tk_jht_employer_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_tk_jht_employer_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 3.7%', 'Standard: 3.7%')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS TK JHT - Pegawai (%)', 'BPJS TK JHT - Employee (%)')}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={payrollSettings.bpjs_tk_jht_employee_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_tk_jht_employee_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 2.0%', 'Standard: 2.0%')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS TK JP (Pensiun) - Pegawai (%)', 'BPJS TK JP (Pension) - Employee (%)')}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={payrollSettings.bpjs_tk_jp_employee_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_tk_jp_employee_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 1.0%', 'Standard: 1.0%')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Batas Maksimal Upah JP (Rp)', 'JP Max Wage Cap (Rp)')}</Label>
                  <Input
                    type="number"
                    value={payrollSettings.bpjs_tk_jp_wage_cap}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_tk_jp_wage_cap: parseFloat(e.target.value),
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Batas 2026: Rp 10.042.300', '2026 Cap: Rp 10.042.300')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS TK JKK - Perusahaan (%)', 'BPJS TK JKK - Employer (%)')}</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    value={payrollSettings.bpjs_tk_jkk_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_tk_jkk_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar Kelompok 1: 0.24%', 'Standard Group 1: 0.24%')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('BPJS TK JKM - Perusahaan (%)', 'BPJS TK JKM - Employer (%)')}</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={payrollSettings.bpjs_tk_jkm_rate * 100}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        bpjs_tk_jkm_rate: parseFloat(e.target.value) / 100,
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 0.30%', 'Standard: 0.30%')}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Overtime & Deduction Rules */}
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-bold text-sm text-foreground border-b border-border pb-3">
                {tr('Perhitungan Lembur (UU Ketenagakerjaan / PP 35/2021) & Pemotong Keterlambatan', 'Overtime Calculation (Labor Law / PP 35/2021) & Late Deduction')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Pembagi Upah Lembur (Divider)', 'Overtime Wage Divider')}</Label>
                  <Input
                    type="number"
                    value={payrollSettings.overtime_divider}
                    onChange={(e) =>
                      setPayrollSettings({ ...payrollSettings, overtime_divider: parseFloat(e.target.value) })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 173 (Upah Sejam = Gaji / 173)', 'Standard: 173 (Hourly Wage = Salary / 173)')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Lembur Jam Pertama (Hari Kerja)', 'Overtime First Hour (Workday)')}</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={payrollSettings.overtime_weekday_first_hour_mult}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        overtime_weekday_first_hour_mult: parseFloat(e.target.value),
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 1.5x upah sejam', 'Standard: 1.5x hourly wage')}</span>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Lembur Jam Berikutnya (Hari Kerja)', 'Overtime Subsequent Hours (Workday)')}</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={payrollSettings.overtime_weekday_next_hour_mult}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        overtime_weekday_next_hour_mult: parseFloat(e.target.value),
                      })
                    }
                    className="font-bold"
                  />
                  <span className="text-[10px] text-muted-foreground">{tr('Standar: 2.0x upah sejam', 'Standard: 2.0x hourly wage')}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-border grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
                  <Label htmlFor="lateDed" className="text-foreground font-semibold cursor-pointer">
                    {tr('Aktifkan Pemotongan Gaji untuk Keterlambatan', 'Enable Salary Deduction for Lateness')}
                  </Label>
                  <Switch
                    id="lateDed"
                    checked={payrollSettings.late_deduction_enabled === 1}
                    onCheckedChange={(checked) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        late_deduction_enabled: checked ? 1 : 0,
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
                  <Label htmlFor="cbDeduct" className="text-foreground font-semibold cursor-pointer">
                    {tr('Cuti Bersama Pemerintah Memotong Saldo Cuti Tahunan', 'Government Collective Leave Deducts Annual Leave Balance')}
                  </Label>
                  <Switch
                    id="cbDeduct"
                    checked={payrollSettings.cuti_bersama_deducts_annual === 1}
                    onCheckedChange={(checked) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        cuti_bersama_deducts_annual: checked ? 1 : 0,
                      })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* THR Progressif & Tunjangan Cuti */}
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-bold text-sm text-foreground border-b border-border pb-3">
                {tr('THR Progressif & Tunjangan Cuti Tahunan', 'Progressive THR & Annual Leave Allowance')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <Label className="block text-foreground font-semibold mb-1">
                    {tr('Tier THR Progressif (JSON: min_years, multiplier)', 'Progressive THR Tiers (JSON array)')}
                  </Label>
                  <Textarea
                    rows={3}
                    value={payrollSettings.thr_progressive_tiers_json || ''}
                    onChange={(e) =>
                      setPayrollSettings({ ...payrollSettings, thr_progressive_tiers_json: e.target.value })
                    }
                    placeholder='[{"min_years": 3, "multiplier": 1.25}, {"min_years": 5, "multiplier": 1.5}]'
                    className="font-mono text-[11px]"
                  />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
                    <Label htmlFor="leaveAllow" className="text-foreground font-semibold cursor-pointer">
                      {tr('Aktifkan Tunjangan Cuti Tahunan (Uang Cuti)', 'Enable Annual Leave Allowance')}
                    </Label>
                    <Switch
                      id="leaveAllow"
                      checked={Boolean(payrollSettings.leave_allowance_enabled)}
                      onCheckedChange={(checked) =>
                        setPayrollSettings({ ...payrollSettings, leave_allowance_enabled: checked ? 1 : 0 })
                      }
                    />
                  </div>
                  <div>
                    <Label className="block text-foreground font-semibold mb-1">
                      {tr('Pengali Uang Cuti (x Gaji Pokok)', 'Leave Allowance Multiplier (x Base Salary)')}
                    </Label>
                    <Input
                      type="number"
                      step="0.05"
                      value={payrollSettings.leave_allowance_multiplier ?? 0.5}
                      onChange={(e) =>
                        setPayrollSettings({ ...payrollSettings, leave_allowance_multiplier: parseFloat(e.target.value) })
                      }
                      className="font-bold"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit">
              <Save size={15} />
              <span>{tr('Simpan Konfigurasi Payroll', 'Save Payroll Configuration')}</span>
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: BRANCHES & GEOFENCE (FULL CRUD) */}
      {!loading && activeTab === 'branches' && (
        <div className="space-y-4">
          <Card className="rounded-3xl">
            <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-foreground text-sm">{tr('Kelola Kantor Cabang & Geofence', 'Manage Branch Offices & Geofence')}</h3>
                <p className="text-xs text-muted-foreground">
                  {tr('Atur titik koordinat GPS presensi, radius validasi geofence, dan standar UMK/UMP per cabang.', 'Set attendance GPS coordinates, geofence validation radius, and UMK/UMP standards per branch.')}
                </p>
              </div>
              <Button type="button" onClick={() => setShowAddBranchModal(true)}>
                <Plus size={15} />
                <span>{tr('Tambah Cabang Baru', 'Add New Branch')}</span>
              </Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {branches.map((b) => (
              <Card key={b.id} className="rounded-3xl">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin size={18} className="text-primary shrink-0" />
                      <div>
                        <h3 className="font-extrabold text-foreground text-sm">{b.name}</h3>
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          {b.timezone || 'Asia/Jakarta'}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedBranch({ ...b })}
                        className="h-7 px-2.5 text-xs text-primary"
                      >
                        <Edit2 size={13} />
                        <span>{tr('Ubah', 'Edit')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteBranch(b.id, b.name)}
                        disabled={deletingBranchId === b.id}
                        className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 size={13} />
                        <span>{deletingBranchId === b.id ? '...' : tr('Hapus', 'Delete')}</span>
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{b.address || tr('Alamat Cabang belum diatur', 'Branch address is not set')}</p>

                  <div className="bg-muted/40 p-3 rounded-2xl grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[10px]">{tr('Koordinat GPS', 'GPS Coordinates')}</span>
                      <span className="font-mono font-bold text-foreground text-[11px] block truncate">
                        {Number(b.radius_meters) === 0
                          ? tr('Online / Remote', 'Online / Remote')
                          : `${typeof b.latitude === 'number' ? b.latitude.toFixed(4) : b.latitude}, ${typeof b.longitude === 'number' ? b.longitude.toFixed(4) : b.longitude}`}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px]">{tr('Radius Geofence', 'Geofence Radius')}</span>
                      <span className="font-bold text-foreground">
                        {Number(b.radius_meters) === 0 ? tr('Online Workforce (WFA)', 'Online Workforce (WFA)') : `${b.radius_meters} Meter`}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px]">{tr('UMK Wilayah', 'Regional UMK')}</span>
                      <span className="font-bold text-foreground">{formatCurrency(b.umk_amount)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* CREATE BRANCH MODAL */}
          <Dialog open={showAddBranchModal} onOpenChange={(open) => !open && setShowAddBranchModal(false)}>
            <DialogContent className="max-w-md p-6 space-y-4">
              <DialogHeader className="px-0 pt-0">
                <DialogTitle>{tr('Tambah Cabang Baru', 'Add New Branch')}</DialogTitle>
              </DialogHeader>

              <form onSubmit={handleCreateBranch} className="space-y-3 text-xs max-h-[75vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
                  <Button
                    type="button"
                    variant={newBranch.radius_meters > 0 ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() =>
                      setNewBranch((prev) => ({
                        ...prev,
                        radius_meters: prev.radius_meters === 0 ? 100 : prev.radius_meters,
                      }))
                    }
                    className={`h-8 text-[11px] font-bold ${newBranch.radius_meters > 0 ? 'bg-card shadow-2xs' : ''}`}
                  >
                    {tr('Kantor Fisik (GPS)', 'Physical Office (GPS)')}
                  </Button>
                  <Button
                    type="button"
                    variant={newBranch.radius_meters === 0 ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() =>
                      setNewBranch((prev) => ({
                        ...prev,
                        name: prev.name.trim() ? prev.name : 'Online Workforce',
                        address: prev.address.trim() ? prev.address : 'Remote / Work From Anywhere',
                        radius_meters: 0,
                      }))
                    }
                    className="h-8 text-[11px] font-bold"
                  >
                    {tr('Online Workforce', 'Online Workforce')}
                  </Button>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Nama Cabang *', 'Branch Name *')}</Label>
                  <Input
                    type="text"
                    required
                    placeholder={tr('Contoh: Kantor Cabang Bandung atau Online Workforce', 'Example: Bandung Office or Online Workforce')}
                    value={newBranch.name}
                    onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                  />
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Alamat / Keterangan', 'Address / Notes')}</Label>
                  <Input
                    type="text"
                    placeholder={tr('Contoh: Jl. Dago Atas No. 88 atau Remote (WFA)', 'Example: Office address or Remote (WFA)')}
                    value={newBranch.address}
                    onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })}
                  />
                </div>

                {newBranch.radius_meters === 0 ? (
                  <div className="rounded-2xl border border-primary/20 bg-primary/10 p-3 text-[11px] text-foreground">
                    {tr(
                      'Mode Online Workforce: Karyawan di cabang ini dapat presensi dari mana saja (WFA) tanpa batasan radius geofence kantor.',
                      'Online Workforce mode: Employees assigned to this branch can clock in/out from anywhere (WFA) without office geofence restrictions.'
                    )}
                  </div>
                ) : (
                  <div className="bg-muted/30 p-3 rounded-2xl border border-border space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground text-[11px]">{tr('Koordinat Titik Presensi', 'Attendance Point Coordinates')}</span>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => handleGetGps('new')}
                        disabled={gettingGps}
                        className="h-auto p-0 text-[11px] font-bold"
                      >
                        <Navigation size={12} />
                        <span>{gettingGps ? tr('Mendeteksi...', 'Detecting...') : tr('Ambil Lokasi Saat Ini (GPS)', 'Get Current Location (GPS)')}</span>
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="block text-muted-foreground text-[10px] mb-0.5">Latitude</Label>
                        <Input
                          type="number"
                          step="0.000001"
                          required
                          value={newBranch.latitude}
                          onChange={(e) => setNewBranch({ ...newBranch, latitude: parseFloat(e.target.value) || 0 })}
                          className="h-8 font-mono"
                        />
                      </div>
                      <div>
                        <Label className="block text-muted-foreground text-[10px] mb-0.5">Longitude</Label>
                        <Input
                          type="number"
                          step="0.000001"
                          required
                          value={newBranch.longitude}
                          onChange={(e) => setNewBranch({ ...newBranch, longitude: parseFloat(e.target.value) || 0 })}
                          className="h-8 font-mono"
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
                      className="h-52 w-full overflow-hidden rounded-xl border border-border"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      {tr('Klik peta atau geser pin untuk memilih titik presensi.', 'Click the map or drag the pin to choose the attendance point.')}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {newBranch.radius_meters > 0 && (
                    <div>
                      <Label className="block text-foreground font-semibold mb-1">{tr('Radius Geofence (Meter)', 'Geofence Radius (Meters)')}</Label>
                      <Input
                        type="number"
                        min="10"
                        max="5000"
                        required
                        value={newBranch.radius_meters}
                        onChange={(e) => setNewBranch({ ...newBranch, radius_meters: parseInt(e.target.value, 10) || 100 })}
                        className="font-bold"
                      />
                    </div>
                  )}
                  <div>
                    <Label className="block text-foreground font-semibold mb-1">{tr('Zona Waktu (Timezone)', 'Time Zone (Timezone)')}</Label>
                    <Select value={newBranch.timezone} onValueChange={(v) => setNewBranch({ ...newBranch, timezone: v })}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Asia/Jakarta">WIB (Asia/Jakarta)</SelectItem>
                        <SelectItem value="Asia/Makassar">WITA (Asia/Makassar)</SelectItem>
                        <SelectItem value="Asia/Jayapura">WIT (Asia/Jayapura)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('Standar UMK / UMP Wilayah (Rp)', 'Regional UMK / UMP Standard (Rp)')}</Label>
                  <Input
                    type="number"
                    step="50000"
                    required
                    value={newBranch.umk_amount}
                    onChange={(e) => setNewBranch({ ...newBranch, umk_amount: parseFloat(e.target.value) || 0 })}
                    className="font-bold"
                  />
                </div>

                <div>
                  <Label className="block text-foreground font-semibold mb-1">{tr('IP / CIDR Wi-Fi Kantor (Opsional)', 'Allowed Office IP / CIDR (Optional)')}</Label>
                  <Input
                    type="text"
                    placeholder="e.g. 203.0.113.10, 192.168.1.0/24"
                    value={(newBranch as any).allowed_ips || ''}
                    onChange={(e) => setNewBranch({ ...newBranch, allowed_ips: e.target.value } as any)}
                    className="font-mono text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-border">
                  <Button type="button" variant="outline" onClick={() => setShowAddBranchModal(false)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit" disabled={creatingBranch}>
                    {creatingBranch ? tr('Menyimpan...', 'Saving...') : tr('Simpan Cabang Baru', 'Save New Branch')}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          {/* EDIT BRANCH MODAL */}
          <Dialog open={Boolean(selectedBranch)} onOpenChange={(open) => !open && setSelectedBranch(null)}>
            <DialogContent className="max-w-md p-6 space-y-4">
              {selectedBranch && (
                <>
                  <DialogHeader className="px-0 pt-0">
                    <DialogTitle>{tr('Ubah Lokasi & Geofence Cabang', 'Edit Branch Location & Geofence')}</DialogTitle>
                  </DialogHeader>

                  <form onSubmit={handleUpdateBranch} className="space-y-3 text-xs max-h-[75vh] overflow-y-auto pr-1">
                    <div>
                      <Label className="block text-foreground font-semibold mb-1">{tr('Nama Cabang', 'Branch Name')}</Label>
                      <Input
                        type="text"
                        required
                        value={selectedBranch.name}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, name: e.target.value })}
                        className="font-bold"
                      />
                    </div>

                    <div>
                      <Label className="block text-foreground font-semibold mb-1">{tr('Alamat Lengkap', 'Full Address')}</Label>
                      <Input
                        type="text"
                        value={selectedBranch.address || ''}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, address: e.target.value })}
                      />
                    </div>

                    <div className="bg-muted/30 p-3 rounded-2xl border border-border space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground text-[11px]">{tr('Koordinat Titik Presensi', 'Attendance Point Coordinates')}</span>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => handleGetGps('edit')}
                          disabled={gettingGps}
                          className="h-auto p-0 text-[11px] font-bold"
                        >
                          <Navigation size={12} />
                          <span>{gettingGps ? tr('Mendeteksi...', 'Detecting...') : tr('Ambil Lokasi Saat Ini (GPS)', 'Get Current Location (GPS)')}</span>
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="block text-muted-foreground text-[10px] mb-0.5">Latitude</Label>
                          <Input
                            type="number"
                            step="0.000001"
                            required
                            value={selectedBranch.latitude}
                            onChange={(e) => setSelectedBranch({ ...selectedBranch, latitude: parseFloat(e.target.value) || 0 })}
                            className="h-8 font-mono"
                          />
                        </div>
                        <div>
                          <Label className="block text-muted-foreground text-[10px] mb-0.5">Longitude</Label>
                          <Input
                            type="number"
                            step="0.000001"
                            required
                            value={selectedBranch.longitude}
                            onChange={(e) => setSelectedBranch({ ...selectedBranch, longitude: parseFloat(e.target.value) || 0 })}
                            className="h-8 font-mono"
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
                        className="h-52 w-full overflow-hidden rounded-xl border border-border"
                      />
                      <p className="text-[10px] text-muted-foreground">
                        {tr('Klik peta atau geser pin untuk memilih titik presensi.', 'Click the map or drag the pin to choose the attendance point.')}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="block text-foreground font-semibold mb-1">{tr('Radius Geofence (Meter)', 'Geofence Radius (Meters)')}</Label>
                        <Input
                          type="number"
                          min="10"
                          max="5000"
                          required
                          value={selectedBranch.radius_meters}
                          onChange={(e) => setSelectedBranch({ ...selectedBranch, radius_meters: parseInt(e.target.value, 10) || 100 })}
                          className="font-bold"
                        />
                      </div>
                      <div>
                        <Label className="block text-foreground font-semibold mb-1">{tr('Zona Waktu', 'Time Zone')}</Label>
                        <Select
                          value={selectedBranch.timezone || 'Asia/Jakarta'}
                          onValueChange={(v) => setSelectedBranch({ ...selectedBranch, timezone: v })}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Asia/Jakarta">WIB (Asia/Jakarta)</SelectItem>
                            <SelectItem value="Asia/Makassar">WITA (Asia/Makassar)</SelectItem>
                            <SelectItem value="Asia/Jayapura">WIT (Asia/Jayapura)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <Label className="block text-foreground font-semibold mb-1">{tr('Standar UMK / UMP Wilayah (Rp)', 'Regional UMK / UMP Standard (Rp)')}</Label>
                      <Input
                        type="number"
                        step="50000"
                        required
                        value={selectedBranch.umk_amount}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, umk_amount: parseFloat(e.target.value) || 0 })}
                        className="font-bold"
                      />
                    </div>

                    <div>
                      <Label className="block text-foreground font-semibold mb-1">{tr('IP / CIDR Wi-Fi Kantor (Opsional)', 'Allowed Office IP / CIDR (Optional)')}</Label>
                      <Input
                        type="text"
                        placeholder="e.g. 203.0.113.10, 192.168.1.0/24"
                        value={selectedBranch.allowed_ips || ''}
                        onChange={(e) => setSelectedBranch({ ...selectedBranch, allowed_ips: e.target.value })}
                        className="font-mono text-xs"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-border">
                      <Button type="button" variant="outline" onClick={() => setSelectedBranch(null)}>
                        {tr('Batal', 'Cancel')}
                      </Button>
                      <Button type="submit">
                        {tr('Simpan Perubahan', 'Save Changes')}
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* TAB: DEPARTMENTS */}
      {!loading && activeTab === 'departments' && (
        <div className="space-y-4">
          <Card className="rounded-3xl">
            <CardContent className="p-5 space-y-4">
              <div>
                <h3 className="font-bold text-sm text-foreground">{tr('Manajemen Departemen', 'Department Management')}</h3>
                <p className="text-xs text-muted-foreground">
                  {tr('Tambah, ubah, dan hapus departemen perusahaan.', 'Add, edit, and delete company departments.')}
                </p>
              </div>

              <form onSubmit={handleSaveDepartment} className="flex flex-col sm:flex-row gap-2 text-xs">
                <Input
                  type="text"
                  required
                  placeholder={tr('Nama departemen', 'Department name')}
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="flex-1"
                />
                <Input
                  type="text"
                  placeholder={tr('Kode (opsional)', 'Code (optional)')}
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                  className="w-full sm:w-40 font-mono"
                />
                <Button type="submit" disabled={deptBusy}>
                  {deptForm.id ? tr('Simpan', 'Save') : tr('Tambah', 'Add')}
                </Button>
                {deptForm.id && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeptForm({ id: '', name: '', code: '' })}
                  >
                    {tr('Batal', 'Cancel')}
                  </Button>
                )}
              </form>

              <div className="divide-y divide-border rounded-xl border border-border">
                {departments.length === 0 ? (
                  <p className="p-4 text-center text-xs text-muted-foreground">
                    {tr('Belum ada departemen.', 'No departments yet.')}
                  </p>
                ) : (
                  departments.map((dept) => (
                    <div key={dept.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground">{dept.name}</span>
                        {dept.code && <span className="ml-1.5 text-muted-foreground">· {dept.code}</span>}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeptForm({ id: dept.id, name: dept.name, code: dept.code || '' })}
                          className="h-7 px-2 text-primary"
                        >
                          {tr('Ubah', 'Edit')}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteDepartment(dept)}
                          className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          {tr('Hapus', 'Delete')}
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: ATTENDANCE & SELFIE POLICY */}
      {!loading && activeTab === 'attendance' && (
        <form onSubmit={handleSaveAttendancePolicy} className="space-y-6">
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-6">
              <div>
                <h3 className="font-bold text-base text-foreground">{t.settings.selfiePolicyTitle}</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {t.settings.selfiePolicySubtitle}
                </p>
              </div>

              <div className="space-y-4">
                {/* Option 1: Selfie Requirement (Toggleable by Admin) */}
                <div className="flex items-start gap-4 p-4 rounded-2xl border border-border bg-muted/30">
                  <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0">
                    <Camera size={20} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-4">
                      <Label htmlFor="selfie_toggle" className="font-semibold text-sm text-foreground cursor-pointer">
                        {t.settings.requireSelfieLabel}
                      </Label>
                      <Switch
                        id="selfie_toggle"
                        checked={attendancePolicy.require_selfie}
                        onCheckedChange={(checked) =>
                          setAttendancePolicy({ ...attendancePolicy, require_selfie: checked })
                        }
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {attendancePolicy.require_selfie ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          {t.settings.requireSelfieActive}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {t.settings.requireSelfieOptional}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Option 2: Location Requirement (Strict - Cannot be disabled) */}
                <div className="flex items-start gap-4 p-4 rounded-2xl border border-border bg-muted/30">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                    <MapPin size={20} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-foreground">
                        {t.settings.gpsPolicyTitle}
                      </span>
                      <Badge variant="success" className="text-[11px]">
                        {t.settings.gpsAlwaysMandatory}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {t.settings.gpsPolicyDesc}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-foreground">
                      {tr('Anti-Fake GPS & Keamanan Perangkat', 'Anti-Fake GPS & Device Security')}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {tr(
                        'Deteksi mock location, aplikasi Fake GPS, perangkat root, anomali kecepatan GPS (teleport), dan pengikatan perangkat.',
                        'Detect mock locations, Fake GPS apps, rooted devices, GPS speed jumps (teleport), and device binding.'
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label className="block text-xs font-semibold text-foreground mb-1">
                      {tr('Mode Anti-Fake GPS', 'Anti-Fake GPS Mode')}
                    </Label>
                    <Select
                      value={securityPolicy.anti_fake_gps_mode}
                      onValueChange={(v) =>
                        setSecurityPolicy({ ...securityPolicy, anti_fake_gps_mode: v as any })
                      }
                    >
                      <SelectTrigger className="w-full text-xs font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="block">{tr('Blokir & Catat (Rekomendasi)', 'Block & Log (Recommended)')}</SelectItem>
                        <SelectItem value="warn_and_log">{tr('Izinkan tapi Catat Peringatan', 'Allow & Flag Alert')}</SelectItem>
                        <SelectItem value="off">{tr('Nonaktif', 'Off')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="block text-xs font-semibold text-foreground mb-1">
                      {tr('Batas Kecepatan Perpindahan GPS (km/jam)', 'Max GPS Travel Speed (km/h)')}
                    </Label>
                    <Input
                      type="number"
                      min={50}
                      value={securityPolicy.max_travel_speed_kmh}
                      onChange={(e) =>
                        setSecurityPolicy({ ...securityPolicy, max_travel_speed_kmh: Number(e.target.value) || 250 })
                      }
                      className="text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3.5 py-2.5">
                    <span className="text-xs font-medium text-foreground">{tr('Blokir perangkat Root / Modifikasi', 'Block Rooted Devices')}</span>
                    <Switch
                      checked={securityPolicy.block_rooted_devices}
                      onCheckedChange={(checked) => setSecurityPolicy({ ...securityPolicy, block_rooted_devices: checked })}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3.5 py-2.5">
                    <span className="text-xs font-medium text-foreground">{tr('Ikat 1 Perangkat per Karyawan (Anti-Titip Absen)', 'Enforce 1 Device per Employee')}</span>
                    <Switch
                      checked={securityPolicy.enforce_device_binding}
                      onCheckedChange={(checked) => setSecurityPolicy({ ...securityPolicy, enforce_device_binding: checked })}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3.5 py-2.5">
                    <span className="text-xs font-medium text-foreground">{tr('Wajibkan IP / Wi-Fi Kantor (Cabang dengan daftar IP)', 'Require Office IP / Wi-Fi (Branches with IP allowlist)')}</span>
                    <Switch
                      checked={securityPolicy.require_office_ip}
                      onCheckedChange={(checked) => setSecurityPolicy({ ...securityPolicy, require_office_ip: checked })}
                    />
                  </div>
                </div>
              </div>

              {securityEvents.length > 0 && (
                <div className="p-4 rounded-2xl border border-destructive/30 bg-destructive/10 space-y-2">
                  <div className="text-xs font-bold text-destructive uppercase tracking-wider">
                    {tr('Log Peringatan Keamanan Terbaru', 'Recent Security Alerts')} ({securityEvents.length})
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {securityEvents.slice(0, 10).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 text-xs bg-card px-3 py-2 rounded-xl border border-destructive/20">
                        <div>
                          <span className="font-bold text-foreground">{ev.full_name || ev.employee_id || '-'}</span>
                          <Badge variant="destructive" className="ml-2 text-[10px]">
                            {ev.event_type}
                          </Badge>
                          {ev.device_label && <span className="ml-2 text-muted-foreground">{ev.device_label}</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          {ev.event_type === 'DEVICE_MISMATCH' && ev.employee_id && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                await apiFetch(`/employees/${ev.employee_id}/unbind-device`, { method: 'POST' });
                                setMsg({ type: 'success', text: tr('Perangkat karyawan direset.', 'Employee device unbound.') });
                                refreshSecurityEvents();
                              }}
                              className="h-6 px-2 text-[10px] border-destructive/30 text-destructive hover:bg-destructive/10"
                            >
                              {tr('Reset Perangkat', 'Unbind Device')}
                            </Button>
                          )}
                          <span className="text-[11px] text-muted-foreground">{String(ev.created_at || '').slice(0, 16)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-4 border-t border-border">
                <Button type="submit">
                  <Save size={15} />
                  <span>{t.settings.saveAttendancePolicy}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {/* TAB 3: COMPANY & PURELYMAIL */}
      {!loading && activeTab === 'company' && company && (
        <form onSubmit={handleSaveCompany} className="space-y-4">
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h3 className="font-bold text-sm text-foreground">{tr('Identitas & Branding Badan Usaha', 'Company Identity & Branding')}</h3>
                  <p className="text-xs text-muted-foreground">
                    {tr('Nama perusahaan di bawah ini akan menggantikan branding openHR pada seluruh antarmuka aplikasi.', 'The company name below replaces the openHR branding across the entire application interface.')}
                  </p>
                </div>
                <Button type="submit" disabled={savingCompany}>
                  <Save size={14} />
                  <span>{savingCompany ? tr('Menyimpan...', 'Saving...') : tr('Simpan Profil Perusahaan', 'Save Company Profile')}</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="p-4 rounded-2xl border border-border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-14 w-16 px-2 bg-card rounded-xl border border-border flex items-center justify-center overflow-hidden shrink-0">
                      {company.logo_url ? (
                        <img src={company.logo_url} alt={company.name || 'Company Icon'} className="max-h-10 w-auto object-contain" />
                      ) : (
                        <img src="/openhr-icon.png" alt="openHR" className="h-9 w-9 object-contain" />
                      )}
                    </div>
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-foreground">{tr('Ikon Aplikasi / Logo Ringkas', 'App Icon / Compact Logo')}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {tr(
                          'Untuk Sidebar, Login, Favicon & Kartu ID. Maks 2 MB.',
                          'For Sidebar, Login, Favicon & ID Card. Max 2 MB.'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button asChild size="sm">
                      <label className="cursor-pointer">
                        <Upload size={14} />
                        <span>{uploadingLogo ? tr('Mengunggah...', 'Uploading...') : tr('Unggah', 'Upload')}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={(e) => handleUploadLogoVariant('icon', e)}
                          disabled={uploadingLogo}
                          className="hidden"
                        />
                      </label>
                    </Button>
                    {company.logo_url && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveLogoVariant('icon')}
                        disabled={uploadingLogo}
                        className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 size={13} />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-14 min-w-[120px] max-w-[180px] px-3 bg-white rounded-xl border border-border flex items-center justify-center overflow-hidden shrink-0">
                      {company.document_logo_url ? (
                        <img src={company.document_logo_url} alt={company.name || 'Full Logo'} className="max-h-10 w-auto object-contain" />
                      ) : company.logo_url ? (
                        <img src={company.logo_url} alt={company.name || 'Fallback Logo'} className="max-h-9 w-auto object-contain opacity-60" />
                      ) : (
                        <span className="text-[11px] text-slate-400">{tr('Opsional', 'Optional')}</span>
                      )}
                    </div>
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-foreground">{tr('Logo Lengkap / Kop Surat (PDF)', 'Full Logo / Letterhead (PDFs)')}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {tr(
                          'Logo horizontal untuk Offer Letter, Slip Gaji & Form Cuti.',
                          'Wide banner logo for Offer Letters, Payslips & Leave Forms.'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button asChild size="sm">
                      <label className="cursor-pointer">
                        <Upload size={14} />
                        <span>{uploadingDocLogo ? tr('Mengunggah...', 'Uploading...') : tr('Unggah', 'Upload')}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={(e) => handleUploadLogoVariant('document', e)}
                          disabled={uploadingDocLogo}
                          className="hidden"
                        />
                      </label>
                    </Button>
                    {company.document_logo_url && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveLogoVariant('document')}
                        disabled={uploadingDocLogo}
                        className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 size={13} />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Login Page Side Banner Selector */}
                <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-bold text-foreground">
                        {tr('Banner Samping Halaman Login', 'Login Page Side Banner')}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {tr(
                          'Pilih tema bawaan atau unggah gambar kustom untuk sisi kanan halaman Login & Reset Password (Maks 4 MB).',
                          'Choose a stock theme or upload a custom image for the Login & Reset Password side panel (Max 4 MB).'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button asChild size="sm" variant="outline">
                        <label className="cursor-pointer">
                          <Upload size={14} />
                          <span>{uploadingBanner ? tr('Mengunggah...', 'Uploading...') : tr('Gambar Kustom', 'Custom Image')}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleUploadLoginBanner}
                            disabled={uploadingBanner}
                            className="hidden"
                          />
                        </label>
                      </Button>
                      {isCustomBannerUrl(company.login_banner_url) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleRemoveLoginBanner}
                          disabled={uploadingBanner}
                          className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 size={13} />
                        </Button>
                      )}
                    </div>
                  </div>

                  {isCustomBannerUrl(company.login_banner_url) && (
                    <div className="relative h-28 w-full overflow-hidden rounded-xl border border-primary ring-2 ring-primary/30">
                      <img
                        src={company.login_banner_url}
                        alt="Login Banner"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {tr('Gambar Kustom Aktif', 'Active Custom Image')}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {LOGIN_BANNER_PRESETS.map((preset) => {
                      const currentVal = String(company.login_banner_url || '').trim();
                      const isActive = !isCustomBannerUrl(currentVal) && currentVal === preset.id;
                      return (
                        <button
                          key={preset.id || 'default'}
                          type="button"
                          disabled={uploadingBanner}
                          onClick={() => handleSelectBannerPreset(preset.id)}
                          className={`group relative overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                            isActive
                              ? 'border-primary ring-2 ring-primary/30'
                              : 'border-border hover:border-foreground/40'
                          }`}
                        >
                          <div
                            className={`h-14 w-full ${preset.id ? '' : 'bg-muted'}`}
                            style={preset.id ? preset.backgroundStyle : undefined}
                          />
                          <div className="bg-background px-2 py-1 text-[10px] font-semibold text-foreground truncate">
                            {tr(preset.labelId, preset.labelEn)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Nama Brand Perusahaan (Tampil di Aplikasi / Navbar / Login) *', 'Company Brand Name (Shown in App / Navbar / Login) *')}
                  </Label>
                  <Input
                    type="text"
                    required
                    value={company.name || ''}
                    onChange={(e) => setCompany({ ...company, name: e.target.value })}
                    placeholder={tr('Contoh: PT Maju Jaya Sentosa', 'Example: PT Maju Jaya Sentosa')}
                    className="font-bold"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Nama Legal Badan Usaha (PT / CV / Firma)', 'Legal Entity Name (PT / CV / Firm)')}
                  </Label>
                  <Input
                    type="text"
                    value={company.legal_name || ''}
                    onChange={(e) => setCompany({ ...company, legal_name: e.target.value })}
                    placeholder={tr('Contoh: PT Maju Jaya Sentosa Tbk', 'Example: PT Maju Jaya Sentosa Tbk')}
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('NPWP Perusahaan', 'Company NPWP')}
                  </Label>
                  <Input
                    type="text"
                    value={company.npwp || ''}
                    onChange={(e) => setCompany({ ...company, npwp: e.target.value })}
                    placeholder="01.234.567.8-012.000"
                    className="font-mono"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Email Resmi Perusahaan', 'Official Company Email')}
                  </Label>
                  <Input
                    type="email"
                    value={company.email || ''}
                    onChange={(e) => setCompany({ ...company, email: e.target.value })}
                    placeholder="hr@perusahaan.co.id"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Kode Badan Usaha BPJS Kesehatan', 'BPJS Kesehatan Company Code')}
                  </Label>
                  <Input
                    type="text"
                    value={company.bpjs_kesehatan_code || ''}
                    onChange={(e) => setCompany({ ...company, bpjs_kesehatan_code: e.target.value })}
                    placeholder="00012345"
                    className="font-mono"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Kode Pendaftaran BPJS Ketenagakerjaan', 'BPJS Ketenagakerjaan Registration Code')}
                  </Label>
                  <Input
                    type="text"
                    value={company.bpjs_tk_code || ''}
                    onChange={(e) => setCompany({ ...company, bpjs_tk_code: e.target.value })}
                    placeholder="99887766"
                    className="font-mono"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Nomor Telepon Kantor', 'Office Phone Number')}
                  </Label>
                  <Input
                    type="text"
                    value={company.phone || ''}
                    onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                    placeholder="+62 21 555 1234"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground block text-xs font-semibold mb-1">
                    {tr('Alamat Kantor Pusat', 'Head Office Address')}
                  </Label>
                  <Input
                    type="text"
                    value={company.address || ''}
                    onChange={(e) => setCompany({ ...company, address: e.target.value })}
                    placeholder="Jl. Jend. Sudirman Kav. 52, Jakarta"
                  />
                </div>
              </div>

              {/* Primary Brand / Mobile Theme Color */}
              {(() => {
                const activeHex = normalizeHexColor(company.primary_color || DEFAULT_PRIMARY_COLOR);
                const previewPalette = generateThemePalette(activeHex);
                return (
                  <div className="pt-4 border-t border-border space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Label className="text-foreground block text-xs font-bold">
                          {tr('Warna Utama Aplikasi & Mobile ESS', 'Primary Brand & Mobile ESS Theme Color')}
                        </Label>
                        <p className="text-[11px] text-muted-foreground">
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
                          <Button
                            key={preset.hex}
                            type="button"
                            size="sm"
                            variant={selected ? 'default' : 'outline'}
                            onClick={() => setCompany({ ...company, primary_color: preset.hex })}
                            title={preset.name}
                            className="h-8 rounded-full px-2.5 text-[11px]"
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                              style={{ backgroundColor: preset.hex }}
                            />
                            <span>{preset.name}</span>
                          </Button>
                        );
                      })}

                      <div className="inline-flex items-center gap-1.5 bg-muted/40 border border-border rounded-full px-2.5 py-1">
                        <input
                          type="color"
                          value={activeHex}
                          onChange={(e) => setCompany({ ...company, primary_color: e.target.value.toUpperCase() })}
                          className="w-6 h-6 rounded-full border-0 bg-transparent cursor-pointer p-0"
                          aria-label={tr('Pilih warna kustom', 'Pick custom color')}
                        />
                        <Input
                          type="text"
                          value={company.primary_color || activeHex}
                          onChange={(e) => setCompany({ ...company, primary_color: e.target.value })}
                          placeholder="#E12D53"
                          maxLength={7}
                          className="h-6 w-20 border-0 bg-transparent p-0 text-xs font-mono font-bold shadow-none focus-visible:ring-0"
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          {/* 1. Custom Web App Domain */}
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-2 text-foreground font-bold text-sm border-b border-border pb-3">
                <Building size={18} className="text-primary" />
                <span>{tr('Domain Aplikasi Web (App Domain)', 'Web App Custom Domain (App Domain)')}</span>
              </div>
              <div className="text-xs">
                <Label className="text-foreground block text-xs font-semibold mb-1">
                  {tr('Custom Domain Aplikasi Web', 'Web App Custom Domain')}
                </Label>
                <Input
                  type="text"
                  value={company.custom_domain || ''}
                  onChange={(e) => setCompany({ ...company, custom_domain: e.target.value })}
                  placeholder={tr('Contoh: hr.company.com', 'Example: hr.company.com')}
                  className="font-mono"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">
                  {tr(
                    'Digunakan untuk tautan aktivasi karyawan, reset kata sandi, QR Connect aplikasi mobile, dan slip gaji.',
                    'Used for employee activation links, password resets, mobile QR Connect, and payslips.'
                  )}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* 2. Email Delivery (SMTP) — Independent of Purelymail API */}
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-2 text-foreground font-bold text-sm border-b border-border pb-3">
                <Mail size={18} className="text-primary" />
                <span>{tr('Pengiriman Email (SMTP)', 'Email Delivery (SMTP)')}</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {tr(
                  'Konfigurasikan server SMTP (Purelymail SMTP, Gmail, Zoho, Microsoft 365, atau SMTP lain) untuk mengirim undangan aktivasi, reset kata sandi, dan notifikasi HR.',
                  'Configure your SMTP server (Purelymail SMTP, Gmail, Zoho, Microsoft 365, or any custom SMTP) for activation invites, password resets, and HR notifications.'
                )}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <Label className="text-foreground block text-xs font-semibold mb-1">
                    {tr('Alamat Email Pengirim (From Address)', 'Sender Email Address (From Address)')}
                  </Label>
                  <Input
                    type="email"
                    value={company.purelymail_from_address || ''}
                    onChange={(e) => setCompany({ ...company, purelymail_from_address: e.target.value })}
                    placeholder={tr('Contoh: hr@company.com', 'Example: hr@company.com')}
                    className="font-mono"
                  />
                </div>

                <div>
                  <Label className="text-foreground block text-xs font-semibold mb-1">
                    {tr('Password SMTP / App Password', 'SMTP Password / App Password')}
                  </Label>
                  <Input
                    type="password"
                    value={company.purelymail_smtp_pass || ''}
                    onChange={(e) => setCompany({ ...company, purelymail_smtp_pass: e.target.value })}
                    placeholder={tr('Password mailbox pengirim atau App Password', 'Sender mailbox password or App Password')}
                    className="font-mono"
                  />
                </div>

                <div>
                  <Label className="text-foreground block text-xs font-semibold mb-1">
                    {tr('SMTP Host', 'SMTP Host')}
                  </Label>
                  <Input
                    type="text"
                    value={company.smtp_host || ''}
                    onChange={(e) => setCompany({ ...company, smtp_host: e.target.value })}
                    placeholder="smtp.purelymail.com"
                    className="font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-foreground block text-xs font-semibold mb-1">
                      {tr('SMTP Port', 'SMTP Port')}
                    </Label>
                    <Select
                      value={String(company.smtp_port || 465)}
                      onValueChange={(v) => setCompany({ ...company, smtp_port: Number(v) })}
                    >
                      <SelectTrigger className="w-full font-mono">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="465">465 (SSL/TLS)</SelectItem>
                        <SelectItem value="587">587 (STARTTLS)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-foreground block text-xs font-semibold mb-1">
                      {tr('SMTP Username (Opsional)', 'SMTP Username (Optional)')}
                    </Label>
                    <Input
                      type="text"
                      value={company.smtp_user || ''}
                      onChange={(e) => setCompany({ ...company, smtp_user: e.target.value })}
                      placeholder={tr('Default: From Address', 'Default: From Address')}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-muted/30 border border-border rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <h4 className="font-bold text-xs text-foreground">{tr('Uji Pengiriman SMTP', 'Test SMTP Delivery')}</h4>
                    <p className="text-[11px] text-muted-foreground">
                      {tr('Kirim email uji coba melalui server SMTP Anda.', 'Send a test email through your configured SMTP server.')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      type="email"
                      value={smtpTestRecipient}
                      onChange={(e) => setSmtpTestRecipient(e.target.value)}
                      placeholder={tr('Email penerima (opsional)', 'Test recipient (optional)')}
                      className="h-8 text-xs font-mono w-48"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleTestSmtp}
                      disabled={testingSmtp}
                      className="shrink-0"
                    >
                      <Mail size={14} />
                      <span>{testingSmtp ? tr('Mengirim...', 'Sending...') : tr('Uji Koneksi SMTP', 'Test SMTP Connection')}</span>
                    </Button>
                  </div>
                </div>

                {smtpTestResult && (
                  <div className={`p-3 rounded-xl border text-xs ${
                    smtpTestResult.status === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : smtpTestResult.status === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'bg-destructive/10 border-destructive/20 text-destructive'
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
            </CardContent>
          </Card>

          {/* 3. Purelymail Mailbox Provisioning API (Optional Module) */}
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2 text-foreground font-bold text-sm">
                  <Mail size={18} className="text-indigo-500" />
                  <span>{tr('Purelymail Mailbox API (Modul Opsional)', 'Purelymail Mailbox API (Optional Module)')}</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-bold text-foreground">
                  <Switch
                    checked={modulesConfig.purelymail}
                    onCheckedChange={async (nextVal) => {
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
                  />
                  <span>
                    {modulesConfig.purelymail
                      ? tr('Purelymail API Aktif', 'Purelymail API Enabled')
                      : tr('Purelymail API Nonaktif (Opsional)', 'Purelymail API Disabled (Optional)')}
                  </span>
                </div>
              </div>

              {!modulesConfig.purelymail && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
                  {tr(
                    'Opsional (rekomendasi): aktifkan modul ini hanya jika Anda ingin openHR otomatis membuatkan akun email karyawan baru via Purelymail API v0. Pengiriman SMTP di atas tetap berjalan normal meski modul ini nonaktif.',
                    'Optional (recommended): enable this module only if you want openHR to auto-create employee mailboxes via Purelymail API v0. SMTP email delivery above continues working normally when disabled.'
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <Label className="text-foreground block text-xs font-semibold mb-1">
                    {tr('Domain Email Karyawan di Purelymail', 'Employee Email Domain on Purelymail')}
                  </Label>
                  <Input
                    type="text"
                    value={company.purelymail_domain || ''}
                    onChange={(e) => setCompany({ ...company, purelymail_domain: e.target.value })}
                    placeholder={tr('Contoh: company.com', 'Example: company.com')}
                    className="font-mono"
                  />
                  <span className="text-[10px] text-muted-foreground mt-1 block">
                    {tr('Domain resmi untuk membuat kotak surat karyawan (contoh: ', 'Official domain for creating employee mailboxes (example: ')}<code>nama@domain.com</code>).
                  </span>
                </div>

                <div>
                  <Label className="text-foreground block text-xs font-semibold mb-1">
                    Purelymail API Token / API Key
                  </Label>
                  <Input
                    type="password"
                    value={company.purelymail_api_token || ''}
                    onChange={(e) => setCompany({ ...company, purelymail_api_token: e.target.value })}
                    placeholder={tr('Token API dari Purelymail Panel > Account > API', 'API Token from Purelymail Panel > Account > API')}
                    className="font-mono"
                  />
                  <span className="text-[10px] text-muted-foreground mt-1 block">
                    {tr('Token API resmi Purelymail untuk membuat mailbox karyawan via API v0.', 'Official Purelymail API token for creating employee mailboxes via API v0.')}
                  </span>
                </div>
              </div>

              <div className="bg-muted/30 border border-border rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-xs text-foreground">{tr('Uji Token API Purelymail', 'Test Purelymail API Token')}</h4>
                    <p className="text-[11px] text-muted-foreground">
                      {tr('Validasi API Token ke server Purelymail tanpa mengirim email SMTP.', 'Validate your Purelymail API token against Purelymail without sending an SMTP email.')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleTestPurelymailApi}
                    disabled={testingPurelymailApi}
                    className="shrink-0"
                  >
                    <Mail size={14} />
                    <span>{testingPurelymailApi ? tr('Memeriksa API...', 'Checking API...') : tr('Uji Purelymail API', 'Test Purelymail API')}</span>
                  </Button>
                </div>

                {apiTestResult && (
                  <div className={`p-3 rounded-xl border text-xs ${
                    apiTestResult.status === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : apiTestResult.status === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'bg-destructive/10 border-destructive/20 text-destructive'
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

              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
                <div>
                  <h4 className="text-xs font-bold text-foreground">
                    {tr('Kebijakan 2FA Opsional per Role', 'Optional 2FA Requirement by Role')}
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {tr(
                      'Aktifkan role yang diwajibkan menggunakan Autentikasi Dua Faktor (Authenticator).',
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
                      <div key={r.id} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">
                        <Switch
                          checked={checked}
                          onCheckedChange={async (val) => {
                            const next = val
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
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <Button type="submit" disabled={savingCompany}>
                  <Save size={15} />
                  <span>{savingCompany ? tr('Menyimpan...', 'Saving...') : tr('Simpan Profil, SMTP & API', 'Save Profile, SMTP & API')}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {/* Company Tab Enterprise Extensions: Android Update, Webhooks, Multi-NPWP/Bank, Backup */}
      {!loading && activeTab === 'company' && company && (
        <div className="space-y-6 mt-6">
          {/* Android ESS Auto-Update Release Manager */}
          <Card className="rounded-3xl">
            <CardContent className="p-6">
              <form onSubmit={handleSaveAppVersion} className="space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                      <Smartphone size={16} className="text-emerald-600" />
                      {tr('Rilis Aplikasi Android ESS (Auto-Update)', 'Android ESS App Release (In-App Update)')}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {tr('Aplikasi Android akan memeriksa versi ini saat dibuka dan menampilkan dialog unduh APK baru.', 'Android clients compare against this versionCode on launch to prompt updates.')}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <Label className="block font-semibold text-foreground mb-1">Latest Version Code (int)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={appVersion.version_code}
                      onChange={(e) => setAppVersion({ ...appVersion, version_code: Number(e.target.value) })}
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <Label className="block font-semibold text-foreground mb-1">Version Name</Label>
                    <Input
                      type="text"
                      value={appVersion.version_name}
                      onChange={(e) => setAppVersion({ ...appVersion, version_name: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <Label className="block font-semibold text-foreground mb-1">APK Download URL</Label>
                    <Input
                      type="url"
                      placeholder="https://.../openHR-ESS.apk"
                      value={appVersion.apk_url}
                      onChange={(e) => setAppVersion({ ...appVersion, apk_url: e.target.value })}
                    />
                  </div>
                </div>
                <div className="text-xs">
                  <Label className="block font-semibold text-foreground mb-1">{tr('Catatan Rilis', 'Release Notes')}</Label>
                  <Input
                    type="text"
                    value={appVersion.release_notes}
                    onChange={(e) => setAppVersion({ ...appVersion, release_notes: e.target.value })}
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit">
                    {tr('Simpan Versi Android', 'Save Android Release')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Outbound Webhooks */}
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2 border-b border-border pb-3">
                <Webhook size={16} className="text-indigo-500" />
                {tr('Webhook Keluar & Integrasi Event (HMAC-SHA256)', 'Outbound Event Webhooks (HMAC-SHA256)')}
              </h3>
              <form onSubmit={handleAddWebhook} className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
                <Input
                  type="text"
                  required
                  placeholder={tr('Nama Integrasi (Slack/ERP)', 'Name')}
                  value={newWh.name}
                  onChange={(e) => setNewWh({ ...newWh, name: e.target.value })}
                />
                <Input
                  type="url"
                  required
                  placeholder="https://example.com/webhook"
                  value={newWh.target_url}
                  onChange={(e) => setNewWh({ ...newWh, target_url: e.target.value })}
                  className="md:col-span-2"
                />
                <div className="flex gap-1.5">
                  <Input
                    type="text"
                    placeholder="*,employee.created,leave.approved"
                    value={newWh.events}
                    onChange={(e) => setNewWh({ ...newWh, events: e.target.value })}
                    className="flex-1 font-mono text-[11px]"
                  />
                  <Button type="submit" size="icon">
                    <Plus size={14} />
                  </Button>
                </div>
              </form>
              <div className="space-y-2">
                {webhooks.map((wh) => (
                  <div key={wh.id} className="rounded-2xl border border-border p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-foreground">{wh.name}</span>{' '}
                        <span className="font-mono text-[11px] text-muted-foreground">{wh.target_url}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => handleTestWebhook(wh.id)}
                          className="h-7 px-2.5 text-[11px]"
                        >
                          Test
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteWebhook(wh.id)}
                          className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                    {(whDeliveries[wh.id] || []).slice(0, 3).map((d: any) => (
                      <div key={d.id} className="text-[11px] font-mono bg-muted/40 rounded-lg px-2.5 py-1 flex justify-between">
                        <span className="text-foreground">{d.event_name}</span>
                        <span className={d.success ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-destructive font-bold'}>
                          HTTP {d.response_status ?? 'ERR'}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Multi-NPWP & Multi-Bank + JSON Backup */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="rounded-3xl">
              <CardContent className="p-5 space-y-3 text-xs">
                <h4 className="font-bold text-sm text-foreground">{tr('Multi-Entitas NPWP Pajak', 'Multi-NPWP Tax Entities')}</h4>
                <form onSubmit={handleAddTaxEntity} className="grid grid-cols-2 gap-2">
                  <Input type="text" required placeholder={tr('Nama Badan/Cabang', 'Entity Name')} value={newTax.name} onChange={(e) => setNewTax({ ...newTax, name: e.target.value })} />
                  <div className="flex gap-1">
                    <Input type="text" required placeholder="NPWP" value={newTax.npwp} onChange={(e) => setNewTax({ ...newTax, npwp: e.target.value })} className="flex-1 font-mono" />
                    <Button type="submit" size="icon"><Plus size={14} /></Button>
                  </div>
                </form>
                {taxEntities.map((te) => (
                  <div key={te.id} className="flex items-center justify-between bg-muted/40 rounded-xl px-3 py-2">
                    <div>
                      <p className="font-bold text-foreground">{te.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{te.npwp}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={async () => { await apiFetch(`/settings/tax-entities/${te.id}`, { method: 'DELETE' }); setTaxEntities((prev) => prev.filter((item) => item.id !== te.id)); }}
                      className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-3xl">
              <CardContent className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-foreground">{tr('Multi-Rekening Payroll & Backup DB', 'Multi-Bank Accounts & Backup')}</h4>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => downloadFile('/settings/backup', `openhr-backup-${new Date().toISOString().slice(0, 10)}.json`)}
                  >
                    <Download size={12} /> JSON Backup
                  </Button>
                </div>
                <form onSubmit={handleAddBankAccount} className="grid grid-cols-3 gap-1.5">
                  <Input type="text" required placeholder="Bank" value={newBank.bank_name} onChange={(e) => setNewBank({ ...newBank, bank_name: e.target.value })} />
                  <Input type="text" required placeholder="No. Rek" value={newBank.account_number} onChange={(e) => setNewBank({ ...newBank, account_number: e.target.value })} className="font-mono" />
                  <div className="flex gap-1">
                    <Input type="text" required placeholder="Atas Nama" value={newBank.account_holder} onChange={(e) => setNewBank({ ...newBank, account_holder: e.target.value })} className="flex-1" />
                    <Button type="submit" size="icon"><Plus size={14} /></Button>
                  </div>
                </form>
                {bankAccounts.map((ba) => (
                  <div key={ba.id} className="flex items-center justify-between bg-muted/40 rounded-xl px-3 py-2">
                    <div>
                      <p className="font-bold text-foreground">{ba.bank_name} · {ba.account_number}</p>
                      <p className="text-[11px] text-muted-foreground">{ba.account_holder}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={async () => { await apiFetch(`/settings/bank-accounts/${ba.id}`, { method: 'DELETE' }); setBankAccounts((prev) => prev.filter((item) => item.id !== ba.id)); }}
                      className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: MODULAR FEATURE TOGGLES */}
      {activeTab === 'modules' && (
        <Card className="rounded-3xl">
          <CardContent className="p-6 space-y-5">
            <div className="border-b border-border pb-4">
              <h3 className="font-bold text-foreground text-sm">
                {tr('Modul & Fitur Perusahaan', 'Company Modules & Features')}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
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
                  <div
                    key={mod.id}
                    className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition ${
                      enabled ? 'border-border bg-card' : 'border-border/70 bg-muted/30 opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">{tr(mod.nameId, mod.nameEn)}</span>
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
                            <Badge variant={isConfigured ? 'success' : 'warning'} className="text-[10px]">
                              {label}
                            </Badge>
                          );
                        })()}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{tr(mod.descId, mod.descEn)}</div>
                    </div>
                    <Switch
                      checked={enabled}
                      onCheckedChange={(checked) =>
                        setModulesConfig((prev) => ({ ...prev, [mod.id]: checked }))
                      }
                    />
                  </div>
                );
              })}
            </div>

            {modulesConfig.leave && (
              <div className="rounded-2xl border border-border bg-muted/30 p-4 text-xs space-y-2.5">
                <div className="font-bold text-foreground">
                  {tr('Mode Alur Persetujuan Cuti', 'Leave Approval Workflow Mode')}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={modulesConfig.leave_workflow === 'three_stage' ? 'default' : 'outline'}
                    onClick={() => setModulesConfig((prev) => ({ ...prev, leave_workflow: 'three_stage' }))}
                  >
                    {tr('3-Tahap Resmi + PDF (Fleksibel)', '3-Stage Official + PDF (Flexible)')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={modulesConfig.leave_workflow === 'simple' ? 'default' : 'outline'}
                    onClick={() => setModulesConfig((prev) => ({ ...prev, leave_workflow: 'simple' }))}
                  >
                    {tr('Persetujuan 1-Langkah Sederhana', 'Simple 1-Step Approval')}
                  </Button>
                </div>
              </div>
            )}

            {modulesConfig.tasks && (
              <div className="rounded-2xl border border-border bg-muted/30 p-4 text-xs space-y-2.5">
                <div className="font-bold text-foreground">
                  {tr('Field Referensi / Aset Tugas (TMS)', 'Task (TMS) Reference / Asset Fields')}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {tr(
                    'Opsional: tambahkan kolom metadata khusus pada tugas sesuai industri perusahaan.',
                    'Optional: attach domain-specific metadata fields to tasks based on your industry.'
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'none', label: tr('Umum (Tanpa Field Tambahan)', 'Generic (None)') },
                      { id: 'project', label: tr('Klien & Proyek', 'Client & Project') },
                      { id: 'maritime', label: tr('Maritim (Vessel / Company / IMO / Call Sign)', 'Maritime (Vessel / Company / IMO / Call Sign)') },
                      { id: 'custom', label: tr('Kustom', 'Custom') },
                    ] as Array<{ id: TaskReferencePreset; label: string }>
                  ).map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      size="sm"
                      variant={modulesConfig.task_reference_preset === preset.id ? 'default' : 'outline'}
                      onClick={() =>
                        setModulesConfig((prev) => ({
                          ...prev,
                          task_reference_preset: preset.id,
                          task_reference_fields:
                            preset.id === 'custom'
                              ? prev.task_reference_fields
                              : [...TASK_REFERENCE_PRESETS[preset.id]],
                        }))
                      }
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
                {modulesConfig.task_reference_preset === 'custom' && (
                  <div>
                    <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                      {tr('Nama Field (pisahkan dengan koma)', 'Field Names (comma-separated)')}
                    </Label>
                    <Input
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
                      className="text-xs font-semibold"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="rounded-2xl border border-border bg-muted/30 p-4 text-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-foreground">
                  {tr('Desainer Template Ekspor (Claim Excel & Leave PDF)', 'Export Template Studio (Claim Excel & Leave PDF)')}
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {tr(
                    'Atur kolom Claim Sheet, unggah file .xlsx custom, ubah checklist & catatan Leave Form di tab Template Formulir.',
                    'Customize Claim Sheet columns, upload a custom .xlsx, or edit Leave Form checklists & notes in the Form Templates tab.'
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('templates')}
              >
                <FileText size={14} />
                <span>{tr('Buka Template Formulir', 'Open Form Templates')}</span>
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
              <div>
                <h4 className="text-xs font-bold text-foreground">
                  {tr('Kebijakan 2FA Opsional per Role', 'Optional 2FA Requirement by Role')}
                </h4>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {tr(
                    'Aktifkan role yang diwajibkan menggunakan Autentikasi Dua Faktor (Authenticator).',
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
                    <div key={r.id} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">
                      <Switch
                        checked={checked}
                        onCheckedChange={async (val) => {
                          const next = val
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
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="button" onClick={handleSaveModules} disabled={savingModules}>
                <Save size={15} />
                <span>{savingModules ? tr('Menyimpan...', 'Saving...') : tr('Simpan Konfigurasi Modul', 'Save Module Settings')}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: FORM TEMPLATES */}
      {!loading && activeTab === 'templates' && <FormTemplatesManager />}

      {/* TAB: NOTIFICATIONS */}
      {!loading && activeTab === 'notifications' && (
        <div className="space-y-4">
        <TmsReminderSchedulerCard onRan={loadData} />
        <Card className="rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="font-bold text-sm text-foreground">{tr('Notifikasi Email', 'Email Notifications')}</h3>
            <p className="text-xs text-muted-foreground">
              {tr('Status pengiriman email sistem terbaru.', 'Latest system email delivery status.')}
            </p>
          </div>
          {notifications.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              {tr('Belum ada notifikasi.', 'No notifications yet.')}
            </p>
          ) : (
            <div className="divide-y divide-border">
              {notifications.map((notification) => (
                <div key={notification.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{notification.subject}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {notification.to_email} · {notification.notification_type}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{formatDate(notification.created_at)}</p>
                    {notification.error_message && (
                      <p className="text-[10px] text-destructive">{notification.error_message}</p>
                    )}
                  </div>
                  <Badge
                    variant={
                      notification.status === 'sent'
                        ? 'success'
                        : notification.status === 'failed'
                        ? 'destructive'
                        : 'warning'
                    }
                    className="shrink-0"
                  >
                    {notification.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
        </div>
      )}

      {/* TAB 4: AUDIT LOGS */}
      {!loading && activeTab === 'audit' && (
        <Card>
          <CardHeader className="border-b border-border pb-4">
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
                    <span className="text-muted-foreground font-mono text-[11px] whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </span>
                  ),
                },
                {
                  id: 'user',
                  header: tr('Pengguna', 'User'),
                  sortValue: (log) => log.user_email || '',
                  cell: (log) => <span className="font-semibold text-foreground">{log.user_email || 'System'}</span>,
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
                  cell: (log) => <span className="text-foreground">{log.entity_type}</span>,
                },
                {
                  id: 'details',
                  header: tr('Detail Perubahan', 'Change Details'),
                  cell: (log) => (
                    <span className="font-mono text-[10px] text-muted-foreground max-w-xs block truncate">
                      {log.new_values || log.old_values || '-'}
                    </span>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      )}
      {/* TAB 4b: ERROR LOGS */}
      {!loading && activeTab === 'errors' && <ErrorLogsPanel />}
        </div>
    </div>
  );
};
