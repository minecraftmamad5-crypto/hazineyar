export type HostEnvironment = 'android-webview' | 'desktop-webview' | 'web-iframe' | 'browser';

export interface HostUserPreview {
  id?: number;
  firstName?: string;
  lastName?: string;
  username?: string;
}

export interface HostContext {
  environment: HostEnvironment;
  sdkAvailable: boolean;
  hasInitData: boolean;
  initDataRawLength: number;
  authDateUnix: number | null;
  authDateFresh: boolean | null;
  platform: string;
  colorScheme: 'light' | 'dark' | null;
  userPreview: HostUserPreview | null;
  themeAccent: string | null;
}

interface WebAppBackButton {
  isVisible?: boolean;
  show: () => void;
  hide: () => void;
  onClick: (cb: () => void) => void;
  offClick?: (cb: () => void) => void;
}

interface WebAppHaptic {
  impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
  notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  selectionChanged?: () => void;
}

interface WebAppThemeParams {
  bg_color?: string;
  text_color?: string;
  hint_color?: string;
  button_color?: string;
  button_text_color?: string;
  secondary_bg_color?: string;
}

interface HostWebAppInstance {
  initData?: string;
  initDataUnsafe?: {
    auth_date?: number | string;
    user?: {
      id?: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  platform?: string;
  colorScheme?: 'light' | 'dark';
  themeParams?: WebAppThemeParams;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  openLink?: (url: string) => void;
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
  BackButton?: WebAppBackButton;
  HapticFeedback?: WebAppHaptic;
}

declare global {
  interface Window {
    Eitaa?: {
      WebApp?: HostWebAppInstance;
    };
  }
}

const AUTH_DATE_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours freshness window

function getWebApp(): HostWebAppInstance | null {
  try {
    return window.Eitaa?.WebApp ?? null;
  } catch {
    return null;
  }
}

function detectEnvironment(webApp: HostWebAppInstance | null): HostEnvironment {
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  if (webApp && webApp.initData) {
    const plat = (webApp.platform || '').toLowerCase();
    if (plat.includes('android') || plat.includes('ios')) return 'android-webview';
    if (plat.includes('desktop') || plat.includes('tdesktop') || plat.includes('macos') || plat.includes('windows')) {
      return 'desktop-webview';
    }
    if (inIframe || plat.includes('web')) return 'web-iframe';
  }

  if (inIframe) return 'web-iframe';
  return 'browser';
}

function parseHexColor(val?: string): string | null {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : null;
}

export function initializeHostSdk(): HostContext {
  const webApp = getWebApp();
  if (webApp) {
    try {
      webApp.ready?.();
      webApp.expand?.();
    } catch {
      // Gracefully ignore restricted host calls in preview sandboxes
    }
  }

  const rawInitData = typeof webApp?.initData === 'string' ? webApp.initData : '';
  const hasInitData = rawInitData.trim().length > 0;

  let authDateUnix: number | null = null;
  let authDateFresh: boolean | null = null;

  const rawAuthDate = webApp?.initDataUnsafe?.auth_date;
  if (rawAuthDate !== undefined && rawAuthDate !== null) {
    const parsed = Number(rawAuthDate);
    if (Number.isFinite(parsed) && parsed > 0) {
      authDateUnix = parsed;
      const nowSec = Math.floor(Date.now() / 1000);
      authDateFresh = nowSec - parsed >= -300 && nowSec - parsed <= AUTH_DATE_MAX_AGE_SECONDS;
    }
  }

  const unsafeUser = webApp?.initDataUnsafe?.user;
  const userPreview: HostUserPreview | null = unsafeUser
    ? {
        id: typeof unsafeUser.id === 'number' ? unsafeUser.id : undefined,
        firstName: typeof unsafeUser.first_name === 'string' ? unsafeUser.first_name.slice(0, 60) : undefined,
        lastName: typeof unsafeUser.last_name === 'string' ? unsafeUser.last_name.slice(0, 60) : undefined,
        username: typeof unsafeUser.username === 'string' ? unsafeUser.username.slice(0, 40) : undefined,
      }
    : null;

  const colorScheme =
    webApp?.colorScheme === 'dark' || webApp?.colorScheme === 'light'
      ? webApp.colorScheme
      : null;

  return {
    environment: detectEnvironment(webApp),
    sdkAvailable: Boolean(webApp),
    hasInitData,
    initDataRawLength: rawInitData.length,
    authDateUnix,
    authDateFresh,
    platform: typeof webApp?.platform === 'string' && webApp.platform ? webApp.platform : 'web-browser',
    colorScheme,
    userPreview,
    themeAccent: parseHexColor(webApp?.themeParams?.button_color),
  };
}

let latestBackCallback: (() => void) | null = null;
let desiredBackVisible = false;
let boundBackButton: WebAppBackButton | null = null;
let lastBackInvokeAt = 0;

function stableBackDispatcher(): void {
  const now = Date.now();
  // Guard against duplicate triggers when a host fires both onClick and event
  if (now - lastBackInvokeAt < 180) return;
  lastBackInvokeAt = now;
  latestBackCallback?.();
}

function applyBackButtonToHost(): void {
  const webApp = getWebApp();
  const bb = webApp?.BackButton;
  if (!bb) return;

  try {
    if (boundBackButton !== bb) {
      bb.onClick(stableBackDispatcher);
      boundBackButton = bb;
    }

    if (desiredBackVisible) {
      bb.show();
    } else {
      bb.hide();
    }
  } catch {
    // Ignore host errors
  }
}

export function setBackButtonState(shouldShow: boolean, onBack: () => void): void {
  desiredBackVisible = shouldShow;
  latestBackCallback = onBack;
  applyBackButtonToHost();
}

export function syncBackButton(isHome: boolean, onBack: () => void): () => void {
  setBackButtonState(!isHome, onBack);
  return () => {
    if (latestBackCallback === onBack) {
      latestBackCallback = null;
    }
  };
}

export function watchHostSdkReady(onReady: (ctx: HostContext) => void): () => void {
  let disposed = false;
  const check = () => {
    if (disposed) return;
    const webApp = getWebApp();
    if (webApp) {
      const ctx = initializeHostSdk();
      applyBackButtonToHost();
      onReady(ctx);
    }
  };

  check();
  window.addEventListener('load', check);
  const timers = [80, 250, 600, 1200, 2500].map((ms) => window.setTimeout(check, ms));

  return () => {
    disposed = true;
    window.removeEventListener('load', check);
    timers.forEach((id) => window.clearTimeout(id));
  };
}

export function triggerHaptic(type: 'light' | 'success' | 'warning' = 'light'): void {
  const haptic = getWebApp()?.HapticFeedback;
  if (!haptic) return;
  try {
    if (type === 'light') {
      haptic.selectionChanged?.();
    } else {
      haptic.notificationOccurred?.(type);
    }
  } catch {
    // No-op outside supported hosts
  }
}

export function openSafeExternalLink(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;

  const webApp = getWebApp();
  if (webApp?.openLink) {
    try {
      webApp.openLink(parsed.toString());
      return true;
    } catch {
      // Fall through to safe anchor click
    }
  }

  const anchor = document.createElement('a');
  anchor.href = parsed.toString();
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return true;
}

export function subscribeThemeChange(onChange: (scheme: 'light' | 'dark') => void): () => void {
  const webApp = getWebApp();
  if (!webApp?.onEvent) return () => {};
  const handler = () => {
    if (webApp.colorScheme === 'dark' || webApp.colorScheme === 'light') {
      onChange(webApp.colorScheme);
    }
  };
  try {
    webApp.onEvent('themeChanged', handler);
    return () => {
      webApp.offEvent?.('themeChanged', handler);
    };
  } catch {
    return () => {};
  }
}
