import { getObjective, type KidsActivityType } from './learningObjectives';
import {
  recordGameCompletion,
  getTrophyCatalog,
  loadKidsAwards
} from './collectibles';
import { DailyFlipKidsEngine } from './daily-flip-kids';
import { CircuitRunKidsEngine } from './circuit-run-kids';
import { rhymePairs } from './rhymes-data';
import {
  kidsSound,
  kidsMusic,
  haptics,
  particles,
  MascotController
} from '@crickiq/game-engine';

const mascotController = new MascotController('leo');

type Activity = KidsActivityType;
type Pair = { id: string; left: string; right: string; leftLabel?: string; rightLabel?: string; leftKind?: 'art' | 'letter'; rightKind?: 'art' | 'letter'; category?: string };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const welcome = $('welcome-screen');
const game = $('game-screen');
const celebration = $('celebration');
const matchBoard = $('match-board');
const flipBoard = $('flip-board');
const circuitBoard = $('circuit-board');
const circuitUndoBtn = $('circuit-undo-btn');
const leftColumn = $('left-column');
const rightColumn = $('right-column');
const feedback = $('game-feedback');
const progress = $('match-progress');
const stars = $('star-progress');
const levelLabel = $('level-label');
const activityTitle = $('activity-title');
const activityPrompt = $('activity-prompt');
const balloonLayer = $('balloon-layer');
const confettiLayer = $('confetti-layer');
const trophyModal = $('trophy-modal');
const trophyGrid = $('trophy-grid');
const newAwardContainer = $('new-award-container');
const objectivePill = $('learning-objective-pill');

// Mascot Companion Elements
const mascotBuddyPill = $('mascot-buddy-pill');
const mascotAvatar = $('mascot-avatar');
const mascotName = $('mascot-name');
const mascotCheerText = $('mascot-cheer-text');
const mascotAutonomyToggle = $('mascot-autonomy-toggle');

