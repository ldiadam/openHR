import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch, API_BASE, downloadFile, getToken } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { previewSampleLeaveFormPdf } from '../utils/leaveFormPdf';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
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
import {
  CLAIM_TEMPLATE_PLACEHOLDERS,
  ClaimColumnType,
  ClaimSheetColumn,
  ClaimSheetSignature,
  ClaimSheetTemplateConfig,
  ClaimSignatureSource,
  DEFAULT_CLAIM_SHEET_TEMPLATE,
  DEFAULT_LEAVE_FORM_TEMPLATE,
  FormTemplateMode,
  LeaveFormTemplateConfig,
  buildCurrencyNumberFormat,
  parseClaimSheetTemplate,
  parseLeaveFormTemplate,
} from '../../../shared/formTemplates';

const COLUMN_TYPE_LABELS: Record<ClaimColumnType, { id: string; en: string }> = {
  seq: { id: 'No. Urut', en: 'Row #' },
  date: { id: 'Tanggal', en: 'Date' },
  description: { id: 'Deskripsi', en: 'Description' },
  category_label: { id: 'Nama Kategori', en: 'Category Name' },
  category_bucket: { id: 'Kolom Kategori', en: 'Category Bucket' },
  unpaid_salary: { id: 'Unpaid / Gaji', en: 'Unpaid / Salary' },
  amount: { id: 'Nominal Tunggal', en: 'Single Amount' },
  row_total: { id: 'Total Baris', en: 'Row Total' },
  other_bucket: { id: 'Lainnya (Sisa)', en: 'Others Bucket' },
  cost_centre: { id: 'Cost Centre', en: 'Cost Centre' },
  project_ref: { id: 'Project Ref', en: 'Project Ref' },
  remarks: { id: 'Catatan', en: 'Remarks' },
};

