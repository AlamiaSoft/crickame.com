/**
 * GamePad Shared UI States (P7-12)
 * Accessible, reusable UI components for:
 * - Loading / Busy / Skeleton
 * - Error with Retry
 * - Empty Catalogue / Empty Room
 * - Reconnecting / Network Interruption
 * - Maintenance Mode
 */

export interface LoadingStateOptions {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
}

export function createLoadingState(options: LoadingStateOptions = {}): HTMLElement {
  const container = document.createElement('div');
  container.className = 'gamepad-state gamepad-state-loading flex flex-col items-center justify-center p-8 text-center text-white';
  container.setAttribute('role', 'status');
  container.setAttribute('aria-live', 'polite');
  container.setAttribute('aria-busy', 'true');

  const sizeClasses = {
    sm: 'w-6 h-6 border-2',
    md: 'w-10 h-10 border-3',
    lg: 'w-16 h-16 border-4'
  }[options.size || 'md'];

  const spinner = document.createElement('div');
  spinner.className = `spinner rounded-full border-t-[#08BCEB] border-white/20 animate-spin ${sizeClasses} mb-4`;
  spinner.setAttribute('aria-hidden', 'true');

  const text = document.createElement('p');
  text.className = 'text-sm font-medium text-slate-300';
  text.textContent = options.message || 'Loading game arena...';

  container.append(spinner, text);
  return container;
}

export interface ErrorStateOptions {
  title?: string;
  message: string;
  code?: string;
  retryAction?: () => void;
  actionText?: string;
}

export function createErrorState(options: ErrorStateOptions): HTMLElement {
  const container = document.createElement('div');
  container.className = 'gamepad-state gamepad-state-error flex flex-col items-center justify-center p-8 text-center text-white max-w-md mx-auto';
  container.setAttribute('role', 'alert');
  container.setAttribute('aria-live', 'assertive');

  const icon = document.createElement('div');
  icon.className = 'w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center text-2xl font-bold mb-4';
  icon.textContent = '✕';
  icon.setAttribute('aria-hidden', 'true');

  const title = document.createElement('h3');
  title.className = 'text-lg font-bold text-white mb-2';
  title.textContent = options.title || 'Something went wrong';

  const message = document.createElement('p');
  message.className = 'text-sm text-slate-300 mb-4';
  message.textContent = options.message;

  container.append(icon, title, message);

  if (options.code) {
    const codeSpan = document.createElement('span');
    codeSpan.className = 'font-mono text-xs text-slate-400 mb-4 px-2 py-1 bg-white/5 rounded border border-white/10';
    codeSpan.textContent = `CODE: ${options.code}`;
    container.appendChild(codeSpan);
  }

  if (options.retryAction) {
    const btn = document.createElement('button');
    btn.className = 'px-5 py-2.5 rounded-lg bg-[#08BCEB] text-[#01072a] font-bold text-sm hover:brightness-110 active:scale-95 transition-all shadow-md';
    btn.textContent = options.actionText || 'Retry';
    btn.addEventListener('click', options.retryAction);
    container.appendChild(btn);
  }

  return container;
}

export interface EmptyStateOptions {
  title: string;
  description: string;
  icon?: string;
  action?: {
    text: string;
    onClick: () => void;
  };
}

export function createEmptyState(options: EmptyStateOptions): HTMLElement {
  const container = document.createElement('div');
  container.className = 'gamepad-state gamepad-state-empty flex flex-col items-center justify-center p-8 text-center text-white max-w-sm mx-auto';
  container.setAttribute('role', 'status');

  const iconEl = document.createElement('div');
  iconEl.className = 'text-4xl mb-3 flex items-center justify-center material-symbols-outlined text-cyan-400';
  iconEl.textContent = options.icon || 'sports_esports';
  iconEl.setAttribute('aria-hidden', 'true');

  const title = document.createElement('h4');
  title.className = 'text-base font-bold text-white mb-1';
  title.textContent = options.title;

  const desc = document.createElement('p');
  desc.className = 'text-xs text-slate-300 mb-4 leading-relaxed';
  desc.textContent = options.description;

  container.append(iconEl, title, desc);

  if (options.action) {
    const btn = document.createElement('button');
    btn.className = 'px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white font-semibold text-xs hover:bg-white/20 transition-all';
    btn.textContent = options.action.text;
    btn.addEventListener('click', options.action.onClick);
    container.appendChild(btn);
  }

  return container;
}

export interface ReconnectStateOptions {
  secondsRemaining?: number;
  onInstantReconnect?: () => void;
}

export function createReconnectBanner(options: ReconnectStateOptions = {}): HTMLElement {
  const banner = document.createElement('div');
  banner.className = 'gamepad-state gamepad-state-reconnect fixed top-0 left-0 right-0 z-50 bg-amber-500 text-slate-950 font-bold px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm shadow-lg';
  banner.setAttribute('role', 'alert');
  banner.setAttribute('aria-live', 'assertive');

  const content = document.createElement('div');
  content.className = 'flex items-center gap-2';

  const pulse = document.createElement('span');
  pulse.className = 'inline-block w-2.5 h-2.5 rounded-full bg-slate-950 animate-ping';
  pulse.setAttribute('aria-hidden', 'true');

  const text = document.createElement('span');
  text.textContent = options.secondsRemaining !== undefined
    ? `Connection lost. Bot grace period active (${options.secondsRemaining}s)...`
    : 'Reconnecting to game server...';

  content.append(pulse, text);
  banner.appendChild(content);

  if (options.onInstantReconnect) {
    const btn = document.createElement('button');
    btn.className = 'px-3 py-1 bg-slate-950 text-white rounded font-bold text-xs hover:bg-black transition-colors';
    btn.textContent = 'Reconnect Now';
    btn.addEventListener('click', options.onInstantReconnect);
    banner.appendChild(btn);
  }

  return banner;
}

export interface MaintenanceStateOptions {
  estimatedDowntime?: string;
  supportLink?: string;
}

export function createMaintenanceState(options: MaintenanceStateOptions = {}): HTMLElement {
  const container = document.createElement('div');
  container.className = 'gamepad-state gamepad-state-maintenance flex flex-col items-center justify-center p-8 text-center text-white max-w-lg mx-auto';
  container.setAttribute('role', 'alert');

  const icon = document.createElement('div');
  icon.className = 'text-5xl mb-4 flex items-center justify-center material-symbols-outlined text-amber-400';
  icon.textContent = 'build';
  icon.setAttribute('aria-hidden', 'true');

  const title = document.createElement('h2');
  title.className = 'text-xl font-bold mb-2 font-display';
  title.textContent = 'Scheduled System Upgrade';

  const message = document.createElement('p');
  message.className = 'text-sm text-slate-300 mb-3';
  message.textContent = 'GamePad is undergoing maintenance to deploy new real-time room engines and security updates. Match progress has been preserved.';

  container.append(icon, title, message);

  if (options.estimatedDowntime) {
    const time = document.createElement('p');
    time.className = 'text-xs text-amber-300 font-semibold mb-4';
    time.textContent = `Estimated completion: ${options.estimatedDowntime}`;
    container.appendChild(time);
  }

  return container;
}