const picturePairs: Pair[] = [
  {id:'cat',left:'🐱',right:'🐾',leftLabel:'CAT',rightLabel:'PAWS',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'sun',left:'☀️',right:'🌞',leftLabel:'SUN',rightLabel:'SUN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'apple',left:'🍎',right:'🍏',leftLabel:'APPLE',rightLabel:'APPLE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'car',left:'🚗',right:'🛞',leftLabel:'CAR',rightLabel:'WHEEL',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'flower',left:'🌸',right:'🐝',leftLabel:'FLOWER',rightLabel:'BEE',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'star',left:'⭐',right:'🌙',leftLabel:'STAR',rightLabel:'MOON',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'tree',left:'🌳',right:'🍃',leftLabel:'TREE',rightLabel:'LEAF',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'fish',left:'🐟',right:'🌊',leftLabel:'FISH',rightLabel:'WATER',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'bird',left:'🐦',right:'🪺',leftLabel:'BIRD',rightLabel:'NEST',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'dog',left:'🐶',right:'🦴',leftLabel:'DOG',rightLabel:'BONE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'frog',left:'🐸',right:'🪷',leftLabel:'FROG',rightLabel:'LILYPAD',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'rabbit',left:'🐰',right:'🥕',leftLabel:'RABBIT',rightLabel:'CARROT',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'chicken',left:'🐔',right:'🥚',leftLabel:'CHICKEN',rightLabel:'EGG',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'cow',left:'🐮',right:'🥛',leftLabel:'COW',rightLabel:'MILK',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'bear',left:'🐻',right:'🍯',leftLabel:'BEAR',rightLabel:'HONEY',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'mouse',left:'🐭',right:'🧀',leftLabel:'MOUSE',rightLabel:'CHEESE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'monkey',left:'🐵',right:'🍌',leftLabel:'MONKEY',rightLabel:'BANANA',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'penguin',left:'🐧',right:'❄️',leftLabel:'PENGUIN',rightLabel:'ICE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'train',left:'🚂',right:'🛤️',leftLabel:'TRAIN',rightLabel:'TRACK',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'plane',left:'✈️',right:'☁️',leftLabel:'PLANE',rightLabel:'CLOUD',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'boat',left:'⛵',right:'⚓',leftLabel:'BOAT',rightLabel:'ANCHOR',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'rocket',left:'🚀',right:'🪐',leftLabel:'ROCKET',rightLabel:'PLANET',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'bicycle',left:'🚲',right:'🪖',leftLabel:'BIKE',rightLabel:'HELMET',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'bread',left:'🍞',right:'🧈',leftLabel:'BREAD',rightLabel:'BUTTER',leftKind:'art',rightKind:'art',category:'food'},
  {id:'tea',left:'🫖',right:'🍵',leftLabel:'TEAPOT',rightLabel:'TEA',leftKind:'art',rightKind:'art',category:'food'},
  {id:'pot',left:'🍲',right:'🥄',leftLabel:'SOUP',rightLabel:'SPOON',leftKind:'art',rightKind:'art',category:'food'},
  {id:'cake',left:'🎂',right:'🕯️',leftLabel:'CAKE',rightLabel:'CANDLE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'cookie',left:'🍪',right:'🥛',leftLabel:'COOKIE',rightLabel:'MILK',leftKind:'art',rightKind:'art',category:'food'},
  {id:'pizza',left:'🍕',right:'🧀',leftLabel:'PIZZA',rightLabel:'CHEESE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'paint',left:'🎨',right:'🖌️',leftLabel:'PALETTE',rightLabel:'BRUSH',leftKind:'art',rightKind:'art',category:'art'},
  {id:'paper',left:'📄',right:'✏️',leftLabel:'PAPER',rightLabel:'PENCIL',leftKind:'art',rightKind:'art',category:'art'},
  {id:'music',left:'🎵',right:'🎧',leftLabel:'MUSIC',rightLabel:'HEADPHONES',leftKind:'art',rightKind:'art',category:'art'},
  {id:'camera',left:'📷',right:'🖼️',leftLabel:'CAMERA',rightLabel:'PHOTO',leftKind:'art',rightKind:'art',category:'art'},
  {id:'book',left:'📖',right:'🔖',leftLabel:'BOOK',rightLabel:'BOOKMARK',leftKind:'art',rightKind:'art',category:'art'},
  {id:'rain',left:'🌧️',right:'☂️',leftLabel:'RAIN',rightLabel:'UMBRELLA',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'night',left:'🌌',right:'🛌',leftLabel:'NIGHT',rightLabel:'BED',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'fire',left:'🔥',right:'🪵',leftLabel:'FIRE',rightLabel:'LOG',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'rainbow',left:'🌈',right:'🌦️',leftLabel:'RAINBOW',rightLabel:'SUNNY RAIN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'plant',left:'🪴',right:'🚿',leftLabel:'PLANT',rightLabel:'WATER CAN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'clock',left:'⏰',right:'🔔',leftLabel:'CLOCK',rightLabel:'ALARM',leftKind:'art',rightKind:'art',category:'home'},
  {id:'key',left:'🗝️',right:'🚪',leftLabel:'KEY',rightLabel:'DOOR',leftKind:'art',rightKind:'art',category:'home'},
  {id:'lamp',left:'💡',right:'🔌',leftLabel:'BULB',rightLabel:'PLUG',leftKind:'art',rightKind:'art',category:'home'},
  {id:'tooth',left:'🪥',right:'🫧',leftLabel:'TOOTHBRUSH',rightLabel:'BUBBLES',leftKind:'art',rightKind:'art',category:'home'},
  {id:'bath',left:'🛁',right:'🧼',leftLabel:'BATHTUB',rightLabel:'SOAP',leftKind:'art',rightKind:'art',category:'home'},
  {id:'shirt',left:'👕',right:'👖',leftLabel:'SHIRT',rightLabel:'PANTS',leftKind:'art',rightKind:'art',category:'home'},
  {id:'mail',left:'✉️',right:'📮',leftLabel:'LETTER',rightLabel:'MAILBOX',leftKind:'art',rightKind:'art',category:'home'},
  {id:'gift',left:'🎁',right:'🎀',leftLabel:'GIFT',rightLabel:'BOW',leftKind:'art',rightKind:'art',category:'home'},
  {id:'glasses',left:'👓',right:'👀',leftLabel:'GLASSES',rightLabel:'EYES',leftKind:'art',rightKind:'art',category:'home'},
  {id:'shoe',left:'👟',right:'🧦',leftLabel:'SHOE',rightLabel:'SOCK',leftKind:'art',rightKind:'art',category:'home'}
];
const letterPairs: Pair[] = [
  {id:'A',left:'A',right:'a',leftLabel:'A · APPLE',rightLabel:'a',leftKind:'letter',rightKind:'letter'},
  {id:'B',left:'B',right:'b',leftLabel:'B · BALL',rightLabel:'b',leftKind:'letter',rightKind:'letter'},
  {id:'C',left:'C',right:'c',leftLabel:'C · CAT',rightLabel:'c',leftKind:'letter',rightKind:'letter'},
  {id:'D',left:'D',right:'d',leftLabel:'D · DOG',rightLabel:'d',leftKind:'letter',rightKind:'letter'},
  {id:'E',left:'E',right:'e',leftLabel:'E · EGG',rightLabel:'e',leftKind:'letter',rightKind:'letter'},
  {id:'F',left:'F',right:'f',leftLabel:'F · FISH',rightLabel:'f',leftKind:'letter',rightKind:'letter'},
  {id:'G',left:'G',right:'g',leftLabel:'G · GIFT',rightLabel:'g',leftKind:'letter',rightKind:'letter'},
  {id:'H',left:'H',right:'h',leftLabel:'H · HAT',rightLabel:'h',leftKind:'letter',rightKind:'letter'},
  {id:'I',left:'I',right:'i',leftLabel:'I · ICE',rightLabel:'i',leftKind:'letter',rightKind:'letter'},
  {id:'J',left:'J',right:'j',leftLabel:'J · JAM',rightLabel:'j',leftKind:'letter',rightKind:'letter'},
  {id:'K',left:'K',right:'k',leftLabel:'K · KITE',rightLabel:'k',leftKind:'letter',rightKind:'letter'},
  {id:'L',left:'L',right:'l',leftLabel:'L · LION',rightLabel:'l',leftKind:'letter',rightKind:'letter'},
  {id:'M',left:'M',right:'m',leftLabel:'M · MOON',rightLabel:'m',leftKind:'letter',rightKind:'letter'},
  {id:'N',left:'N',right:'n',leftLabel:'N · NEST',rightLabel:'n',leftKind:'letter',rightKind:'letter'},
  {id:'O',left:'O',right:'o',leftLabel:'O · OWL',rightLabel:'o',leftKind:'letter',rightKind:'letter'},
  {id:'P',left:'P',right:'p',leftLabel:'P · PANDA',rightLabel:'p',leftKind:'letter',rightKind:'letter'},
  {id:'Q',left:'Q',right:'q',leftLabel:'Q · QUEEN',rightLabel:'q',leftKind:'letter',rightKind:'letter'},
  {id:'R',left:'R',right:'r',leftLabel:'R · ROCKET',rightLabel:'r',leftKind:'letter',rightKind:'letter'},
  {id:'S',left:'S',right:'s',leftLabel:'S · STAR',rightLabel:'s',leftKind:'letter',rightKind:'letter'},
  {id:'T',left:'T',right:'t',leftLabel:'T · TREE',rightLabel:'t',leftKind:'letter',rightKind:'letter'},
  {id:'U',left:'U',right:'u',leftLabel:'U · UMBRELLA',rightLabel:'u',leftKind:'letter',rightKind:'letter'},
  {id:'V',left:'V',right:'v',leftLabel:'V · VIOLIN',rightLabel:'v',leftKind:'letter',rightKind:'letter'},
  {id:'W',left:'W',right:'w',leftLabel:'W · WATER',rightLabel:'w',leftKind:'letter',rightKind:'letter'},
  {id:'X',left:'X',right:'x',leftLabel:'X · X-RAY',rightLabel:'x',leftKind:'letter',rightKind:'letter'},
  {id:'Y',left:'Y',right:'y',leftLabel:'Y · YAK',rightLabel:'y',leftKind:'letter',rightKind:'letter'},
  {id:'Z',left:'Z',right:'z',leftLabel:'Z · ZEBRA',rightLabel:'z',leftKind:'letter',rightKind:'letter'}
];
const numberPairs: Pair[] = [
  {id:'1',left:'1',right:'🍓',leftKind:'letter',rightKind:'art',rightLabel:'ONE'},
  {id:'2',left:'2',right:'🐥 🐥',leftKind:'letter',rightKind:'art',rightLabel:'TWO'},
  {id:'3',left:'3',right:'⭐ ⭐ ⭐',leftKind:'letter',rightKind:'art',rightLabel:'THREE'},
  {id:'4',left:'4',right:'🦋 🦋 🦋 🦋',leftKind:'letter',rightKind:'art',rightLabel:'FOUR'},
  {id:'5',left:'5',right:'🍎 🍎 🍎 🍎 🍎',leftKind:'letter',rightKind:'art',rightLabel:'FIVE'},
  {id:'6',left:'6',right:'🐞 🐞 🐞 🐞 🐞 🐞',leftKind:'letter',rightKind:'art',rightLabel:'SIX'},
  {id:'7',left:'7',right:'🌸 🌸 🌸 🌸 🌸 🌸 🌸',leftKind:'letter',rightKind:'art',rightLabel:'SEVEN'},
  {id:'8',left:'8',right:'🎈 🎈 🎈 🎈 🎈 🎈 🎈 🎈',leftKind:'letter',rightKind:'art',rightLabel:'EIGHT'},
  {id:'9',left:'9',right:'🚗 🚗 🚗 🚗 🚗 🚗 🚗 🚗 🚗',leftKind:'letter',rightKind:'art',rightLabel:'NINE'},
  {id:'10',left:'10',right:'🍪 🍪 🍪 🍪 🍪 🍪 🍪 🍪 🍪 🍪',leftKind:'letter',rightKind:'art',rightLabel:'TEN'}
];



let age = 3;
let activity: Activity = 'pictures';
let selected: {side:'left'|'right';id:string;button:HTMLButtonElement}|null = null;
let matched = new Set<string>();
let round = 0;
let currentRoundMistakes = 0;
const RECENT_KEY = 'gamepad_learn_recent_pairs_v2';
const RECENT_LIMIT = 24;
let soundContext: AudioContext | null = null;

// Game Engines
let dailyFlipEngine: DailyFlipKidsEngine | null = null;
let circuitRunEngine: CircuitRunKidsEngine | null = null;
let currentCircuitUpdater: (() => void) | null = null;
let mascotHelperEnabled = true;

function shuffle<T>(items:T[]):T[]{const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const current=copy[i]!;copy[i]=copy[j]!;copy[j]=current;}return copy;}

function getPairs():Pair[]{
 const source=activity==='pictures'?picturePairs:activity==='letters'?letterPairs:activity==='rhymes'?rhymePairs:numberPairs;
 const count=age<=4?4:6;
 const recentLimit = activity === 'rhymes' ? 120 : RECENT_LIMIT;
 const recent=JSON.parse(localStorage.getItem(RECENT_KEY)||'{}') as Record<string,string[]>;
 const history=recent[activity]||[];
 const fresh=source.filter(pair=>!history.includes(pair.id));
 const candidates=fresh.length>=count?fresh:source;
 let chosen:Pair[];
 if(activity==='pictures'){
  const byCategory=new Map<string,Pair[]>();
  for(const pair of shuffle(candidates)){const key=pair.category||'other';const group=byCategory.get(key)||[];group.push(pair);byCategory.set(key,group);}
  chosen=[];const groups=shuffle([...byCategory.values()]);
  while(chosen.length<count&&groups.some(group=>group.length)){for(const group of groups){const next=group.shift();if(next&&chosen.length<count)chosen.push(next);}}
  if(chosen.length<count){for(const pair of candidates){if(chosen.length>=count)break;if(!chosen.some(existing=>existing.id===pair.id))chosen.push(pair);}}
 }else{chosen=shuffle(candidates).slice(0,count);}
 recent[activity]=[...chosen.map(pair=>pair.id),...history.filter(id=>!chosen.some(pair=>pair.id===id))].slice(0,recentLimit);
 localStorage.setItem(RECENT_KEY,JSON.stringify(recent));return chosen;
}

function makeCard(pair:Pair,side:'left'|'right'):HTMLButtonElement{
  const card=document.createElement('button');card.type='button';card.className='match-card';card.dataset.id=pair.id;card.dataset.side=side;
  const rawValue=pair[side];const kind=side==='left'?pair.leftKind:pair.rightKind;let label=side==='left'?pair.leftLabel:pair.rightLabel;

  let artContent = rawValue;
  let wordContent = label;

  // Standardize card layout: split into icon on top and word below, horizontally centered
  const parts = rawValue.trim().split(/\s+(.+)/);
  if (parts.length >= 2 && parts[1]) {
    artContent = parts[0]!;
    wordContent = parts[1];
  }

  const art=document.createElement('span');art.className=kind==='letter'?'card-letter':'card-art';art.textContent=artContent;card.append(art);
  if(wordContent){const word=document.createElement('span');word.className='card-word';word.textContent=wordContent;card.append(word);}
  const ariaText = wordContent && !artContent.includes(wordContent) ? `${artContent} ${wordContent}` : rawValue;
  card.setAttribute('aria-label',ariaText);
  card.addEventListener('click',()=>choose(card));
  return card;
}

function initMascotCompanionUI(): void {
  if (typeof localStorage !== 'undefined') {
    mascotHelperEnabled = localStorage.getItem('gpad_kids_mascot_helper') !== 'off';
  }
  updateMascotAutonomyBtn();

  if (mascotAvatar) {
    mascotController.attach(mascotAvatar);
  }

  try {
    const catalog = getTrophyCatalog();
    const unlocked = catalog.find((c) => c.unlocked);
    if (unlocked) {
      const uId = unlocked.id.toLowerCase();
      if (uId.includes('pip')) mascotController.setMascot('pip');
      else if (uId.includes('sparky') || uId.includes('robot')) mascotController.setMascot('sparky');
      else if (uId.includes('ollie') || uId.includes('owl')) mascotController.setMascot('ollie');
      else if (uId.includes('unicorn') || uId.includes('sparkle')) mascotController.setMascot('unicorn_sparkle');
      else mascotController.setMascot('leo');

      if (mascotAvatar) {
        const iconVal = unlocked.icon || mascotController.getMascot().emoji || '🦁';
        if (iconVal.length > 2 && !iconVal.match(/\p{Emoji}/u)) {
          mascotAvatar.innerHTML = `<span class="material-symbols-outlined text-2xl">${iconVal}</span>`;
        } else {
          mascotAvatar.textContent = iconVal;
        }
      }
      if (mascotName) mascotName.textContent = unlocked.title || mascotController.getMascot().name;
      if (mascotCheerText) mascotCheerText.textContent = `Cheering for you! Have fun!`;
    }
  } catch {}

  mascotAutonomyToggle?.addEventListener('click', () => {
    mascotHelperEnabled = !mascotHelperEnabled;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('gpad_kids_mascot_helper', mascotHelperEnabled ? 'on' : 'off');
    }
    updateMascotAutonomyBtn();
    if (mascotHelperEnabled) {
      kidsSound.playPop();
      haptics.step();
      mascotController.hop("I'm here to help!");
    } else {
      kidsSound.playPop();
      haptics.step();
      mascotController.wave("You've got this!");
    }
  });

  mascotBuddyPill?.addEventListener('click', () => {
    mascotController.wave();
    haptics.step();
    if (mascotHelperEnabled) {
      if (activity === 'circuit' && circuitRunEngine) {
        const hint = circuitRunEngine.getHint();
        if (hint !== null) {
          feedback.textContent = `Mascot hint: Try stepping towards cell #${hint + 1}!`;
          return;
        }
      }
      feedback.textContent = `Mascot cheers: You are doing amazing!`;
    } else {
      feedback.textContent = `Mascot smiles: You can do it all by yourself!`;
    }
  });
}

function updateMascotAutonomyBtn(): void {
  if (!mascotAutonomyToggle) return;
  if (mascotHelperEnabled) {
    mascotAutonomyToggle.textContent = 'Mascot Helper: ON';
    mascotAutonomyToggle.className = 'mascot-autonomy-btn active';
  } else {
    mascotAutonomyToggle.textContent = 'I Can Do It Myself! 🌟';
    mascotAutonomyToggle.className = 'mascot-autonomy-btn';
  }
}

function renderDailyFlipKids(): void {
  if (!flipBoard) return;
  matchBoard?.classList.add('hidden');
  circuitBoard?.classList.add('hidden');
  circuitUndoBtn?.classList.add('hidden');
  flipBoard.classList.remove('hidden');

  dailyFlipEngine = new DailyFlipKidsEngine(age);
  const total = dailyFlipEngine.totalPairs;
  progress.textContent = `0 of ${total} matched`;
  stars.textContent = Array.from({ length: total }, () => '☆').join(' ');
  feedback.textContent = 'Tap any card to flip it over and find its matching friend!';

  flipBoard.className = `flip-grid ${total <= 4 ? 'flip-grid-2x3' : total <= 6 ? 'flip-grid-3x4' : 'flip-grid-4x4'}`;
  flipBoard.replaceChildren();

  const updateFlipBoard = () => {
    if (!dailyFlipEngine) return;
    const cards = dailyFlipEngine.cards;
    progress.textContent = `${dailyFlipEngine.matchedPairsCount} of ${dailyFlipEngine.totalPairs} matched`;
    stars.textContent = Array.from({ length: dailyFlipEngine.totalPairs }, (_, i) =>
      i < dailyFlipEngine!.matchedPairsCount ? '⭐' : '☆'
    ).join(' ');

    cards.forEach((card, idx) => {
      let cardEl = flipBoard.children[idx] as HTMLElement | undefined;
      if (!cardEl) {
        cardEl = document.createElement('button');
        cardEl.className = 'kids-flip-card';
        cardEl.innerHTML = `
          <div class="kids-flip-inner">
            <div class="kids-flip-front">
              <span class="material-symbols-outlined text-3xl">star</span>
            </div>
            <div class="kids-flip-back">
              <span class="text-3xl sm:text-4xl">${card.emoji}</span>
              <span class="text-[10px] font-bold mt-1 tracking-wider uppercase text-[#1B1150]/70">${card.label}</span>
            </div>
          </div>
        `;
        cardEl.addEventListener('click', () => {
          dailyFlipEngine?.flipCard(idx, updateFlipBoard, () => {
            showCelebration();
          });
        });
        flipBoard.append(cardEl);
      }

      if (card.isFlipped || card.isMatched) {
        cardEl.classList.add('flipped');
      } else {
        cardEl.classList.remove('flipped');
      }
      if (card.isMatched) {
        cardEl.classList.add('matched');
      }
    });
  };

  updateFlipBoard();
}

function renderCircuitRunKids(): void {
  if (!circuitBoard) return;
  matchBoard?.classList.add('hidden');
  flipBoard?.classList.add('hidden');
  circuitBoard.classList.remove('hidden');
  circuitUndoBtn?.classList.remove('hidden');

  circuitRunEngine = new CircuitRunKidsEngine(age);
  const total = circuitRunEngine.totalCheckpoints;
  progress.textContent = `Follow checkpoints 1 to ${total}`;
  stars.textContent = Array.from({ length: total }, () => '☆').join(' ');
  feedback.textContent = 'Step through checkpoints in order: 1 ➔ 2 ➔ 3! Undos anytime.';

  circuitBoard.style.gridTemplateColumns = `repeat(${circuitRunEngine.cols}, 1fr)`;
  circuitBoard.replaceChildren();

  const updateCircuitBoard = () => {
    if (!circuitRunEngine) return;
    const completedCheckpoints = Math.min(total, circuitRunEngine.nextCheckpoint - 1);
    progress.textContent = `Reached Checkpoint ${completedCheckpoints} of ${total}`;
    stars.textContent = Array.from({ length: total }, (_, i) =>
      i < completedCheckpoints ? '⭐' : '☆'
    ).join(' ');

    circuitRunEngine.cells.forEach((cell, idx) => {
      let cellEl = circuitBoard.children[idx] as HTMLElement | undefined;
      if (!cellEl) {
        cellEl = document.createElement('div');
        cellEl.className = 'circuit-cell';
        cellEl.addEventListener('click', () => {
          document.querySelectorAll('.hint-pulse').forEach((el) => el.classList.remove('hint-pulse'));
          const res = circuitRunEngine?.stepTo(idx, updateCircuitBoard, () => {
            showCelebration();
          });
          if (res && !res.success && res.message && mascotHelperEnabled) {
            if (mascotAvatar) {
              mascotAvatar.classList.remove('mascot-avatar-wiggle');
              void mascotAvatar.offsetWidth;
              mascotAvatar.classList.add('mascot-avatar-wiggle');
            }
            if (mascotCheerText) mascotCheerText.textContent = res.message;
            feedback.textContent = `${circuitRunEngine?.activeMascot.name || 'Buddy'}: ${res.message}`;

            if (res.suggestedCell !== undefined && circuitBoard) {
              const targetEl = circuitBoard.children[res.suggestedCell] as HTMLElement | undefined;
              if (targetEl) {
                targetEl.classList.add('hint-pulse');
                setTimeout(() => targetEl.classList.remove('hint-pulse'), 2400);
              }
            }
          } else if (res && res.success && res.reason === 'rewound') {
            if (mascotCheerText) mascotCheerText.textContent = res.message || 'Backing up!';
            feedback.textContent = res.message || 'Backing up!';
          }
        });
        circuitBoard.append(cellEl);
      }

      let content = '';
      if (cell.checkpointNumber > 0) {
        content = cell.checkpointLabel || `${cell.checkpointNumber} ⭐`;
        cellEl.classList.add('checkpoint');
      } else if (cell.isCurrent) {
        content = '🐥';
      }
      cellEl.textContent = content;

      if (cell.isVisited) {
        cellEl.classList.add('visited');
      } else {
        cellEl.classList.remove('visited');
      }

      if (cell.isCurrent) {
        cellEl.classList.add('current');
      } else {
        cellEl.classList.remove('current');
      }
    });
  };

  currentCircuitUpdater = updateCircuitBoard;
  updateCircuitBoard();
}

function startRound(){
  round++;
  currentRoundMistakes = 0;
  selected=null;
  matched=new Set();

  if (activity === 'flip') {
    renderDailyFlipKids();
    updateObjectiveDisplay();
    updateTrophyBadges();
    return;
  }

  if (activity === 'circuit') {
    renderCircuitRunKids();
    updateObjectiveDisplay();
    updateTrophyBadges();
    return;
  }

  // Classic Matching (Pictures / Letters / Numbers)
  flipBoard?.classList.add('hidden');
  circuitBoard?.classList.add('hidden');
  circuitUndoBtn?.classList.add('hidden');
  matchBoard?.classList.remove('hidden');

  leftColumn.replaceChildren();
  rightColumn.replaceChildren();
  const pairs=getPairs();
  shuffle(pairs).forEach(pair=>leftColumn.append(makeCard(pair,'left')));
  shuffle(pairs).forEach(pair=>rightColumn.append(makeCard(pair,'right')));
  progress.textContent='0 of '+pairs.length+' matched';
  stars.textContent=Array.from({length:pairs.length},()=> '☆').join(' ');
  feedback.textContent='Tap one card, then find its matching friend!';
  updateObjectiveDisplay();
  updateTrophyBadges();
}

function choose(card:HTMLButtonElement){
  const id=card.dataset.id!;
  const side=card.dataset.side as 'left'|'right';
  if(matched.has(id)||card===selected?.button)return;
  if(!selected){
    selected={side,id,button:card};
    card.classList.add('selected');
    kidsSound.playPop();
    haptics.step();
    feedback.textContent='Great choice! Now find its matching friend.';
    return;
  }
  if(selected.side===side){
    selected.button.classList.remove('selected');
    selected={side,id,button:card};
    card.classList.add('selected');
    kidsSound.playPop();
    haptics.step();
    feedback.textContent='Now find the matching card in the other column!';
    return;
  }
  if(selected.id===id){
    const first=selected.button;
    first.classList.remove('selected');
    first.classList.add('matched', 'juice-pop');
    card.classList.add('matched', 'juice-pop');
    first.disabled=true;
    card.disabled=true;
    matched.add(id);
    selected=null;

    kidsSound.playMatch();
    haptics.match();
    mascotController.hop();

    const rect1 = first.getBoundingClientRect();
    const rect2 = card.getBoundingClientRect();
    particles.createStars(rect1.left + rect1.width / 2, rect1.top + rect1.height / 2, 6);
    particles.createStars(rect2.left + rect2.width / 2, rect2.top + rect2.height / 2, 6);

    const total=age<=4?4:6;
    progress.textContent=matched.size+' of '+total+' matched';
    stars.textContent=Array.from({length:total},(_,i)=>i<matched.size?'⭐':'☆').join(' ');
    feedback.textContent=(['Hooray! A perfect match!','You found it! Well done!','Super matching!'] as const)[matched.size%3]!;
    if(matched.size===total){window.setTimeout(showCelebration,550);}
    return;
  }
  currentRoundMistakes++;
  const first=selected.button;
  first.classList.remove('selected');
  first.classList.add('wrong', 'juice-wobble');
  card.classList.add('wrong', 'juice-wobble');
  selected=null;

  kidsSound.playMismatch();
  haptics.error();

  if (mascotHelperEnabled) {
    const cheers = [
      'Almost! Look closely at the pictures! 🐾',
      'Take your time! You can find the right match! ⭐',
      'Good try! Let us find the matching friend together! 🐥'
    ];
    const cheer = cheers[currentRoundMistakes % cheers.length]!;
    mascotController.think();
    if (mascotCheerText) mascotCheerText.textContent = cheer;
    feedback.textContent = cheer;
  } else {
    feedback.textContent='Almost! Have another look. You can do it!';
  }
  window.setTimeout(()=>{
    first.classList.remove('wrong', 'juice-wobble');
    card.classList.remove('wrong', 'juice-wobble');
  }, 420);
}

function playTone(correct:boolean, freq?:number){
  try{
    const AudioCtor=window.AudioContext;
    if(!AudioCtor)return;
    soundContext??=new AudioCtor();
    if(soundContext.state==='suspended')void soundContext.resume();
    const oscillator=soundContext.createOscillator();
    const gain=soundContext.createGain();
    oscillator.connect(gain);
    gain.connect(soundContext.destination);
    oscillator.type='sine';
    oscillator.frequency.value=freq ?? (correct?660:240);
    gain.gain.setValueAtTime(.0001,soundContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.12,soundContext.currentTime+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,soundContext.currentTime+.18);
    oscillator.start();
    oscillator.stop(soundContext.currentTime+.19);
  }catch{/* Sound is an optional enhancement. */}
}

function launchCelebration(){
  kidsSound.playVictory();
  haptics.victory();
  particles.createConfetti();
  mascotController.victory();

  balloonLayer.replaceChildren();
  confettiLayer.replaceChildren();
  const colors=['#ff6fae','#ffd45c','#79d9ff','#a98bff','#8de6c2','#ff9a70'];
  for(let i=0;i<14;i++){
    const balloon=document.createElement('i');balloon.className='balloon';
    balloon.style.setProperty('--left',Math.random()*100+'%');
    balloon.style.setProperty('--balloon-color',colors[i%colors.length]!);
    balloon.style.setProperty('--duration',5+Math.random()*4+'s');
    balloon.style.setProperty('--delay',Math.random()*1.8+'s');
    balloon.style.setProperty('--drift',(Math.random()*100-50)+'px');
    balloonLayer.append(balloon);
  }
  for(let i=0;i<70;i++){
    const bit=document.createElement('i');bit.className='confetti';
    bit.style.setProperty('--left',Math.random()*100+'%');
    bit.style.setProperty('--confetti-color',colors[i%colors.length]!);
    bit.style.setProperty('--duration',3+Math.random()*3+'s');
    bit.style.setProperty('--delay',Math.random()*1.5+'s');
    bit.style.setProperty('--rotation',Math.random()*360+'deg');
    confettiLayer.append(bit);
  }
}

function updateObjectiveDisplay(){
  if(!objectivePill) return;
  const obj = getObjective(activity, age);
  objectivePill.textContent = `${obj.tag}: ${obj.description}`;
}

function updateTrophyBadges(){
  const state = loadKidsAwards();
  const unlocked = state.unlockedIds.length;
  const welcomeCount = $('welcome-trophy-count');
  const gameCount = $('game-trophy-count');
  if(welcomeCount) welcomeCount.textContent = `${unlocked}/9`;
  if(gameCount) gameCount.textContent = `${unlocked}/9`;

  const shelfBadge = $('shelf-unlocked-badge');
  if(shelfBadge) shelfBadge.textContent = `${unlocked} of 9 Friends Unlocked`;
}

function openTrophyModal(){
  if(!trophyModal || !trophyGrid) return;
  const catalog = getTrophyCatalog();
  trophyGrid.replaceChildren();

  const state = loadKidsAwards();
  const unlockedCountEl = $('trophy-unlocked-count');
  const totalStarsEl = $('trophy-total-stars');
  if(unlockedCountEl) unlockedCountEl.textContent = String(state.unlockedIds.length);
  if(totalStarsEl) totalStarsEl.textContent = String(state.totalStars);

  catalog.forEach(item => {
    const card = document.createElement('div');
    card.className = `trophy-card ${item.unlocked ? 'unlocked' : 'locked'}`;
    card.innerHTML = `
      <div class="trophy-card-emoji">${item.unlocked ? (item.icon || '🏆') : '🔒'}</div>
      <div class="trophy-card-title">${item.title}</div>
      <div class="trophy-card-name">${item.name}</div>
      <div class="trophy-card-desc">${item.unlocked ? item.description : item.howToUnlock}</div>
      ${!item.unlocked ? `<div class="trophy-card-hint"><span class="material-symbols-outlined text-xs align-middle mr-1">lock</span> Keep playing to unlock!</div>` : ''}
    `;
    if(item.unlocked) {
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => {
        kidsSound.playTwinkle();
        haptics.checkpoint();
        const rect = card.getBoundingClientRect();
        particles.createStars(rect.left + rect.width / 2, rect.top + rect.height / 2, 8);
        card.classList.remove('juice-pop');
        void card.offsetWidth;
        card.classList.add('juice-pop');
        window.setTimeout(() => { card.classList.remove('juice-pop'); }, 260);
      });
    }
    trophyGrid.append(card);
  });

  trophyModal.hidden = false;
}

