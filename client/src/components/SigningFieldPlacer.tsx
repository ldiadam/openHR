import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Trash2, AlertTriangle, Check, CheckCircle2, Clock, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

/**
 * Drag-to-place signing fields on a PDF/DOCX page.
 *
 * Coordinates are stored normalized (0..1, origin top-left) so the same value
 * works regardless of the rendered pixel size. The API converts the 1-based page
 * shown here into DocuSeal's 0-based page and into its `areas` field shape.
 */

/** Roles are free-form labels; these are only the suggested built-ins. */
export const SUGGESTED_ROLES = ['Employee', 'Manager', 'HR'] as const;

export type PlacementRole = string;

export const PLACEMENT_FIELD_TYPES = [
  'signature',
  'initials',
  'date',
  'datenow',
  'text',
  'checkbox',
  'stamp',
] as const;

export type PlacementFieldType = (typeof PLACEMENT_FIELD_TYPES)[number];

export interface PlacedField {
  id: string;
  name: string;
  type: PlacementFieldType;
  role: PlacementRole;
  required: boolean;
  /** 1-based page, as shown in the UI. */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SigningFieldPlacerProps {
  file: File | null;
  fields: PlacedField[];
  onChange: (fields: PlacedField[]) => void;
  /** Roles the document will actually be sent to. Defaults to the built-ins. */
  roles?: string[];
}

const KNOWN_ROLE_STYLES: Record<string, { box: string; chip: string }> = {
  Employee: { box: 'border-blue-500 bg-blue-500/15 text-blue-900', chip: 'bg-blue-100 text-blue-800' },
  Manager: { box: 'border-emerald-500 bg-emerald-500/15 text-emerald-900', chip: 'bg-emerald-100 text-emerald-800' },
  HR: { box: 'border-purple-500 bg-purple-500/15 text-purple-900', chip: 'bg-purple-100 text-purple-800' },
};

/** Extra colours so arbitrary roles (guest, auditor, notary…) stay distinguishable. */
const EXTRA_ROLE_STYLES = [
  { box: 'border-amber-500 bg-amber-500/15 text-amber-900', chip: 'bg-amber-100 text-amber-800' },
  { box: 'border-rose-500 bg-rose-500/15 text-rose-900', chip: 'bg-rose-100 text-rose-800' },
  { box: 'border-teal-500 bg-teal-500/15 text-teal-900', chip: 'bg-teal-100 text-teal-800' },
  { box: 'border-indigo-500 bg-indigo-500/15 text-indigo-900', chip: 'bg-indigo-100 text-indigo-800' },
  { box: 'border-cyan-500 bg-cyan-500/15 text-cyan-900', chip: 'bg-cyan-100 text-cyan-800' },
];

const roleStyle = (role: string) => {
  const known = KNOWN_ROLE_STYLES[role];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < role.length; i++) hash = (hash * 31 + role.charCodeAt(i)) >>> 0;
  return EXTRA_ROLE_STYLES[hash % EXTRA_ROLE_STYLES.length];
};

const MIN_SIZE = 0.03;

