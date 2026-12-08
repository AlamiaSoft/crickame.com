/**
 * GAMEPAD.win — Kids Zone Hub Controller
 * Renders the 8 distinct Kids activities from the Centralized Catalog (`KIDS_ACTIVITIES`),
 * Trophy Shelf, honest Parent Insights (zero fabricated data), and Parent PIN gate.
 */

import {
  KIDS_ACTIVITIES,
  renderKidsActivityCardHtml,
} from '../components/hub/hub-renderer';
import { getTrophyCatalog, loadKidsAwards, syncAwardsToServer } from '../learning/collectibles';
import {
  isCustomPinSet,
  resetParentPin,
  verifyParentPin,
  changeParentPin,
} from '../learning/parent-gate';
import { getParentInsights } from '../learning/kids-progress';
import { kidsSound, particles } from '@crickiq/game-engine';

let selectedAge = Number(localStorage.getItem('gamepad_learn_age') || '4');

function showKidsToast(msg: string): void {
  const el = document.getElementById('kids-inline-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  window.setTimeout(() => el.classList.add('hidden'), 2800);
}

function renderKidsSections(age: number): void {
  const sections: Array<{ key: 'mind' | 'logic' | 'music'; elId: string }> = [
    { key: 'mind', elId: 'kids-grid-mind' },
    { key: 'logic', elId: 'kids-grid-logic' },
    { key: 'music', elId: 'kids-grid-music' },
  ];
  sections.forEach(({ key, elId }) => {
    const container = document.getElementById(elId);
    if (!container) return;
    const items = KIDS_ACTIVITIES.filter((a) => a.section === key);
    container.innerHTML = items.map((a) => renderKidsActivityCardHtml(a, age)).join('');
  });
}

function renderShelf(): void {
  const catalog = getTrophyCatalog();
  const state = loadKidsAwards();
  const shelfGrid = document.getElementById('shelf-mascot-grid');
  const shelfBadge = document.getElementById('shelf-unlocked-badge');
  if (!shelfGrid) return;

  const unlockedCount = state.unlockedIds.length;
  if (shelfBadge) shelfBadge.textContent = `${unlockedCount} of ${catalog.length} Unlocked`;

  shelfGrid.replaceChildren();
  catalog.forEach((item) => {
    const card = document.createElement('div');
    card.className = `trophy-card ${item.unlocked ? 'unlocked' : 'locked'}`;
    card.innerHTML = `
      <div class="trophy-mascot-avatar">
        <span class="trophy-emoji">${item.emoji || '⭐'}</span>
      </div>
      <div class="trophy-card-tag">${item.title}</div>
      <div class="trophy-card-name">${item.name}</div>
      <div class="trophy-card-desc">${item.unlocked ? item.description : item.howToUnlock}</div>
      ${
        item.unlocked
          ? `<div class="trophy-card-status unlocked flex items-center justify-center gap-1"><span class="material-symbols-outlined text-xs">music_note</span> Tap for chime!</div>`
          : `<div class="trophy-card-status locked flex items-center justify-center gap-1"><span class="material-symbols-outlined text-xs">lock</span> Keep playing</div>`
      }
    `;
    card.addEventListener('click', () => {
      if (item.unlocked) {
        kidsSound.playTwinkle();
        const rect = card.getBoundingClientRect();
        particles.createStars(rect.left + rect.width / 2, rect.top + rect.height / 2, 8);
      } else {
        kidsSound.playMismatch();
      }
    });
    shelfGrid.append(card);
  });

  if (state.unlockedIds.length > 0) {
    syncAwardsToServer(state.unlockedIds);
  }
}

function renderParentInsights(): void {
  const insights = getParentInsights();
  const container = document.getElementById('parent-pillars-container');
  const noteEl = document.getElementById('parent-summary-note');
  const mascotToggleBtn = document.getElementById('kids-hub-mascot-toggle');

  if (container) {
    if (!insights.hasActivity) {
      container.className = 'mb-4';
      container.innerHTML = `
        <div class="rounded-2xl bg-[#1B1150]/70 border border-white/10 p-5 text-center text-xs sm:text-sm text-[#E0D9FF]">
          No activities played yet. Start any game above and progress will appear here automatically.
        </div>
      `;
    } else {
      const icons: Record<string, string> = { memory: 'psychology', numbers: 'pin', phonics: 'spellcheck' };
      container.className = 'grid grid-cols-1 md:grid-cols-3 gap-4 mb-5';
      container.innerHTML = insights.pillarSummaries
        .map((p) => {
          const sessLabel = `${p.sessions} ${p.sessions === 1 ? 'session' : 'sessions'}`;
          return `
            <div class="bg-[#1B1150]/90 border border-[#8B7CF0]/40 rounded-2xl p-4 flex flex-col justify-between shadow-inner">
              <div>
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="text-xs font-bold text-[#FFD66B] flex items-center gap-1.5 uppercase tracking-wider">
                    <span class="material-symbols-outlined text-sm">${icons[p.pillar] || 'star'}</span>
                    ${p.title}
                  </span>
                  <span class="text-[11px] font-bold text-white bg-white/10 px-2 py-0.5 rounded-full whitespace-nowrap">${sessLabel}</span>
                </div>
                <div class="w-full bg-white/10 h-2 rounded-full overflow-hidden mb-2">
                  <div class="bg-gradient-to-r from-[#FFD66B] to-[#8DF0B0] h-full rounded-full transition-all duration-500" style="width: ${p.progressPercentage}%"></div>
                </div>
              </div>
              <div class="text-[11px] font-medium text-[#8DF0B0]">${p.statusText}</div>
            </div>
          `;
        })
        .join('');
    }
  }

  if (noteEl) {
    if (!insights.hasActivity) {
      noteEl.textContent = '100% ad-free, child-led pace with zero timers.';
    } else {
      const dayLabel = `${insights.daysActive} ${insights.daysActive === 1 ? 'active day' : 'active days'}`;
      noteEl.textContent = `${insights.learnerName} has completed ${insights.totalSessions} ${insights.totalSessions === 1 ? 'session' : 'sessions'} across ${dayLabel}.`;
    }
  }

  if (mascotToggleBtn) {
    const helperEnabled = localStorage.getItem('gpad_kids_mascot_helper') !== 'off';
    mascotToggleBtn.textContent = helperEnabled ? 'Helper: ON' : 'Helper: OFF';
  }
}

function setupParentPinGate(): void {
  const w = window as any;
  w.pendingExitUrl = '/';
  let currentEnteredPin = '';
  let newEnteredPin = '';
  let pinChangeStage: 'verify_old' | 'enter_new' = 'verify_old';
  let verifiedOldPin = '';

  const updatePinStatusDisplay = () => {
    const pill = document.getElementById('pin-status-pill');
    if (pill) {
      pill.textContent = isCustomPinSet() ? 'Custom PIN Active' : 'Parent Lock Active';
    }
  };

  const updatePinDisplay = () => {
    for (let i = 1; i <= 4; i++) {
      const modalSlot = document.getElementById(`modal-pin-${i}`);
      const shelfSlot = document.getElementById(`pin-indicator-${i}`);
      const char = currentEnteredPin[i - 1] ? '●' : '·';
      const filled = Boolean(currentEnteredPin[i - 1]);
      if (modalSlot) {
        modalSlot.textContent = char;
        modalSlot.classList.toggle('filled', filled);
      }
      if (shelfSlot) {
        shelfSlot.textContent = char;
        shelfSlot.classList.toggle('filled', filled);
      }
    }
  };

  const updateNewPinDisplay = () => {
    for (let i = 1; i <= 4; i++) {
      const slot = document.getElementById(`new-pin-${i}`);
      if (slot) {
        slot.textContent = newEnteredPin[i - 1] ? '●' : '·';
        slot.classList.toggle('filled', Boolean(newEnteredPin[i - 1]));
      }
    }
  };

  w.openParentPinModal = (destination = '/') => {
    w.pendingExitUrl = destination;
    const modal = document.getElementById('parent-pin-modal');
    const errorMsg = document.getElementById('pin-error-notice');
    const hintEl = document.getElementById('pin-first-time-hint');
    if (errorMsg) errorMsg.classList.add('hidden');
    if (hintEl) hintEl.classList.toggle('hidden', isCustomPinSet());
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      currentEnteredPin = '';
      updatePinDisplay();
    }
  };

  w.closeParentPinModal = () => {
    const modal = document.getElementById('parent-pin-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      currentEnteredPin = '';
      updatePinDisplay();
    }
  };

  w.handlePinInput = (digit: string) => {
    document.getElementById('pin-error-notice')?.classList.add('hidden');
    if (currentEnteredPin.length < 4) {
      currentEnteredPin += digit;
      updatePinDisplay();
      kidsSound.playUiTap();
      if (currentEnteredPin.length === 4) {
        window.setTimeout(() => w.verifyAndExit(), 160);
      }
    }
  };

  w.handlePinClear = () => {
    currentEnteredPin = currentEnteredPin.slice(0, -1);
    updatePinDisplay();
    document.getElementById('pin-error-notice')?.classList.add('hidden');
  };

  w.verifyAndExit = () => {
    if (verifyParentPin(currentEnteredPin)) {
      kidsSound.playUiConfirm();
      if (w.pendingExitUrl === 'action:reset_pin') {
        resetParentPin();
        w.pendingExitUrl = '/';
        w.closeParentPinModal();
        updatePinStatusDisplay();
        showKidsToast('Parent PIN reset to default.');
        return;
      }
      const dest = w.pendingExitUrl || '/';
      window.setTimeout(() => {
        window.location.href = dest;
      }, 180);
    } else {
      kidsSound.playMismatch();
      const err = document.getElementById('pin-error-notice');
      if (err) {
        err.textContent = 'Incorrect PIN. Please try again.';
        err.classList.remove('hidden');
      }
      const row = document.getElementById('pin-slots-row');
      if (row) {
        row.classList.add('pin-shake');
        window.setTimeout(() => row.classList.remove('pin-shake'), 380);
      }
      currentEnteredPin = '';
      updatePinDisplay();
    }
  };

  const applyChangeStage = () => {
    const title = document.getElementById('change-pin-title');
    const prompt = document.getElementById('change-pin-prompt');
    const step = document.getElementById('change-pin-step-label');
    document.getElementById('change-pin-error')?.classList.add('hidden');
    if (pinChangeStage === 'verify_old') {
      if (title) title.textContent = 'Verify Current PIN';
      if (prompt) prompt.textContent = 'Enter your current 4-digit PIN first.';
      if (step) step.textContent = 'Step 1 of 2';
    } else {
      if (title) title.textContent = 'Set New PIN';
      if (prompt) prompt.textContent = 'Choose 4 digits for your new Parent PIN.';
      if (step) step.textContent = 'Step 2 of 2';
    }
  };

  w.openChangePinModal = () => {
    w.closeParentPinModal();
    const modal = document.getElementById('change-pin-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      pinChangeStage = 'verify_old';
      verifiedOldPin = '';
      newEnteredPin = '';
      applyChangeStage();
      updateNewPinDisplay();
    }
  };

  w.closeChangePinModal = () => {
    const modal = document.getElementById('change-pin-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  w.handleNewPinInput = (digit: string) => {
    if (newEnteredPin.length < 4) {
      newEnteredPin += digit;
      updateNewPinDisplay();
      kidsSound.playUiTap();
      if (newEnteredPin.length === 4) {
        window.setTimeout(() => w.saveNewPin(), 160);
      }
    }
  };

  w.handleNewPinClear = () => {
    newEnteredPin = newEnteredPin.slice(0, -1);
    updateNewPinDisplay();
  };

  w.saveNewPin = () => {
    if (newEnteredPin.length !== 4) return;
    if (pinChangeStage === 'verify_old') {
      if (verifyParentPin(newEnteredPin)) {
        verifiedOldPin = newEnteredPin;
        newEnteredPin = '';
        pinChangeStage = 'enter_new';
        applyChangeStage();
        updateNewPinDisplay();
      } else {
        kidsSound.playMismatch();
        const err = document.getElementById('change-pin-error');
        if (err) {
          err.textContent = 'Incorrect current PIN.';
          err.classList.remove('hidden');
        }
        newEnteredPin = '';
        updateNewPinDisplay();
      }
      return;
    }

    const res = changeParentPin(verifiedOldPin, newEnteredPin);
    if (res.success) {
      kidsSound.playUiConfirm();
      w.closeChangePinModal();
      updatePinStatusDisplay();
      showKidsToast('Parent PIN updated.');
    } else {
      kidsSound.playMismatch();
      newEnteredPin = '';
      updateNewPinDisplay();
    }
  };

  w.handleResetPinClick = () => {
    if (!isCustomPinSet()) {
      showKidsToast('Parent PIN is already at the default.');
      return;
    }
    w.openParentPinModal('action:reset_pin');
    const prompt = document.getElementById('pin-modal-prompt');
    if (prompt) prompt.textContent = 'Enter your current PIN to reset to default.';
  };

  updatePinStatusDisplay();
}

function bootKidsHub(): void {
  const w = window as any;

  w.selectAge = (age: number, btn?: HTMLElement) => {
    selectedAge = age;
    localStorage.setItem('gamepad_learn_age', String(age));
    document.querySelectorAll<HTMLElement>('.chip-btn[data-age]').forEach((b) => {
      const isMatch = b === btn || Number(b.dataset.age) === age;
      b.classList.toggle('active', isMatch);
      b.classList.toggle('inactive', !isMatch);
    });
    renderKidsSections(age);
  };

  w.toggleKidsHubMascotHelper = () => {
    const current = localStorage.getItem('gpad_kids_mascot_helper') !== 'off';
    localStorage.setItem('gpad_kids_mascot_helper', current ? 'off' : 'on');
    kidsSound.playUiTap();
    renderParentInsights();
  };

  setupParentPinGate();
  w.selectAge(selectedAge);
  renderShelf();
  renderParentInsights();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootKidsHub);
} else {
  bootKidsHub();
}