function closeTrophyModal(){
  if(trophyModal) trophyModal.hidden = true;
}

function showCelebration(){
  const pairsTotal = age <= 4 ? 4 : 6;
  const collectibleActivity: 'pictures' | 'letters' | 'numbers' =
    activity === 'letters' || activity === 'rhymes' ? 'letters' : activity === 'numbers' ? 'numbers' : 'pictures';
  const { newlyUnlocked } = recordGameCompletion({
    age,
    activity: collectibleActivity,
    pairsCount: pairsTotal,
    mistakes: currentRoundMistakes
  });

  $('celebration-title').textContent = age <= 4 ? 'You are a little superstar!' : 'Amazing work, super explorer!';
  $('celebration-copy').textContent = `You completed the activity. You earned ${pairsTotal} shiny stars!`;

  if(newAwardContainer){
    if(newlyUnlocked.length > 0){
      const latest = newlyUnlocked[0]!;
      newAwardContainer.hidden = false;
      newAwardContainer.innerHTML = `
        <div class="new-award-callout">
          <div class="new-award-emoji"><span class="material-symbols-outlined text-4xl text-yellow-400">${latest.icon || 'military_tech'}</span></div>
          <div class="new-award-info">
            <span class="new-award-tag"><span class="material-symbols-outlined text-xs align-middle mr-1">celebration</span>NEW FRIEND UNLOCKED!</span>
            <div class="new-award-name">${latest.name}</div>
            <div class="new-award-how">${latest.title} · ${latest.description}</div>
          </div>
        </div>
      `;
      const mascotEl = document.querySelector('.celebration-mascot');
      if(mascotEl) mascotEl.innerHTML = `<span class="material-symbols-outlined text-6xl text-yellow-300">${latest.icon || 'auto_awesome'}</span>`;
    } else {
      newAwardContainer.hidden = true;
      newAwardContainer.replaceChildren();
      const mascotEl = document.querySelector('.celebration-mascot');
      if(mascotEl) mascotEl.innerHTML = '<span class="material-symbols-outlined text-6xl text-yellow-300">auto_awesome</span>';
    }
  }

  updateTrophyBadges();
  celebration.hidden = false;
  launchCelebration();
  playTone(true);
}

