import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  ImagePlus,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CurrencyCode,
  GoldCarat,
  GoldOrnamentItem,
  GoldPhotoAttachment,
  GoldPledgeDetails,
  SavedGoldPledge,
} from '../types/loan';
import { CURRENCIES, calculateLoan, formatCurrency } from '../utils/finance';
import {
  CARAT_PURITY,
  ORNAMENT_TYPES,
  compressGoldImage,
  computeGoldValuation,
} from '../utils/gold';
import { downloadGoldPledgePdf } from '../utils/pdfExport';
import { SegmentedControl } from './IosControls';
import { PledgeCardSheet, PledgeCopyMode } from './PledgeCardSheet';

interface GoldOrnamentViewProps {
  currency: CurrencyCode;
  details: GoldPledgeDetails;
  ornaments: GoldOrnamentItem[];
  photos: GoldPhotoAttachment[];
  savedPledges: SavedGoldPledge[];
  onChangeDetails: (next: GoldPledgeDetails) => void;
  onChangeOrnaments: (next: GoldOrnamentItem[]) => void;
  onChangePhotos: (next: GoldPhotoAttachment[]) => void;
  onSavePledge: () => void;
  onLoadPledge: (pledge: SavedGoldPledge) => void;
  onDeletePledge: (id: string) => void;
  onResetPledge: () => void;
  onApplyToCalculator: (details: GoldPledgeDetails) => void;
}

const CARAT_OPTIONS: GoldCarat[] = ['24K', '22K', '20K', '18K', '14K'];

function DecimalInput({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder = '0',
  className = '',
  decimals,
  blankWhenZero = false,
}: {
  id?: string;
  ariaLabel?: string;
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  className?: string;
  decimals?: number;
  blankWhenZero?: boolean;
}) {
  const formatDisplay = (n: number) => {
    if (blankWhenZero && n === 0) return '';
    return decimals !== undefined ? n.toFixed(decimals) : String(Number(n.toFixed(2)));
  };

  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(() => formatDisplay(value));
  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!focused) {
      setText(formatDisplay(value));
    }
  }, [value, focused, decimals, blankWhenZero]);

  return (
    <input
      id={id}
      aria-label={ariaLabel}
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      value={focused ? text : formatDisplay(value)}
      placeholder={placeholder}
      onFocus={(e) => {
        dirtyRef.current = false;
        setFocused(true);
        setText(value === 0 ? '' : String(Number(value.toFixed(decimals ?? 2))));
        e.currentTarget.select();
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseFloat(text);
        const clean = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
        if (dirtyRef.current) {
          onChange(clean);
        }
        setText(formatDisplay(dirtyRef.current ? clean : value));
        dirtyRef.current = false;
      }}
      onChange={(e) => {
        dirtyRef.current = true;
        const raw = e.target.value;
        setText(raw);
        if (raw === '') {
          onChange(0);
          return;
        }
        const parsed = parseFloat(raw);
        if (!Number.isNaN(parsed) && parsed >= 0) {
          onChange(parsed);
        }
      }}
      className={className}
    />
  );
}

