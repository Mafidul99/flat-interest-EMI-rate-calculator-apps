import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { SegmentedControl } from './IosControls';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [platformTab, setPlatformTab] = useState<'ios' | 'android'>(isIOS ? 'ios' : isAndroid ? 'android' : 'ios');

  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setPlatformTab(isAndroid ? 'android' : 'ios');
    setShowGuide(true);
  };

  const buttonLabel = isInstallable
    ? 'Install App'
    : isIOS
    ? 'Install on iOS'
    : isAndroid
    ? 'Install on Android'
    : 'Get Mobile App';

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryClick}
        className="min-h-[40px] px-3.5 py-2 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-[#E5E5EA]/60 dark:hover:bg-[#2C2C2E] text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
      >
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0" />
        )}
        {buttonLabel}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#1C1C1E] rounded-t-3xl sm:rounded-2xl border border-black/[0.08] dark:border-white/[0.1] p-5 sm:p-6 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#C7C7CC] dark:bg-[#48484A] mx-auto mb-4 sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="FlateRateCalculator app icon"
                  className="w-12 h-12 rounded-[12px] bg-white border border-black/[0.08] dark:border-white/[0.1] shrink-0"
                />
                <div>
                  <h2
                    id="install-guide-title"
                    className="text-[17px] font-bold text-[#1C1C1E] dark:text-white"
                  >
                    Install FlateRateCalculator
                  </h2>
                  <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">
                    Offline-ready standalone app · iOS & Android
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] -mr-2 rounded-full flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4">
              <SegmentedControl
                ariaLabel="Mobile platform"
                value={platformTab}
                onChange={setPlatformTab}
                options={[
                  { value: 'ios', label: 'iPhone / iPad (iOS)' },
                  { value: 'android', label: 'Android' },
                ]}
              />
            </div>

            {platformTab === 'ios' ? (
              <ol className="mt-4 space-y-3 text-[13px] text-[#1C1C1E] dark:text-[#F5F5F7]">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-bold flex items-center justify-center shrink-0 text-[#007AFF] dark:text-[#0A84FF]">
                    1
                  </span>
                  <span>
                    Open this app in <strong>Safari</strong> on your iPhone or iPad.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-bold flex items-center justify-center shrink-0 text-[#007AFF] dark:text-[#0A84FF]">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Tap the <strong>Share</strong> icon
                    <Share className="w-3.5 h-3.5 inline text-[#007AFF] dark:text-[#0A84FF]" />
                    in the bottom Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-bold flex items-center justify-center shrink-0 text-[#007AFF] dark:text-[#0A84FF]">
                    3
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-[13px] text-[#1C1C1E] dark:text-[#F5F5F7]">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-bold flex items-center justify-center shrink-0 text-[#007AFF] dark:text-[#0A84FF]">
                    1
                  </span>
                  <span>
                    Open this app in <strong>Google Chrome</strong> on your Android phone or tablet.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-bold flex items-center justify-center shrink-0 text-[#007AFF] dark:text-[#0A84FF]">
                    2
                  </span>
                  <span>
                    Tap the browser menu <strong>⋮</strong> in the top-right corner (or tap the install prompt if shown).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-bold flex items-center justify-center shrink-0 text-[#007AFF] dark:text-[#0A84FF]">
                    3
                  </span>
                  <span>
                    Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to launch FlateRateCalculator natively from your app drawer.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[72px] lg:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-[12px] bg-[#1C1C1E] dark:bg-[#2C2C2E] border border-white/10 px-3.5 py-2 text-[12px] font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FF9500] shrink-0" />
      <span>Offline mode · Calculations work locally</span>
    </div>
  );
};
