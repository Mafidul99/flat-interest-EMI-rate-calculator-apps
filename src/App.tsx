import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Bookmark,
  Calculator,
  CalendarRange,
  Gem,
  Moon,
  Sun,
} from 'lucide-react';
import {
  AppTab,
  CurrencyCode,
  GoldOrnamentItem,
  GoldPhotoAttachment,
  GoldPledgeDetails,
  LoanInput,
  SavedGoldPledge,
  SavedScenario,
} from './types/loan';
import { CURRENCIES, calculateLoan } from './utils/finance';
import { DEFAULT_GOLD_RATE_24K } from './utils/gold';
import { CalculatorView } from './components/CalculatorView';
import { CompareView } from './components/CompareView';
import { ScheduleView } from './components/ScheduleView';
import { GoldOrnamentView } from './components/GoldOrnamentView';
import { SavedView } from './components/SavedView';
import { SaveScenarioModal } from './components/SaveScenarioModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallControl';
import {
  hideNativeSplash,
  registerAndroidBackHandler,
  syncNativeStatusBar,
} from './utils/nativeMobile';

const STORAGE_KEY_SCENARIOS = 'ratelens.saved_scenarios.v1';
const STORAGE_KEY_CURRENCY = 'ratelens.currency.v1';
const STORAGE_KEY_THEME = 'ratelens.theme.v1';
const STORAGE_KEY_GOLD_DRAFT = 'flaterate.gold_draft.v1';
const STORAGE_KEY_GOLD_SAVED = 'flaterate.gold_pledges.v1';

function createDefaultGoldDetails(currency: CurrencyCode): GoldPledgeDetails {
  const rate24k = DEFAULT_GOLD_RATE_24K[currency];
  return {
    lenderName: 'Nofino Rural Finance Private Limited',
    cinTin: 'CIN - U64990AS2023PTC025316 | TIN No. - SHLN04275F',
    branch: 'Mandia',
    borrowerName: 'Sadek Ali',
    accountNumber: '233',
    applicationDate: new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
    facilityNature: 'Gold Loan',
    loanPurpose: 'Personal',
    goldRate24kPerGram: rate24k,
    ltvPercent: 75,
    loanAmount: currency === 'INR' ? 20236 : Math.round(rate24k * 2.6 * 0.916 * 0.75),
    tenureMonths: 12,
    interestRate: currency === 'INR' ? 30 : 12,
    processingFee: currency === 'INR' ? 236 : 25,
    foreclosureTerms: 'If closed before than 90 Days, 1.5% of the outstanding + GST',
    penalCharges: '1% Per day on the overdue amount',
    repaymentMethod: 'flat',
  };
}

function createDefaultOrnaments(): GoldOrnamentItem[] {
  return [
    {
      id: 'orn-default-1',
      ornamentType: '',
      pieces: 0,
      grossWeight: 0,
      deductions: 0,
      carat: '22K',
      remarks: '',
    },
  ];
}

