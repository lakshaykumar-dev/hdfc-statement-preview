"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface LaunchParamsLike {
  files?: Array<{ getFile: () => Promise<File> }>;
}

declare global {
  interface Window {
    launchQueue?: {
      setConsumer: (consumer: (launchParams: LaunchParamsLike) => void | Promise<void>) => void;
    };
  }
}

const emptySubscribe = () => () => {};

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getStandaloneSnapshot(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getIosSnapshot(): boolean {
  const ua = window.navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
}

export function usePwaState(onFileLaunch?: (rawText: string, filename: string) => void) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedOverride, setInstalledOverride] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  const isStandalone = useSyncExternalStore(emptySubscribe, getStandaloneSnapshot, () => false);
  const isIOS = useSyncExternalStore(emptySubscribe, getIosSnapshot, () => false);
  const isOffline = useSyncExternalStore(
    subscribeOnlineStatus,
    () => !window.navigator.onLine,
    () => false
  );

  const isInstalled = isStandalone || installedOverride;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Service worker registration failure is non-fatal
      });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledOverride(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (onFileLaunch && window.launchQueue) {
      window.launchQueue.setConsumer(async (launchParams) => {
        const handle = launchParams.files?.[0];
        if (!handle) return;
        const file = await handle.getFile();
        const text = await file.text();
        onFileLaunch(text, file.name);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [onFileLaunch]);

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIOS && !isInstalled) {
      setShowIosGuide((v) => !v);
    }
  };

  const canPromptInstall = !isInstalled && (Boolean(deferredPrompt) || isIOS);

  return {
    canPromptInstall,
    isInstalled,
    isOffline,
    isIOS,
    showIosGuide,
    setShowIosGuide,
    triggerInstall,
  };
}
