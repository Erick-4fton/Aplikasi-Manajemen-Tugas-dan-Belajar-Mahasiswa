export const THEME_COOKIE_NAME = 'theme';
export const THEME_STORAGE_KEY = 'app-theme';
export const THEME_CHANGE_EVENT = 'app:theme-change';
export const THEME_COOKIE_MAX_AGE = 31536000;

export type ThemeMode = 'light' | 'dark';

export function resolveThemeMode(value: string | undefined | null): ThemeMode {
  return value === 'dark' ? 'dark' : 'light';
}

export function readDocumentTheme(fallback: ThemeMode = 'light'): ThemeMode {
  if (typeof document === 'undefined') {
    return fallback;
  }

  const root = document.documentElement;
  const domTheme = root.dataset.theme ?? root.getAttribute('data-bs-theme');
  if (domTheme === 'dark' || domTheme === 'light') {
    return domTheme;
  }

  return fallback;
}

export function applyDocumentTheme(
  nextTheme: ThemeMode,
  options: { persistCookie?: boolean; persistStorage?: boolean; emitEvent?: boolean } = {}
): void {
  if (typeof document === 'undefined') {
    return;
  }

  const { persistCookie = true, persistStorage = true, emitEvent = true } = options;
  const resolved = resolveThemeMode(nextTheme);
  const root = document.documentElement;

  if (root.dataset.theme !== resolved) {
    root.dataset.theme = resolved;
  }
  if (root.getAttribute('data-bs-theme') !== resolved) {
    root.setAttribute('data-bs-theme', resolved);
  }
  if (root.style.colorScheme !== resolved) {
    root.style.colorScheme = resolved;
  }

  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaColorScheme && metaColorScheme.getAttribute('content') !== resolved) {
    metaColorScheme.setAttribute('content', resolved);
  }

  if (persistCookie) {
    const secureFlag =
      typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${THEME_COOKIE_NAME}=${resolved}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax${secureFlag}`;
  }

  if (persistStorage && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, resolved);
    } catch {
      // Ignore storage access errors in restricted privacy modes
    }
  }

  if (emitEvent && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ theme: ThemeMode }>(THEME_CHANGE_EVENT, {
        detail: { theme: resolved },
      })
    );
  }
}

export function subscribeThemeChanges(onChange: (theme: ThemeMode) => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const handleCustomEvent = (event: Event) => {
    const detailTheme = (event as CustomEvent<{ theme?: ThemeMode }>).detail?.theme;
    onChange(resolveThemeMode(detailTheme ?? readDocumentTheme()));
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY && event.newValue) {
      const next = resolveThemeMode(event.newValue);
      applyDocumentTheme(next, { persistStorage: false, emitEvent: false });
      onChange(next);
    }
  };

  const observer = new MutationObserver(() => {
    const current = readDocumentTheme();
    const root = document.documentElement;
    if (root.getAttribute('data-bs-theme') !== current) {
      root.setAttribute('data-bs-theme', current);
    }
    onChange(current);
  });

  window.addEventListener(THEME_CHANGE_EVENT, handleCustomEvent);
  window.addEventListener('storage', handleStorage);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-bs-theme'],
  });

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorage);
    observer.disconnect();
  };
}