function hideCelebration(){
  celebration.hidden=true;
  balloonLayer.replaceChildren();
  confettiLayer.replaceChildren();
}

function chooseActivity(next:Activity){
  activity=next;
  document.querySelectorAll<HTMLButtonElement>('.activity-tab').forEach(button=>button.classList.toggle('active',button.dataset.activity===next));
  const titles:Record<Activity,[string,string]>={
    pictures:['Picture Pairs','Find the picture that belongs with each one.'],
    flip:['Daily Flip (Kids)','Flip cards and match cheerful animal friends.'],
    circuit:['Circuit Run (Kids)','Trace paths through numbered checkpoints (1 ➔ 2 ➔ 3).'],
    rhymes:['Rhyme Hop','Connect rhyming word friends (CAT 🐱 ➔ HAT 🎩).'],
    letters:['Letter Friends','Match the big letter with its little friend.'],
    numbers:['Count & Match','Match each number with the right group.']
  };
  activityTitle.textContent=titles[next][0];
  activityPrompt.textContent=titles[next][1];
  updateObjectiveDisplay();
  hideCelebration();
  startRound();
}

document.querySelectorAll<HTMLButtonElement>('.age-option').forEach(button=>button.addEventListener('click',()=>{
  age=Number(button.dataset.age);
  welcome.hidden=true;
  game.hidden=false;
  levelLabel.textContent=age<=4?'LITTLE LEARNER · AGES 2–4':'SUPER MATCHER · AGES 5+';
  chooseActivity('pictures');
}));

