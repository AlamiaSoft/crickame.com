import { getObjective } from './learningObjectives';
import {
  recordGameCompletion,
  getTrophyCatalog,
  loadKidsAwards
} from './collectibles';

type Activity = 'pictures' | 'letters' | 'numbers';
type Pair = { id: string; left: string; right: string; leftLabel?: string; rightLabel?: string; leftKind?: 'art' | 'letter'; rightKind?: 'art' | 'letter'; category?: string };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const welcome = $('welcome-screen');
const game = $('game-screen');
const celebration = $('celebration');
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

const picturePairs: Pair[] = [
  {id:'cat',left:'🐱',right:'🐾',leftLabel:'CAT',rightLabel:'PAWS',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'sun',left:'☀️',right:'🌞',leftLabel:'SUN',rightLabel:'SUN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'apple',left:'🍎',right:'🍏',leftLabel:'APPLE',rightLabel:'APPLE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'car',left:'🚗',right:'🛞',leftLabel:'CAR',rightLabel:'WHEEL',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'fish',left:'🐟',right:'🐠',leftLabel:'FISH',rightLabel:'FISH',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'flower',left:'🌻',right:'🌼',leftLabel:'FLOWER',rightLabel:'FLOWER',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'bird',left:'🐦',right:'🪺',leftLabel:'BIRD',rightLabel:'NEST',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'milk',left:'🥛',right:'🐄',leftLabel:'MILK',rightLabel:'COW',leftKind:'art',rightKind:'art',category:'food'},
  {id:'house',left:'🏠',right:'🚪',leftLabel:'HOUSE',rightLabel:'DOOR',leftKind:'art',rightKind:'art',category:'home'},
  {id:'lion',left:'🦁',right:'🦁',leftLabel:'LION',rightLabel:'LION',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'elephant',left:'🐘',right:'🐘',leftLabel:'ELEPHANT',rightLabel:'ELEPHANT',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'giraffe',left:'🦒',right:'🦒',leftLabel:'GIRAFFE',rightLabel:'GIRAFFE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'zebra',left:'🦓',right:'🦓',leftLabel:'ZEBRA',rightLabel:'ZEBRA',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'monkey',left:'🐒',right:'🍌',leftLabel:'MONKEY',rightLabel:'BANANA',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'panda',left:'🐼',right:'🎋',leftLabel:'PANDA',rightLabel:'BAMBOO',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'tiger',left:'🐯',right:'🐅',leftLabel:'TIGER',rightLabel:'TIGER',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'bear',left:'🐻',right:'🍯',leftLabel:'BEAR',rightLabel:'HONEY',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'rabbit',left:'🐰',right:'🥕',leftLabel:'RABBIT',rightLabel:'CARROT',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'fox',left:'🦊',right:'🦊',leftLabel:'FOX',rightLabel:'FOX',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'frog',left:'🐸',right:'🪷',leftLabel:'FROG',rightLabel:'POND',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'turtle',left:'🐢',right:'🐢',leftLabel:'TURTLE',rightLabel:'TURTLE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'whale',left:'🐳',right:'🌊',leftLabel:'WHALE',rightLabel:'OCEAN',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'dolphin',left:'🐬',right:'🌊',leftLabel:'DOLPHIN',rightLabel:'OCEAN',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'octopus',left:'🐙',right:'🐚',leftLabel:'OCTOPUS',rightLabel:'SHELL',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'crab',left:'🦀',right:'🏖️',leftLabel:'CRAB',rightLabel:'BEACH',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'penguin',left:'🐧',right:'🧊',leftLabel:'PENGUIN',rightLabel:'ICE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'owl',left:'🦉',right:'🌙',leftLabel:'OWL',rightLabel:'NIGHT',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'butterfly',left:'🦋',right:'🌸',leftLabel:'BUTTERFLY',rightLabel:'FLOWER',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'bee',left:'🐝',right:'🍯',leftLabel:'BEE',rightLabel:'HONEY',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'snail',left:'🐌',right:'🐚',leftLabel:'SNAIL',rightLabel:'SHELL',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'horse',left:'🐴',right:'🧲',leftLabel:'HORSE',rightLabel:'SHOE',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'sheep',left:'🐑',right:'🧶',leftLabel:'SHEEP',rightLabel:'WOOL',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'pig',left:'🐷',right:'🐽',leftLabel:'PIG',rightLabel:'PIG',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'chicken',left:'🐔',right:'🥚',leftLabel:'HEN',rightLabel:'EGG',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'duck',left:'🦆',right:'💧',leftLabel:'DUCK',rightLabel:'WATER',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'camel',left:'🐫',right:'🏜️',leftLabel:'CAMEL',rightLabel:'DESERT',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'koala',left:'🐨',right:'🌿',leftLabel:'KOALA',rightLabel:'LEAVES',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'kangaroo',left:'🦘',right:'🦘',leftLabel:'KANGAROO',rightLabel:'KANGAROO',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'deer',left:'🦌',right:'🌲',leftLabel:'DEER',rightLabel:'FOREST',leftKind:'art',rightKind:'art',category:'animals'},
  {id:'banana',left:'🍌',right:'🍌',leftLabel:'BANANA',rightLabel:'BANANA',leftKind:'art',rightKind:'art',category:'food'},
  {id:'orange',left:'🍊',right:'🍊',leftLabel:'ORANGE',rightLabel:'ORANGE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'grapes',left:'🍇',right:'🍇',leftLabel:'GRAPES',rightLabel:'GRAPES',leftKind:'art',rightKind:'art',category:'food'},
  {id:'watermelon',left:'🍉',right:'🍉',leftLabel:'MELON',rightLabel:'MELON',leftKind:'art',rightKind:'art',category:'food'},
  {id:'strawberry',left:'🍓',right:'🍓',leftLabel:'BERRY',rightLabel:'BERRY',leftKind:'art',rightKind:'art',category:'food'},
  {id:'pineapple',left:'🍍',right:'🍍',leftLabel:'PINEAPPLE',rightLabel:'PINEAPPLE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'pear',left:'🍐',right:'🍐',leftLabel:'PEAR',rightLabel:'PEAR',leftKind:'art',rightKind:'art',category:'food'},
  {id:'peach',left:'🍑',right:'🍑',leftLabel:'PEACH',rightLabel:'PEACH',leftKind:'art',rightKind:'art',category:'food'},
  {id:'cherries',left:'🍒',right:'🍒',leftLabel:'CHERRIES',rightLabel:'CHERRIES',leftKind:'art',rightKind:'art',category:'food'},
  {id:'lemon',left:'🍋',right:'🍋',leftLabel:'LEMON',rightLabel:'LEMON',leftKind:'art',rightKind:'art',category:'food'},
  {id:'corn',left:'🌽',right:'🌽',leftLabel:'CORN',rightLabel:'CORN',leftKind:'art',rightKind:'art',category:'food'},
  {id:'carrot',left:'🥕',right:'🥕',leftLabel:'CARROT',rightLabel:'CARROT',leftKind:'art',rightKind:'art',category:'food'},
  {id:'broccoli',left:'🥦',right:'🥦',leftLabel:'BROCCOLI',rightLabel:'BROCCOLI',leftKind:'art',rightKind:'art',category:'food'},
  {id:'bread',left:'🍞',right:'🥪',leftLabel:'BREAD',rightLabel:'SANDWICH',leftKind:'art',rightKind:'art',category:'food'},
  {id:'cheese',left:'🧀',right:'🐭',leftLabel:'CHEESE',rightLabel:'MOUSE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'cake',left:'🎂',right:'🕯️',leftLabel:'CAKE',rightLabel:'CANDLE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'cookie',left:'🍪',right:'🥛',leftLabel:'COOKIE',rightLabel:'MILK',leftKind:'art',rightKind:'art',category:'food'},
  {id:'pizza',left:'🍕',right:'🧀',leftLabel:'PIZZA',rightLabel:'CHEESE',leftKind:'art',rightKind:'art',category:'food'},
  {id:'icecream',left:'🍦',right:'🍨',leftLabel:'ICE CREAM',rightLabel:'DESSERT',leftKind:'art',rightKind:'art',category:'food'},
  {id:'egg',left:'🥚',right:'🍳',leftLabel:'EGG',rightLabel:'FRIED EGG',leftKind:'art',rightKind:'art',category:'food'},
  {id:'bus',left:'🚌',right:'🚏',leftLabel:'BUS',rightLabel:'BUS STOP',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'train',left:'🚂',right:'🚆',leftLabel:'TRAIN',rightLabel:'TRAIN',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'airplane',left:'✈️',right:'🧳',leftLabel:'PLANE',rightLabel:'TRAVEL',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'helicopter',left:'🚁',right:'🚁',leftLabel:'HELICOPTER',rightLabel:'HELICOPTER',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'bicycle',left:'🚲',right:'🪖',leftLabel:'BICYCLE',rightLabel:'HELMET',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'boat',left:'⛵',right:'⚓',leftLabel:'BOAT',rightLabel:'ANCHOR',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'rocket',left:'🚀',right:'🌙',leftLabel:'ROCKET',rightLabel:'MOON',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'tractor',left:'🚜',right:'🌾',leftLabel:'TRACTOR',rightLabel:'FARM',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'firetruck',left:'🚒',right:'🔥',leftLabel:'FIRE TRUCK',rightLabel:'FIRE',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'ambulance',left:'🚑',right:'➕',leftLabel:'AMBULANCE',rightLabel:'HELP',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'scooter',left:'🛴',right:'🛞',leftLabel:'SCOOTER',rightLabel:'WHEEL',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'taxi',left:'🚕',right:'🛣️',leftLabel:'TAXI',rightLabel:'ROAD',leftKind:'art',rightKind:'art',category:'transport'},
  {id:'rainbow',left:'🌈',right:'🌦️',leftLabel:'RAINBOW',rightLabel:'RAIN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'cloud',left:'☁️',right:'🌧️',leftLabel:'CLOUD',rightLabel:'RAIN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'snowflake',left:'❄️',right:'⛄',leftLabel:'SNOW',rightLabel:'SNOWMAN',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'lightning',left:'⚡',right:'⛈️',leftLabel:'LIGHTNING',rightLabel:'STORM',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'moon',left:'🌙',right:'🌌',leftLabel:'MOON',rightLabel:'NIGHT SKY',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'star',left:'⭐',right:'🌟',leftLabel:'STAR',rightLabel:'SHINING STAR',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'tree',left:'🌳',right:'🍃',leftLabel:'TREE',rightLabel:'LEAF',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'cactus',left:'🌵',right:'🏜️',leftLabel:'CACTUS',rightLabel:'DESERT',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'mountain',left:'🏔️',right:'⛺',leftLabel:'MOUNTAIN',rightLabel:'CAMPING',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'volcano',left:'🌋',right:'🔥',leftLabel:'VOLCANO',rightLabel:'LAVA',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'mushroom',left:'🍄',right:'🌲',leftLabel:'MUSHROOM',rightLabel:'FOREST',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'shell',left:'🐚',right:'🏖️',leftLabel:'SHELL',rightLabel:'BEACH',leftKind:'art',rightKind:'art',category:'nature'},
  {id:'clock',left:'🕒',right:'⏰',leftLabel:'CLOCK',rightLabel:'ALARM',leftKind:'art',rightKind:'art',category:'home'},
  {id:'key',left:'🔑',right:'🔒',leftLabel:'KEY',rightLabel:'LOCK',leftKind:'art',rightKind:'art',category:'home'},
  {id:'book',left:'📚',right:'🔖',leftLabel:'BOOK',rightLabel:'BOOKMARK',leftKind:'art',rightKind:'art',category:'home'},
  {id:'pencil',left:'✏️',right:'📒',leftLabel:'PENCIL',rightLabel:'NOTEBOOK',leftKind:'art',rightKind:'art',category:'home'},
  {id:'scissors',left:'✂️',right:'📄',leftLabel:'SCISSORS',rightLabel:'PAPER',leftKind:'art',rightKind:'art',category:'home'},
  {id:'umbrella',left:'☂️',right:'🌧️',leftLabel:'UMBRELLA',rightLabel:'RAIN',leftKind:'art',rightKind:'art',category:'home'},
  {id:'toothbrush',left:'🪥',right:'🦷',leftLabel:'TOOTHBRUSH',rightLabel:'TOOTH',leftKind:'art',rightKind:'art',category:'home'},
  {id:'lamp',left:'💡',right:'🛋️',leftLabel:'LAMP',rightLabel:'SOFA',leftKind:'art',rightKind:'art',category:'home'},
  {id:'telephone',left:'☎️',right:'📞',leftLabel:'PHONE',rightLabel:'CALL',leftKind:'art',rightKind:'art',category:'home'},
  {id:'camera',left:'📷',right:'🖼️',leftLabel:'CAMERA',rightLabel:'PICTURE',leftKind:'art',rightKind:'art',category:'home'},
  {id:'gift',left:'🎁',right:'🎀',leftLabel:'GIFT',rightLabel:'RIBBON',leftKind:'art',rightKind:'art',category:'home'},
  {id:'ball',left:'⚽',right:'🥅',leftLabel:'BALL',rightLabel:'GOAL',leftKind:'art',rightKind:'art',category:'home'},
  {id:'drum',left:'🥁',right:'🎵',leftLabel:'DRUM',rightLabel:'MUSIC',leftKind:'art',rightKind:'art',category:'home'},
  {id:'guitar',left:'🎸',right:'🎶',leftLabel:'GUITAR',rightLabel:'MUSIC',leftKind:'art',rightKind:'art',category:'home'},
  {id:'crown',left:'👑',right:'🏰',leftLabel:'CROWN',rightLabel:'CASTLE',leftKind:'art',rightKind:'art',category:'home'},
  {id:'paint',left:'🎨',right:'🖌️',leftLabel:'PAINT',rightLabel:'BRUSH',leftKind:'art',rightKind:'art',category:'home'},
  {id:'glasses',left:'👓',right:'👀',leftLabel:'GLASSES',rightLabel:'EYES',leftKind:'art',rightKind:'art',category:'home'},
  {id:'shoe',left:'👟',right:'🧦',leftLabel:'SHOE',rightLabel:'SOCK',leftKind:'art',rightKind:'art',category:'home'}
];
const letterPairs: Pair[] = 'ABCDEFGH'.split('').map(letter => ({id:letter,left:letter,right:letter.toLowerCase(),leftKind:'letter',rightKind:'letter'}));
const numberPairs: Pair[] = [
  {id:'1',left:'1',right:'🍓',leftKind:'letter',rightKind:'art',rightLabel:'ONE'},
  {id:'2',left:'2',right:'🐥🐥',leftKind:'letter',rightKind:'art',rightLabel:'TWO'},
  {id:'3',left:'3',right:'⭐ ⭐ ⭐',leftKind:'letter',rightKind:'art',rightLabel:'THREE'},
  {id:'4',left:'4',right:'🦋 🦋 🦋 🦋',leftKind:'letter',rightKind:'art',rightLabel:'FOUR'},
  {id:'5',left:'5',right:'🍎 🍎 🍎 🍎 🍎',leftKind:'letter',rightKind:'art',rightLabel:'FIVE'},
  {id:'6',left:'6',right:'🐞 🐞 🐞 🐞 🐞 🐞',leftKind:'letter',rightKind:'art',rightLabel:'SIX'}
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

function shuffle<T>(items:T[]):T[]{const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const current=copy[i]!;copy[i]=copy[j]!;copy[j]=current;}return copy;}
function getPairs():Pair[]{
 const source=activity==='pictures'?picturePairs:activity==='letters'?letterPairs:numberPairs;
 const count=age===3?4:6;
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
 }else chosen=shuffle(candidates).slice(0,count);
 recent[activity]=[...chosen.map(pair=>pair.id),...history.filter(id=>!chosen.some(pair=>pair.id===id))].slice(0,RECENT_LIMIT);
 localStorage.setItem(RECENT_KEY,JSON.stringify(recent));return chosen;
}
function makeCard(pair:Pair,side:'left'|'right'):HTMLButtonElement{
  const card=document.createElement('button');card.type='button';card.className='match-card';card.dataset.id=pair.id;card.dataset.side=side;
  const value=pair[side];const kind=side==='left'?pair.leftKind:pair.rightKind;const label=side==='left'?pair.leftLabel:pair.rightLabel;
  const art=document.createElement('span');art.className=kind==='letter'?'card-letter':'card-art';art.textContent=value;card.append(art);
  if(label){const word=document.createElement('span');word.className='card-word';word.textContent=label;card.append(word);}
  card.setAttribute('aria-label',label?value+' '+label:value);
  card.addEventListener('click',()=>choose(card));
  return card;
}
function startRound(){
  round++;
  currentRoundMistakes = 0;
  selected=null;
  matched=new Set();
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
  if(!selected){selected={side,id,button:card};card.classList.add('selected');feedback.textContent='Great choice! Now find its matching friend.';return;}
  if(selected.side===side){selected.button.classList.remove('selected');selected={side,id,button:card};card.classList.add('selected');feedback.textContent='Now find the matching card in the other column!';return;}
  if(selected.id===id){
    const first=selected.button;
    first.classList.remove('selected');
    first.classList.add('matched');
    card.classList.add('matched');
    first.disabled=true;
    card.disabled=true;
    matched.add(id);
    selected=null;
    playTone(true);
    const total=age===3?4:6;
    progress.textContent=matched.size+' of '+total+' matched';
    stars.textContent=Array.from({length:total},(_,i)=>i<matched.size?'⭐':'☆').join(' ');
    feedback.textContent=(['Hooray! A perfect match!','You found it! Well done!','Super matching!'] as const)[matched.size%3]!;
    if(matched.size===total){window.setTimeout(showCelebration,550);}
    return;
  }
  currentRoundMistakes++;
  const first=selected.button;
  first.classList.remove('selected');
  first.classList.add('wrong');
  card.classList.add('wrong');
  selected=null;
  playTone(false);
  feedback.textContent='Almost! Have another look. You can do it!';
  window.setTimeout(()=>{first.classList.remove('wrong');card.classList.remove('wrong');},420);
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
}

function openTrophyModal(){
  if(!trophyModal || !trophyGrid) return;
  const catalog = getTrophyCatalog();
  const state = loadKidsAwards();
  
  const unCount = $('trophy-unlocked-count');
  const totStars = $('trophy-total-stars');
  if(unCount) unCount.textContent = String(state.unlockedIds.length);
  if(totStars) totStars.textContent = String(state.totalStars);

  trophyGrid.replaceChildren();
  catalog.forEach(item => {
    const card = document.createElement('div');
    card.className = `trophy-card ${item.unlocked ? 'unlocked' : 'locked'}`;
    card.innerHTML = `
      <div class="trophy-card-emoji"><span class="material-symbols-outlined text-3xl text-yellow-400">${item.icon || 'military_tech'}</span></div>
      <div class="trophy-card-title">${item.title}</div>
      <div class="trophy-card-name">${item.name}</div>
      <div class="trophy-card-desc">${item.unlocked ? item.description : item.howToUnlock}</div>
      ${!item.unlocked ? `<div class="trophy-card-hint"><span class="material-symbols-outlined text-xs align-middle mr-1">lock</span> Keep playing to unlock!</div>` : ''}
    `;
    if(item.unlocked) {
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => {
        playTone(true, 880);
        card.style.transform = 'scale(1.08)';
        window.setTimeout(() => { card.style.transform = ''; }, 200);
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
  const pairsTotal = age === 3 ? 4 : 6;
  const { newlyUnlocked } = recordGameCompletion({
    age,
    activity,
    pairsCount: pairsTotal,
    mistakes: currentRoundMistakes
  });

  $('celebration-title').textContent = age === 3 ? 'You are a little superstar!' : 'Amazing work, super matcher!';
  $('celebration-copy').textContent = `You matched every pair. You earned ${pairsTotal} shiny stars!`;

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
  levelLabel.textContent=age===3?'LITTLE LEARNER · 4 PAIRS':'SUPER MATCHER · 6 PAIRS';
  chooseActivity('pictures');
}));

document.querySelectorAll<HTMLButtonElement>('.activity-tab').forEach(button=>button.addEventListener('click',()=>chooseActivity(button.dataset.activity as Activity)));
$('change-player').addEventListener('click',()=>{hideCelebration();game.hidden=true;welcome.hidden=false;updateTrophyBadges();});
$('new-round').addEventListener('click',startRound);
$('play-again').addEventListener('click',()=>{hideCelebration();startRound();});
$('back-to-activities').addEventListener('click',()=>{hideCelebration();chooseActivity('pictures');game.scrollIntoView({behavior:'smooth'});});

// Trophy Modal Event Listeners
$('welcome-trophy-btn')?.addEventListener('click', openTrophyModal);
$('game-trophy-btn')?.addEventListener('click', openTrophyModal);
$('view-trophies-celebration')?.addEventListener('click', () => { hideCelebration(); openTrophyModal(); });
$('close-trophy-modal')?.addEventListener('click', closeTrophyModal);
$('trophy-modal-backdrop')?.addEventListener('click', closeTrophyModal);

// Initial badge update
updateTrophyBadges();

// URL Query Params Auto-Start (from /kids.html)
const urlParams = new URLSearchParams(window.location.search);
const queryActivity = urlParams.get('activity') as Activity | null;
const queryAge = urlParams.get('age');
if (queryAge && (queryAge === '3' || queryAge === '5')) {
  age = Number(queryAge);
}
if (queryActivity && ['pictures', 'letters', 'numbers'].includes(queryActivity)) {
  welcome.hidden = true;
  game.hidden = false;
  levelLabel.textContent = age === 3 ? 'LITTLE LEARNER · 4 PAIRS' : 'SUPER MATCHER · 6 PAIRS';
  chooseActivity(queryActivity);
}


