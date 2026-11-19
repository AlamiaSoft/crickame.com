/**
 * GamePad Visual Room Lobby Component (P8-12)
 * Accessible interactive waiting room, seating grid, ready gates, and invite controls.
 */

import type { RoomSeat } from '@crickiq/shared';
import { RoomClient } from './room-client';

export function renderRoomLobby(container: HTMLElement, client: RoomClient): void {
  const room = client.getCurrentRoom();
  if (!room) {
    container.innerHTML = '<p class="text-center text-slate-400 p-8">No active room found.</p>';
    return;
  }

  container.innerHTML = '';
  container.className = 'gamepad-room-lobby flex flex-col gap-6 max-w-xl mx-auto p-4 sm:p-6 bg-[#08123B] border border-[#1A2C6B] rounded-2xl shadow-2xl text-white';

  // 1. Room Header Bar
  const header = document.createElement('div');
  header.className = 'flex items-center justify-between border-b border-white/10 pb-4';

  const titleGroup = document.createElement('div');
  const gameTitle = document.createElement('h2');
  gameTitle.className = 'text-lg font-bold text-white font-headline';
  gameTitle.textContent = room.gameName;

  const roomMeta = document.createElement('div');
  roomMeta.className = 'flex items-center gap-2 mt-1 text-xs text-slate-400';
  roomMeta.innerHTML = `<span class="px-2 py-0.5 rounded bg-[#08BCEB]/20 text-[#08BCEB] font-mono font-bold">${room.roomCode}</span> • <span>${room.settings.teamMode || 'Free-For-All'}</span>`;

  titleGroup.append(gameTitle, roomMeta);

  const copyBtn = document.createElement('button');
  copyBtn.className = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 transition-all';
  copyBtn.innerHTML = '<span class="material-symbols-outlined text-sm">content_copy</span><span>Copy Invite Link</span>';
  copyBtn.onclick = async () => {
    const ok = await client.copyInviteLink();
    copyBtn.innerHTML = ok ? '<span class="material-symbols-outlined text-sm text-green-400">check</span><span>Copied!</span>' : '<span class="material-symbols-outlined text-sm text-red-400">close</span><span>Copy Failed</span>';
    setTimeout(() => {
      copyBtn.innerHTML = '<span class="material-symbols-outlined text-sm">content_copy</span><span>Copy Invite Link</span>';
    }, 2000);
  };

  header.append(titleGroup, copyBtn);
  container.appendChild(header);

  // 2. Seating Grid
  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-2 gap-3 sm:gap-4 my-2';

  room.seats.forEach((seat: RoomSeat) => {
    const card = document.createElement('div');
    card.className = `p-3.5 rounded-xl border flex flex-col justify-between transition-all ${
      seat.playerId
        ? 'bg-[#0E1E52] border-[#223982]'
        : 'bg-white/5 border-dashed border-white/10'
    }`;

    // Top seat info
    const top = document.createElement('div');
    top.className = 'flex items-center justify-between mb-3';

    const seatLabel = document.createElement('span');
    seatLabel.className = 'text-[11px] font-mono text-slate-400 font-bold';
    seatLabel.textContent = `SEAT ${seat.seatIndex + 1}${seat.teamIndex !== undefined ? ` (T${seat.teamIndex + 1})` : ''}`;

    const badge = document.createElement('span');
    if (seat.isHost) {
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold';
      badge.textContent = 'HOST';
    } else if (seat.isBot) {
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold';
      badge.textContent = 'BOT';
    } else if (seat.isReady) {
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold';
      badge.textContent = 'READY';
    } else if (seat.playerId) {
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-300 font-bold';
      badge.textContent = 'WAITING';
    }
    top.append(seatLabel, badge);

    // Player Details or Vacant Action
    const mid = document.createElement('div');
    mid.className = 'flex items-center gap-2.5 my-1';

    if (seat.playerId) {
      const avatar = document.createElement('div');
      avatar.className = 'w-8 h-8 rounded-full bg-[#182E6E] border border-[#08BCEB]/50 flex items-center justify-center text-xs font-bold font-mono text-white';
      if (seat.isBot) {
        avatar.innerHTML = '<span class="material-symbols-outlined text-sm">smart_toy</span>';
      } else {
        avatar.textContent = seat.nickname.slice(0, 2).toUpperCase();
      }

      const name = document.createElement('span');
      name.className = 'text-xs font-bold text-white truncate max-w-[110px]';
      name.textContent = seat.nickname;
      mid.append(avatar, name);
    } else {
      const addBotBtn = document.createElement('button');
      addBotBtn.className = 'w-full py-1.5 text-center rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 font-medium transition-colors';
      addBotBtn.textContent = '+ Add AI Bot';
      addBotBtn.onclick = async () => {
        try {
          await client.manageBot(seat.seatIndex, 'add');
          renderRoomLobby(container, client);
        } catch (e: any) {
          alert(e.message);
        }
      };
      mid.appendChild(addBotBtn);
    }

    card.append(top, mid);
    grid.appendChild(card);
  });

  container.appendChild(grid);

  // 3. Action Footer
  const footer = document.createElement('div');
  footer.className = 'flex items-center justify-between border-t border-white/10 pt-4 mt-2';

  const readyToggle = document.createElement('button');
  readyToggle.className = 'px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors';
  readyToggle.textContent = 'Toggle Ready';
  readyToggle.onclick = async () => {
    await client.setReady(true);
    renderRoomLobby(container, client);
  };

  const startBtn = document.createElement('button');
  startBtn.className = 'px-6 py-2.5 rounded-xl bg-[#08BCEB] text-slate-950 font-black text-xs tracking-wider uppercase hover:brightness-110 active:scale-95 transition-all shadow-lg';
  startBtn.textContent = 'START MATCH ▶';
  startBtn.onclick = async () => {
    try {
      await client.startMatch();
    } catch (e: any) {
      alert(e.message);
    }
  };

  footer.append(readyToggle, startBtn);
  container.appendChild(footer);
}