document.querySelectorAll<HTMLButtonElement>('.activity-tab').forEach(button=>button.addEventListener('click',()=>chooseActivity(button.dataset.activity as Activity)));
$('change-player').addEventListener('click',()=>{hideCelebration();game.hidden=true;welcome.hidden=false;updateTrophyBadges();});
$('new-round').addEventListener('click',startRound);
circuitUndoBtn?.addEventListener('click', () => {
  if (circuitRunEngine) {
    const undone = circuitRunEngine.undoOneStep();
    if (undone && currentCircuitUpdater) {
      currentCircuitUpdater();
    }
  }
});
$('play-again').addEventListener('click',()=>{hideCelebration();startRound();});
$('back-to-activities').addEventListener('click',()=>{hideCelebration();chooseActivity('pictures');game.scrollIntoView({behavior:'smooth'});});

// Trophy Modal Event Listeners
$('welcome-trophy-btn')?.addEventListener('click', openTrophyModal);
$('game-trophy-btn')?.addEventListener('click', openTrophyModal);
$('view-trophies-celebration')?.addEventListener('click', () => { hideCelebration(); openTrophyModal(); });
$('close-trophy-modal')?.addEventListener('click', closeTrophyModal);
$('trophy-modal-backdrop')?.addEventListener('click', closeTrophyModal);

