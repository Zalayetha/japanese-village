import './style.css';
import { createDioramaViewer } from './diorama.js';
import { initThemeToggle } from './theme.js';
import { sound } from './sound.js';
import { OBJECT_LORE, LORE_ORDER } from './lore.js';

const stage = document.getElementById('diorama-stage');
const loader = document.getElementById('diorama-loader');
const themeBtn = document.getElementById('theme-toggle');
const playBtn = document.getElementById('btn-play');
const rotateBtn = document.getElementById('btn-rotate');
const soundBtn = document.getElementById('btn-sound');
const resetBtn = document.getElementById('btn-reset');
const guideChipsEl = document.getElementById('guide-chips');

// Dialog elements
const dialog = document.getElementById('object-dialog');
const dialogBadge = document.getElementById('dialog-badge');
const dialogTitle = document.getElementById('dialog-title');
const dialogJapanese = document.getElementById('dialog-japanese');
const dialogSubtitle = document.getElementById('dialog-subtitle');
const dialogBody = document.getElementById('dialog-body');
const dialogFacts = document.getElementById('dialog-facts');
const dialogActionBtn = document.getElementById('dialog-action');
const dialogCloseBtn = document.getElementById('dialog-close');
const dialogDoneBtn = document.getElementById('dialog-done');

let currentDialogKey = null;
let openTimer = null;

// --- Modern top-layer exit animation fallback (for Firefox/Safari) ---
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeDialog() {
  if (!dialog?.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

function openObjectDialog(key) {
  const info = OBJECT_LORE[key];
  if (!info || !dialog) return;

  currentDialogKey = key;
  dialogBadge.textContent = `${info.emoji} ${info.category}`;
  dialogTitle.textContent = info.title;
  dialogJapanese.textContent = info.japanese;
  dialogSubtitle.textContent = info.subtitle;

  dialogBody.innerHTML = '';
  for (const para of info.details) {
    const p = document.createElement('p');
    p.textContent = para;
    dialogBody.appendChild(p);
  }

  dialogFacts.innerHTML = '';
  for (const fact of info.facts) {
    const item = document.createElement('div');
    item.className = 'fact-item';
    const dt = document.createElement('dt');
    dt.textContent = fact.label;
    const dd = document.createElement('dd');
    dd.textContent = fact.value;
    item.append(dt, dd);
    dialogFacts.appendChild(item);
  }

  dialogActionBtn.textContent = info.actionLabel;
  dialog.removeAttribute('data-closing');

  if (!dialog.open) {
    dialog.showModal();
  }
}

// Route Escape / native cancel through animated close helper
dialog?.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeDialog();
});

// Fallback light-dismiss for Safari (where closedby="any" isn't supported yet)
if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) {
      closeDialog();
    }
  });
}

dialogCloseBtn?.addEventListener('click', closeDialog);
dialogDoneBtn?.addEventListener('click', closeDialog);

// Initialize 3D Diorama Viewer
const viewer = createDioramaViewer(stage, {
  sound,
  onLoaded() {
    loader?.classList.add('is-hidden');
  },
  onObjectSelect(key) {
    clearTimeout(openTimer);
    // Tiny delay so the immediate 3D bounce/petal burst/splash is visible first
    openTimer = setTimeout(() => {
      openObjectDialog(key);
    }, 180);
  },
});

dialogActionBtn?.addEventListener('click', () => {
  if (currentDialogKey) {
    viewer.triggerByKey(currentDialogKey);
  }
});

// Build "Explore the Village" guide chips below the diorama
if (guideChipsEl) {
  for (const key of LORE_ORDER) {
    const info = OBJECT_LORE[key];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'guide-chip';
    btn.innerHTML = `<span class="guide-chip-emoji" aria-hidden="true">${info.emoji}</span><span><strong>${info.title}</strong><small>${info.japanese.split(' · ')[0]}</small></span>`;
    btn.addEventListener('click', () => {
      viewer.triggerByKey(key);
      openObjectDialog(key);
    });
    guideChipsEl.appendChild(btn);
  }
}

// Theme toggle synced with 3D lighting & dusk fireflies
let hasInitializedTheme = false;
initThemeToggle(themeBtn, (resolvedTheme) => {
  viewer.setTheme(resolvedTheme);
  if (hasInitializedTheme) {
    sound.playThemeSwitch(resolvedTheme === 'dark');
  }
  hasInitializedTheme = true;
});

// Toolbar controls
let isPlaying = true;
playBtn?.addEventListener('click', () => {
  isPlaying = !isPlaying;
  viewer.setPlaying(isPlaying);
  playBtn.setAttribute('aria-pressed', String(isPlaying));
  const label = playBtn.querySelector('.label');
  if (label) label.textContent = isPlaying ? 'Pause' : 'Play';
});

let autoRotate = true;
rotateBtn?.addEventListener('click', () => {
  autoRotate = !autoRotate;
  viewer.setAutoRotate(autoRotate);
  rotateBtn.setAttribute('aria-pressed', String(autoRotate));
});

let soundEnabled = true;
soundBtn?.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  sound.setEnabled(soundEnabled);
  soundBtn.setAttribute('aria-pressed', String(soundEnabled));
  const label = soundBtn.querySelector('.label');
  if (label) label.textContent = soundEnabled ? 'Sound On' : 'Sound Off';
});

resetBtn?.addEventListener('click', () => {
  viewer.resetView();
});
