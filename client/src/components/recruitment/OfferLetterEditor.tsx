import React from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { OfferLetterBlock, OfferLetterDoc } from '@/utils/offerLetterPdf';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

interface OfferLetterEditorProps {
  value: OfferLetterDoc;
  onChange: (next: OfferLetterDoc) => void;
  onReset?: () => void;
  onSaveTemplate?: () => void;
  savingTemplate?: boolean;
}

export const OfferLetterEditor: React.FC<OfferLetterEditorProps> = ({
  value,
  onChange,
  onReset,
  onSaveTemplate,
  savingTemplate,
}) => {
  const { tr } = useLanguage();

  const updateLine = (idx: number, patch: Partial<{ label: string; value: string }>) => {
    const detailLines = value.detailLines.map((line, i) => (i === idx ? { ...line, ...patch } : line));
    onChange({ ...value, detailLines });
  };

  const addLine = () => {
    onChange({
      ...value,
      detailLines: [...value.detailLines, { label: '', value: '' }],
    });
  };

  const removeLine = (idx: number) => {
    onChange({
      ...value,
      detailLines: value.detailLines.filter((_, i) => i !== idx),
    });
  };

  const updateBlock = (idx: number, patch: Partial<OfferLetterBlock>) => {
    const blocks = value.blocks.map((blk, i) => (i === idx ? { ...blk, ...patch } : blk));
    onChange({ ...value, blocks });
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= value.blocks.length) return;
    const blocks = [...value.blocks];
    const [item] = blocks.splice(idx, 1);
    blocks.splice(target, 0, item);
    onChange({ ...value, blocks });
  };

  const removeBlock = (idx: number) => {
    onChange({
      ...value,
      blocks: value.blocks.filter((_, i) => i !== idx),
    });
  };

  const addBlock = (type: OfferLetterBlock['type']) => {
    const newBlock: OfferLetterBlock =
      type === 'heading'
        ? { type: 'heading', text: tr('Bagian Baru', 'New Section') }
        : type === 'bullets'
          ? { type: 'bullets', text: '' }
          : { type: 'para', label: '', text: '' };
    onChange({ ...value, blocks: [...value.blocks, newBlock] });
  };

  return (
    <div className="space-y-5">
      {(onReset || onSaveTemplate) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
          <p className="text-[11px] text-muted-foreground">
            {tr(
              'Simpan sebagai template agar tidak perlu mengetik ulang untuk kandidat berikutnya.',
              'Save as default template so you do not have to retype for future hires.'
            )}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            {onReset && (
              <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-[11px]" onClick={onReset}>
                <RotateCcw size={11} />
                <span>{tr('Reset Default', 'Reset Default')}</span>
              </Button>
            )}
            {onSaveTemplate && (
              <Button
                type="button"
                size="sm"
                className="h-7 gap-1 px-2.5 text-[11px]"
                disabled={savingTemplate}
                onClick={onSaveTemplate}
              >
                {savingTemplate ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}
                <span>{tr('Simpan Template', 'Save Template')}</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Header & Logo */}
      <div className="space-y-3 rounded-lg border border-border p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-foreground">{tr('Kop Surat & Logo', 'Letterhead & Logo')}</p>
          <div className="flex flex-wrap items-center gap-3">
            {value.logoUrl && value.showLogo && (
              <img
                src={value.logoUrl}
                alt={value.companyName || 'Logo'}
                className="h-6 w-auto max-w-[140px] rounded border border-border bg-white object-contain p-0.5"
              />
            )}
            <div className="flex items-center gap-1.5">
              <Label htmlFor="offer-show-logo" className="cursor-pointer text-[11px] font-normal text-muted-foreground">
                {tr('Tampilkan Logo', 'Show Logo')}
              </Label>
              <Switch
                id="offer-show-logo"
                checked={value.showLogo}
                disabled={!value.logoUrl}
                onCheckedChange={(checked) => onChange({ ...value, showLogo: checked })}
              />
            </div>
            {value.showLogo && value.logoUrl && (
              <div className="flex items-center gap-1.5">
                <Label htmlFor="offer-show-name-logo" className="cursor-pointer text-[11px] font-normal text-muted-foreground">
                  {tr('Teks Nama di Samping Logo', 'Text Beside Logo')}
                </Label>
                <Switch
                  id="offer-show-name-logo"
                  checked={value.showCompanyNameNextToLogo !== false}
                  onCheckedChange={(checked) => onChange({ ...value, showCompanyNameNextToLogo: checked })}
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-[11px]">{tr('Nama Perusahaan', 'Company Name')}</Label>
            <Input
              value={value.companyName}
              onChange={(e) => onChange({ ...value, companyName: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">{tr('Label Nomor Surat', 'Agreement Label')}</Label>
            <Input
              value={value.agreementLabel}
              onChange={(e) => onChange({ ...value, agreementLabel: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">{tr('No. Perjanjian', 'Agreement No.')}</Label>
            <Input
              value={value.agreementNo}
              onChange={(e) => onChange({ ...value, agreementNo: e.target.value })}
              className="font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">{tr('Label Tanggal', 'Date Label')}</Label>
              <Input
                value={value.dateLabel}
                onChange={(e) => onChange({ ...value, dateLabel: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">{tr('Tanggal Surat', 'Offer Date')}</Label>
              <Input
                value={value.offerDate}
                onChange={(e) => onChange({ ...value, offerDate: e.target.value })}
                className="font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Candidate & Offer Detail Lines */}
      <div className="space-y-2.5 rounded-lg border border-border p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">{tr('Detail Kandidat & Posisi', 'Candidate & Offer Details')}</p>
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={addLine}>
            <Plus size={11} />
            <span>{tr('Tambah Baris', 'Add Row')}</span>
          </Button>
        </div>

        <div className="space-y-2">
          {value.detailLines.map((line, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                value={line.label}
                onChange={(e) => updateLine(idx, { label: e.target.value })}
                placeholder={tr('Label', 'Label')}
                className="w-2/5 text-xs"
              />
              <Input
                value={line.value}
                onChange={(e) => updateLine(idx, { value: e.target.value })}
                placeholder={tr('Nilai', 'Value')}
                className="flex-1 text-xs"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => removeLine(idx)}
                title={tr('Hapus baris', 'Remove row')}
              >
                <Trash2 size={13} />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Body Blocks */}
      <div className="space-y-2.5 rounded-lg border border-border p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">{tr('Isi & Ketentuan Surat', 'Letter Sections & Terms')}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={() => addBlock('heading')}>
              <Plus size={11} />
              <span>{tr('Judul', 'Heading')}</span>
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={() => addBlock('para')}>
              <Plus size={11} />
              <span>{tr('Paragraf', 'Paragraph')}</span>
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={() => addBlock('bullets')}>
              <Plus size={11} />
              <span>{tr('Poin', 'Bullets')}</span>
            </Button>
          </div>
        </div>

        <div className="space-y-2.5">
          {value.blocks.map((blk, idx) => (
            <div key={idx} className="space-y-2 rounded-md border border-border bg-muted/20 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Select
                    value={blk.type}
                    onValueChange={(nextType) => updateBlock(idx, { type: nextType as OfferLetterBlock['type'] })}
                  >
                    <SelectTrigger className="h-7 w-[125px] text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="heading">{tr('Judul Bagian', 'Heading')}</SelectItem>
                      <SelectItem value="para">{tr('Paragraf', 'Paragraph')}</SelectItem>
                      <SelectItem value="bullets">{tr('Daftar Poin', 'Bullet List')}</SelectItem>
                    </SelectContent>
                  </Select>
                  {blk.type === 'para' && (
                    <Input
                      value={blk.label || ''}
                      onChange={(e) => updateBlock(idx, { label: e.target.value })}
                      placeholder={tr('Sub-judul opsional', 'Optional sub-label')}
                      className="h-7 w-44 text-[11px]"
                    />
                  )}
                </div>

                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    title={tr('Naik', 'Move up')}
                  >
                    <ArrowUp size={12} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    disabled={idx === value.blocks.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    title={tr('Turun', 'Move down')}
                  >
                    <ArrowDown size={12} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => removeBlock(idx)}
                    title={tr('Hapus blok', 'Remove block')}
                  >
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>

              {blk.type === 'heading' ? (
                <Input
                  value={blk.text}
                  onChange={(e) => updateBlock(idx, { text: e.target.value })}
                  className="h-8 text-xs font-semibold"
                />
              ) : (
                <Textarea
                  rows={blk.type === 'bullets' ? 3 : 2}
                  value={blk.text}
                  onChange={(e) => updateBlock(idx, { text: e.target.value })}
                  placeholder={
                    blk.type === 'bullets'
                      ? tr('Satu poin per baris...', 'One bullet item per line...')
                      : tr('Isi paragraf...', 'Paragraph text...')
                  }
                  className="text-xs leading-relaxed"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer & Signatures */}
      <div className="space-y-2.5 rounded-lg border border-border p-3.5">
        <p className="text-xs font-semibold text-foreground">{tr('Penutup & Tanda Tangan', 'Agreement & Signatures')}</p>
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-[11px]">{tr('Judul Persetujuan', 'Agreement Heading')}</Label>
            <Input
              value={value.agreementHeading}
              onChange={(e) => onChange({ ...value, agreementHeading: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">{tr('Teks Konfirmasi', 'Confirmation Text')}</Label>
            <Textarea
              rows={2}
              value={value.confirmText}
              onChange={(e) => onChange({ ...value, confirmText: e.target.value })}
              className="text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-[11px]">{tr('Label Tanda Tangan Kiri', 'Left Signature Label')}</Label>
              <Input
                value={value.signLeftLabel}
                onChange={(e) => onChange({ ...value, signLeftLabel: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">{tr('Label Tanda Tangan Kanan', 'Right Signature Label')}</Label>
              <Input
                value={value.signRightLabel}
                onChange={(e) => onChange({ ...value, signRightLabel: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