function createDefaultInput(currency: CurrencyCode): LoanInput {
  const preset = CURRENCIES[currency].presets[0];
  return {
    principal: preset.principal,
    annualRate: preset.rate,
    tenureValue: preset.months,
    tenureUnit: 'months',
    method: preset.method,
    processingFee: 0,
    feeType: 'percent',
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('calculator');
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CURRENCY) as CurrencyCode | null;
      if (saved && CURRENCIES[saved]) return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'USD';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [input, setInput] = useState<LoanInput>(() => createDefaultInput(currency));

  const [compareOfferA, setCompareOfferA] = useState<LoanInput>(() => createDefaultInput(currency));
  const [compareOfferB, setCompareOfferB] = useState<LoanInput>(() => {
    const base = createDefaultInput(currency);
    return {
      ...base,
      method: 'reducing',
      annualRate: Number((base.annualRate * 1.8).toFixed(2)),
    };
  });

  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SCENARIOS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore corrupted storage
    }
    return [];
  });

  const [saveModalOpen, setSaveModalOpen] = useState(false);

  const [goldDetails, setGoldDetails] = useState<GoldPledgeDetails>(() => {
    const defaults = createDefaultGoldDetails(currency);
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GOLD_DRAFT);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.details) {
          const merged = {
            ...defaults,
            ...parsed.details,
            applicationDate: defaults.applicationDate,
          };
          if (currency === 'INR' && merged.goldRate24kPerGram === 7850) {
            merged.goldRate24kPerGram = DEFAULT_GOLD_RATE_24K.INR;
          }
          return merged;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return defaults;
  });

  const [goldOrnaments, setGoldOrnaments] = useState<GoldOrnamentItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GOLD_DRAFT);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.ornaments) && parsed.ornaments.length > 0) {
          const first = parsed.ornaments[0];
          const isLegacyDefault =
            parsed.ornaments.length === 1 &&
            first?.id === 'orn-default-1' &&
            first?.ornamentType === 'Ear Ring' &&
            first?.pieces === 2 &&
            first?.grossWeight === 3 &&
            first?.deductions === 0.4 &&
            first?.customRatePerGram === undefined;
          if (!isLegacyDefault) {
            return parsed.ornaments;
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
    return createDefaultOrnaments();
  });

  const [goldPhotos, setGoldPhotos] = useState<GoldPhotoAttachment[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GOLD_DRAFT);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.photos)) return parsed.photos;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [savedGoldPledges, setSavedGoldPledges] = useState<SavedGoldPledge[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GOLD_SAVED);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    void syncNativeStatusBar(darkMode);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    void hideNativeSplash();
  }, []);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (saveModalOpen) {
        setSaveModalOpen(false);
        return true;
      }
      if (activeTab !== 'calculator') {
        setActiveTab('calculator');
        return true;
      }
      return false;
    });
  }, [activeTab, saveModalOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CURRENCY, currency);
    } catch {
      // Ignore storage errors
    }
  }, [currency]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SCENARIOS, JSON.stringify(savedScenarios));
    } catch {
      // Ignore storage errors
    }
  }, [savedScenarios]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_GOLD_DRAFT,
        JSON.stringify({ details: goldDetails, ornaments: goldOrnaments, photos: goldPhotos })
      );
    } catch {
      // Ignore quota or private-mode storage errors
    }
  }, [goldDetails, goldOrnaments, goldPhotos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_GOLD_SAVED, JSON.stringify(savedGoldPledges));
    } catch {
      // Ignore quota or private-mode storage errors
    }
  }, [savedGoldPledges]);

  const result = useMemo(() => calculateLoan(input), [input]);

  const handleCurrencyChange = (nextCurrency: CurrencyCode, overrideGoldRate24k?: number) => {
    setCurrency(nextCurrency);
    const nextDefault = createDefaultInput(nextCurrency);
    setInput(nextDefault);
    setCompareOfferA(nextDefault);
    setCompareOfferB({
      ...nextDefault,
      method: 'reducing',
      annualRate: Number((nextDefault.annualRate * 1.8).toFixed(2)),
    });
    setGoldDetails((prev) => ({
      ...prev,
      goldRate24kPerGram: overrideGoldRate24k ?? DEFAULT_GOLD_RATE_24K[nextCurrency],
      manualMaxEligibleLoan:
        overrideGoldRate24k !== undefined ? undefined : prev.manualMaxEligibleLoan,
    }));
  };

  const handleSaveScenario = (title: string) => {
    const newScenario: SavedScenario = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      createdAt: new Date().toISOString(),
      currency,
      input: { ...input },
    };
    setSavedScenarios((prev) => [newScenario, ...prev]);
  };

  const handleSendToCompare = () => {
    setCompareOfferA({ ...input });
    setCompareOfferB({
      ...input,
      method: input.method === 'flat' ? 'reducing' : 'flat',
      annualRate:
        input.method === 'flat'
          ? Number(result.equivalentReducingApr.toFixed(2))
          : Number(result.equivalentFlatRate.toFixed(2)),
    });
    setActiveTab('compare');
  };

  const navItems: {
    id: AppTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'calculator', label: 'Calculator', mobileLabel: 'Calculator', icon: Calculator },
    { id: 'gold', label: 'Gold Ornament', mobileLabel: 'Gold', icon: Gem },
    { id: 'compare', label: 'Compare', mobileLabel: 'Compare', icon: ArrowRightLeft },
    { id: 'schedule', label: 'Schedule', mobileLabel: 'Schedule', icon: CalendarRange },
    { id: 'saved', label: 'Saved', mobileLabel: 'Saved', icon: Bookmark },
  ];

  return (
    <div className="print-shell min-h-screen flex flex-col bg-[#F2F2F7] dark:bg-black text-[#1C1C1E] dark:text-[#F5F5F7]">
      {/* Desktop Top Bar: Strict 3-Zone Contract (Brand — Nav Links — Primary Action) */}
      <header className="no-print hidden lg:block sticky top-0 z-30 bg-white/85 dark:bg-[#1C1C1E]/85 backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#calculator"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('calculator');
            }}
            className="inline-flex items-center gap-2.5 text-[19px] font-bold tracking-tight text-[#1C1C1E] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] rounded-md"
          >
            <img
              src="/assets/aistudio/LOGO__2__ebe549f1.png"
              alt="FlateRateCalculator logo"
              className="w-7 h-7 rounded-[7px] bg-white p-0.5 object-contain border border-black/[0.06] shrink-0"
            />
            <span>FlateRateCalculator</span>
          </a>

          <nav aria-label="Primary navigation" className="flex items-center gap-7">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] rounded-md ${
                    active
                      ? 'text-[#007AFF] dark:text-[#0A84FF] font-semibold'
                      : 'text-[#636366] dark:text-[#AEAEB2] hover:text-[#1C1C1E] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.id === 'saved' && savedScenarios.length > 0 && (
                    <span className="ml-1.5 text-[12px] font-mono tabular-nums text-[#8E8E93]">
                      ({savedScenarios.length})
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#007AFF] dark:bg-[#0A84FF]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setSaveModalOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-[10px] bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.98] text-white text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              Save Scenario
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Sticky Header (<= 48px + top safe area) */}
      <header className="no-print lg:hidden sticky top-0 z-30 pt-safe px-safe bg-white/85 dark:bg-[#1C1C1E]/85 backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="h-12 px-4 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[17px] font-bold tracking-tight text-[#1C1C1E] dark:text-white whitespace-nowrap shrink-0">
          <img
            src="/assets/aistudio/LOGO__2__ebe549f1.png"
            alt="FlateRateCalculator logo"
            className="w-6 h-6 rounded-[6px] bg-white p-0.5 object-contain border border-black/[0.06] shrink-0"
          />
          <span>FlateRateCalculator</span>
        </span>
        <span className="text-[14px] font-semibold text-[#636366] dark:text-[#AEAEB2] truncate">
          {navItems.find((n) => n.id === activeTab)?.label}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <select
            aria-label="Select currency"
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
            className="min-h-[36px] px-2 rounded-[8px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
          >
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setDarkMode((d) => !d)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[10px] text-[#1C1C1E] dark:text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>
        </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="print-main flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12 print:max-w-none print:p-0">
        {/* Workspace Toolbar (Desktop & Tablet Hero Header + Currency/Theme Preferences + Mobile Install CTA) */}
        <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div className="flex items-start justify-between gap-3 sm:block">
            <div>
              <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#1C1C1E] dark:text-white text-balance leading-tight">
                {activeTab === 'calculator' && 'Flat Interest & EMI Calculator'}
                {activeTab === 'compare' && 'Flat vs. Reducing Offer Comparison'}
                {activeTab === 'schedule' && 'Installment & Interest Schedule'}
                {activeTab === 'gold' && 'Gold Ornament Appraisal'}
                {activeTab === 'saved' && 'Saved Loan Scenarios'}
              </h1>
              <p className="text-[13px] sm:text-[14px] text-[#636366] dark:text-[#8E8E93] mt-1">
                {activeTab === 'calculator' &&
                  'Calculate monthly EMI, total interest, and true effective reducing APR in real time.'}
                {activeTab === 'compare' &&
                  'Evaluate flat-rate quotes directly against reducing-balance bank offers.'}
                {activeTab === 'schedule' &&
                  'Inspect monthly or annual principal and interest splits and export PDF or CSV.'}
                {activeTab === 'gold' &&
                  'Appraise pledged gold ornaments, apply live IBJA rates, and generate a 1-page A4 pledge card.'}
                {activeTab === 'saved' &&
                  'Reopen saved loan configurations or compare two quotes side by side.'}
              </p>
            </div>
            <div className="lg:hidden shrink-0">
              <PWAInstallButton />
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <label htmlFor="desktop-currency" className="text-[12px] font-semibold text-[#636366] dark:text-[#8E8E93] ml-1">
              Currency
            </label>
            <select
              id="desktop-currency"
              value={currency}
              onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
              className="min-h-[40px] px-3 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
            >
              {Object.values(CURRENCIES).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) · {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[40px] px-3 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[13px] font-semibold text-[#1C1C1E] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#E5E5EA]/60 dark:hover:bg-[#2C2C2E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FF9500]" /> : <Moon className="w-4 h-4 text-[#636366]" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'calculator' && (
          <CalculatorView
            currency={currency}
            input={input}
            result={result}
            onChangeInput={setInput}
            onReset={() => setInput(createDefaultInput(currency))}
            onOpenSaveModal={() => setSaveModalOpen(true)}
            onSendToCompare={handleSendToCompare}
            onOpenSchedule={() => setActiveTab('schedule')}
          />
        )}

        {activeTab === 'compare' && (
          <CompareView
            currency={currency}
            offerA={compareOfferA}
            offerB={compareOfferB}
            onChangeOfferA={setCompareOfferA}
            onChangeOfferB={setCompareOfferB}
            onApplyOfferToCalculator={(offer) => {
              setInput(offer);
              setActiveTab('calculator');
            }}
          />
        )}

        {activeTab === 'schedule' && <ScheduleView currency={currency} result={result} />}

        {activeTab === 'gold' && (
          <GoldOrnamentView
            currency={currency}
            details={goldDetails}
            ornaments={goldOrnaments}
            photos={goldPhotos}
            savedPledges={savedGoldPledges}
            onChangeCurrency={handleCurrencyChange}
            onChangeDetails={setGoldDetails}
            onChangeOrnaments={setGoldOrnaments}
            onChangePhotos={setGoldPhotos}
            onSavePledge={(overrideOrnaments?: GoldOrnamentItem[]) => {
              const list = overrideOrnaments ?? goldOrnaments;
              const record: SavedGoldPledge = {
                id: `gp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                createdAt: new Date().toISOString(),
                currency,
                details: { ...goldDetails },
                ornaments: list.map((o) => ({ ...o })),
                photos: goldPhotos.map((p) => ({ ...p })),
              };
              setSavedGoldPledges((prev) => [record, ...prev]);
            }}
            onLoadPledge={(pledge) => {
              setCurrency(pledge.currency);
              setGoldDetails(pledge.details);
              setGoldOrnaments(pledge.ornaments);
              setGoldPhotos(pledge.photos);
            }}
            onDeletePledge={(id) =>
              setSavedGoldPledges((prev) => prev.filter((item) => item.id !== id))
            }
            onResetPledge={() => {
              setGoldDetails(createDefaultGoldDetails(currency));
              setGoldOrnaments(createDefaultOrnaments());
              setGoldPhotos([]);
            }}
            onApplyToCalculator={(d) => {
              setInput({
                principal: d.loanAmount,
                annualRate: d.interestRate,
                tenureValue: d.tenureMonths,
                tenureUnit: 'months',
                method: d.repaymentMethod,
                processingFee: d.processingFee,
                feeType: 'fixed',
              });
              setActiveTab('calculator');
            }}
          />
        )}

        {activeTab === 'saved' && (
          <SavedView
            scenarios={savedScenarios}
            onLoadScenario={(scenario) => {
              setCurrency(scenario.currency);
              setInput(scenario.input);
              setActiveTab('calculator');
            }}
            onDeleteScenario={(id) =>
              setSavedScenarios((prev) => prev.filter((item) => item.id !== id))
            }
            onComparePair={(a, b) => {
              setCurrency(a.currency);
              setCompareOfferA(a.input);
              setCompareOfferB(b.input);
              setActiveTab('compare');
            }}
            onGoToCalculator={() => setActiveTab('calculator')}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="no-print hidden lg:block border-t border-black/[0.06] dark:border-white/[0.08] py-5 px-6 text-center text-[12px] text-[#636366] dark:text-[#8E8E93]">
        FlateRateCalculator · Standard flat-rate and reducing-balance annuity calculations · Saved scenarios stored locally on your device
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (60px height + safe area; combined with 48px header <= 13% viewport height) */}
      <nav
        aria-label="Bottom tab navigation"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-md border-t border-black/[0.08] dark:border-white/[0.1] pb-safe px-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF] ${
                  active
                    ? 'text-[#007AFF] dark:text-[#0A84FF]'
                    : 'text-[#636366] dark:text-[#8E8E93]'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                  {item.id === 'saved' && savedScenarios.length > 0 ? ` (${savedScenarios.length})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <SaveScenarioModal
        open={saveModalOpen}
        currency={currency}
        result={result}
        onClose={() => setSaveModalOpen(false)}
        onSave={handleSaveScenario}
      />

      <OfflineIndicator />
    </div>
  );
}