export function GoldOrnamentView({
  currency,
  details,
  ornaments,
  photos,
  savedPledges,
  onChangeDetails,
  onChangeOrnaments,
  onChangePhotos,
  onSavePledge,
  onLoadPledge,
  onDeletePledge,
  onResetPledge,
  onApplyToCalculator,
}: GoldOrnamentViewProps) {
  const cfg = CURRENCIES[currency];
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showSanctionFields, setShowSanctionFields] = useState(true);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState(false);
  const [viewMode, setViewMode] = useState<'editor' | 'a4'>('editor');
  const [copyMode, setCopyMode] = useState<PledgeCopyMode>('both');
  const [includePhotosInCard, setIncludePhotosInCard] = useState(true);
  const [printFallbackNotice, setPrintFallbackNotice] = useState(false);

  const summary = useMemo(
    () => computeGoldValuation(ornaments, details.goldRate24kPerGram, details.ltvPercent),
    [ornaments, details.goldRate24kPerGram, details.ltvPercent]
  );

  const loanCalc = useMemo(
    () =>
      calculateLoan({
        principal: details.loanAmount,
        annualRate: details.interestRate,
        tenureValue: details.tenureMonths,
        tenureUnit: 'months',
        method: details.repaymentMethod,
        processingFee: details.processingFee,
        feeType: 'fixed',
      }),
    [details]
  );

  const effectiveMaxEligibleLoan =
    details.manualMaxEligibleLoan !== undefined
      ? details.manualMaxEligibleLoan
      : summary.maxEligibleLoan;
  const isManualEligible = details.manualMaxEligibleLoan !== undefined;

  const clearManualEligibleIfNeeded = () => {
    if (details.manualMaxEligibleLoan !== undefined) {
      onChangeDetails({ ...details, manualMaxEligibleLoan: undefined });
    }
  };

  const handleAddOrnament = () => {
    const newItem: GoldOrnamentItem = {
      id: `orn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ornamentType: '',
      pieces: 0,
      grossWeight: 0,
      deductions: 0,
      carat: '22K',
      remarks: '',
    };
    clearManualEligibleIfNeeded();
    onChangeOrnaments([...ornaments, newItem]);
  };

  const handleClearOrnaments = () => {
    clearManualEligibleIfNeeded();
    onChangeOrnaments([
      {
        id: `orn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ornamentType: '',
        pieces: 0,
        grossWeight: 0,
        deductions: 0,
        carat: '22K',
        remarks: '',
      },
    ]);
  };

  const handleUpdateOrnament = (id: string, patch: Partial<GoldOrnamentItem>) => {
    if (
      patch.grossWeight !== undefined ||
      patch.deductions !== undefined ||
      patch.carat !== undefined ||
      patch.customRatePerGram !== undefined ||
      'customRatePerGram' in patch
    ) {
      clearManualEligibleIfNeeded();
    }
    onChangeOrnaments(ornaments.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  };

  const handleRemoveOrnament = (id: string) => {
    if (ornaments.length <= 1) return;
    clearManualEligibleIfNeeded();
    onChangeOrnaments(ornaments.filter((o) => o.id !== id));
  };

  const handleOrnamentPhotoChange = async (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const dataUrl = await compressGoldImage(file, 800, 0.8);
      handleUpdateOrnament(id, { photoDataUrl: dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setUploading(false);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadError(null);
    setUploading(true);
    try {
      const added: GoldPhotoAttachment[] = [];
      for (const file of files) {
        const dataUrl = await compressGoldImage(file, 900, 0.82);
        const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 32) || 'Gold Ornament';
        added.push({
          id: `gimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: cleanName,
          dataUrl,
          addedAt: new Date().toISOString(),
        });
      }
      onChangePhotos([...photos, ...added]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload gold image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveClick = () => {
    onSavePledge();
    setSaveFeedback(true);
    window.setTimeout(() => setSaveFeedback(false), 1800);
  };

  const totalPhotoCount =
    photos.length + ornaments.filter((o) => Boolean(o.photoDataUrl)).length;

  const handleDownloadPdf = async (autoPrint = false) => {
    await downloadGoldPledgePdf({
      currency,
      details,
      ornaments,
      photos,
      summary,
      copyMode,
      includePhotos: includePhotosInCard,
      autoPrint,
    });
  };

  const handlePrintA4 = () => {
    setPrintFallbackNotice(false);
    const runPrint = () => {
      let didOpenPrint = false;
      const onBeforePrint = () => {
        didOpenPrint = true;
      };
      window.addEventListener('beforeprint', onBeforePrint, { once: true });
      try {
        window.print();
      } catch {
        // Ignore direct print block
      }
      window.setTimeout(() => {
        window.removeEventListener('beforeprint', onBeforePrint);
        if (!didOpenPrint) {
          setPrintFallbackNotice(true);
          void handleDownloadPdf(true);
        }
      }, 350);
    };

    if (viewMode !== 'a4') {
      setViewMode('a4');
      window.setTimeout(runPrint, 120);
    } else {
      runPrint();
    }
  };

  const handleSubmitToA4 = (e?: React.FormEvent) => {
    e?.preventDefault();
    onSavePledge();
    setSaveFeedback(true);
    setPrintFallbackNotice(false);
    setViewMode('a4');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setSaveFeedback(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Unified Workspace Bar */}
      <div className="no-print bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="w-full lg:w-80 shrink-0">
          <SegmentedControl
            ariaLabel="Gold Ornament workspace view"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'editor', label: 'Edit & Appraise' },
              { value: 'a4', label: 'A4 One-Page View' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2">
          {viewMode === 'a4' && (
            <div className="w-full sm:w-auto sm:min-w-[260px]">
              <SegmentedControl
                ariaLabel="A4 copy layout"
                value={copyMode}
                onChange={setCopyMode}
                options={[
                  { value: 'both', label: 'Both (1 A4)' },
                  { value: 'branch', label: 'Branch' },
                  { value: 'customer', label: 'Customer' },
                ]}
              />
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto sm:ml-0">
            <button
              type="button"
              onClick={onResetPledge}
              className="min-h-[40px] px-3 py-1.5 rounded-[10px] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] hover:text-[#1C1C1E] dark:hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Card
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf(false)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <FileText className="w-4 h-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
              {viewMode === 'a4' ? 'Save PDF' : 'A4 PDF'}
            </button>

            <button
              type="button"
              onClick={handlePrintA4}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <Printer className="w-4 h-4 shrink-0" />
              Print A4
            </button>
          </div>
        </div>
      </div>

      {/* A4 One-Page Preview (Visible on screen in A4 mode, and ALWAYS active for window.print()) */}
      <div className={viewMode === 'a4' ? 'a4-print-shell block space-y-3' : 'a4-print-shell hidden'}>
        <div className="no-print bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setViewMode('editor')}
                className="min-h-[36px] px-3 py-1 rounded-[9px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12.5px] font-semibold text-[#1C1C1E] dark:text-white inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Edit &amp; Appraise
              </button>
              <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">
                {copyMode === 'both'
                  ? 'Branch Copy + Customer Copy · 1 A4 Page'
                  : copyMode === 'branch'
                    ? 'Branch Copy · A4 Page'
                    : 'Customer Copy · A4 Page'}
              </p>
              {saveFeedback && (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#34C759]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Submitted &amp; ready to print
                </span>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[#1C1C1E] dark:text-[#F5F5F7] cursor-pointer">
              <input
                type="checkbox"
                checked={includePhotosInCard}
                onChange={(e) => setIncludePhotosInCard(e.target.checked)}
                className="w-4 h-4 rounded accent-[#007AFF]"
              />
              Show Gold Photos on A4 Card
            </label>
          </div>

          {printFallbackNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#007AFF]/10 px-3 py-2 text-[12px] text-[#0066D6] dark:text-[#5AC8FA]">
              <span>
                Your browser preview blocked direct print dialog, so the 1-page A4 PDF was downloaded for printing.
              </span>
              <button
                type="button"
                onClick={() => void handleDownloadPdf(true)}
                className="font-semibold underline hover:no-underline"
              >
                Download A4 PDF Again
              </button>
            </div>
          )}
        </div>

        <PledgeCardSheet
          currency={currency}
          details={details}
          ornaments={ornaments}
          photos={photos}
          copyMode={copyMode}
          includePhotos={includePhotosInCard}
        />
      </div>

      {/* Main 2-Column Edit & Appraise Workspace (Hidden in A4 preview mode & hidden when printing) */}
      <form
        onSubmit={handleSubmitToA4}
        className={`${viewMode === 'editor' ? 'grid' : 'hidden'} no-print grid-cols-1 lg:grid-cols-12 gap-5 items-start`}
      >
        {/* Left Column: Ornament Appraisal, Photos, Sanction Letter Details */}
        <div className="lg:col-span-7 space-y-5">
          {/* Ornament Details & Appraiser Certificate */}
          <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1C1C1E] dark:text-white">
                  Ornament Details &amp; Appraisal
                </h2>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums mt-0.5">
                  {ornaments.length} item{ornaments.length === 1 ? '' : 's'}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {summary.totalNetWeight.toFixed(2)}g net
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="font-semibold text-[#007AFF] dark:text-[#0A84FF]">
                    {formatCurrency(summary.totalMarketValue, currency)}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClearOrnaments}
                  className="min-h-[38px] px-3 py-1.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12.5px] font-semibold text-[#636366] dark:text-[#AEAEB2] hover:text-[#1C1C1E] dark:hover:text-white whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleAddOrnament}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-[10px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <Plus className="w-4 h-4" />
                  Add Ornament
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {ornaments.map((item, idx) => {
                const netWt = Math.max(0, item.grossWeight - item.deductions);
                const val = summary.byItem[item.id];
                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#F2F2F7]/75 dark:bg-[#2C2C2E]/60 border border-black/[0.06] dark:border-white/[0.07] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-bold text-[#636366] dark:text-[#AEAEB2] tabular-nums">
                        Item {idx + 1} · Net {netWt.toFixed(2)}g
                        {(item.grossWeight > 0 || val?.isCustomRate) && (
                          <>
                            {' '}@ {formatCurrency(val?.ratePerGram ?? 0, currency)}/g ·{' '}
                            <span className="text-[#007AFF] dark:text-[#0A84FF]">
                              {formatCurrency(val?.marketValue ?? 0, currency)}
                            </span>
                          </>
                        )}
                      </span>

                      <div className="flex items-center gap-1">
                        <label className="min-h-[34px] px-2.5 rounded-[8px] bg-white dark:bg-[#3A3A3C] border border-black/[0.06] dark:border-white/[0.08] text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity">
                          <Camera className="w-3.5 h-3.5" />
                          {item.photoDataUrl ? 'Change Photo' : 'Add Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => handleOrnamentPhotoChange(item.id, e)}
                          />
                        </label>

                        {ornaments.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove ornament ${idx + 1}`}
                            onClick={() => handleRemoveOrnament(item.id)}
                            className="min-h-[34px] min-w-[34px] rounded-[8px] flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                        <div className="col-span-2 sm:col-span-6">
                          <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                            Ornament Type
                          </label>
                          <input
                            list="ornament-type-presets"
                            type="text"
                            value={item.ornamentType}
                            onChange={(e) =>
                              handleUpdateOrnament(item.id, { ornamentType: e.target.value })
                            }
                            placeholder="e.g. Ear Ring"
                            className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                          />
                        </div>

                        <div className="col-span-1 sm:col-span-2">
                          <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                            Pieces
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            placeholder="0"
                            value={item.pieces === 0 ? '' : item.pieces}
                            onChange={(e) => {
                              if (e.target.value === '') {
                                handleUpdateOrnament(item.id, { pieces: 0 });
                                return;
                              }
                              const v = parseInt(e.target.value, 10);
                              handleUpdateOrnament(item.id, {
                                pieces: Number.isNaN(v) ? 0 : Math.max(0, v),
                              });
                            }}
                            className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-mono tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                          />
                        </div>

                        <div className="col-span-1 sm:col-span-4">
                          <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                            Caratage
                          </label>
                          <select
                            value={item.carat}
                            onChange={(e) =>
                              handleUpdateOrnament(item.id, {
                                carat: e.target.value as GoldCarat,
                                customRatePerGram: undefined,
                              })
                            }
                            className="w-full min-h-[40px] px-2 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                          >
                            {CARAT_OPTIONS.map((c) => (
                              <option key={c} value={c}>
                                {CARAT_PURITY[c].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                            Gross Wt (g)
                          </label>
                          <DecimalInput
                            ariaLabel={`Ornament ${idx + 1} Gross Weight`}
                            value={item.grossWeight}
                            decimals={2}
                            blankWhenZero
                            placeholder="0.00"
                            onChange={(v) =>
                              handleUpdateOrnament(item.id, {
                                grossWeight: v,
                              })
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-mono tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                            Deduct (g)
                          </label>
                          <DecimalInput
                            ariaLabel={`Ornament ${idx + 1} Deductions`}
                            value={item.deductions}
                            decimals={2}
                            blankWhenZero
                            placeholder="0.00"
                            onChange={(v) =>
                              handleUpdateOrnament(item.id, {
                                deductions: Math.min(item.grossWeight, v),
                              })
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-mono tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] mb-1">
                            Net Weight (g)
                          </label>
                          <DecimalInput
                            ariaLabel={`Ornament ${idx + 1} Net Weight`}
                            value={netWt}
                            decimals={2}
                            blankWhenZero
                            placeholder="0.00"
                            onChange={(nextNet) =>
                              handleUpdateOrnament(item.id, {
                                grossWeight: Number((nextNet + item.deductions).toFixed(2)),
                              })
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/[0.12] border border-[#007AFF]/40 dark:border-[#0A84FF]/40 text-[13px] font-mono font-bold tabular-nums text-[#007AFF] dark:text-[#0A84FF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] truncate">
                              Rate / gm ({cfg.symbol})
                            </label>
                            {val?.isCustomRate && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateOrnament(item.id, {
                                    customRatePerGram: undefined,
                                  })
                                }
                                className="text-[10px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline shrink-0"
                              >
                                Auto
                              </button>
                            )}
                          </div>
                          <div className="flex items-center rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] px-2.5 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                            <span className="text-[12px] text-[#636366] dark:text-[#AEAEB2] mr-1 select-none">
                              {cfg.symbol}
                            </span>
                            <DecimalInput
                              ariaLabel={`Ornament ${idx + 1} Rate per Gram`}
                              value={
                                item.grossWeight > 0 || val?.isCustomRate
                                  ? (val?.ratePerGram ?? 0)
                                  : 0
                              }
                              decimals={currency === 'INR' ? 0 : 2}
                              blankWhenZero
                              placeholder={String(
                                currency === 'INR'
                                  ? Math.round(val?.ratePerGram ?? 0)
                                  : Number((val?.ratePerGram ?? 0).toFixed(2))
                              )}
                              onChange={(v) =>
                                handleUpdateOrnament(item.id, {
                                  customRatePerGram: v,
                                })
                              }
                              className="w-full bg-transparent text-[13px] font-mono font-semibold tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={item.remarks}
                        onChange={(e) =>
                          handleUpdateOrnament(item.id, { remarks: e.target.value })
                        }
                        placeholder="Remarks (e.g. Hallmarked 916, stone weight deducted)"
                        className="flex-1 min-h-[38px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[12px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />

                      {item.photoDataUrl && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                src: item.photoDataUrl!,
                                title: `${item.ornamentType || 'Ornament'} (${item.carat} · ${netWt.toFixed(2)}g)`,
                              })
                            }
                            className="relative group rounded-[8px] overflow-hidden border border-black/[0.1] dark:border-white/[0.12] w-14 h-10 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                          >
                            <img
                              src={item.photoDataUrl}
                              alt={item.ornamentType}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <ZoomIn className="w-4 h-4 text-white" />
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label="Delete ornament photo"
                            onClick={() =>
                              handleUpdateOrnament(item.id, { photoDataUrl: undefined })
                            }
                            className="text-[11px] font-semibold text-[#FF3B30] hover:underline px-1"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <datalist id="ornament-type-presets">
              {ORNAMENT_TYPES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </section>

          {/* Gold Ornament Image Upload Gallery */}
          <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1C1C1E] dark:text-white">
                  Gold Ornament Photos {totalPhotoCount > 0 ? `(${totalPhotoCount})` : ''}
                </h2>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">
                  Capture or upload photos to display inside your A4 Pledge Card &amp; PDF.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[38px] px-3 py-1.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <Camera className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
                  Camera
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-[10px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <ImagePlus className="w-4 h-4" />
                  {uploading ? 'Processing...' : 'Add Gold Image'}
                </button>
              </div>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleGalleryUpload}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleGalleryUpload}
            />

            {uploadError && (
              <p role="alert" className="text-[12px] font-medium text-[#FF3B30]">
                {uploadError}
              </p>
            )}

            {photos.length === 0 ? (
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="w-full py-6 px-4 rounded-xl border border-dashed border-black/[0.14] dark:border-white/[0.16] hover:border-[#007AFF] text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <ImagePlus className="w-6 h-6 mx-auto text-[#007AFF] dark:text-[#0A84FF] mb-1.5" />
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white">
                  Tap to add gold ornament or scale photos
                </p>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] mt-0.5">
                  Photos appear automatically inside the A4 Photo Box
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F2F2F7]/50 dark:bg-[#2C2C2E]/60 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({ src: photo.dataUrl, title: photo.label || 'Gold Photo' })
                      }
                      className="relative group block w-full aspect-[4/3] bg-black/5 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.label}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <ZoomIn className="w-5 h-5 text-white" />
                      </span>
                    </button>
                    <div className="p-2 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={photo.label}
                        onChange={(e) =>
                          onChangePhotos(
                            photos.map((p) =>
                              p.id === photo.id ? { ...p, label: e.target.value } : p
                            )
                          )
                        }
                        aria-label="Photo caption"
                        className="flex-1 min-w-0 bg-transparent text-[12px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${photo.label}`}
                        onClick={() =>
                          onChangePhotos(photos.filter((p) => p.id !== photo.id))
                        }
                        className="min-h-[32px] min-w-[32px] rounded-md flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] hover:text-[#FF3B30]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Sanction Letter & Borrower Terms */}
          <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setShowSanctionFields((prev) => !prev)}
              className="w-full min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF] rounded-2xl"
            >
              <div>
                <h2 className="text-[16px] font-bold text-[#1C1C1E] dark:text-white">
                  Loan Sanction Letter &amp; Pledge Details
                </h2>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">
                  Borrower, account, rate, fees, and clauses printed on the A4 Pledge Card.
                </p>
              </div>
              {showSanctionFields ? (
                <ChevronUp className="w-4 h-4 text-[#8E8E93] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#8E8E93] shrink-0" />
              )}
            </button>

            {showSanctionFields && (
              <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-5">
                {/* Group 1: Institution & Borrower */}
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8E8E93]">
                    Institution &amp; Borrower
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Lender / Institution Name
                      </label>
                      <input
                        type="text"
                        value={details.lenderName}
                        onChange={(e) =>
                          onChangeDetails({ ...details, lenderName: e.target.value })
                        }
                        placeholder="Nofino Rural Finance Private Limited"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        CIN / TIN Header Line
                      </label>
                      <input
                        type="text"
                        value={details.cinTin}
                        onChange={(e) =>
                          onChangeDetails({ ...details, cinTin: e.target.value })
                        }
                        placeholder="CIN - U64990AS2023PTC025316 | TIN No. - SHLN04275F"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Branch
                      </label>
                      <input
                        type="text"
                        value={details.branch}
                        onChange={(e) =>
                          onChangeDetails({ ...details, branch: e.target.value })
                        }
                        placeholder="e.g. Mandia"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Nature of Facility
                      </label>
                      <input
                        type="text"
                        value={details.facilityNature}
                        onChange={(e) =>
                          onChangeDetails({ ...details, facilityNature: e.target.value })
                        }
                        placeholder="Gold Loan"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Name of Borrower
                      </label>
                      <input
                        type="text"
                        value={details.borrowerName}
                        onChange={(e) =>
                          onChangeDetails({ ...details, borrowerName: e.target.value })
                        }
                        placeholder="Borrower full name"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Loan Account Number
                      </label>
                      <input
                        type="text"
                        value={details.accountNumber}
                        onChange={(e) =>
                          onChangeDetails({ ...details, accountNumber: e.target.value })
                        }
                        placeholder="e.g. 233"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-mono text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Application Date &amp; Time
                      </label>
                      <input
                        type="text"
                        value={details.applicationDate}
                        onChange={(e) =>
                          onChangeDetails({ ...details, applicationDate: e.target.value })
                        }
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-mono text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Loan Purpose
                      </label>
                      <input
                        type="text"
                        value={details.loanPurpose}
                        onChange={(e) =>
                          onChangeDetails({ ...details, loanPurpose: e.target.value })
                        }
                        placeholder="Personal"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                  </div>
                </div>

                {/* Group 2: Sanctioned Terms & Charges */}
                <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8E8E93]">
                    Sanctioned Terms &amp; Charges
                  </p>
                  <SegmentedControl
                    ariaLabel="Gold loan repayment method"
                    value={details.repaymentMethod}
                    onChange={(repaymentMethod) =>
                      onChangeDetails({ ...details, repaymentMethod })
                    }
                    options={[
                      { value: 'flat', label: 'Flat Interest System' },
                      { value: 'reducing', label: 'Reducing Balance' },
                    ]}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Sanctioned Loan Amount ({cfg.symbol})
                      </label>
                      <DecimalInput
                        ariaLabel="Sanctioned Loan Amount"
                        value={details.loanAmount}
                        onChange={(v) =>
                          onChangeDetails({
                            ...details,
                            loanAmount: v,
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[14px] font-mono tabular-nums font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                          Tenure (Mo)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          step={1}
                          value={details.tenureMonths}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            onChangeDetails({
                              ...details,
                              tenureMonths: Number.isNaN(v) ? 1 : Math.max(1, Math.min(120, v)),
                            });
                          }}
                          className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[14px] font-mono tabular-nums font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                          Rate (% p.a.)
                        </label>
                        <DecimalInput
                          ariaLabel="Interest Rate"
                          value={details.interestRate}
                          onChange={(v) =>
                            onChangeDetails({
                              ...details,
                              interestRate: v,
                            })
                          }
                          className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[14px] font-mono tabular-nums font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Processing Fees ({cfg.symbol})
                      </label>
                      <DecimalInput
                        ariaLabel="Processing Fees"
                        value={details.processingFee}
                        onChange={(v) =>
                          onChangeDetails({
                            ...details,
                            processingFee: v,
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[14px] font-mono tabular-nums font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Penal Charges
                      </label>
                      <input
                        type="text"
                        value={details.penalCharges}
                        onChange={(e) =>
                          onChangeDetails({ ...details, penalCharges: e.target.value })
                        }
                        placeholder="e.g. 1% per day on overdue"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Foreclosure Charges
                      </label>
                      <input
                        type="text"
                        value={details.foreclosureTerms}
                        onChange={(e) =>
                          onChangeDetails({ ...details, foreclosureTerms: e.target.value })
                        }
                        placeholder="e.g. If closed before 90 days, 1.5% of outstanding + GST"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Column on Desktop / Action Summary Below Form on Mobile */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <section
            aria-label="Gold appraisal and loan eligibility summary"
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="max-eligible-gold-loan"
                  className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]"
                >
                  Max Eligible Gold Loan ({details.ltvPercent}% LTV)
                </label>
                {isManualEligible && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDetails({ ...details, manualMaxEligibleLoan: undefined })
                    }
                    className="text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline"
                  >
                    Auto ({formatCurrency(summary.maxEligibleLoan, currency)})
                  </button>
                )}
              </div>

              <div className="mt-1.5 flex items-center rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] px-3.5 min-h-[52px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                <span className="text-[22px] font-bold text-[#636366] dark:text-[#AEAEB2] mr-1.5 select-none">
                  {cfg.symbol}
                </span>
                <DecimalInput
                  id="max-eligible-gold-loan"
                  ariaLabel="Max Eligible Gold Loan"
                  value={effectiveMaxEligibleLoan}
                  onChange={(v) =>
                    onChangeDetails({ ...details, manualMaxEligibleLoan: v })
                  }
                  className="w-full bg-transparent text-[26px] leading-none font-bold font-mono tabular-nums tracking-tight text-[#1C1C1E] dark:text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Grouped Weight & Appraisal Stats */}
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F2F2F7]/75 dark:bg-[#2C2C2E]/60 p-3">
              <div>
                <p className="text-[11px] text-[#636366] dark:text-[#8E8E93]">Appraised Value</p>
                <p className="text-[14px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {formatCurrency(summary.totalMarketValue, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#636366] dark:text-[#8E8E93]">Net Gold Weight</p>
                <p className="text-[14px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {summary.totalNetWeight.toFixed(2)}g
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#636366] dark:text-[#8E8E93]">Pieces / Gross Wt</p>
                <p className="text-[13px] font-semibold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {summary.totalPieces} pcs · {summary.totalGrossWeight.toFixed(2)}g
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#636366] dark:text-[#8E8E93]">Deductions / Pure 24K</p>
                <p className="text-[13px] font-semibold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {summary.totalDeductions.toFixed(2)}g · {summary.totalPureWeight.toFixed(2)}g
                </p>
              </div>
            </div>

            {/* Sanctioned Loan Amount & Live EMI */}
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <label
                    htmlFor="summary-sanctioned-loan"
                    className="block text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                  >
                    Sanctioned Loan
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDetails({
                        ...details,
                        loanAmount: Math.round(effectiveMaxEligibleLoan),
                      })
                    }
                    className="text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline"
                  >
                    Match Eligible ({formatCurrency(effectiveMaxEligibleLoan, currency)})
                  </button>
                </div>
                <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-2.5 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                  <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] mr-1 select-none">
                    {cfg.symbol}
                  </span>
                  <DecimalInput
                    id="summary-sanctioned-loan"
                    ariaLabel="Sanctioned Loan Amount"
                    value={details.loanAmount}
                    onChange={(v) =>
                      onChangeDetails({ ...details, loanAmount: v })
                    }
                    className="w-28 bg-transparent text-right font-mono tabular-nums text-[15px] font-bold text-[#1C1C1E] dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-1">
                <span className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                  Sanctioned Loan EMI
                </span>
                <span className="text-[22px] font-bold font-mono tabular-nums text-[#007AFF] dark:text-[#0A84FF]">
                  {formatCurrency(loanCalc.monthlyEmi, currency, {
                    decimals: loanCalc.monthlyEmi < 1000 ? 2 : 0,
                  })}
                  <span className="text-[12px] font-sans font-normal text-[#636366] dark:text-[#8E8E93]">
                    /mo
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums">
                <span>Total Interest ({details.tenureMonths}m)</span>
                <span className="font-mono font-semibold text-[#1C1C1E] dark:text-white">
                  {formatCurrency(loanCalc.totalInterest, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums">
                <span>Effective Reducing APR</span>
                <span className="font-mono font-semibold text-[#1C1C1E] dark:text-white">
                  {loanCalc.allInEffectiveApr.toFixed(2)}% p.a.
                </span>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
              <button
                type="submit"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.98] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Submit &amp; Show A4 One-Page View
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSaveClick}
                  className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-[0.98] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <BookmarkCheck className={`w-4 h-4 shrink-0 ${saveFeedback ? 'text-[#34C759]' : ''}`} />
                  {saveFeedback ? 'Saved' : 'Save Record'}
                </button>

                <button
                  type="button"
                  onClick={() => onApplyToCalculator(details)}
                  className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-[0.98] text-[#007AFF] dark:text-[#0A84FF] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <Calculator className="w-4 h-4 shrink-0" />
                  EMI Calculator
                </button>
              </div>
            </div>
          </section>

          {/* Gold Rate & LTV Settings */}
          <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4">
            <h2 className="text-[15px] font-bold text-[#1C1C1E] dark:text-white">
              Gold Market Rate &amp; LTV
            </h2>

            <div className="flex items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="gold-24k-rate"
                  className="text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                >
                  24K Rate per Gram
                </label>
                <p className="text-[11px] text-[#636366] dark:text-[#8E8E93] tabular-nums">
                  22K ≈ {formatCurrency(details.goldRate24kPerGram * 0.916, currency)}/g
                </p>
              </div>
              <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 min-h-[42px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] mr-1">
                  {cfg.symbol}
                </span>
                <DecimalInput
                  id="gold-24k-rate"
                  ariaLabel="24K Rate per Gram"
                  value={details.goldRate24kPerGram}
                  onChange={(v) =>
                    onChangeDetails({
                      ...details,
                      goldRate24kPerGram: v,
                      manualMaxEligibleLoan: undefined,
                    })
                  }
                  className="w-24 bg-transparent text-right font-mono tabular-nums text-[15px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="gold-ltv-slider"
                  className="text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                >
                  Loan-to-Value (LTV)
                </label>
                <span className="font-mono tabular-nums text-[14px] font-bold text-[#007AFF] dark:text-[#0A84FF]">
                  {details.ltvPercent}%
                </span>
              </div>
              <input
                id="gold-ltv-slider"
                type="range"
                min={50}
                max={90}
                step={1}
                value={details.ltvPercent}
                onChange={(e) =>
                  onChangeDetails({
                    ...details,
                    ltvPercent: Number(e.target.value),
                    manualMaxEligibleLoan: undefined,
                  })
                }
                className="ios-slider"
                style={{
                  background: `linear-gradient(to right, #007AFF 0%, #007AFF ${
                    ((details.ltvPercent - 50) / 40) * 100
                  }%, rgba(120, 120, 128, 0.22) ${
                    ((details.ltvPercent - 50) / 40) * 100
                  }%, rgba(120, 120, 128, 0.22) 100%)`,
                  height: '4px',
                  borderRadius: '9999px',
                }}
              />
            </div>
          </section>
        </div>
      </form>

      {/* Saved Gold Pledges (Full Width Below Editor) */}
      {viewMode === 'editor' && savedPledges.length > 0 && (
        <section className="no-print bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          <div className="px-4 sm:px-5 py-3.5">
            <h3 className="text-[15px] font-bold text-[#1C1C1E] dark:text-white">
              Saved Gold Pledge Records ({savedPledges.length})
            </h3>
          </div>
          {savedPledges.map((record) => {
            const recSummary = computeGoldValuation(
              record.ornaments,
              record.details.goldRate24kPerGram,
              record.details.ltvPercent
            );
            const imgCount =
              record.photos.length +
              record.ornaments.filter((o) => Boolean(o.photoDataUrl)).length;
            return (
              <div
                key={record.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-[#1C1C1E] dark:text-white truncate">
                    {record.details.borrowerName || 'Gold Pledge'} · Acct{' '}
                    {record.details.accountNumber || '—'}
                  </p>
                  <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums mt-0.5">
                    {formatCurrency(record.details.loanAmount, record.currency)}
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {recSummary.totalNetWeight.toFixed(2)}g net
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {imgCount} photo{imgCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadPledge(record)}
                    className="min-h-[38px] px-3 rounded-[9px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF]"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadGoldPledgePdf({
                        currency: record.currency,
                        details: record.details,
                        ornaments: record.ornaments,
                        photos: record.photos,
                        summary: recSummary,
                        copyMode,
                        includePhotos: true,
                      })
                    }
                    className="min-h-[38px] px-3 rounded-[9px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12px] font-semibold text-[#1C1C1E] dark:text-white"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    aria-label="Delete pledge record"
                    onClick={() => onDeletePledge(record.id)}
                    className="min-h-[38px] min-w-[38px] rounded-[9px] flex items-center justify-center text-[#636366] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Fullscreen Photo Preview Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-[#1C1C1E] rounded-2xl overflow-hidden border border-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-[14px] font-semibold text-white truncate">
                {lightboxImage.title}
              </span>
              <button
                type="button"
                aria-label="Close image preview"
                onClick={() => setLightboxImage(null)}
                className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
