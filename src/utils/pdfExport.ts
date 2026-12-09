import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AmortizationRow,
  CurrencyCode,
  GoldOrnamentItem,
  GoldPhotoAttachment,
  GoldPledgeDetails,
  LoanCalculationResult,
  YearlyAmortizationRow,
} from '../types/loan';
import { calculateLoan, formatNumber } from './finance';
import { GoldPortfolioSummary } from './gold';
import { saveOrSharePdf } from './nativeMobile';

function formatPdfMoney(amount: number, currency: CurrencyCode, decimals = 0): string {
  const formatted = formatNumber(amount, currency, decimals);
  switch (currency) {
    case 'USD':
      return `$${formatted}`;
    case 'EUR':
      return `€${formatted}`;
    case 'GBP':
      return `£${formatted}`;
    case 'SGD':
      return `S$${formatted}`;
    case 'CAD':
      return `C$${formatted}`;
    case 'AUD':
      return `A$${formatted}`;
    case 'INR':
      return `INR ${formatted}`;
    case 'AED':
      return `AED ${formatted}`;
    default:
      return `${currency} ${formatted}`;
  }
}

export interface SchedulePdfParams {
  currency: CurrencyCode;
  result: LoanCalculationResult;
  granularity: 'monthly' | 'yearly';
  basis: 'contractual' | 'effective';
  monthlyRows: AmortizationRow[];
  yearlyRows: YearlyAmortizationRow[];
}

export function downloadSchedulePdf({
  currency,
  result,
  granularity,
  basis,
  monthlyRows,
  yearlyRows,
}: SchedulePdfParams): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(28, 28, 30);
  doc.text('FlateRateCalculator', marginX, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(99, 99, 102);
  const basisText =
    result.method === 'flat'
      ? basis === 'effective'
        ? 'True Reducing Equivalence'
        : 'Flat Split'
      : 'Reducing Balance';
  doc.text(
    `Installment & Interest Schedule (${granularity === 'monthly' ? 'Monthly' : 'Yearly'} · ${basisText})`,
    marginX,
    60
  );

  doc.setFontSize(9);
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })}`,
    pageWidth - marginX,
    44,
    { align: 'right' }
  );

  // Subtle divider
  doc.setDrawColor(229, 229, 234);
  doc.setLineWidth(0.75);
  doc.line(marginX, 72, pageWidth - marginX, 72);

  // Summary box
  const summaryTop = 84;
  const boxHeight = result.processingFeeAmount > 0 ? 86 : 68;
  doc.setFillColor(242, 242, 247);
  doc.roundedRect(marginX, summaryTop, contentWidth, boxHeight, 8, 8, 'F');

  const col1 = marginX + 14;
  const col2 = marginX + contentWidth / 3 + 8;
  const col3 = marginX + (contentWidth * 2) / 3 + 4;

  const drawMetric = (x: number, y: number, label: string, val: string, accent = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(99, 99, 102);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    if (accent) {
      doc.setTextColor(0, 122, 255);
    } else {
      doc.setTextColor(28, 28, 30);
    }
    doc.text(val, x, y + 13);
  };

  drawMetric(col1, summaryTop + 20, 'Loan Principal', formatPdfMoney(result.principal, currency));
  drawMetric(
    col2,
    summaryTop + 20,
    'Monthly EMI',
    formatPdfMoney(result.monthlyEmi, currency, result.monthlyEmi < 1000 ? 2 : 0),
    true
  );
  drawMetric(
    col3,
    summaryTop + 20,
    result.method === 'flat' ? 'Input Flat Rate / Tenure' : 'Reducing Rate / Tenure',
    `${result.inputRateAnnual.toFixed(2)}% · ${result.months} mo`
  );

  drawMetric(col1, summaryTop + 48, 'Total Interest', formatPdfMoney(result.totalInterest, currency));
  drawMetric(col2, summaryTop + 48, 'Total Payable', formatPdfMoney(result.totalPayable, currency));
  drawMetric(
    col3,
    summaryTop + 48,
    result.method === 'flat' ? 'Effective Reducing APR' : 'Equivalent Flat Rate',
    result.method === 'flat'
      ? `${result.equivalentReducingApr.toFixed(2)}% p.a.`
      : `${result.equivalentFlatRate.toFixed(2)}% p.a.`,
    true
  );

  if (result.processingFeeAmount > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(99, 99, 102);
    doc.text(
      `Processing Fee: ${formatPdfMoney(result.processingFeeAmount, currency)} · Net Disbursed: ${formatPdfMoney(result.netDisbursed, currency)} · All-in APR: ${result.allInEffectiveApr.toFixed(2)}%`,
      col1,
      summaryTop + 76
    );
  }

  // Table Headers & Rows
  const head =
    granularity === 'monthly'
      ? [['Month', 'EMI', 'Principal', 'Interest', 'Balance', 'Cum. Interest']]
      : [['Year', 'Annual EMI', 'Principal', 'Interest', 'Ending Balance', 'Cum. Interest']];

  const body =
    granularity === 'monthly'
      ? monthlyRows.map((row) => [
          String(row.month),
          formatPdfMoney(row.emi, currency, row.emi < 1000 ? 2 : 0),
          formatPdfMoney(row.principalPaid, currency),
          formatPdfMoney(row.interestPaid, currency),
          formatPdfMoney(row.remainingBalance, currency),
          formatPdfMoney(row.cumulativeInterest, currency),
        ])
      : yearlyRows.map((row) => [
          `Year ${row.year}`,
          formatPdfMoney(row.emiTotal, currency),
          formatPdfMoney(row.principalPaid, currency),
          formatPdfMoney(row.interestPaid, currency),
          formatPdfMoney(row.endingBalance, currency),
          formatPdfMoney(row.cumulativeInterest, currency),
        ]);

  autoTable(doc, {
    startY: summaryTop + boxHeight + 16,
    margin: { left: marginX, right: marginX, bottom: 38 },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: { top: 5, right: 6, bottom: 5, left: 6 },
      textColor: [28, 28, 30],
      lineColor: [229, 229, 234],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [0, 122, 255],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'right',
    },
    alternateRowStyles: {
      fillColor: [248, 248, 250],
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'right' },
      2: { halign: 'right', textColor: [0, 102, 214] },
      3: { halign: 'right', textColor: [204, 112, 0] },
      4: { halign: 'right' },
      5: { halign: 'right', textColor: [99, 99, 102] },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) {
        data.cell.styles.halign = 'left';
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(142, 142, 147);
      doc.text(
        `FlateRateCalculator · Page ${data.pageNumber} of ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 18,
        { align: 'center' }
      );
    },
  });

  void saveOrSharePdf(`flateratecalculator-schedule-${result.method}-${result.months}m.pdf`, doc);
}

