const STORAGE_KEY = 'color-scheme';
const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

function getMeta() {
  return document.querySelector('meta[name="color-scheme"]');
}

function getStoredScheme() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

export function getResolvedTheme() {
  const stored = getStoredScheme();
  if (stored) return stored;
  return mediaQuery.matches ? 'dark' : 'light';
}

export function initThemeToggle(buttonEl, onThemeChange) {
  const notify = () => onThemeChange?.(getResolvedTheme());

  const applyMeta = (stored) => {
    const meta = getMeta();
    if (meta) {
      meta.content = stored ?? 'light dark';
    }
    notify();
  };

  buttonEl?.addEventListener('click', () => {
    const currentRendered = getResolvedTheme();
    const target = currentRendered === 'dark' ? 'light' : 'dark';
    const system = mediaQuery.matches ? 'dark' : 'light';

    let nextStored = null;
    if (target !== system) {
      nextStored = target;
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {}
    } else {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
    }

    applyMeta(nextStored);
  });

  // Stay in sync when OS scheme changes (if no override stored)
  mediaQuery.addEventListener('change', () => {
    if (!getStoredScheme()) {
      notify();
    }
  });

  // Stay in sync across tabs
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      applyMeta(getStoredScheme());
    }
  });

  notify();
}
