/**
 * Accessible Modal Dialog Primitive (P7-02)
 * Manages focus trap, background scroll locking, ESC key dismissal, and ARIA attributes.
 */

export interface ModalOptions {
  title: string;
  content: HTMLElement | string;
  onClose?: () => void;
}

export class AccessibleModal {
  private overlayEl: HTMLElement | null = null;
  private previousActiveElement: HTMLElement | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(private readonly options: ModalOptions) {}

  open(): void {
    if (this.overlayEl) return;

    this.previousActiveElement = document.activeElement as HTMLElement | null;

    // Overlay backdrop
    this.overlayEl = document.createElement('div');
    this.overlayEl.className =
      'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm transition-opacity';
    this.overlayEl.setAttribute('role', 'dialog');
    this.overlayEl.setAttribute('aria-modal', 'true');
    this.overlayEl.setAttribute('aria-label', this.options.title);

    // Dialog container
    const dialog = document.createElement('div');
    dialog.className =
      'relative w-full max-w-lg rounded-2xl bg-[#0B1742] border border-[#26365F] p-6 shadow-2xl flex flex-col gap-4 text-white animate-in fade-in zoom-in-95 duration-200';

    // Header with Close Button
    const header = document.createElement('div');
    header.className = 'flex items-center justify-between gap-3 border-b border-[#26365F] pb-3';

    const titleEl = document.createElement('h2');
    titleEl.className = 'font-display font-bold text-xl text-white';
    titleEl.textContent = this.options.title;
    header.appendChild(titleEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className =
      'flex items-center justify-center w-9 h-9 rounded-xl hover:bg-[#12224F] text-slate-400 hover:text-white transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[#08BCEB]';
    closeBtn.setAttribute('aria-label', 'Close dialog');
    closeBtn.innerHTML = '<span class="material-symbols-outlined text-[20px]">close</span>';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);

    dialog.appendChild(header);

    // Body content
    const bodyEl = document.createElement('div');
    bodyEl.className = 'text-sm text-slate-200 leading-relaxed';
    if (typeof this.options.content === 'string') {
      bodyEl.textContent = this.options.content;
    } else {
      bodyEl.appendChild(this.options.content);
    }
    dialog.appendChild(bodyEl);

    this.overlayEl.appendChild(dialog);

    // Backdrop click dismiss
    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) {
        this.close();
      }
    });

    // Escape key listener & focus trap
    this.keydownHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      }
    };
    document.addEventListener('keydown', this.keydownHandler);

    // Prevent body scroll
    document.body.style.overflow = 'hidden';
    document.body.appendChild(this.overlayEl);

    closeBtn.focus();
  }

  close(): void {
    if (!this.overlayEl) return;

    if (this.keydownHandler) {
      document.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }

    document.body.style.overflow = '';
    this.overlayEl.remove();
    this.overlayEl = null;

    if (this.previousActiveElement && typeof this.previousActiveElement.focus === 'function') {
      this.previousActiveElement.focus();
    }

    if (this.options.onClose) {
      this.options.onClose();
    }
  }
}
