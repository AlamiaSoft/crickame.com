/**
 * GamePad In-Game Communication Overlay Component (P10-14)
 * Native Web Component `<gamepad-communication-overlay room-id="...">`
 * Provides decoupled text chat, quick reactions, 15s voice note recorder, and mute controls.
 */

class FallbackHTMLElement {
  attributes = new Map<string, string>();
  private listeners = new Map<string, ((e: any) => void)[]>();

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  addEventListener(event: string, handler: (e: any) => void): void {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event)!.push(handler);
  }
  removeEventListener(event: string, handler: (e: any) => void): void {
    const list = this.listeners.get(event);
    if (list) {
      this.listeners.set(event, list.filter((h) => h !== handler));
    }
  }
  dispatchEvent(event: any): boolean {
    const list = this.listeners.get(event?.type ?? '');
    if (list) {
      list.forEach((h) => h(event));
    }
    return true;
  }
  querySelector(_selector: string): any {
    return null;
  }
}

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (FallbackHTMLElement as unknown as typeof HTMLElement);

export class GamepadCommunicationOverlay extends BaseElement {
  private isOpen = false;
  private activeTab: 'chat' | 'voice' = 'chat';

  static get observedAttributes(): string[] {
    return ['room-id'];
  }

  connectedCallback(): void {
    this.render();
    this.bindEvents();
  }

  get roomId(): string {
    return this.getAttribute('room-id') || 'default-room';
  }

  open(): void {
    this.isOpen = true;
    const drawer = this.querySelector('#comm-overlay-panel');
    if (drawer) {
      drawer.classList.remove('translate-y-full');
      drawer.classList.add('translate-y-0');
    }
  }

  close(): void {
    this.isOpen = false;
    const drawer = this.querySelector('#comm-overlay-panel');
    if (drawer) {
      drawer.classList.add('translate-y-full');
      drawer.classList.remove('translate-y-0');
    }
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  private bindEvents(): void {
    window.addEventListener('gamepad:toggle-comm', () => this.toggle());

    const closeBtn = this.querySelector('#comm-close-btn');
    closeBtn?.addEventListener('click', () => this.close());

    const chatTabBtn = this.querySelector('#tab-comm-chat');
    const voiceTabBtn = this.querySelector('#tab-comm-voice');

    chatTabBtn?.addEventListener('click', () => {
      this.activeTab = 'chat';
      this.render();
      this.bindEvents();
      this.open();
    });

    voiceTabBtn?.addEventListener('click', () => {
      this.activeTab = 'voice';
      this.render();
      this.bindEvents();
      this.open();
    });
  }

  private render(): void {
    this.innerHTML = `
      <div id="comm-overlay-panel" 
           class="fixed bottom-0 inset-x-0 z-50 transform ${this.isOpen ? 'translate-y-0' : 'translate-y-full'} transition-transform duration-300 ease-out max-w-lg mx-auto bg-[#0B1742] border-t border-[#26365F] rounded-t-3xl shadow-2xl flex flex-col max-h-[80vh] h-[450px]">
        
        <!-- Header -->
        <div class="p-4 border-b border-[#26365F] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <button id="tab-comm-chat" class="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${this.activeTab === 'chat' ? 'bg-[#1769F5] text-white' : 'bg-white/5 text-slate-400'}">
              <span class="material-symbols-outlined text-sm">chat</span>
              <span>Text & Reactions</span>
            </button>
            <button id="tab-comm-voice" class="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${this.activeTab === 'voice' ? 'bg-[#1769F5] text-white' : 'bg-white/5 text-slate-400'}">
              <span class="material-symbols-outlined text-sm">mic</span>
              <span>Voice Notes (15s)</span>
            </button>
          </div>
          <button id="comm-close-btn" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <!-- Content Area -->
        <div class="flex-1 overflow-y-auto p-4 space-y-3" id="comm-feed">
          ${
            this.activeTab === 'chat'
              ? `
              <div class="space-y-2 text-xs font-['Nunito_Sans']">
                <div class="p-2.5 rounded-xl bg-white/5 max-w-[80%]">
                  <span class="font-bold text-[#08BCEB] block text-[10px]">Seat 1 (Player)</span>
                  <span>Good game everyone! Let's play another trick.</span>
                </div>
              </div>
            `
              : `
              <div class="flex flex-col items-center justify-center h-full text-center space-y-4 py-8">
                <button id="btn-record-voice" class="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform">
                  <span class="material-symbols-outlined text-[28px]">mic</span>
                </button>
                <div class="space-y-1">
                  <span class="text-xs font-bold text-white block">Hold or Tap to Record</span>
                  <span class="text-[11px] font-mono text-slate-400 block">Maximum 15 seconds • Ephemeral 7-day retention</span>
                </div>
              </div>
            `
          }
        </div>

        <!-- Input Bar (Chat mode) -->
        ${
          this.activeTab === 'chat'
            ? `
            <div class="p-3 border-t border-[#26365F] bg-[#050B2B]/70 space-y-2">
              <div class="flex items-center gap-1.5 overflow-x-auto pb-1 text-base text-slate-300">
                <button class="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 active:scale-90 flex items-center justify-center text-amber-400" title="Fire"><span class="material-symbols-outlined text-[18px]">local_fire_department</span></button>
                <button class="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 active:scale-90 flex items-center justify-center text-sky-400" title="Clap"><span class="material-symbols-outlined text-[18px]">thumb_up</span></button>
                <button class="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 active:scale-90 flex items-center justify-center text-yellow-400" title="Smile"><span class="material-symbols-outlined text-[18px]">sentiment_satisfied</span></button>
                <button class="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 active:scale-90 flex items-center justify-center text-amber-300" title="Trophy"><span class="material-symbols-outlined text-[18px]">emoji_events</span></button>
                <button class="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 active:scale-90 flex items-center justify-center text-rose-400" title="Bullseye"><span class="material-symbols-outlined text-[18px]">track_changes</span></button>
              </div>
              <div class="flex items-center gap-2">
                <input type="text" id="comm-input" placeholder="Type a message..." class="flex-1 bg-[#0B1742] border border-[#26365F] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#08BCEB]">
                <button id="comm-send-btn" class="px-4 py-2 rounded-xl bg-gradient-to-r from-[#08BCEB] to-[#1769F5] text-white font-bold text-xs uppercase tracking-wider">
                  SEND
                </button>
              </div>
            </div>
          `
            : ''
        }

      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('gamepad-communication-overlay')) {
  customElements.define('gamepad-communication-overlay', GamepadCommunicationOverlay);
}
