import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface SignatureBlockInput {
  roleLabel: string; // e.g. "For & on behalf of Company" | "Accepted & Agreed by Employee"
  signerName: string;
  signerTitle?: string | null;
  signerEmail?: string | null;
  signedAtIso?: string | null;
  signerIp?: string | null;
  signatureBytes?: Uint8Array | null;
  signatureContentType?: string | null;
}

export interface StampSignatureOptions {
  originalPdfBytes: Uint8Array;
  companyName: string;
  documentTitle: string;
  documentSha256: string;
  referenceId: string;
  signers: SignatureBlockInput[];
}

function sanitizePdfText(input: string): string {
  return String(input || '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Appends a clean Electronic Signature Certificate page onto any PDF document,
 * supporting 1 or 2 signers (e.g. Company Director/Manager + New Hire) side by side.
 */
export async function stampSignatureOnPdf(opts: StampSignatureOptions): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(opts.originalPdfBytes, { ignoreEncryption: true });
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const existingPages = pdfDoc.getPages();
  const lastSize =
    existingPages.length > 0
      ? existingPages[existingPages.length - 1].getSize()
      : { width: 595.28, height: 841.89 };
  const pageWidth = Math.max(520, Math.min(lastSize.width, 700));
  const pageHeight = Math.max(680, Math.min(lastSize.height, 900));
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const slate900 = rgb(0.06, 0.09, 0.16);
  const slate600 = rgb(0.35, 0.41, 0.5);
  const slate200 = rgb(0.84, 0.87, 0.91);
  const teal700 = rgb(0.06, 0.46, 0.43);
  const bgLight = rgb(0.97, 0.98, 0.99);

  let y = pageHeight - margin;

  // Top accent bar
  page.drawRectangle({
    x: margin,
    y: y - 4,
    width: contentWidth,
    height: 4,
    color: teal700,
  });
  y -= 28;

  // Header
  page.drawText('ELECTRONIC SIGNATURE CERTIFICATE', {
    x: margin,
    y,
    size: 14,
    font: fontBold,
    color: slate900,
  });
  y -= 18;

  page.drawText(sanitizePdfText(opts.companyName || 'openHR'), {
    x: margin,
    y,
    size: 10,
    font: fontBold,
    color: teal700,
  });
  y -= 22;

  // Document info box
  const infoBoxHeight = 84;
  page.drawRectangle({
    x: margin,
    y: y - infoBoxHeight,
    width: contentWidth,
    height: infoBoxHeight,
    color: bgLight,
    borderColor: slate200,
    borderWidth: 1,
  });

  const infoYStart = y - 20;
  const drawInfoRow = (label: string, value: string, rowIdx: number) => {
    const ry = infoYStart - rowIdx * 20;
    page.drawText(label, { x: margin + 14, y: ry, size: 9, font: fontBold, color: slate600 });
    page.drawText(sanitizePdfText(value).slice(0, 74), {
      x: margin + 122,
      y: ry,
      size: 9,
      font: fontRegular,
      color: slate900,
    });
  };

  drawInfoRow('Document Title:', opts.documentTitle, 0);
  drawInfoRow('Reference ID:', opts.referenceId, 1);
  drawInfoRow('Original SHA-256:', opts.documentSha256, 2);

  y -= infoBoxHeight + 26;

  // Section heading
  page.drawText('SIGNATURES', {
    x: margin,
    y,
    size: 11,
    font: fontBold,
    color: slate900,
  });
  y -= 16;

  page.drawText(
    'Each undersigned party confirms having read the attached document and agrees to sign it electronically.',
    {
      x: margin,
      y,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    }
  );
  y -= 20;

  const signers = opts.signers.slice(0, 2);
  const gap = 16;
  const isDual = signers.length === 2;
  const boxW = isDual ? (contentWidth - gap) / 2 : contentWidth;
  const boxH = 190;

  for (let i = 0; i < signers.length; i++) {
    const signer = signers[i];
    const bx = margin + i * (boxW + gap);
    const by = y - boxH;

    page.drawRectangle({
      x: bx,
      y: by,
      width: boxW,
      height: boxH,
      color: rgb(1, 1, 1),
      borderColor: slate200,
      borderWidth: 1,
    });

    // Role label header inside box
    page.drawText(sanitizePdfText(signer.roleLabel).slice(0, 42), {
      x: bx + 12,
      y: y - 18,
      size: 8.5,
      font: fontBold,
      color: teal700,
    });

    const lineY = y - 116;

    if (signer.signatureBytes && signer.signatureBytes.byteLength > 0) {
      let sigImage;
      const ct = String(signer.signatureContentType || 'image/png').toLowerCase();
      if (ct.includes('jpeg') || ct.includes('jpg')) {
        sigImage = await pdfDoc.embedJpg(signer.signatureBytes);
      } else {
        sigImage = await pdfDoc.embedPng(signer.signatureBytes);
      }
      const maxImgW = boxW - 28;
      const maxImgH = 78;
      const scale = Math.min(maxImgW / sigImage.width, maxImgH / sigImage.height, 1);
      const drawW = sigImage.width * scale;
      const drawH = sigImage.height * scale;

      page.drawImage(sigImage, {
        x: bx + 14,
        y: lineY + 8,
        width: drawW,
        height: drawH,
      });
    } else {
      page.drawText('Awaiting signature', {
        x: bx + 14,
        y: lineY + 34,
        size: 9,
        font: fontRegular,
        color: slate600,
      });
    }

    // Divider line
    page.drawLine({
      start: { x: bx + 12, y: lineY },
      end: { x: bx + boxW - 12, y: lineY },
      thickness: 0.75,
      color: slate200,
    });

    // Signer name
    page.drawText(sanitizePdfText(signer.signerName).slice(0, 36), {
      x: bx + 12,
      y: lineY - 16,
      size: 10,
      font: fontBold,
      color: slate900,
    });

    // Title or email
    const subLine = signer.signerTitle
      ? signer.signerTitle
      : signer.signerEmail || '';
    if (subLine) {
      page.drawText(sanitizePdfText(subLine).slice(0, 42), {
        x: bx + 12,
        y: lineY - 30,
        size: 8,
        font: fontRegular,
        color: slate600,
      });
    }

    // Timestamp & IP
    const stampLine = signer.signedAtIso
      ? `Signed: ${signer.signedAtIso.replace('T', ' ').slice(0, 19)} UTC`
      : 'Status: Pending';
    page.drawText(sanitizePdfText(stampLine).slice(0, 44), {
      x: bx + 12,
      y: lineY - 46,
      size: 7.5,
      font: fontRegular,
      color: slate600,
    });

    if (signer.signerIp) {
      page.drawText(sanitizePdfText(`IP: ${signer.signerIp}`).slice(0, 42), {
        x: bx + 12,
        y: lineY - 58,
        size: 7.5,
        font: fontRegular,
        color: slate600,
      });
    }
  }

  // Footer
  page.drawText(
    sanitizePdfText(`Generated electronically by ${opts.companyName || 'openHR'} · ${new Date().toISOString()}`),
    {
      x: margin,
      y: margin - 12,
      size: 8,
      font: fontRegular,
      color: slate600,
    }
  );

  return pdfDoc.save();
}