export const SigningFieldPlacer: React.FC<SigningFieldPlacerProps> = ({ file, fields, onChange, roles }) => {
  const { tr } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pageWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; mode: 'move' | 'resize'; startX: number; startY: number; origin: PlacedField } | null>(null);

  const [pdf, setPdf] = useState<any>(null);
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draftRole, setDraftRole] = useState<PlacementRole>(roles?.[0] || 'Employee');
  const [draftType, setDraftType] = useState<PlacementFieldType>('signature');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setPdf(null);
    setPageCount(0);
    setPage(1);
    setError(null);

    if (!file) return;

    // DOCX cannot be rendered in the browser without a converter; placement is
    // only meaningful for PDFs in this app.
    if (!/\.pdf$/i.test(file.name)) {
      setError(
        tr(
          'Pratinjau hanya tersedia untuk PDF. Dokumen DOCX memakai tag {{Signature;role=Employee}} di dalam file.',
          'Preview is only available for PDF. DOCX documents use {{Signature;role=Employee}} tags inside the file.'
        )
      );
      return;
    }

    setLoading(true);
    (async () => {
      try {
        const pdfjs: any = await import('pdfjs-dist');
        // Worker is served as a static asset to keep the main bundle small.
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const buffer = await file.arrayBuffer();
        const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
        if (cancelled) return;
        setPdf(doc);
        setPageCount(doc.numPages);
      } catch (err: any) {
        if (!cancelled) {
          setError(
            tr('Gagal memuat PDF: ', 'Failed to load PDF: ') + (err?.message || String(err))
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, tr]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!pdf || !canvasRef.current) return;
      try {
        const pdfPage = await pdf.getPage(page);
        if (cancelled) return;

        const viewport = pdfPage.getViewport({ scale: 1 });
        const maxWidth = Math.min(720, pageWrapRef.current?.clientWidth || 720);
        const scale = maxWidth / viewport.width;
        const scaled = pdfPage.getViewport({ scale });

        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = scaled.width;
        canvas.height = scaled.height;
        canvas.style.width = '100%';
        canvas.style.height = 'auto';

        await pdfPage.render({ canvasContext: context, viewport: scaled }).promise;
      } catch {
        // Rendering errors surface through the load error state above.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdf, page]);

  const pageFields = useMemo(() => fields.filter((field) => field.page === page), [fields, page]);

  const clamp = (value: number) => Math.min(1, Math.max(0, value));

  const toNormalized = useCallback(
    (clientX: number, clientY: number) => {
      const rect = pageWrapRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
      return {
        x: clamp((clientX - rect.left) / rect.width),
        y: clamp((clientY - rect.top) / rect.height),
      };
    },
    []
  );

  const addFieldAt = (clientX: number, clientY: number) => {
    const { x, y } = toNormalized(clientX, clientY);
    const w = draftType === 'signature' || draftType === 'stamp' ? 0.24 : 0.15;
    const h = draftType === 'signature' || draftType === 'stamp' ? 0.06 : 0.04;

    const field: PlacedField = {
      id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${draftRole} ${draftType}`,
      type: draftType,
      role: draftRole,
      required: true,
      page,
      x: clamp(x - w / 2),
      y: clamp(y - h / 2),
      w,
      h,
    };

    onChange([...fields, field]);
    setSelectedId(field.id);
  };

  const updateField = (id: string, patch: Partial<PlacedField>) => {
    onChange(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  };

  const removeField = (id: string) => {
    onChange(fields.filter((field) => field.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const beginDrag = (
    event: React.PointerEvent,
    field: PlacedField,
    mode: 'move' | 'resize'
  ) => {
    event.stopPropagation();
    event.preventDefault();
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    setSelectedId(field.id);
    dragRef.current = {
      id: field.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      origin: field,
    };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    const rect = pageWrapRef.current?.getBoundingClientRect();
    if (!drag || !rect || rect.width === 0 || rect.height === 0) return;

    const dx = (event.clientX - drag.startX) / rect.width;
    const dy = (event.clientY - drag.startY) / rect.height;

    if (drag.mode === 'move') {
      updateField(drag.id, {
        x: clamp(drag.origin.x + dx),
        y: clamp(drag.origin.y + dy),
      });
    } else {
      updateField(drag.id, {
        w: clamp(Math.max(MIN_SIZE, drag.origin.w + dx)),
        h: clamp(Math.max(MIN_SIZE, drag.origin.h + dy)),
      });
    }
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  // Keep the draft role pointing at a signer that still exists.
  useEffect(() => {
    if (!roles || roles.length === 0) return;
    if (!roles.includes(draftRole)) setDraftRole(roles[0]);
  }, [roles, draftRole]);

  const selected = fields.find((field) => field.id === selectedId) || null;

  // Offer the signer roles first, then any role already used on the document.
  const availableRoles = useMemo(() => {
    const set = new Set<string>(roles && roles.length > 0 ? roles : [...SUGGESTED_ROLES]);
    for (const field of fields) set.add(field.role);
    return Array.from(set).filter(Boolean);
  }, [roles, fields]);

  // Roles the operator still has to place at least one field for.
  const missingRoles = useMemo(
    () => (roles || []).filter((role) => !fields.some((field) => field.role === role)),
    [roles, fields]
  );

  return (
    <div className="space-y-3">
      {/* Step 1 — who signs here. Role is chosen with taps, never typed. */}
      <div className="rounded-xl border border-border bg-muted/30 p-2.5 text-[11px]">
        <div className="mb-1.5 font-bold uppercase tracking-wide text-muted-foreground">
          {tr('Buat field untuk', 'Place a field for')}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {availableRoles.map((role) => {
            const active = draftRole === role;
            return (
              <Button
                key={role}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                onClick={() => setDraftRole(role)}
                aria-pressed={active}
                className={`h-7 gap-1.5 px-2.5 text-[11px] font-bold ${
                  active ? '' : roleStyle(role).chip
                }`}
              >
                {active && <Check size={11} />}
                {role}
              </Button>
            );
          })}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2">
          <Label className="text-[11px] font-semibold text-muted-foreground">{tr('Jenis', 'Type')}</Label>
          <Select
            value={draftType}
            onValueChange={(v) => setDraftType(v as PlacementFieldType)}
          >
            <SelectTrigger className="h-7 w-[130px] text-[11px] font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLACEMENT_FIELD_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="ml-auto text-[10px] text-muted-foreground">
            {tr('Klik dokumen untuk menaruh', 'Click the document to place')}
          </span>
        </div>
      </div>

      {!file && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-[11px] text-muted-foreground">
          {tr('Pilih file PDF terlebih dahulu untuk menempatkan field.', 'Choose a PDF file first to place fields.')}
        </p>
      )}

      {file && loading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-border p-10 text-[11px] text-muted-foreground">
          <Loader2 size={16} className="animate-spin" />
          {tr('Memuat pratinjau...', 'Loading preview...')}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-700 dark:text-amber-300">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {file && !loading && !error && pdf && (
        <>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2 font-bold"
              >
                ‹
              </Button>
              <span className="font-semibold text-foreground">
                {tr('Halaman', 'Page')} {page} / {pageCount}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                className="h-7 px-2 font-bold"
              >
                ›
              </Button>
            </div>
            <span className="text-muted-foreground">
              {fields.length} {tr('field ditempatkan', 'fields placed')}
            </span>
          </div>

          <div
            ref={pageWrapRef}
            className="relative mx-auto w-full max-w-[720px] select-none overflow-hidden rounded-lg border border-border bg-white"
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            onClick={(event) => {
              // Ignore clicks that land on an existing field box.
              if ((event.target as HTMLElement).closest('[data-field-box]')) return;
              addFieldAt(event.clientX, event.clientY);
            }}
          >
            <canvas ref={canvasRef} className="block w-full" />

            {pageFields.map((field) => {
              const style = roleStyle(field.role);
              return (
                <div
                  key={field.id}
                  data-field-box
                  onPointerDown={(event) => beginDrag(event, field, 'move')}
                  className={`absolute flex cursor-move items-center justify-center overflow-hidden rounded border-2 text-[9px] font-bold ${style.box} ${
                    selectedId === field.id ? 'ring-2 ring-offset-1 ring-slate-900' : ''
                  }`}
                  style={{
                    left: `${field.x * 100}%`,
                    top: `${field.y * 100}%`,
                    width: `${field.w * 100}%`,
                    height: `${field.h * 100}%`,
                  }}
                  title={`${field.role} · ${field.type}`}
                >
                  <span className="pointer-events-none truncate px-1">
                    {field.role} {field.type}
                  </span>
                  <span
                    onPointerDown={(event) => beginDrag(event, field, 'resize')}
                    className="absolute bottom-0 right-0 h-2.5 w-2.5 cursor-se-resize rounded-tl bg-slate-900/70"
                  />
                </div>
              );
            })}
          </div>

          {selected && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/30 p-2.5 text-[11px]">
              <span className="font-bold text-foreground">{tr('Field terpilih:', 'Selected field:')}</span>
              <Select
                value={selected.role}
                onValueChange={(v) => updateField(selected.id, { role: v })}
              >
                <SelectTrigger className="h-7 w-[125px] text-[11px] font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableRoles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                  {!availableRoles.includes(selected.role) && (
                    <SelectItem value={selected.role}>{selected.role}</SelectItem>
                  )}
                </SelectContent>
              </Select>
              <Select
                value={selected.type}
                onValueChange={(v) => updateField(selected.id, { type: v as PlacementFieldType })}
              >
                <SelectTrigger className="h-7 w-[115px] text-[11px] font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLACEMENT_FIELD_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Switch
                  checked={selected.required}
                  onCheckedChange={(checked) => updateField(selected.id, { required: checked })}
                />
                <span>{tr('Wajib', 'Required')}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => removeField(selected.id)}
                className="ml-auto h-7 gap-1 border-destructive/30 px-2 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 size={11} /> {tr('Hapus', 'Remove')}
              </Button>
            </div>
          )}
        </>
      )}

      {/* Step 2 — per-signer status, so nobody has to count boxes. */}
      {roles && roles.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {missingRoles.length === 0 ? (
              <CheckCircle2 size={12} className="text-emerald-600" />
            ) : (
              <Clock size={12} className="text-amber-600" />
            )}
            {missingRoles.length === 0
              ? tr('Semua penandatangan punya field', 'Every signer has a field')
              : tr(
                  `${missingRoles.length} penandatangan belum punya field`,
                  `${missingRoles.length} signer(s) still need a field`
                )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {roles.map((role) => {
              const count = fields.filter((field) => field.role === role).length;
              return (
                <Button
                  key={role}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const first = fields.find((field) => field.role === role);
                    if (first) {
                      setPage(first.page);
                      setSelectedId(first.id);
                    } else {
                      setDraftRole(role);
                    }
                  }}
                  className={`h-6 gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    count > 0
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  {count > 0 ? <Check size={11} /> : <Plus size={11} />}
                  {role}
                  <span className="opacity-60">{count > 0 ? count : tr('0', '0')}</span>
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