// Music Box Toggle
function initKidsMusicToggle(): void {
  const musicBtn = document.getElementById('kids-music-toggle');
  const musicIcon = document.getElementById('kids-music-icon');
  function updateMusicUi() {
    if (musicIcon) {
      const isPlaying = kidsMusic.isMusicEnabled();
      musicIcon.textContent = isPlaying ? 'music_note' : 'music_off';
      musicIcon.className = `material-symbols-outlined text-[18px] ${isPlaying ? 'text-[#FFD66B]' : 'text-white/40'}`;
    }
  }
  if (musicBtn) {
    updateMusicUi();
    musicBtn.addEventListener('click', () => {
      kidsMusic.toggle();
      updateMusicUi();
    });
  }
}

// Initial setups
initKidsMusicToggle();
initMascotCompanionUI();
updateTrophyBadges();

// URL Query Params Auto-Start (from /kids.html)
const urlParams = new URLSearchParams(window.location.search);
const queryActivity = urlParams.get('activity') as Activity | null;
const queryAge = urlParams.get('age');
if (queryAge) {
  age = Number(queryAge);
}
if (queryActivity && ['pictures', 'flip', 'circuit', 'rhymes', 'letters', 'numbers'].includes(queryActivity)) {
  welcome.hidden = true;
  game.hidden = false;
  levelLabel.textContent = age <= 4 ? 'LITTLE LEARNER · AGES 2–4' : 'SUPER EXPLORER · AGES 5+';
  chooseActivity(queryActivity);
}