export interface GoldPledgePdfParams {
  currency: CurrencyCode;
  details: GoldPledgeDetails;
  ornaments: GoldOrnamentItem[];
  photos: GoldPhotoAttachment[];
  summary: GoldPortfolioSummary;
  copyMode?: 'both' | 'branch' | 'customer';
  includePhotos?: boolean;
  autoPrint?: boolean;
}

interface LoadedImageAsset {
  dataUrl: string;
  width: number;
  height: number;
}

function computeContainRect(
  imgW: number,
  imgH: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): { x: number; y: number; w: number; h: number } {
  const safeW = Math.max(1, imgW);
  const safeH = Math.max(1, imgH);
  const scale = Math.min(boxW / safeW, boxH / safeH);
  const w = safeW * scale;
  const h = safeH * scale;
  return {
    x: boxX + (boxW - w) / 2,
    y: boxY + (boxH - h) / 2,
    w,
    h,
  };
}

async function loadHighQualityLogo(url: string): Promise<LoadedImageAsset | null> {
  try {
    const resp = await fetch(url, { cache: 'no-cache' });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const rawDataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (!rawDataUrl) return null;

    return await new Promise<LoadedImageAsset>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const natW = Math.max(1, img.naturalWidth || 1111);
        const natH = Math.max(1, img.naturalHeight || 382);
        const scale = natW < 2000 ? 2 : 1;
        const targetW = Math.min(2800, natW * scale);
        const targetH = Math.round((targetW * natH) / natW);

        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, targetW, targetH);
            resolve({
              dataUrl: canvas.toDataURL('image/png'),
              width: targetW,
              height: targetH,
            });
            return;
          }
        } catch {
          // Fall back to raw asset dimensions
        }
        resolve({ dataUrl: rawDataUrl, width: natW, height: natH });
      };
      img.onerror = () => resolve({ dataUrl: rawDataUrl, width: 1111, height: 382 });
      img.src = rawDataUrl;
    });
  } catch {
    return null;
  }
}

