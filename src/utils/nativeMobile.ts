import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { jsPDF } from 'jspdf';

export function isNativeMobileApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): 'ios' | 'android' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'ios' || p === 'android') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!isNativeMobileApp()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore when splash screen already hidden
  }
}

export async function syncNativeStatusBar(darkMode: boolean): Promise<void> {
  if (!isNativeMobileApp()) return;
  try {
    await StatusBar.setStyle({
      style: darkMode ? Style.Dark : Style.Light,
    });
    if (getNativePlatform() === 'android') {
      await StatusBar.setBackgroundColor({
        color: darkMode ? '#000000' : '#F2F2F7',
      });
    }
  } catch {
    // Ignore on platforms where StatusBar is unavailable
  }
}

export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!isNativeMobileApp() || getNativePlatform() !== 'android') {
    return () => {};
  }

  let removed = false;
  let removeFn: (() => Promise<void>) | null = null;

  void CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (handled) return;
    if (canGoBack) {
      window.history.back();
      return;
    }
    void CapApp.exitApp();
  }).then((listener) => {
    if (removed) {
      void listener.remove();
    } else {
      removeFn = () => listener.remove();
    }
  });

  return () => {
    removed = true;
    if (removeFn) {
      void removeFn();
    }
  };
}

export async function saveOrSharePdf(filename: string, doc: jsPDF): Promise<void> {
  if (!isNativeMobileApp()) {
    doc.save(filename);
    return;
  }

  try {
    const dataUri = doc.output('datauristring');
    const base64Data = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle: 'Save or Share PDF',
    });
  } catch {
    doc.save(filename);
  }
}

export async function saveOrShareCsv(filename: string, csvContent: string): Promise<void> {
  if (!isNativeMobileApp()) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  try {
    const saved = await Filesystem.writeFile({
      path: filename,
      data: csvContent,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle: 'Save or Share CSV',
    });
  } catch {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
