import { buildDuelShareUrl, generateDuelId, getDuelOutcome, getGameLabel } from './duel';
import { DuelChallenge, RunStats } from './types';

export const HORDE_UPGRADE_ICONS: Record<string, string> = {
  twin_barrel: '🔱',
  overclock: '🔥',
  orbit_blades: '🌀',
  chain_arc: '⚡',
  pierce: '💘',
  nova_pulse: '💥',
  thrusters: '💨',
  vitality: '💚',
};

export function formatHordeBuildIcons(upgrades?: string[]): string {
  if (!upgrades || upgrades.length === 0) return '';
  return upgrades.slice(-10).map((id) => HORDE_UPGRADE_ICONS[id] ?? '✦').join('');
}

export function buildChallengeFromRun(stats: RunStats, playerName: string): DuelChallenge {
  const metric =
    stats.game === 'orbit'
      ? stats.planetsReached
      : stats.game === 'horde'
      ? stats.waveReached ?? 1
      : stats.game === 'ricochet'
      ? stats.ricochetStages ?? 0
      : stats.game === 'stack'
      ? stats.stackFloors ?? 0
      : stats.game === 'merge'
      ? stats.mergeTierMax ?? 0
      : stats.game === 'slice'
      ? stats.sliceRounds ?? 0
      : stats.game === 'flip'
      ? stats.flipLevel ?? 1
      : stats.game === 'golf'
      ? stats.golfHoles ?? 0
      : stats.game === 'carrom'
      ? stats.carromRacks ?? 0
      : stats.game === 'classic_ludo'
      ? stats.classicLudoTokensHome ?? 0
      : stats.ludoMatchesWon ?? 0;

  return {
    id: generateDuelId(),
    game: stats.game,
    seed: stats.seed,
    challenger: playerName.trim() || 'Player',
    targetScore: stats.score,
    targetMetric: metric,
    ...(stats.game === 'classic_ludo' && stats.classicLudoFormat
      ? { variant: stats.classicLudoFormat }
      : {}),
  };
}

export function buildShareMessage(stats: RunStats, playerName: string): {
  text: string;
  duelUrl: string;
  whatsappHref: string;
} {
  const challenge = buildChallengeFromRun(stats, playerName);
  const duelUrl = buildDuelShareUrl(challenge);
  const gameName = getGameLabel(stats.game);
  const scoreFormatted = stats.score.toLocaleString();

  let summaryLine = '';
  if (stats.game === 'orbit') {
    const trail = stats.flightLog.slice(-12).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Planets: ${stats.planetsReached} · Max Streak: x${stats.maxStreak}\n${trail || '🌕💥'}`;
  } else if (stats.game === 'horde') {
    const build = formatHordeBuildIcons(stats.upgradesPicked);
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Wave ${stats.waveReached ?? 1} · ${stats.kills ?? 0} Defeated${build ? `\nBuild: ${build}` : ''}`;
  } else if (stats.game === 'ricochet') {
    const log = (stats.ricochetLog ?? []).slice(-10).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Stages: ${stats.ricochetStages ?? 0} · Targets: ${stats.ricochetTargets ?? 0} · Banks: ${stats.ricochetBanks ?? 0}\n${log || '🎯💥'}`;
  } else if (stats.game === 'stack') {
    const log = (stats.stackLog ?? []).slice(-12).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Floors: ${stats.stackFloors ?? 0} · Perfects: ${stats.stackPerfects ?? 0} · Best Streak: x${stats.maxStreak}\n${log || '🧱💥'}`;
  } else if (stats.game === 'merge') {
    const log = (stats.mergeLog ?? []).slice(-10).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Merges: ${stats.mergeCount ?? 0} · Max Chain: x${stats.maxStreak}\n${log || '🫐🍒🍓🍊'}`;
  } else if (stats.game === 'slice') {
    const log = (stats.sliceLog ?? []).slice(-12).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    const bestErr = stats.sliceBestErrorPct !== undefined ? ` · Tightest Cut: ±${stats.sliceBestErrorPct.toFixed(1)}%` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Cuts: ${stats.sliceRounds ?? 0} · Perfects: ${stats.slicePerfects ?? 0}${bestErr}\n${log || '🟩🟨🟥'}`;
  } else if (stats.game === 'flip') {
    const log = (stats.flipLog ?? []).slice(-12).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Stage ${stats.flipLevel ?? 1} · ${stats.flipDistance ?? 0}m · ${stats.flipFlips ?? 0} Flips\n${log || '⚡🤖💥'}`;
  } else if (stats.game === 'golf') {
    const log = (stats.golfLog ?? []).slice(-10).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Holes: ${stats.golfHoles ?? 0} · Aces: ${stats.golfAces ?? 0} · Banks: ${stats.golfBankShots ?? 0}\n${log || '⛳🟦🟩'}`;
  } else if (stats.game === 'carrom') {
    const log = (stats.carromLog ?? []).slice(-10).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Racks: ${stats.carromRacks ?? 0} · Pockets: ${stats.carromPockets ?? 0} · Queen Covers: ${stats.carromQueenCovered ?? 0}\n${log || '⚪🔴⚫'}`;
  } else if (stats.game === 'classic_ludo') {
    const log = (stats.classicLudoLog ?? []).slice(-12).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    const fmt = (stats.classicLudoFormat ?? '4p').toUpperCase();
    const maxTokens = stats.classicLudoFormat === '2v2' ? 8 : 4;
    summaryLine = `${note}Score: ${scoreFormatted} · ${fmt} · Home ${stats.classicLudoTokensHome ?? 0}/${maxTokens} · Captures: ${stats.classicLudoCaptures ?? 0} · Turns: ${stats.classicLudoTurns ?? 0}\n${log || '🎲👑⚔️'}`;
  } else {
    const log = (stats.ludoLog ?? []).slice(-10).join('');
    const note = stats.summaryNote ? `${stats.summaryNote}\n` : '';
    summaryLine = `${note}Score: ${scoreFormatted} · Boards Won: ${stats.ludoMatchesWon ?? 0} · Captures: ${stats.ludoCaptures ?? 0} · Turns: ${stats.ludoTurns ?? 0}\n${log || '🎲👑💥'}`;
  }

  let headline = '';
  if (stats.duelChallenge) {
    const outcome = getDuelOutcome(stats.score, stats.duelChallenge.targetScore);
    if (outcome === 'won') {
      headline = `I just beat ${stats.duelChallenge.challenger}'s ${stats.duelChallenge.targetScore.toLocaleString()} in ${gameName} (${scoreFormatted})! Think you can take it back?`;
    } else if (outcome === 'tied') {
      headline = `Dead tie at ${scoreFormatted} with ${stats.duelChallenge.challenger} in ${gameName}! Rematch on this seed:`;
    } else {
      headline = `${stats.duelChallenge.challenger} edged me out in ${gameName}, so I'm sending a fresh 1v1 challenge (${scoreFormatted}). Beat my score:`;
    }
  } else {
    headline = `1v1 Challenge from ${challenge.challenger} in ${gameName} (${scoreFormatted} pts)! Same seed, beat my run:`;
  }

  const text = `${headline}\n${summaryLine}\n${duelUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return { text, duelUrl, whatsappHref };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function triggerNativeShare(title: string, text: string, url?: string): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch {
      // Fall back to clipboard
    }
  }
  const copied = await copyTextToClipboard(text);
  return copied ? 'copied' : 'failed';
}