async function measureImageAsset(dataUrl: string): Promise<LoadedImageAsset> {
  return await new Promise<LoadedImageAsset>((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        dataUrl,
        width: Math.max(1, img.naturalWidth || 400),
        height: Math.max(1, img.naturalHeight || 300),
      });
    };
    img.onerror = () => resolve({ dataUrl, width: 400, height: 300 });
    img.src = dataUrl;
  });
}

export async function downloadGoldPledgePdf({
  currency,
  details,
  ornaments,
  photos,
  copyMode = 'both',
  includePhotos = true,
  autoPrint = false,
}: GoldPledgePdfParams): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    precision: 16,
    compress: true,
  });

  if (autoPrint) {
    doc.autoPrint();
  }

  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89 pt
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  const logoAsset = await loadHighQualityLogo('/assets/aistudio/FINA_LOGO_WITH_NAME_8d5d29e7.png');

  const rawPhotos: { label: string; dataUrl: string }[] = [];
  if (includePhotos) {
    ornaments.forEach((o, idx) => {
      if (o.photoDataUrl) {
        rawPhotos.push({
          label: `${idx + 1}. ${o.ornamentType || 'Ornament'} (${o.carat} · ${Math.max(0, o.grossWeight - o.deductions).toFixed(1)}g)`,
          dataUrl: o.photoDataUrl,
        });
      }
    });
    photos.forEach((p) => {
      if (p.dataUrl) {
        rawPhotos.push({ label: p.label || 'Gold Photo', dataUrl: p.dataUrl });
      }
    });
  }

  const measuredPhotos = await Promise.all(
    rawPhotos.map(async (item) => ({
      label: item.label,
      asset: await measureImageAsset(item.dataUrl),
    }))
  );

  const isBoth = copyMode === 'both';

  const drawCopyCard = (
    startY: number,
    copyLabel: 'Branch Copy' | 'Customer Copy',
    targetEndY?: number
  ): number => {
    const compact = isBoth;
    const headerH = compact ? 48 : 68;
    const bannerH = compact ? 17 : 23;
    const logoBoxW = Math.round(contentWidth * 0.25); // Matches 3/12 column width of A4 card

    // Outer top header box
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.75);
    doc.rect(marginX, startY, contentWidth, headerH);
    doc.line(marginX + logoBoxW, startY, marginX + logoBoxW, startY + headerH);

    if (logoAsset) {
      try {
        const padX = 4;
        const padY = 3.5;
        const logoRect = computeContainRect(
          logoAsset.width,
          logoAsset.height,
          marginX + padX,
          startY + padY,
          logoBoxW - padX * 2,
          headerH - padY * 2
        );
        doc.addImage(
          logoAsset.dataUrl,
          'PNG',
          logoRect.x,
          logoRect.y,
          logoRect.w,
          logoRect.h,
          'nofino-hq-logo',
          'NONE'
        );
      } catch {
        // Fallback if logo decode fails
      }
    }

    // Company Title & CIN/TIN
    const rightCenterX = marginX + logoBoxW + (contentWidth - logoBoxW) / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 13 : 17);
    doc.setTextColor(35, 106, 179);
    doc.text(
      details.lenderName.trim() || 'Nofino Rural Finance Private Limited',
      rightCenterX,
      startY + (compact ? 20 : 29),
      { align: 'center' }
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 7.6 : 9.4);
    doc.setTextColor(17, 24, 39);
    doc.text(
      details.cinTin.trim() || 'CIN - U64990AS2023PTC025316 | TIN No. - SHLN04275F',
      rightCenterX,
      startY + (compact ? 35 : 49),
      { align: 'center' }
    );

    // Olive green sanction banner
    const bannerY = startY + headerH;
    doc.setFillColor(103, 142, 71);
    doc.rect(marginX, bannerY, contentWidth, bannerH, 'FD');
    doc.setFont('times', 'bold');
    doc.setFontSize(compact ? 8.2 : 10);
    doc.setTextColor(255, 255, 255);
    doc.text('LOAN SANCTION LETTER CUM PLEDGE CARD', marginX + 7, bannerY + bannerH / 2 + 2.8);
    doc.text(`(${copyLabel} )`, pageWidth - marginX - 7, bannerY + bannerH / 2 + 2.8, {
      align: 'right',
    });

    const repaymentText =
      details.repaymentMethod === 'flat'
        ? 'Monthly Basis on Flat Interest System (Non Reducing).'
        : 'Monthly Basis on Reducing Balance System.';

    // Loan Terms Table (6-column grid so Loan Tenure / Interest Rate row renders 3 crisp bordered sub-cells)
    const cellFont = compact ? 7.4 : 9.6;
    const cellPad = compact
      ? { top: 2.4, right: 4.5, bottom: 2.4, left: 4.5 }
      : { top: 6.5, right: 6, bottom: 6.5, left: 6 };

    autoTable(doc, {
      startY: bannerY + bannerH,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: cellFont,
        cellPadding: cellPad,
        lineColor: [31, 41, 55],
        lineWidth: 0.7,
        textColor: [17, 24, 39],
        valign: 'middle',
      },
      body: [
        [
          { content: 'Branch', styles: { fontStyle: 'bold' } },
          { content: details.branch || '—', styles: { halign: 'center' } },
          { content: 'Application Date & Time', styles: { fontStyle: 'bold' } },
          {
            content: details.applicationDate || '—',
            colSpan: 3,
            styles: { halign: 'center', font: 'helvetica', fontStyle: 'bold' },
          },
        ],
        [
          { content: 'Name of the Borrowers', styles: { fontStyle: 'bold' } },
          { content: details.borrowerName || '—', styles: { fontStyle: 'bold' } },
          { content: 'Loan Account Number', styles: { fontStyle: 'bold' } },
          {
            content: details.accountNumber || '—',
            colSpan: 3,
            styles: {
              halign: 'center',
              font: 'helvetica',
              fontStyle: 'bold',
              textColor: [37, 99, 235],
            },
          },
        ],
        [
          { content: 'Nature of Facility', styles: { fontStyle: 'bold' } },
          { content: details.facilityNature || 'Gold Loan', styles: { fontStyle: 'bold' } },
          { content: 'Loan Purpose', styles: { fontStyle: 'bold' } },
          { content: details.loanPurpose || 'Personal', colSpan: 3 },
        ],
        [
          { content: 'Loan Amount', styles: { fontStyle: 'bold' } },
          {
            content: formatPdfMoney(details.loanAmount, currency, 2),
            styles: { font: 'helvetica', fontStyle: 'bold', textColor: [220, 38, 38] },
          },
          { content: 'Loan Tenure (Month)', styles: { fontStyle: 'bold' } },
          {
            content: String(details.tenureMonths),
            styles: { halign: 'center', font: 'helvetica', fontStyle: 'bold' },
          },
          {
            content: 'Interest Rate',
            styles: { halign: 'center', fontStyle: 'bold' },
          },
          {
            content: `${details.interestRate}%`,
            styles: { halign: 'center', font: 'helvetica', fontStyle: 'bold' },
          },
        ],
        [
          { content: 'Processing Fees', styles: { fontStyle: 'bold' } },
          {
            content: formatPdfMoney(details.processingFee, currency, 2),
            styles: { font: 'helvetica', fontStyle: 'bold', textColor: [37, 99, 235] },
          },
          { content: 'Foreclosure Charges', styles: { fontStyle: 'bold' } },
          { content: details.foreclosureTerms || '—', colSpan: 3 },
        ],
        [
          { content: 'Penal charges', styles: { fontStyle: 'bold' } },
          details.penalCharges || '—',
          { content: 'Repayment', styles: { fontStyle: 'bold' } },
          { content: repaymentText, colSpan: 3 },
        ],
      ],
      columnStyles: {
        0: { cellWidth: contentWidth * 0.21 },
        1: { cellWidth: contentWidth * 0.27 },
        2: { cellWidth: contentWidth * 0.21 },
        3: { cellWidth: contentWidth * 0.08 },
        4: { cellWidth: contentWidth * 0.13 },
        5: { cellWidth: contentWidth * 0.1 },
      },
    });

    const afterTermsY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 148;

    // Declaration box
    const declH = compact ? 22 : 34;
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.7);
    doc.rect(marginX, afterTermsY, contentWidth, declH);
    doc.setFont('times', 'normal');
    doc.setFontSize(compact ? 6.6 : 8.8);
    doc.setTextColor(17, 24, 39);
    const declText =
      'Please take delivery of the mentioned gold ornaments/jewels and hold the same as security for the loan/secured overdraft granted to me/us. I/We certify that the gold ornaments/jewels are my/our sole property free from all encumbrances. Ornament Details & Appraiser Certificate';
    const declLines = doc.splitTextToSize(declText, contentWidth - 14);
    doc.text(declLines, pageWidth / 2, afterTermsY + (compact ? 9 : 13.5), { align: 'center' });

    // Ornament Table (padded to keep uniform card height, with merged Ornament Image column + fixed Total footer)
    const minRows = compact ? 4 : 7;
    const totalRows = Math.max(ornaments.length, minRows);
    const mergedAssets = measuredPhotos.map((m) => m.asset);

    const { hasFilledOrnament, totalPieces, totalGrossWeight, totalNetWeight } = ornaments.reduce(
      (acc, item) => {
        const isBlank =
          item.ornamentType.trim() === '' &&
          item.pieces === 0 &&
          item.grossWeight === 0 &&
          item.deductions === 0;
        if (isBlank) return acc;
        const pieces = Math.max(0, Math.round(item.pieces));
        const gross = Math.max(0, item.grossWeight);
        const ded = Math.max(0, Math.min(gross, item.deductions));
        return {
          hasFilledOrnament: true,
          totalPieces: acc.totalPieces + pieces,
          totalGrossWeight: acc.totalGrossWeight + gross,
          totalNetWeight: acc.totalNetWeight + Math.max(0, gross - ded),
        };
      },
      { hasFilledOrnament: false, totalPieces: 0, totalGrossWeight: 0, totalNetWeight: 0 }
    );

    type PdfTableCell =
      | string
      | {
          content: string;
          rowSpan?: number;
          styles?: {
            valign?: 'middle' | 'top' | 'bottom';
            halign?: 'center' | 'left' | 'right';
            font?: 'times' | 'helvetica';
            fontStyle?: 'normal' | 'bold';
            fillColor?: [number, number, number];
          };
        };

    const ornamentRows: PdfTableCell[][] = [];
    for (let i = 0; i < totalRows; i += 1) {
      const o = ornaments[i];
      const isRowBlank =
        !o ||
        (o.ornamentType.trim() === '' &&
          o.pieces === 0 &&
          o.grossWeight === 0 &&
          o.deductions === 0);

      const firstSix: PdfTableCell[] = isRowBlank
        ? [' ', ' ', ' ', ' ', ' ', ' ']
        : [
            o.ornamentType || '—',
            String(o.pieces),
            o.grossWeight.toFixed(1),
            o.deductions.toFixed(1),
            Math.max(0, o.grossWeight - o.deductions).toFixed(1),
            o.carat,
          ];

      if (i === 0) {
        firstSix.push({
          content: ' ',
          rowSpan: totalRows + 1,
          styles: { valign: 'middle', halign: 'center' },
        });
      } else {
        firstSix.push(' ');
      }
      ornamentRows.push(firstSix);
    }

    // Fixed Total row inside body so the merged Ornament Image column spans cleanly down to the bottom border
    const totalBg: [number, number, number] = [207, 226, 200];
    ornamentRows.push([
      {
        content: 'Total',
        styles: { font: 'times', fontStyle: 'bold', halign: 'center', fillColor: totalBg },
      },
      {
        content: hasFilledOrnament ? String(totalPieces) : '0',
        styles: { font: 'helvetica', fontStyle: 'bold', halign: 'center', fillColor: totalBg },
      },
      {
        content: hasFilledOrnament ? totalGrossWeight.toFixed(1) : '0.0',
        styles: { font: 'helvetica', fontStyle: 'bold', halign: 'center', fillColor: totalBg },
      },
      {
        content: ' ',
        styles: { fillColor: totalBg },
      },
      {
        content: hasFilledOrnament ? totalNetWeight.toFixed(1) : '0.0',
        styles: { font: 'helvetica', fontStyle: 'bold', halign: 'center', fillColor: totalBg },
      },
      {
        content: ' ',
        styles: { fillColor: totalBg },
      },
      ' ',
    ]);

    const minMergedHeightPt = mergedAssets.length > 0 ? (compact ? 84 : 112) : 0;
    const perRowMinHeight = minMergedHeightPt > 0 ? Math.ceil(minMergedHeightPt / totalRows) : 0;

    autoTable(doc, {
      startY: afterTermsY + declH,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      head: [
        [
          'Ornament Type',
          'No. of Pieces',
          'Gross Weight (In Gms)',
          'Deductions (In Gms)',
          'Net Weight (gm)',
          'Carat age',
          'Ornament Image',
        ],
      ],
      body: ornamentRows,
      styles: {
        font: 'helvetica',
        fontSize: compact ? 6.8 : 9,
        cellPadding: compact
          ? { top: 1.8, right: 3, bottom: 1.8, left: 3 }
          : { top: 6, right: 4.5, bottom: 6, left: 4.5 },
        lineColor: [31, 41, 55],
        lineWidth: 0.7,
        textColor: [17, 24, 39],
        halign: 'center',
        valign: 'middle',
      },
      headStyles: {
        fillColor: [226, 236, 224],
        textColor: [17, 24, 39],
        font: 'times',
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.22, font: 'times' },
        1: { cellWidth: contentWidth * 0.09 },
        2: { cellWidth: contentWidth * 0.13 },
        3: { cellWidth: contentWidth * 0.12 },
        4: { cellWidth: contentWidth * 0.12, fontStyle: 'bold' },
        5: { cellWidth: contentWidth * 0.1 },
        6: { cellWidth: contentWidth * 0.22 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index < totalRows && perRowMinHeight > 0) {
          data.cell.styles.minCellHeight = Math.max(
            data.cell.styles.minCellHeight || 0,
            perRowMinHeight
          );
        }
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.row.index === 0 && data.column.index === 6) {
          if (mergedAssets.length === 0) return;
          if (mergedAssets.length === 1) {
            try {
              const asset = mergedAssets[0];
              const maxBoxW = Math.min(data.cell.width - 6, 100.8); // 1.4in = 100.8pt
              const maxBoxH = Math.min(data.cell.height - 6, 79.2); // 1.1in = 79.2pt
              const boxX = data.cell.x + (data.cell.width - maxBoxW) / 2;
              const boxY = data.cell.y + (data.cell.height - maxBoxH) / 2;
              const rect = computeContainRect(
                asset.width,
                asset.height,
                boxX,
                boxY,
                maxBoxW,
                maxBoxH
              );
              const imgFmt = asset.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
              doc.addImage(asset.dataUrl, imgFmt, rect.x, rect.y, rect.w, rect.h, undefined, 'NONE');
            } catch {
              // Skip invalid image
            }
            return;
          }

          // Multiple images inside merged cell (2x2 grid preserving aspect ratios)
          const thumbs = mergedAssets.slice(0, 4);
          const cols = 2;
          const rows = Math.ceil(thumbs.length / 2);
          const gap = 3;
          const thumbW = Math.min(50.4, (data.cell.width - 8 - gap) / cols);
          const thumbH = Math.min(39.6, (data.cell.height - 8 - gap * (rows - 1)) / rows);
          const totalGridW = cols * thumbW + gap;
          const totalGridH = rows * thumbH + gap * (rows - 1);
          const startGridX = data.cell.x + (data.cell.width - totalGridW) / 2;
          const startGridY = data.cell.y + (data.cell.height - totalGridH) / 2;

          thumbs.forEach((asset, idx) => {
            const c = idx % 2;
            const r = Math.floor(idx / 2);
            const cellX = startGridX + c * (thumbW + gap);
            const cellY = startGridY + r * (thumbH + gap);
            const rect = computeContainRect(asset.width, asset.height, cellX, cellY, thumbW, thumbH);
            try {
              const imgFmt = asset.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
              doc.addImage(asset.dataUrl, imgFmt, rect.x, rect.y, rect.w, rect.h, undefined, 'NONE');
            } catch {
              // Skip invalid image
            }
          });
        }
      },
    });

    const afterOrnamentsY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? afterTermsY + 104;

    // Certification disclaimer
    const nextSectionY = afterOrnamentsY;
    const certH = compact ? 22 : 34;
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.7);
    doc.rect(marginX, nextSectionY, contentWidth, certH);
    doc.setFont('times', 'normal');
    doc.setFontSize(compact ? 6.6 : 8.7);
    doc.setTextColor(17, 24, 39);
    const certText =
      'This is to certify that all the relevant regulations, terms and conditions and the risks involved in operation of the saving Bank/term deposit/loan account has been explained to borrower and he/she has agreed to opening an Account with Bank after having fully understood the same.';
    const certLines = doc.splitTextToSize(certText, contentWidth - 12);
    doc.text(certLines, marginX + 6, nextSectionY + (compact ? 9 : 13.5));

    // Signature boxes (stretch cleanly to targetEndY when space permits so full A4 page is filled)
    const sigY = nextSectionY + certH;
    const minSigH = compact ? 30 : 64;
    const maxSigH = compact ? 98 : 220;
    const sigH = targetEndY
      ? Math.max(minSigH, Math.min(maxSigH, targetEndY - sigY))
      : minSigH;
    doc.rect(marginX, sigY, contentWidth, sigH);
    doc.line(marginX + contentWidth / 2, sigY, marginX + contentWidth / 2, sigY + sigH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 7.4 : 9.2);
    doc.setTextColor(75, 85, 99);
    doc.text('Official Signature (Authorized Signatory)', marginX + contentWidth / 4, sigY + sigH - 6.5, {
      align: 'center',
    });
    doc.text('Signature of Applicant', marginX + (contentWidth * 3) / 4, sigY + sigH - 6.5, {
      align: 'center',
    });

    return sigY + sigH;
  };

  if (copyMode === 'both') {
    const midY = pageHeight / 2;
    const endFirstY = drawCopyCard(16, 'Branch Copy', midY - 12);
    const cutY = Math.max(endFirstY + 12, midY);
    doc.setDrawColor(156, 163, 175);
    doc.setLineDashPattern([4, 3], 0);
    doc.line(marginX, cutY, pageWidth - marginX, cutY);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(107, 114, 128);
    doc.text('Cut Here · Branch Copy / Customer Copy', pageWidth / 2, cutY - 3.5, { align: 'center' });

    drawCopyCard(cutY + 10, 'Customer Copy', pageHeight - 16);
  } else if (copyMode === 'branch') {
    drawCopyCard(20, 'Branch Copy', pageHeight - 22);
  } else {
    drawCopyCard(20, 'Customer Copy', pageHeight - 22);
  }

  // Additional overflow photos (only if more than 4 photos were attached)
  if (includePhotos && measuredPhotos.length > 4) {
    const extraImages = measuredPhotos.slice(4);
    doc.addPage();
    let cursorY = 40;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(28, 28, 30);
    doc.text(`Additional Gold Ornament Photos (${extraImages.length})`, marginX, cursorY);
    cursorY += 12;

    const imgW = (contentWidth - 14) / 2;
    const imgH = 136;

    extraImages.forEach((imgObj, idx) => {
      const col = idx % 2;
      if (col === 0 && cursorY + imgH + 28 > pageHeight - 30) {
        doc.addPage();
        cursorY = 40;
      }
      const x = marginX + col * (imgW + 14);
      try {
        const imgFmt = imgObj.asset.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.setDrawColor(215, 215, 222);
        doc.roundedRect(x, cursorY, imgW, imgH + 20, 4, 4, 'S');
        const rect = computeContainRect(
          imgObj.asset.width,
          imgObj.asset.height,
          x + 5,
          cursorY + 5,
          imgW - 10,
          imgH - 8
        );
        doc.addImage(imgObj.asset.dataUrl, imgFmt, rect.x, rect.y, rect.w, rect.h, undefined, 'NONE');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(60, 60, 67);
        doc.text(imgObj.label.slice(0, 48), x + 6, cursorY + imgH + 13);
      } catch {
        // Skip invalid image
      }
      if (col === 1 || idx === extraImages.length - 1) {
        cursorY += imgH + 30;
      }
    });
  }

  const safeAcc = (details.accountNumber || 'pledge').replace(/[^a-zA-Z0-9_-]/g, '');
  await saveOrSharePdf(`gold-pledge-card-${safeAcc}-${copyMode}.pdf`, doc);
}


