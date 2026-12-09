import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  ImagePlus,
  Lock,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  TrendingDown,
  TrendingUp,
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
  IbjaPurityRates,
  IbjaRateSnapshot,
  ORNAMENT_TYPES,
  compressGoldImage,
  computeGoldValuation,
  fetchLatestIbjaRates,
  getCachedIbjaRates,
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
  onChangeCurrency?: (next: CurrencyCode, overrideGoldRate24k?: number) => void;
  onChangeDetails: (next: GoldPledgeDetails) => void;
  onChangeOrnaments: (next: GoldOrnamentItem[]) => void;
  onChangePhotos: (next: GoldPhotoAttachment[]) => void;
  onSavePledge: (overrideOrnaments?: GoldOrnamentItem[]) => void;
  onLoadPledge: (pledge: SavedGoldPledge) => void;
  onDeletePledge: (id: string) => void;
  onResetPledge: () => void;
  onApplyToCalculator: (details: GoldPledgeDetails) => void;
}

const CARAT_OPTIONS: GoldCarat[] = ['24K', '22K', '20K', '18K', '14K'];

function formatApplicationDateTime(date = new Date()): string {
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function createBlankOrnament(): GoldOrnamentItem {
  return {
    id: `orn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ornamentType: '',
    pieces: 0,
    grossWeight: 0,
    deductions: 0,
    carat: '22K',
    remarks: '',
  };
}

function isOrnamentFilled(item: GoldOrnamentItem): boolean {
  return Boolean(
    item.ornamentType.trim() ||
      item.pieces > 0 ||
      item.grossWeight > 0 ||
      item.deductions > 0 ||
      item.customRatePerGram !== undefined ||
      item.photoDataUrl
  );
}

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
  onChangeCurrency,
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
  const [ibjaRates, setIbjaRates] = useState<IbjaRateSnapshot>(() => getCachedIbjaRates());
  const [ibjaSyncing, setIbjaSyncing] = useState(false);
  const [draft, setDraft] = useState<GoldOrnamentItem>(() => createBlankOrnament());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [ibjaSyncStatus, setIbjaSyncStatus] = useState<{
    live: boolean;
    appliedRate: number;
    diffFromPrevious: number;
    wasInr: boolean;
    date: string;
    session: 'AM' | 'PM';
    checkedAt: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchLatestIbjaRates().then((snapshot) => {
      if (active) {
        setIbjaRates(snapshot);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const detailsRef = useRef(details);
  detailsRef.current = details;
  const onChangeDetailsRef = useRef(onChangeDetails);
  onChangeDetailsRef.current = onChangeDetails;

  useEffect(() => {
    const syncDateTime = () => {
      const nowFormatted = formatApplicationDateTime();
      if (detailsRef.current.applicationDate !== nowFormatted) {
        onChangeDetailsRef.current({
          ...detailsRef.current,
          applicationDate: nowFormatted,
        });
      }
    };
    syncDateTime();
    const timer = window.setInterval(syncDateTime, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSyncIbjaRate = async () => {
    setIbjaSyncing(true);
    const wasInr = currency === 'INR';
    const previousRate = details.goldRate24kPerGram;
    try {
      const snapshot = await fetchLatestIbjaRates();
      setIbjaRates(snapshot);
      const nextRate = snapshot.perGram.gold999;

      if (!wasInr && onChangeCurrency) {
        onChangeCurrency('INR', nextRate);
      } else {
        onChangeDetails({
          ...details,
          goldRate24kPerGram: nextRate,
          manualMaxEligibleLoan: undefined,
        });
      }

      setIbjaSyncStatus({
        live: snapshot.live,
        appliedRate: nextRate,
        diffFromPrevious: wasInr ? nextRate - previousRate : 0,
        wasInr,
        date: snapshot.date,
        session: snapshot.session,
        checkedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } finally {
      setIbjaSyncing(false);
    }
  };

  const filledOrnaments = useMemo(() => ornaments.filter(isOrnamentFilled), [ornaments]);
  const draftHasData = useMemo(() => isOrnamentFilled(draft), [draft]);

  const effectiveSummaryItems = useMemo(() => {
    if (filledOrnaments.length > 0) return filledOrnaments;
    if (draftHasData) return [draft];
    return ornaments;
  }, [filledOrnaments, draftHasData, draft, ornaments]);

  const a4PreviewOrnaments = useMemo(() => {
    if (draftHasData) {
      if (editingId) {
        const mapped = ornaments
          .map((o) => (o.id === editingId ? draft : o))
          .filter(isOrnamentFilled);
        return mapped.length > 0 ? mapped : [draft];
      }
      return [...filledOrnaments, draft];
    }
    return effectiveSummaryItems;
  }, [draftHasData, editingId, ornaments, draft, filledOrnaments, effectiveSummaryItems]);

  const summary = useMemo(
    () =>
      computeGoldValuation(
        effectiveSummaryItems,
        details.goldRate24kPerGram,
        details.ltvPercent
      ),
    [effectiveSummaryItems, details.goldRate24kPerGram, details.ltvPercent]
  );

  const draftPreview = useMemo(
    () =>
      computeGoldValuation([draft], details.goldRate24kPerGram, details.ltvPercent),
    [draft, details.goldRate24kPerGram, details.ltvPercent]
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

  useEffect(() => {
    if (editingId && !ornaments.some((o) => o.id === editingId)) {
      setEditingId(null);
      setDraft(createBlankOrnament());
    }
  }, [ornaments, editingId]);

  const handleCommitDraft = (): GoldOrnamentItem[] | undefined => {
    if (!isOrnamentFilled(draft)) return undefined;
    clearManualEligibleIfNeeded();

    const cleanItem: GoldOrnamentItem = {
      ...draft,
      ornamentType: draft.ornamentType.trim() || 'Gold Ornament',
    };

    let nextList: GoldOrnamentItem[];
    if (editingId) {
      nextList = ornaments.map((o) =>
        o.id === editingId ? { ...cleanItem, id: editingId } : o
      );
      setEditingId(null);
    } else {
      const existingFilled = ornaments.filter(isOrnamentFilled);
      nextList = [
        ...existingFilled,
        {
          ...cleanItem,
          id: `orn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
      ];
    }
    onChangeOrnaments(nextList);
    setDraft(createBlankOrnament());
    return nextList;
  };

  const handleEditTableRow = (item: GoldOrnamentItem) => {
    setEditingId(item.id);
    setDraft({ ...item });
  };

  const handleDeleteTableRow = (id: string) => {
    clearManualEligibleIfNeeded();
    const remaining = ornaments.filter((o) => o.id !== id && isOrnamentFilled(o));
    onChangeOrnaments(remaining.length > 0 ? remaining : [createBlankOrnament()]);
    if (editingId === id) {
      setEditingId(null);
      setDraft(createBlankOrnament());
    }
  };

  const handleClearDraft = () => {
    setEditingId(null);
    setDraft(createBlankOrnament());
  };

  const handleClearOrnaments = () => {
    clearManualEligibleIfNeeded();
    setEditingId(null);
    setDraft(createBlankOrnament());
    onChangeOrnaments([createBlankOrnament()]);
  };

  const handleDraftPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const dataUrl = await compressGoldImage(file, 1400, 0.92);
      setDraft((prev) => ({ ...prev, photoDataUrl: dataUrl }));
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
        const dataUrl = await compressGoldImage(file, 1400, 0.92);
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
    const committed = isOrnamentFilled(draft) ? handleCommitDraft() : undefined;
    onSavePledge(committed);
    setSaveFeedback(true);
    window.setTimeout(() => setSaveFeedback(false), 1800);
  };

  const totalPhotoCount =
    photos.length + ornaments.filter((o) => Boolean(o.photoDataUrl)).length;

  const handleDownloadPdf = async (autoPrint = false) => {
    const committed = isOrnamentFilled(draft) ? handleCommitDraft() : undefined;
    const exportOrnaments = committed ?? a4PreviewOrnaments;
    await downloadGoldPledgePdf({
      currency,
      details,
      ornaments: exportOrnaments,
      photos,
      summary,
      copyMode,
      includePhotos: includePhotosInCard,
      autoPrint,
    });
  };

  const handlePrintA4 = () => {
    setPrintFallbackNotice(false);
    if (isOrnamentFilled(draft)) {
      handleCommitDraft();
    }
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
    const committed = isOrnamentFilled(draft) ? handleCommitDraft() : undefined;
    onSavePledge(committed);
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

          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(createBlankOrnament());
                onResetPledge();
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-[10px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#2C2C2E]/60 hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] hover:text-[#1C1C1E] dark:hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              New Card
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf(false)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <FileText className="w-4 h-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
              {viewMode === 'a4' ? 'Save PDF' : 'A4 PDF'}
            </button>

            <button
              type="button"
              onClick={handlePrintA4}
              className="min-h-[40px] px-3.5 py-1.5 rounded-[10px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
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
          ornaments={a4PreviewOrnaments}
          photos={photos}
          copyMode={copyMode}
          includePhotos={includePhotosInCard}
        />
      </div>

      {/* Main Edit & Appraise Workspace (Hidden in A4 preview mode & hidden when printing) */}
      <div
        className={`${viewMode === 'editor' ? 'grid' : 'hidden'} no-print grid-cols-1 lg:grid-cols-12 gap-5 items-start`}
      >
        {/* Full-Width 100% Row: Ornament Details & Appraisal */}
        <section className="lg:col-span-12 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1C1C1E] dark:text-white tracking-tight">
                  Ornament Details &amp; Appraisal
                </h2>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] mt-0.5">
                  Fill in ornament details below and click Add to append into the appraisal table.
                </p>
              </div>
              {filledOrnaments.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearOrnaments}
                  className="min-h-[36px] px-3 py-1.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12px] font-semibold text-[#FF3B30] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  Clear Table
                </button>
              )}
            </div>

            {/* Compact 4-Metric Appraisal Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-xl overflow-hidden bg-black/[0.06] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08]">
              <div className="bg-[#F9F9FB] dark:bg-[#252528] px-3 py-2.5">
                <p className="text-[10.5px] font-medium text-[#636366] dark:text-[#8E8E93]">
                  Items / Pcs
                </p>
                <p className="text-[13.5px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {filledOrnaments.length} / {summary.totalPieces} pcs
                </p>
              </div>
              <div className="bg-[#F9F9FB] dark:bg-[#252528] px-3 py-2.5">
                <p className="text-[10.5px] font-medium text-[#636366] dark:text-[#8E8E93]">
                  Gross / Deduct
                </p>
                <p className="text-[13.5px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {summary.totalGrossWeight.toFixed(2)}g / {summary.totalDeductions.toFixed(2)}g
                </p>
              </div>
              <div className="bg-[#F9F9FB] dark:bg-[#252528] px-3 py-2.5">
                <p className="text-[10.5px] font-medium text-[#636366] dark:text-[#8E8E93]">
                  Net Gold Weight
                </p>
                <p className="text-[13.5px] font-bold font-mono tabular-nums text-[#007AFF] dark:text-[#0A84FF] mt-0.5">
                  {summary.totalNetWeight.toFixed(2)}g
                </p>
              </div>
              <div className="bg-[#F9F9FB] dark:bg-[#252528] px-3 py-2.5">
                <p className="text-[10.5px] font-medium text-[#636366] dark:text-[#8E8E93]">
                  Appraised Value
                </p>
                <p className="text-[13.5px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {formatCurrency(summary.totalMarketValue, currency)}
                </p>
              </div>
            </div>

            {/* Single Ornament Entry Form */}
            {(() => {
              const draftNet = Math.max(0, draft.grossWeight - draft.deductions);
              const draftVal = draftPreview.byItem[draft.id];
              return (
                <div
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      (draftHasData || editingId) &&
                      e.target instanceof HTMLInputElement
                    ) {
                      e.preventDefault();
                      handleCommitDraft();
                    }
                  }}
                  className="rounded-xl bg-[#F2F2F7]/70 dark:bg-[#2C2C2E]/55 border border-black/[0.06] dark:border-white/[0.08] overflow-hidden"
                >
                  <div className="px-3.5 py-2.5 bg-white/70 dark:bg-[#1C1C1E]/70 border-b border-black/[0.05] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center justify-center px-2 h-6 rounded-[7px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF] text-[11.5px] font-bold font-mono tabular-nums shrink-0">
                        {editingId
                          ? 'Editing Row'
                          : `Item ${filledOrnaments.length + 1}`}
                      </span>
                      <p className="text-[11.5px] text-[#636366] dark:text-[#8E8E93] font-mono tabular-nums truncate">
                        Net {draftNet.toFixed(2)}g @{' '}
                        {formatCurrency(draftVal?.ratePerGram ?? 0, currency)}/g
                        {draftHasData && (
                          <>
                            <span className="mx-1">·</span>
                            <span className="font-bold text-[#007AFF] dark:text-[#0A84FF]">
                              {formatCurrency(draftVal?.marketValue ?? 0, currency)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <label className="min-h-[34px] px-2.5 rounded-[8px] bg-white dark:bg-[#3A3A3C] border border-black/[0.08] dark:border-white/[0.1] text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity shrink-0">
                      <Camera className="w-3.5 h-3.5" />
                      {draft.photoDataUrl ? 'Change Photo' : 'Add Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={handleDraftPhotoChange}
                      />
                    </label>
                  </div>

                  <div className="p-3.5 space-y-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-12 lg:grid-cols-[2.2fr_0.75fr_1.35fr_1.15fr_1.05fr_1.2fr_1.45fr] gap-2.5 items-end">
                      <div className="col-span-2 sm:col-span-6 lg:col-span-1">
                        <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                          Ornament Type
                        </label>
                        <input
                          list="ornament-type-presets"
                          type="text"
                          value={draft.ornamentType}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, ornamentType: e.target.value }))
                          }
                          placeholder="e.g. Ear Ring"
                          className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-medium text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 lg:col-span-1">
                        <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                          Pieces
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          placeholder="0"
                          value={draft.pieces === 0 ? '' : draft.pieces}
                          onChange={(e) => {
                            if (e.target.value === '') {
                              setDraft((prev) => ({ ...prev, pieces: 0 }));
                              return;
                            }
                            const v = parseInt(e.target.value, 10);
                            setDraft((prev) => ({
                              ...prev,
                              pieces: Number.isNaN(v) ? 0 : Math.max(0, v),
                            }));
                          }}
                          className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-mono tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-4 lg:col-span-1">
                        <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                          Caratage
                        </label>
                        <select
                          value={draft.carat}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              carat: e.target.value as GoldCarat,
                              customRatePerGram: undefined,
                            }))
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

                      <div className="col-span-1 sm:col-span-3 lg:col-span-1">
                        <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                          Gross Wt (g)
                        </label>
                        <DecimalInput
                          ariaLabel="Ornament Gross Weight"
                          value={draft.grossWeight}
                          decimals={2}
                          blankWhenZero
                          placeholder="0.00"
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              grossWeight: v,
                              deductions: Math.min(prev.deductions, v),
                            }))
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-mono tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-3 lg:col-span-1">
                        <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] mb-1">
                          Deduct (g)
                        </label>
                        <DecimalInput
                          ariaLabel="Ornament Deductions"
                          value={draft.deductions}
                          decimals={2}
                          blankWhenZero
                          placeholder="0.00"
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              deductions: Math.min(prev.grossWeight, v),
                            }))
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-mono tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-3 lg:col-span-1">
                        <label className="block text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] mb-1">
                          Net Weight (g)
                        </label>
                        <DecimalInput
                          ariaLabel="Ornament Net Weight"
                          value={draftNet}
                          decimals={2}
                          blankWhenZero
                          placeholder="0.00"
                          onChange={(nextNet) =>
                            setDraft((prev) => ({
                              ...prev,
                              grossWeight: Number((nextNet + prev.deductions).toFixed(2)),
                            }))
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-[9px] bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/[0.12] border border-[#007AFF]/40 dark:border-[#0A84FF]/40 text-[13px] font-mono font-bold tabular-nums text-[#007AFF] dark:text-[#0A84FF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-3 lg:col-span-1">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="block text-[11px] font-medium text-[#636366] dark:text-[#8E8E93] truncate">
                            Rate / gm ({cfg.symbol})
                          </label>
                          {draftVal?.isCustomRate && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  customRatePerGram: undefined,
                                }))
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
                            ariaLabel="Ornament Rate per Gram"
                            value={
                              draft.grossWeight > 0 || draftVal?.isCustomRate
                                ? (draftVal?.ratePerGram ?? 0)
                                : 0
                            }
                            decimals={currency === 'INR' ? 0 : 2}
                            blankWhenZero
                            placeholder={String(
                              currency === 'INR'
                                ? Math.round(draftVal?.ratePerGram ?? 0)
                                : Number((draftVal?.ratePerGram ?? 0).toFixed(2))
                            )}
                            onChange={(v) =>
                              setDraft((prev) => ({
                                ...prev,
                                customRatePerGram: v,
                              }))
                            }
                            className="w-full bg-transparent text-[13px] font-mono font-semibold tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {draft.photoDataUrl && (
                      <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.07]">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                src: draft.photoDataUrl!,
                                title: `${draft.ornamentType || 'Ornament'} (${draft.carat} · ${draftNet.toFixed(2)}g)`,
                              })
                            }
                            className="relative group rounded-[8px] overflow-hidden border border-black/[0.1] dark:border-white/[0.12] w-16 h-11 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                          >
                            <img
                              src={draft.photoDataUrl}
                              alt={draft.ornamentType || 'Ornament photo'}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <ZoomIn className="w-4 h-4 text-white" />
                            </span>
                          </button>
                          <span className="text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                            Ornament Image
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete ornament photo"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, photoDataUrl: undefined }))
                          }
                          className="min-h-[34px] px-2.5 rounded-[8px] text-[12px] font-semibold text-[#FF3B30] hover:bg-[#FF3B30]/10 transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    )}

                    {/* Action Bar: Add button reveals once data is entered */}
                    {draftHasData || editingId ? (
                      <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleClearDraft}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12.5px] font-semibold text-[#636366] dark:text-[#AEAEB2] hover:text-[#1C1C1E] dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                        >
                          {editingId ? 'Cancel' : 'Clear'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCommitDraft}
                          className="min-h-[38px] px-4 py-1.5 rounded-[10px] bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.98] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                        >
                          <Plus className="w-4 h-4" />
                          {editingId ? 'Update Data Table' : 'Add to Data Table'}
                        </button>
                      </div>
                    ) : (
                      <p className="pt-1 text-[11.5px] text-[#636366] dark:text-[#8E8E93] text-right">
                        Enter ornament type, pieces, or weight above to add it to the data table.
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Live Ornament Appraisal Data Table (Shown once at least 1 ornament is added) */}
            {filledOrnaments.length > 0 && (
              <div className="pt-1 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-bold text-[#1C1C1E] dark:text-white tracking-tight">
                    Ornament Appraisal Table · {filledOrnaments.length}{' '}
                    {filledOrnaments.length === 1 ? 'item' : 'items'}
                  </h3>
                  <span className="text-[11.5px] font-mono tabular-nums text-[#636366] dark:text-[#8E8E93]">
                    LTV {details.ltvPercent}%
                  </span>
                </div>

                <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.1] overflow-x-auto bg-white dark:bg-[#1C1C1E]">
                  <table className="w-full min-w-[660px] border-collapse text-left text-[12px] tabular-nums">
                    <thead>
                      <tr className="bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[11px] font-semibold text-[#636366] dark:text-[#AEAEB2] border-b border-black/[0.08] dark:border-white/[0.1]">
                        <th className="py-2 px-2.5 w-9 text-center">#</th>
                        <th className="py-2 px-2.5">Ornament</th>
                        <th className="py-2 px-2 text-center">Pcs</th>
                        <th className="py-2 px-2 text-center">Carat</th>
                        <th className="py-2 px-2 text-right">Gross (g)</th>
                        <th className="py-2 px-2 text-right">Deduct (g)</th>
                        <th className="py-2 px-2 text-right">Net (g)</th>
                        <th className="py-2 px-2 text-right">Rate/g</th>
                        <th className="py-2 px-2.5 text-right">Value</th>
                        <th className="py-2 px-2.5 text-right">Eligible</th>
                        <th className="py-2 px-2 text-center w-20">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                      {filledOrnaments.map((item, idx) => {
                        const netWt = Math.max(0, item.grossWeight - item.deductions);
                        const val = summary.byItem[item.id];
                        const isEditingRow = editingId === item.id;
                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors ${
                              isEditingRow
                                ? 'bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/[0.12]'
                                : 'hover:bg-[#F2F2F7]/50 dark:hover:bg-[#2C2C2E]/40'
                            }`}
                          >
                            <td className="py-2 px-2.5 text-center font-mono text-[#636366] dark:text-[#8E8E93]">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2.5">
                              <div className="flex items-center gap-2 min-w-[110px]">
                                {item.photoDataUrl && (
                                  <button
                                    type="button"
                                    aria-label={`Preview ${item.ornamentType || `Ornament ${idx + 1}`} photo`}
                                    onClick={() =>
                                      setLightboxImage({
                                        src: item.photoDataUrl!,
                                        title: `${item.ornamentType || 'Ornament'} (${item.carat} · ${netWt.toFixed(2)}g)`,
                                      })
                                    }
                                    className="w-7 h-6 rounded overflow-hidden border border-black/[0.1] dark:border-white/[0.12] shrink-0"
                                  >
                                    <img
                                      src={item.photoDataUrl}
                                      alt={item.ornamentType || `Ornament ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                )}
                                <span className="font-semibold text-[#1C1C1E] dark:text-white truncate">
                                  {item.ornamentType.trim() || '—'}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-center font-mono text-[#1C1C1E] dark:text-white">
                              {item.pieces}
                            </td>
                            <td className="py-2 px-2 text-center font-semibold text-[#1C1C1E] dark:text-white">
                              {item.carat}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-[#1C1C1E] dark:text-white">
                              {item.grossWeight.toFixed(2)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-[#636366] dark:text-[#AEAEB2]">
                              {item.deductions.toFixed(2)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono font-bold text-[#007AFF] dark:text-[#0A84FF]">
                              {netWt.toFixed(2)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-[#1C1C1E] dark:text-white">
                              {formatCurrency(val?.ratePerGram ?? 0, currency, {
                                decimals: currency === 'INR' ? 0 : 2,
                              })}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#1C1C1E] dark:text-white">
                              {formatCurrency(val?.marketValue ?? 0, currency)}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#1E7E34] dark:text-[#30D158]">
                              {formatCurrency(val?.eligibleLoan ?? 0, currency)}
                            </td>
                            <td className="py-2 px-2 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit ornament ${idx + 1}`}
                                  onClick={() => handleEditTableRow(item)}
                                  className="min-h-[30px] min-w-[30px] rounded-[7px] inline-flex items-center justify-center text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/10 transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ornament ${idx + 1}`}
                                  onClick={() => handleDeleteTableRow(item.id)}
                                  className="min-h-[30px] min-w-[30px] rounded-[7px] inline-flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#F9F9FB] dark:bg-[#252528] border-t border-black/[0.08] dark:border-white/[0.1] font-bold text-[#1C1C1E] dark:text-white">
                        <td className="py-2.5 px-2.5 text-center text-[11px] uppercase text-[#636366] dark:text-[#8E8E93]">
                          Total
                        </td>
                        <td className="py-2.5 px-2.5">
                          {filledOrnaments.length} item
                          {filledOrnaments.length === 1 ? '' : 's'}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono">
                          {summary.totalPieces}
                        </td>
                        <td className="py-2.5 px-2 text-center text-[#636366] dark:text-[#8E8E93]">
                          —
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {summary.totalGrossWeight.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-[#636366] dark:text-[#AEAEB2]">
                          {summary.totalDeductions.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-[#007AFF] dark:text-[#0A84FF]">
                          {summary.totalNetWeight.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-[#636366] dark:text-[#8E8E93]">
                          —
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono">
                          {formatCurrency(summary.totalMarketValue, currency)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono text-[#1E7E34] dark:text-[#30D158]">
                          {formatCurrency(summary.maxEligibleLoan, currency)}
                        </td>
                        <td className="py-2.5 px-2" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            <datalist id="ornament-type-presets">
              {ORNAMENT_TYPES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </section>

        {/* Left Column: Gold Photos & Sanction Letter Details */}
        <div className="lg:col-span-7 space-y-5">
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
                  Photos appear automatically inside the A4 Ornament Image table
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
                  Edit Borrower Name &amp; Loan Account Number · Date &amp; Time auto-updates · Fixed sanction terms are locked.
                </p>
              </div>
              {showSanctionFields ? (
                <ChevronUp className="w-4 h-4 text-[#8E8E93] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#8E8E93] shrink-0" />
              )}
            </button>

            {showSanctionFields && (
              <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-5">
                {/* Group 1: Institution & Borrower */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                      Institution &amp; Borrower
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#636366] dark:text-[#8E8E93]">
                      <Lock className="w-3 h-3" />
                      Only Borrower &amp; Account No. editable
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] mb-1">
                        Name of Borrower
                      </label>
                      <input
                        type="text"
                        value={details.borrowerName}
                        onChange={(e) =>
                          onChangeDetails({ ...details, borrowerName: e.target.value })
                        }
                        placeholder="Borrower full name"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-white dark:bg-[#2C2C2E] border border-[#007AFF]/45 dark:border-[#0A84FF]/45 text-[13px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] mb-1">
                        Loan Account Number
                      </label>
                      <input
                        type="text"
                        value={details.accountNumber}
                        onChange={(e) =>
                          onChangeDetails({ ...details, accountNumber: e.target.value })
                        }
                        placeholder="e.g. 233"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-white dark:bg-[#2C2C2E] border border-[#007AFF]/45 dark:border-[#0A84FF]/45 text-[13px] font-mono font-semibold tabular-nums text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                          Application Date &amp; Time
                        </label>
                        <span className="text-[10.5px] font-medium text-[#248A3D] dark:text-[#30D158]">
                          Auto Live
                        </span>
                      </div>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={details.applicationDate}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-mono tabular-nums text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Branch
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={details.branch}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Lender / Institution Name
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={details.lenderName}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        CIN / TIN Header Line
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={details.cinTin}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Nature of Facility
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={details.facilityNature}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Loan Purpose
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={details.loanPurpose}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Group 2: Sanctioned Terms & Charges (Read-Only) */}
                <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-bold text-[#1C1C1E] dark:text-[#F5F5F7]">
                      Sanctioned Terms &amp; Charges
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#636366] dark:text-[#8E8E93]">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Repayment Method
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={
                          details.repaymentMethod === 'flat'
                            ? 'Flat Interest System'
                            : 'Reducing Balance'
                        }
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Sanctioned Loan Amount ({cfg.symbol})
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={formatCurrency(details.loanAmount, currency)}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[14px] font-mono tabular-nums font-semibold text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                          Tenure (Mo)
                        </label>
                        <input
                          type="text"
                          readOnly
                          aria-readonly="true"
                          tabIndex={-1}
                          value={`${details.tenureMonths} months`}
                          className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13.5px] font-mono tabular-nums font-semibold text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                          Rate (% p.a.)
                        </label>
                        <input
                          type="text"
                          readOnly
                          aria-readonly="true"
                          tabIndex={-1}
                          value={`${details.interestRate}%`}
                          className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13.5px] font-mono tabular-nums font-semibold text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                        Processing Fees ({cfg.symbol})
                      </label>
                      <input
                        type="text"
                        readOnly
                        aria-readonly="true"
                        tabIndex={-1}
                        value={formatCurrency(details.processingFee, currency)}
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[14px] font-mono tabular-nums font-semibold text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                          Penal Charges
                        </label>
                        <input
                          type="text"
                          readOnly
                          aria-readonly="true"
                          tabIndex={-1}
                          value={details.penalCharges}
                          className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2] mb-1">
                          Foreclosure Charges
                        </label>
                        <input
                          type="text"
                          readOnly
                          aria-readonly="true"
                          tabIndex={-1}
                          value={details.foreclosureTerms}
                          className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E]/45 border border-black/[0.05] dark:border-white/[0.06] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] cursor-default focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Gold Market Rate & LTV + Sticky Eligible Loan & EMI Summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Gold Rate & LTV Settings */}
          <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-bold tracking-tight text-[#1C1C1E] dark:text-white">
                Gold Market Rate &amp; LTV
              </h2>
              <span className="text-[11.5px] font-mono tabular-nums text-[#636366] dark:text-[#8E8E93]">
                22K ≈ {formatCurrency(details.goldRate24kPerGram * 0.916, currency)}/g
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="gold-24k-rate"
                  className="text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                >
                  24K Rate per Gram
                </label>
                <p className="text-[11px] text-[#636366] dark:text-[#8E8E93]">
                  Base 999 purity valuation rate
                </p>
              </div>
              <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] px-3 min-h-[42px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] mr-1 select-none">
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

            {/* IBJA Today Gold Benchmark (ibjarates.com) */}
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7] flex flex-wrap items-center gap-1">
                    <span>IBJA Today Rate</span>
                    <span className="text-[#8E8E93]">(</span>
                    <a
                      href={ibjaRates.sourceUrl || 'https://www.ibjarates.com/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[#007AFF] dark:text-[#0A84FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] rounded"
                    >
                      ibjarates.com
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <span className="text-[#8E8E93]">)</span>
                  </p>
                  <p className="text-[11px] text-[#636366] dark:text-[#8E8E93] tabular-nums">
                    Date {ibjaRates.date} · {ibjaRates.session} ·{' '}
                    {ibjaRates.live ? 'Live' : 'Captured'} per gram
                  </p>
                </div>
                <button
                  type="button"
                  disabled={ibjaSyncing}
                  onClick={() => void handleSyncIbjaRate()}
                  className="min-h-[36px] px-3 py-1 rounded-[9px] bg-[#007AFF]/10 hover:bg-[#007AFF]/15 text-[#007AFF] dark:text-[#0A84FF] text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${ibjaSyncing ? 'animate-spin' : ''}`} />
                  {ibjaSyncing
                    ? 'Checking...'
                    : currency === 'INR'
                      ? 'Apply IBJA Rate'
                      : 'Apply IBJA Rate (₹)'}
                </button>
              </div>

              {ibjaSyncStatus && (
                <div
                  role="status"
                  className={`rounded-lg px-2.5 py-2 text-[11.5px] font-medium tabular-nums flex items-center justify-between gap-2 ${
                    !ibjaSyncStatus.live
                      ? 'bg-[#FF9500]/12 text-[#B25000] dark:text-[#FF9F0A]'
                      : ibjaSyncStatus.diffFromPrevious > 0
                        ? 'bg-[#34C759]/12 text-[#1E7E34] dark:text-[#30D158]'
                        : ibjaSyncStatus.diffFromPrevious < 0
                          ? 'bg-[#FF3B30]/12 text-[#C81E1E] dark:text-[#FF453A]'
                          : 'bg-[#007AFF]/10 text-[#0066D6] dark:text-[#5AC8FA]'
                  }`}
                >
                  <span>
                    {!ibjaSyncStatus.live ? (
                      <>
                        Offline / unreachable — applied last captured ₹
                        {ibjaSyncStatus.appliedRate.toLocaleString('en-IN')}/g
                      </>
                    ) : ibjaSyncStatus.wasInr && ibjaSyncStatus.diffFromPrevious > 0 ? (
                      <>
                        Checked ibjarates.com · Up +₹
                        {ibjaSyncStatus.diffFromPrevious.toLocaleString('en-IN')}/g → Applied ₹
                        {ibjaSyncStatus.appliedRate.toLocaleString('en-IN')}/g
                      </>
                    ) : ibjaSyncStatus.wasInr && ibjaSyncStatus.diffFromPrevious < 0 ? (
                      <>
                        Checked ibjarates.com · Down -₹
                        {Math.abs(ibjaSyncStatus.diffFromPrevious).toLocaleString('en-IN')}/g →
                        Applied ₹{ibjaSyncStatus.appliedRate.toLocaleString('en-IN')}/g
                      </>
                    ) : (
                      <>
                        Checked ibjarates.com ({ibjaSyncStatus.date} {ibjaSyncStatus.session}) ·
                        Applied ₹{ibjaSyncStatus.appliedRate.toLocaleString('en-IN')}/g
                      </>
                    )}
                  </span>
                  <span className="text-[10.5px] opacity-80 shrink-0">
                    {ibjaSyncStatus.checkedAt}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-[#F2F2F7]/75 dark:bg-[#2C2C2E]/60 p-2.5 text-[11px] tabular-nums">
                {(
                  [
                    { key: 'gold999', label: '999 (24K)' },
                    { key: 'gold916', label: '916 (22K)' },
                    { key: 'gold750', label: '750 (18K)' },
                    { key: 'gold585', label: '585 (14K)' },
                  ] as { key: keyof IbjaPurityRates; label: string }[]
                ).map(({ key, label }) => {
                  const rateVal = ibjaRates.perGram[key];
                  const dir = ibjaRates.arrows?.[key] ?? 'flat';
                  const delta = ibjaRates.changePerGram?.[key] ?? 0;
                  return (
                    <div key={key}>
                      <span className="text-[#636366] dark:text-[#8E8E93] block">{label}</span>
                      <span className="font-mono font-bold text-[#1C1C1E] dark:text-white block">
                        ₹{rateVal.toLocaleString('en-IN')}/g
                      </span>
                      {dir !== 'flat' && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-semibold font-mono ${
                            dir === 'up'
                              ? 'text-[#248A3D] dark:text-[#30D158]'
                              : 'text-[#D70015] dark:text-[#FF453A]'
                          }`}
                        >
                          {dir === 'up' ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {delta !== 0
                            ? `${delta > 0 ? '+' : '-'}₹${Math.abs(delta)}`
                            : dir === 'up'
                              ? 'Up'
                              : 'Down'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section
            aria-label="Gold appraisal and loan eligibility summary"
            className="lg:sticky lg:top-20 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-4"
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
                <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] px-2.5 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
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

              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="summary-processing-fees"
                  className="block text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                >
                  Processing Fees ({cfg.symbol})
                </label>
                <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] px-2.5 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                  <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] mr-1 select-none">
                    {cfg.symbol}
                  </span>
                  <DecimalInput
                    id="summary-processing-fees"
                    ariaLabel={`Processing Fees (${cfg.symbol})`}
                    value={details.processingFee}
                    onChange={(v) =>
                      onChangeDetails({ ...details, processingFee: v })
                    }
                    className="w-28 bg-transparent text-right font-mono tabular-nums text-[15px] font-bold text-[#1C1C1E] dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="summary-interest-rate"
                  className="block text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                >
                  Rate (% p.a.)
                </label>
                <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] px-2.5 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                  <DecimalInput
                    id="summary-interest-rate"
                    ariaLabel="Interest Rate (% p.a.)"
                    value={details.interestRate}
                    onChange={(v) =>
                      onChangeDetails({ ...details, interestRate: v })
                    }
                    className="w-28 bg-transparent text-right font-mono tabular-nums text-[15px] font-bold text-[#1C1C1E] dark:text-white focus:outline-none"
                  />
                  <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] ml-1 select-none">
                    %
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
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
                  <span>
                    Total Interest ({details.tenureMonths}m ·{' '}
                    {details.repaymentMethod === 'flat' ? 'Flat' : 'Reducing'})
                  </span>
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
            </div>

            {/* Primary & Secondary Actions */}
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
              <button
                type="button"
                onClick={() => handleSubmitToA4()}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.98] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Submit &amp; Show A4 One-Page View
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSaveClick}
                  className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-[0.98] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <BookmarkCheck className={`w-4 h-4 shrink-0 ${saveFeedback ? 'text-[#34C759]' : ''}`} />
                  {saveFeedback ? 'Saved' : 'Save Record'}
                </button>

                <button
                  type="button"
                  onClick={() => onApplyToCalculator(details)}
                  className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-[0.98] text-[#007AFF] dark:text-[#0A84FF] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                >
                  <Calculator className="w-4 h-4 shrink-0" />
                  EMI Calculator
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Saved Gold Pledges (Full Width Below Editor) */}
      {viewMode === 'editor' && savedPledges.length > 0 && (
        <section className="no-print bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5">
            <h3 className="text-[16px] font-bold tracking-tight text-[#1C1C1E] dark:text-white">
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
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F9F9FB] dark:hover:bg-[#252528]/60 transition-colors"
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
                    className="min-h-[38px] px-3 rounded-[9px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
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
                    className="min-h-[38px] px-3 rounded-[9px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[12px] font-semibold text-[#1C1C1E] dark:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    aria-label="Delete pledge record"
                    onClick={() => onDeletePledge(record.id)}
                    className="min-h-[38px] min-w-[38px] rounded-[9px] flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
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
