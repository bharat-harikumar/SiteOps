'use client';

import { Download, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button, IconButton } from '@/components/ui/Button';
import { IconTile } from '@/components/ui/Surface';

// Chromium fires `beforeinstallprompt`; the event isn't in lib.dom yet.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'siteops:install-dismissed';

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
}

// In-app "Install SiteOps" affordance. Captures the deferred install prompt on
// Chromium and shows a dismissible banner; iOS Safari has no event, so we show a
// one-time "Add to Home Screen" hint instead (PWA3).
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    if (typeof localStorage !== 'undefined' && localStorage.getItem(DISMISS_KEY)) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setShowIosHint(false);
      try {
        localStorage.setItem(DISMISS_KEY, '1');
      } catch {
        /* storage may be unavailable */
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    if (isIos()) setShowIosHint(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDeferred(null);
    setShowIosHint(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* storage may be unavailable */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

  if (!deferred && !showIosHint) return null;

  return (
    <aside aria-label="Install SiteOps" className="above-dock fixed z-(--z-sticky)">
      <div className="popover flex items-center gap-3 rounded-card p-3">
        <IconTile icon={Download} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">Install SiteOps</p>
          <p className="mt-0.5 text-sm leading-snug text-ink-muted">
            {showIosHint ? 'Tap Share, then "Add to Home Screen"' : 'Opens from your home screen, also with weak signal'}
          </p>
        </div>
        {deferred && (
          <Button size="sm" onClick={() => void install()}>
            Install
          </Button>
        )}
        <IconButton bare icon={X} label="Dismiss install prompt" onClick={dismiss} />
      </div>
    </aside>
  );
}