export const FormTemplatesManager: React.FC = () => {
  const { tr } = useLanguage();
  const [subTab, setSubTab] = useState<'claim_sheet' | 'leave_form'>('claim_sheet');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [claimMode, setClaimMode] = useState<FormTemplateMode>('builder');
  const [claimConfig, setClaimConfig] = useState<ClaimSheetTemplateConfig>(structuredClone(DEFAULT_CLAIM_SHEET_TEMPLATE));
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [detectedPlaceholders, setDetectedPlaceholders] = useState<string[]>([]);
  const [detectedSheets, setDetectedSheets] = useState<string[]>([]);

  const [leaveConfig, setLeaveConfig] = useState<LeaveFormTemplateConfig>(structuredClone(DEFAULT_LEAVE_FORM_TEMPLATE));
  const [leaveMeta, setLeaveMeta] = useState<{ letterhead: any; departments: string[]; leaveTypes: string[] }>({
    letterhead: { name: 'Company Name', address: '', email: '', phone: '', regNo: '' },
    departments: [],
    leaveTypes: [],
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [claimRes, leaveRes, leaveFormCfg] = await Promise.all([
        apiFetch('/templates/claim_sheet'),
        apiFetch('/templates/leave_form'),
        apiFetch('/leave/form/config').catch(() => null),
      ]);
      setClaimMode(claimRes.mode === 'custom_xlsx' ? 'custom_xlsx' : 'builder');
      setClaimConfig(parseClaimSheetTemplate(claimRes.config));
      setUploadedFileName(claimRes.fileName || null);
      setDetectedPlaceholders(claimRes.placeholders || []);
      setDetectedSheets(claimRes.sheets || []);

      setLeaveConfig(parseLeaveFormTemplate(leaveRes.config));
      if (leaveFormCfg) {
        setLeaveMeta({
          letterhead: leaveFormCfg.letterhead || { name: 'Company', address: '', email: '', phone: '', regNo: '' },
          departments: (leaveFormCfg.departments || []).map((d: any) => d.name),
          leaveTypes: (leaveFormCfg.leaveTypes || []).map((l: any) => l.name),
        });
      }
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat template.', 'Failed to load templates.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveBuilder = async (key: 'claim_sheet' | 'leave_form') => {
    setSaving(true);
    try {
      const payload = key === 'claim_sheet' ? claimConfig : leaveConfig;
      const res = await apiFetch(`/templates/${key}`, {
        method: 'PUT',
        body: JSON.stringify({ config: payload }),
      });
      if (key === 'claim_sheet') {
        setClaimMode('builder');
        setClaimConfig(parseClaimSheetTemplate(res.config));
      } else {
        setLeaveConfig(parseLeaveFormTemplate(res.config));
      }
      toast.success(tr('Template berhasil disimpan.', 'Template saved successfully.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan template.', 'Failed to save template.'));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async (key: 'claim_sheet' | 'leave_form') => {
    const ok = await confirmAction({
      title: tr('Reset Template', 'Reset Template'),
      description: tr('Kembalikan template ini ke pengaturan awal?', 'Reset this template to system defaults?'),
      confirmLabel: tr('Reset', 'Reset'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/templates/${key}/reset`, { method: 'POST' });
      if (key === 'claim_sheet') {
        setClaimMode('builder');
        setClaimConfig(parseClaimSheetTemplate(res.config));
        setUploadedFileName(null);
        setDetectedPlaceholders([]);
        setDetectedSheets([]);
      } else {
        setLeaveConfig(parseLeaveFormTemplate(res.config));
      }
      toast.success(res.message || tr('Template direset.', 'Template reset.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mereset template.', 'Failed to reset template.'));
    } finally {
      setSaving(false);
    }
  };

  const handleUploadXlsx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiFetch('/templates/claim_sheet/upload', {
        method: 'POST',
        body: form,
      });
      setClaimMode('custom_xlsx');
      setUploadedFileName(res.fileName);
      setDetectedPlaceholders(res.placeholders || []);
      setDetectedSheets(res.sheets || []);
      toast.success(
        tr('Template Excel custom aktif untuk semua ekspor Claim Sheet.', 'Custom Excel template is now active for Claim Sheet exports.')
      );
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunggah template.', 'Failed to upload template.'));
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewClaimExcel = async () => {
    setPreviewing(true);
    try {
      const token = getToken();
      const response = await fetch(`${API_BASE}/templates/claim_sheet/preview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          mode: claimMode,
          config: claimConfig,
        }),
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as any;
        throw new Error(err.error || 'Preview failed');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Claim_Sheet_Preview.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal membuat pratinjau.', 'Failed to generate preview.'));
    } finally {
      setPreviewing(false);
    }
  };

  const handlePreviewLeavePdf = async () => {
    setPreviewing(true);
    try {
      await previewSampleLeaveFormPdf(leaveConfig, leaveMeta.letterhead, leaveMeta.departments, leaveMeta.leaveTypes);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal membuat pratinjau PDF.', 'Failed to preview PDF.'));
    } finally {
      setPreviewing(false);
    }
  };

  const moveColumn = (index: number, delta: -1 | 1) => {
    setClaimConfig((prev) => {
      const next = [...prev.columns];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, columns: next };
    });
  };

  const updateColumn = (index: number, patch: Partial<ClaimSheetColumn>) => {
    setClaimConfig((prev) => ({
      ...prev,
      columns: prev.columns.map((c, idx) => (idx === index ? { ...c, ...patch } : c)),
    }));
  };

  const addCustomBucketColumn = () => {
    setClaimConfig((prev) => ({
      ...prev,
      columns: [
        ...prev.columns,
        {
          id: `col_custom_${Date.now().toString(36)}`,
          header: 'Custom',
          type: 'category_bucket',
          visible: true,
          width: 16,
          align: 'left',
          keywords: ['custom'],
        },
      ],
    }));
  };

  const removeColumn = (index: number) => {
    setClaimConfig((prev) => ({
      ...prev,
      columns: prev.columns.filter((_, idx) => idx !== index),
    }));
  };

  const updateSignature = (index: number, patch: Partial<ClaimSheetSignature>) => {
    setClaimConfig((prev) => ({
      ...prev,
      signatures: prev.signatures.map((s, idx) => (idx === index ? { ...s, ...patch } : s)),
    }));
  };

  const addSignature = () => {
    setClaimConfig((prev) => ({
      ...prev,
      signatures: [
        ...prev.signatures,
        { id: `sig_${Date.now().toString(36)}`, label: 'REVIEWED BY', source: 'custom', customName: '' },
      ],
    }));
  };

  const removeSignature = (index: number) => {
    setClaimConfig((prev) => ({
      ...prev,
      signatures: prev.signatures.filter((_, idx) => idx !== index),
    }));
  };

  const updateListItem = (
    field: 'adminClashFlags' | 'deptHeadFlags' | 'policyNotes',
    index: number,
    value: string
  ) => {
    setLeaveConfig((prev) => ({
      ...prev,
      [field]: prev[field].map((item, idx) => (idx === index ? value : item)),
    }));
  };

  const addListItem = (field: 'adminClashFlags' | 'deptHeadFlags' | 'policyNotes') => {
    setLeaveConfig((prev) => ({
      ...prev,
      [field]: [...prev[field], ''],
    }));
  };

  const removeListItem = (field: 'adminClashFlags' | 'deptHeadFlags' | 'policyNotes', index: number) => {
    setLeaveConfig((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, idx) => idx !== index),
    }));
  };

  if (loading) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="p-8 text-center text-xs text-muted-foreground">
          {tr('Memuat template formulir...', 'Loading form templates...')}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-3xl">
      <CardContent className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-black text-base text-foreground">
              {tr('Desainer Format Formulir & Ekspor', 'Form & Export Template Studio')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tr(
                'Atur kolom, kategori, warna, tanda tangan, dan tata letak Claim Sheet Excel serta Leave Form PDF sesuai standar perusahaan Anda.',
                'Customize columns, categories, colors, signatures, and layout for Claim Sheet Excel and Leave Application PDF.'
              )}
            </p>
          </div>

          <Tabs value={subTab} onValueChange={(v) => setSubTab(v as 'claim_sheet' | 'leave_form')}>
            <TabsList>
              <TabsTrigger value="claim_sheet" className="gap-1.5 text-xs">
                <FileSpreadsheet size={14} />
                <span>Claim Sheet (.xlsx)</span>
              </TabsTrigger>
              <TabsTrigger value="leave_form" className="gap-1.5 text-xs">
                <FileText size={14} />
                <span>Leave Form (.pdf)</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* ==================== CLAIM SHEET TAB ==================== */}
        {subTab === 'claim_sheet' && (
          <div className="space-y-5">
            {/* Mode selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setClaimMode('builder')}
                className={`h-auto flex-col items-start whitespace-normal text-left rounded-2xl p-4 transition ${
                  claimMode === 'builder'
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                    : 'border-border bg-muted/30 hover:bg-muted/50'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-black text-foreground">
                    {tr('1. Visual Builder (Kolom & Gaya Dinamis)', '1. Visual Builder (Dynamic Columns & Style)')}
                  </span>
                  {claimMode === 'builder' && (
                    <Badge>{tr('Aktif', 'Active')}</Badge>
                  )}
                </div>
                <p className="mt-1 text-[11px] font-normal text-muted-foreground">
                  {tr(
                    'Ubah urutan kolom, nama header, pemetaan kategori, warna header/total, serta blok tanda tangan langsung dari web.',
                    'Reorder columns, rename headers, map expense categories, style colors, and customize signatures directly here.'
                  )}
                </p>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => setClaimMode('custom_xlsx')}
                className={`h-auto flex-col items-start whitespace-normal text-left rounded-2xl p-4 transition ${
                  claimMode === 'custom_xlsx'
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                    : 'border-border bg-muted/30 hover:bg-muted/50'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-black text-foreground">
                    {tr('2. Unggah Template .xlsx Sendiri', '2. Upload Custom .xlsx Template')}
                  </span>
                  {claimMode === 'custom_xlsx' && (
                    <Badge>{tr('Aktif', 'Active')}</Badge>
                  )}
                </div>
                <p className="mt-1 text-[11px] font-normal text-muted-foreground">
                  {tr(
                    'Gunakan file Excel milik perusahaan dengan placeholder {{employee_name}}, {{#claims}}, {{amount}}, dll.',
                    'Upload your own styled Excel workbook with {{employee_name}}, {{#claims}}, {{amount}}, etc. placeholders.'
                  )}
                </p>
              </Button>
            </div>

            {claimMode === 'custom_xlsx' ? (
              <div className="rounded-2xl border border-border bg-muted/30 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-foreground">
                      {tr('File Template .xlsx Perusahaan', 'Company .xlsx Template File')}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {uploadedFileName
                        ? `${tr('Terpasang', 'Uploaded')}: ${uploadedFileName} (${detectedSheets.join(', ')})`
                        : tr('Belum ada file custom yang diunggah.', 'No custom .xlsx file uploaded yet.')}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => downloadFile('/templates/claim_sheet/starter-xlsx', 'Claim_Template_Starter.xlsx')}
                    >
                      <Download size={14} />
                      <span>{tr('Unduh Starter .xlsx', 'Download Starter .xlsx')}</span>
                    </Button>
                    <Button asChild size="sm">
                      <label className="cursor-pointer">
                        <Upload size={14} />
                        <span>{uploading ? tr('Mengunggah...', 'Uploading...') : tr('Unggah .xlsx', 'Upload .xlsx')}</span>
                        <input type="file" accept=".xlsx" onChange={handleUploadXlsx} className="hidden" />
                      </label>
                    </Button>
                  </div>
                </div>

                {detectedPlaceholders.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold text-foreground mb-1.5">
                      {tr('Placeholder Terdeteksi di File Anda:', 'Detected Placeholders in Uploaded File:')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {detectedPlaceholders.map((tok) => (
                        <Badge key={tok} variant="success" className="font-mono text-[10px]">
                          {tok}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-bold text-foreground mb-1.5">
                    {tr('Daftar Placeholder yang Didukung:', 'Supported Placeholders:')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CLAIM_TEMPLATE_PLACEHOLDERS.map((tok) => (
                      <Badge key={tok} variant="outline" className="bg-card font-mono text-[10px] text-muted-foreground">
                        {tok}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Header & Style */}
                <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3">
                  <div className="text-xs font-bold text-foreground">
                    {tr('Judul, Mata Uang & Warna', 'Header, Currency & Colors')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="sm:col-span-2">
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Pola Judul Dokumen', 'Title Pattern')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.titlePattern}
                        onChange={(e) => setClaimConfig((p) => ({ ...p, titlePattern: e.target.value }))}
                        className="h-8 text-xs font-semibold"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {['{{company_name}}', '{{year}}', '{{month_name}}', '{{period_label}}', '{{employee_name}}'].map((tk) => (
                          <Button
                            key={tk}
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setClaimConfig((p) => ({ ...p, titlePattern: `${p.titlePattern} ${tk}`.trim() }))}
                            className="h-5 rounded px-1.5 py-0 font-mono text-[10px]"
                          >
                            +{tk}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Nama Sheet Utama', 'Main Sheet Name')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.sheetName}
                        onChange={(e) => setClaimConfig((p) => ({ ...p, sheetName: e.target.value }))}
                        className="h-8 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Subjudul (Baris 2)', 'Subtitle (Row 2)')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.subtitleLabel}
                        onChange={(e) => setClaimConfig((p) => ({ ...p, subtitleLabel: e.target.value }))}
                        className="h-8 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Label Mata Uang', 'Currency Label')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.currencyLabel}
                        onChange={(e) => setClaimConfig((p) => ({ ...p, currencyLabel: e.target.value }))}
                        className="h-8 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Simbol Mata Uang', 'Currency Symbol')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.currencySymbol}
                        onChange={(e) => {
                          const sym = e.target.value;
                          setClaimConfig((p) => ({
                            ...p,
                            currencySymbol: sym,
                            numberFormat: buildCurrencyNumberFormat(sym),
                          }));
                        }}
                        className="h-8 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Label Total Sum', 'Total Sum Label')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.totalSumLabel}
                        onChange={(e) => setClaimConfig((p) => ({ ...p, totalSumLabel: e.target.value }))}
                        className="h-8 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Label Grand Total', 'Grand Total Label')}
                      </Label>
                      <Input
                        type="text"
                        value={claimConfig.grandTotalLabel}
                        onChange={(e) => setClaimConfig((p) => ({ ...p, grandTotalLabel: e.target.value }))}
                        className="h-8 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                        {tr('Warna Latar Header/Total', 'Header & Total Fill')}
                      </Label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={`#${claimConfig.headerFillColor}`}
                          onChange={(e) => {
                            const hex = e.target.value.replace('#', '').toUpperCase();
                            setClaimConfig((p) => ({ ...p, headerFillColor: hex, totalFillColor: hex }));
                          }}
                          className="h-8 w-10 rounded border border-input bg-background cursor-pointer"
                        />
                        <span className="font-mono text-[11px] text-muted-foreground">#{claimConfig.headerFillColor}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 pt-1 text-xs">
                    <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                      <Switch
                        checked={claimConfig.includeSalaryRow}
                        onCheckedChange={(checked) => setClaimConfig((p) => ({ ...p, includeSalaryRow: checked }))}
                      />
                      <span>{tr('Sertakan baris gaji (bila aktif)', 'Include Salary row (when enabled)')}</span>
                    </div>
                    <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                      <Switch
                        checked={claimConfig.includeAttendanceSheet}
                        onCheckedChange={(checked) => setClaimConfig((p) => ({ ...p, includeAttendanceSheet: checked }))}
                      />
                      <span>{tr('Sertakan sheet kedua (Attendance)', 'Include second sheet (Attendance)')}</span>
                    </div>
                  </div>
                </div>

                {/* Dynamic Columns */}
                <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-foreground">
                        {tr('Kolom Tabel & Pemetaan Kategori', 'Table Columns & Category Mapping')}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {tr(
                          'Atur urutan, tampilkan/sembunyikan, atau tambah kolom kategori baru.',
                          'Reorder, show/hide, rename headers, or add new category bucket columns.'
                        )}
                      </div>
                    </div>
                    <Button type="button" size="sm" onClick={addCustomBucketColumn}>
                      <Plus size={13} />
                      <span>{tr('Tambah Kolom Kategori', 'Add Category Column')}</span>
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {claimConfig.columns.map((col, idx) => (
                      <div
                        key={col.id}
                        className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-xl border border-border bg-card p-2.5 text-xs"
                      >
                        <div className="md:col-span-2 flex items-center gap-1">
                          <Switch
                            checked={col.visible}
                            onCheckedChange={(checked) => updateColumn(idx, { visible: checked })}
                            aria-label={tr('Tampilkan kolom', 'Show column')}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => moveColumn(idx, -1)}
                            disabled={idx === 0}
                            className="h-7 w-7"
                          >
                            <ArrowUp size={13} />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => moveColumn(idx, 1)}
                            disabled={idx === claimConfig.columns.length - 1}
                            className="h-7 w-7"
                          >
                            <ArrowDown size={13} />
                          </Button>
                        </div>
                        <div className="md:col-span-3">
                          <Input
                            type="text"
                            value={col.header}
                            onChange={(e) => updateColumn(idx, { header: e.target.value })}
                            placeholder="Header"
                            className="h-8 text-xs font-bold"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Select
                            value={col.type}
                            onValueChange={(v) => updateColumn(idx, { type: v as ClaimColumnType })}
                          >
                            <SelectTrigger className="h-8 text-[11px] font-semibold">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(COLUMN_TYPE_LABELS).map(([k, lbl]) => (
                                <SelectItem key={k} value={k}>
                                  {tr(lbl.id, lbl.en)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="md:col-span-1">
                          <Input
                            type="number"
                            min={4}
                            max={80}
                            value={col.width}
                            onChange={(e) => updateColumn(idx, { width: Number(e.target.value) || 12 })}
                            title={tr('Lebar kolom', 'Column width')}
                            className="h-8 text-[11px]"
                          />
                        </div>
                        <div className="md:col-span-3">
                          {(col.type === 'category_bucket' || col.type === 'unpaid_salary') ? (
                            <Input
                              type="text"
                              value={(col.keywords || []).join(', ')}
                              onChange={(e) =>
                                updateColumn(idx, {
                                  keywords: e.target.value
                                    .split(',')
                                    .map((s) => s.trim().toLowerCase())
                                    .filter(Boolean),
                                })
                              }
                              placeholder={tr('Kata kunci: transport, bensin, ...', 'Keywords: transport, fuel, ...')}
                              className="h-8 text-[11px]"
                            />
                          ) : (
                            <span className="text-[10px] text-muted-foreground">
                              {tr('Otomatis dari data klaim', 'Auto-mapped from claim field')}
                            </span>
                          )}
                        </div>
                        <div className="md:col-span-1 flex justify-end">
                          {claimConfig.columns.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeColumn(idx)}
                              className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              title={tr('Hapus kolom', 'Remove column')}
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Signatures */}
                <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-foreground">
                      {tr('Baris Tanda Tangan (Footer)', 'Signature Lines (Footer)')}
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={addSignature}>
                      <Plus size={12} />
                      <span>{tr('Tambah Baris', 'Add Line')}</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {claimConfig.signatures.map((sig, idx) => (
                      <div key={sig.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <Input
                          type="text"
                          value={sig.label}
                          onChange={(e) => updateSignature(idx, { label: e.target.value })}
                          className="sm:col-span-4 h-8 text-xs font-bold"
                          placeholder="PREPARED BY"
                        />
                        <div className="sm:col-span-4">
                          <Select
                            value={sig.source}
                            onValueChange={(v) => updateSignature(idx, { source: v as ClaimSignatureSource })}
                          >
                            <SelectTrigger className="h-8 text-xs font-semibold">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="applicant">{tr('Nama Pemohon / Karyawan', 'Applicant / Employee Name')}</SelectItem>
                              <SelectItem value="manager">{tr('Atasan Langsung (Checked By)', 'Direct Manager (Checked By)')}</SelectItem>
                              <SelectItem value="director">{tr('Direktur / Penyetuju', 'Director / Approver')}</SelectItem>
                              <SelectItem value="custom">{tr('Teks Kustom', 'Custom Name')}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {sig.source === 'custom' ? (
                          <Input
                            type="text"
                            value={sig.customName || ''}
                            onChange={(e) => updateSignature(idx, { customName: e.target.value })}
                            placeholder={tr('Nama / jabatan...', 'Name / title...')}
                            className="sm:col-span-3 h-8 text-xs"
                          />
                        ) : (
                          <div className="sm:col-span-3 text-[11px] text-muted-foreground px-2">
                            {tr('Diisi otomatis', 'Resolved automatically')}
                          </div>
                        )}
                        <div className="sm:col-span-1 flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeSignature(idx)}
                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Action bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePreviewClaimExcel}
                  disabled={previewing}
                >
                  <Eye size={14} />
                  <span>{previewing ? tr('Menyiapkan...', 'Generating...') : tr('Pratinjau Sample .xlsx', 'Preview Sample .xlsx')}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleReset('claim_sheet')}
                  disabled={saving}
                  className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <RotateCcw size={14} />
                  <span>{tr('Reset Default', 'Reset Default')}</span>
                </Button>
              </div>
              {claimMode === 'builder' && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleSaveBuilder('claim_sheet')}
                  disabled={saving}
                >
                  <Save size={14} />
                  <span>{saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Template Claim Sheet', 'Save Claim Sheet Template')}</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ==================== LEAVE FORM TAB ==================== */}
        {subTab === 'leave_form' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3 text-xs">
              <div className="text-xs font-bold text-foreground">
                {tr('Tata Letak Halaman & Header', 'Page Layout & Header')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                    {tr('Judul Formulir', 'Form Title')}
                  </Label>
                  <Input
                    type="text"
                    value={leaveConfig.formTitle}
                    onChange={(e) => setLeaveConfig((p) => ({ ...p, formTitle: e.target.value }))}
                    className="h-8 text-xs font-semibold"
                  />
                </div>
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                    {tr('Ukuran Kertas', 'Paper Size')}
                  </Label>
                  <Select
                    value={leaveConfig.paperSize}
                    onValueChange={(v) => setLeaveConfig((p) => ({ ...p, paperSize: v === 'letter' ? 'letter' : 'a4' }))}
                  >
                    <SelectTrigger className="h-8 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="a4">A4</SelectItem>
                      <SelectItem value="letter">Letter</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                    {tr('Warna Aksen', 'Accent Color')}
                  </Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={leaveConfig.accentColor}
                      onChange={(e) => setLeaveConfig((p) => ({ ...p, accentColor: e.target.value.toUpperCase() }))}
                      className="h-8 w-10 rounded border border-input bg-background cursor-pointer"
                    />
                    <span className="font-mono text-[11px] text-muted-foreground">{leaveConfig.accentColor}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                    {tr('Tampilan Departemen', 'Departments Display')}
                  </Label>
                  <Select
                    value={leaveConfig.departmentDisplay}
                    onValueChange={(v) => setLeaveConfig((p) => ({ ...p, departmentDisplay: v === 'text' ? 'text' : 'checkboxes' }))}
                  >
                    <SelectTrigger className="h-8 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="checkboxes">{tr('Daftar Checkbox Semua Departemen', 'Checkbox Grid (All Departments)')}</SelectItem>
                      <SelectItem value="text">{tr('Teks Tunggal Departemen Pemohon', 'Single Text Value')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                    {tr('Tampilan Jenis Cuti', 'Leave Types Display')}
                  </Label>
                  <Select
                    value={leaveConfig.leaveTypeDisplay}
                    onValueChange={(v) => setLeaveConfig((p) => ({ ...p, leaveTypeDisplay: v === 'text' ? 'text' : 'checkboxes' }))}
                  >
                    <SelectTrigger className="h-8 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="checkboxes">{tr('Daftar Checkbox Semua Jenis Cuti', 'Checkbox Grid (All Types)')}</SelectItem>
                      <SelectItem value="text">{tr('Teks Tunggal Jenis Cuti', 'Single Text Value')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-4">
                  <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                    <Switch
                      checked={leaveConfig.showLogo}
                      onCheckedChange={(checked) => setLeaveConfig((p) => ({ ...p, showLogo: checked }))}
                    />
                    <span>{tr('Logo Kop', 'Show Logo')}</span>
                  </div>
                  <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                    <Switch
                      checked={leaveConfig.showRegNo}
                      onCheckedChange={(checked) => setLeaveConfig((p) => ({ ...p, showRegNo: checked }))}
                    />
                    <span>{tr('No. Reg / NPWP', 'Show Reg No.')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Field Labels */}
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3 text-xs">
              <div className="text-xs font-bold text-foreground">
                {tr('Label Kolom Pemohon & Bagian Persetujuan', 'Applicant Field Labels & Approval Sections')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  ['referenceLabel', tr('Label No. Referensi', 'Reference Label')],
                  ['dateLabel', tr('Label Tanggal', 'Date Label')],
                  ['applicantNameLabel', tr('Label Nama Pemohon', 'Applicant Name Label')],
                  ['leaveFromLabel', tr('Label Dari Tanggal', 'Leave From Label')],
                  ['leaveToLabel', tr('Label Sampai Tanggal', 'Leave To Label')],
                  ['departmentLabel', tr('Label Departemen', 'Department Label')],
                  ['leaveTypeLabel', tr('Label Jenis Cuti', 'Leave Type Label')],
                  ['reasonLabel', tr('Label Alasan', 'Reason Label')],
                  ['applicantSignatureLabel', tr('Label Tanda Tangan Pemohon', 'Applicant Signature Label')],
                  ['adminSectionTitle', tr('Judul Bagian Persetujuan', 'Approval Section Heading')],
                  ['approvedLabel', tr('Label Disetujui', 'Approved Label')],
                  ['notApprovedLabel', tr('Label Ditolak', 'Not Approved Label')],
                  ['managementHeading', tr('Judul Manajemen', 'Management Heading')],
                  ['managementSignatureLabel', tr('Label Tanda Tangan Manajemen', 'Management Signature Label')],
                  ['notesHeading', tr('Judul Catatan Kebijakan', 'Notes Heading')],
                ].map(([key, label]) => (
                  <div key={key}>
                    <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">{label}</Label>
                    <Input
                      type="text"
                      value={(leaveConfig as any)[key]}
                      onChange={(e) => setLeaveConfig((p) => ({ ...p, [key]: e.target.value }))}
                      className="h-8 text-xs font-semibold"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                  <Switch
                    checked={leaveConfig.showAdminCheck}
                    onCheckedChange={(checked) => setLeaveConfig((p) => ({ ...p, showAdminCheck: checked }))}
                  />
                  <span>{tr('Tampilkan Bagian Admin Check', 'Show Administrative Check Section')}</span>
                </div>
                <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                  <Switch
                    checked={leaveConfig.showDeptHead}
                    onCheckedChange={(checked) => setLeaveConfig((p) => ({ ...p, showDeptHead: checked }))}
                  />
                  <span>{tr('Tampilkan Bagian Department Head', 'Show Department Head Section')}</span>
                </div>
                <div className="inline-flex items-center gap-2 font-semibold text-foreground">
                  <Switch
                    checked={leaveConfig.showManagement}
                    onCheckedChange={(checked) => setLeaveConfig((p) => ({ ...p, showManagement: checked }))}
                  />
                  <span>{tr('Tampilkan Bagian Management', 'Show Management Section')}</span>
                </div>
              </div>
            </div>

            {/* Admin & Dept Head Checklist Flags */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">
                    {tr('Checklist Pemeriksaan Admin', 'Admin Clash Checklist')}
                  </span>
                  <Button type="button" size="sm" onClick={() => addListItem('adminClashFlags')} className="h-7 px-2 text-[10px]">
                    <Plus size={12} /> {tr('Tambah', 'Add')}
                  </Button>
                </div>
                <Input
                  type="text"
                  value={leaveConfig.adminCheckHeading}
                  onChange={(e) => setLeaveConfig((p) => ({ ...p, adminCheckHeading: e.target.value }))}
                  className="h-8 text-xs font-bold"
                />
                <Input
                  type="text"
                  value={leaveConfig.adminCheckPrompt}
                  onChange={(e) => setLeaveConfig((p) => ({ ...p, adminCheckPrompt: e.target.value }))}
                  className="h-8 text-[11px]"
                />
                <div className="space-y-1.5">
                  {leaveConfig.adminClashFlags.map((flag, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <Input
                        type="text"
                        value={flag}
                        onChange={(e) => updateListItem('adminClashFlags', idx, e.target.value)}
                        className="h-8 flex-1 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeListItem('adminClashFlags', idx)}
                        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">
                    {tr('Checklist Department Head', 'Dept Head Issue Checklist')}
                  </span>
                  <Button type="button" size="sm" onClick={() => addListItem('deptHeadFlags')} className="h-7 px-2 text-[10px]">
                    <Plus size={12} /> {tr('Tambah', 'Add')}
                  </Button>
                </div>
                <Input
                  type="text"
                  value={leaveConfig.deptHeadHeading}
                  onChange={(e) => setLeaveConfig((p) => ({ ...p, deptHeadHeading: e.target.value }))}
                  className="h-8 text-xs font-bold"
                />
                <Input
                  type="text"
                  value={leaveConfig.deptHeadPrompt}
                  onChange={(e) => setLeaveConfig((p) => ({ ...p, deptHeadPrompt: e.target.value }))}
                  className="h-8 text-[11px]"
                />
                <div className="space-y-1.5">
                  {leaveConfig.deptHeadFlags.map((flag, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <Input
                        type="text"
                        value={flag}
                        onChange={(e) => updateListItem('deptHeadFlags', idx, e.target.value)}
                        className="h-8 flex-1 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeListItem('deptHeadFlags', idx)}
                        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Policy Notes */}
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">
                  {tr('Catatan Kebijakan di Bagian Bawah Formulir', 'Footer Policy Notes')}
                </span>
                <Button type="button" size="sm" onClick={() => addListItem('policyNotes')} className="h-7 px-2.5 text-[10px]">
                  <Plus size={12} /> {tr('Tambah Catatan', 'Add Note')}
                </Button>
              </div>
              <div className="space-y-1.5">
                {leaveConfig.policyNotes.map((note, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className="w-5 text-center font-bold text-muted-foreground">{idx + 1}.</span>
                    <Input
                      type="text"
                      value={note}
                      onChange={(e) => updateListItem('policyNotes', idx, e.target.value)}
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeListItem('policyNotes', idx)}
                      className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePreviewLeavePdf}
                  disabled={previewing}
                >
                  <Eye size={14} />
                  <span>{previewing ? tr('Menyiapkan...', 'Generating...') : tr('Pratinjau Sample PDF', 'Preview Sample PDF')}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleReset('leave_form')}
                  disabled={saving}
                  className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <RotateCcw size={14} />
                  <span>{tr('Reset Default', 'Reset Default')}</span>
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => handleSaveBuilder('leave_form')}
                disabled={saving}
              >
                <Save size={14} />
                <span>{saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Template Leave Form', 'Save Leave Form Template')}</span>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
