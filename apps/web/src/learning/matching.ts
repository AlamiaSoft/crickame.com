type Activity = 'pictures' | 'letters' | 'numbers';
type Pair = { id: string; left: string; right: string; leftLabel?: string; rightLabel?: string; leftKind?: 'art' | 'letter'; rightKind?: 'art' | 'letter' };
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

const picturePairs: Pair[] = [
  {id:'cat',left:'🐱',right:'🐾',leftLabel:'CAT',rightLabel:'PAWS',leftKind:'art',rightKind:'art'},
  {id:'sun',left:'☀️',right:'🌞',leftLabel:'SUN',rightLabel:'SUN',leftKind:'art',rightKind:'art'},
  {id:'apple',left:'🍎',right:'🍏',leftLabel:'APPLE',rightLabel:'APPLE',leftKind:'art',rightKind:'art'},
  {id:'car',left:'🚗',right:'🛞',leftLabel:'CAR',rightLabel:'WHEEL',leftKind:'art',rightKind:'art'},
  {id:'fish',left:'🐟',right:'🐠',leftLabel:'FISH',rightLabel:'FISH',leftKind:'art',rightKind:'art'},
  {id:'flower',left:'🌻',right:'🌼',leftLabel:'FLOWER',rightLabel:'FLOWER',leftKind:'art',rightKind:'art'},
  {id:'bird',left:'🐦',right:'🪺',leftLabel:'BIRD',rightLabel:'NEST',leftKind:'art',rightKind:'art'},
  {id:'milk',left:'🥛',right:'🐄',leftLabel:'MILK',rightLabel:'COW',leftKind:'art',rightKind:'art'},
  {id:'house',left:'🏠',right:'🚪',leftLabel:'HOUSE',rightLabel:'DOOR',leftKind:'art',rightKind:'art'}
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
let soundContext: AudioContext | null = null;

function shuffle<T>(items:T[]):T[]{const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
function getPairs():Pair[]{const source=activity==='pictures'?picturePairs:activity==='letters'?letterPairs:numberPairs;return shuffle(source).slice(0,age===3?4:6);}
function makeCard(pair:Pair,side:'left'|'right'):HTMLButtonElement{
  const card=document.createElement('button');card.type='button';card.className='match-card';card.dataset.id=pair.id;card.dataset.side=side;
  const value=pair[side];const kind=side==='left'?pair.leftKind:pair.rightKind;const label=side==='left'?pair.leftLabel:pair.rightLabel;
  const art=document.createElement('span');art.className=kind==='letter'?'card-letter':'card-art';art.textContent=value;card.append(art);
  if(label){const word=document.createElement('span');word.className='card-word';word.textContent=label;card.append(word);}
  card.setAttribute('aria-label',label?value+' '+label:value);
  card.addEventListener('click',()=>choose(card));
  return card;
}
function startRound(){round++;selected=null;matched=new Set();leftColumn.replaceChildren();rightColumn.replaceChildren();const pairs=getPairs();shuffle(pairs).forEach(pair=>leftColumn.append(makeCard(pair,'left')));shuffle(pairs).forEach(pair=>rightColumn.append(makeCard(pair,'right')));progress.textContent='0 of '+pairs.length+' matched';stars.textContent=Array.from({length:pairs.length},()=> '☆').join(' ');feedback.textContent='Tap one card, then find its matching friend!';}
function choose(card:HTMLButtonElement){const id=card.dataset.id!;const side=card.dataset.side as 'left'|'right';if(matched.has(id)||card===selected?.button)return;
  if(!selected){selected={side,id,button:card};card.classList.add('selected');feedback.textContent='Great choice! Now find its matching friend.';return;}
  if(selected.side===side){selected.button.classList.remove('selected');selected={side,id,button:card};card.classList.add('selected');feedback.textContent='Now find the matching card in the other column!';return;}
  if(selected.id===id){const first=selected.button;first.classList.remove('selected');first.classList.add('matched');card.classList.add('matched');first.disabled=true;card.disabled=true;matched.add(id);selected=null;playTone(true);const total=age===3?4:6;progress.textContent=matched.size+' of '+total+' matched';stars.textContent=Array.from({length:total},(_,i)=>i<matched.size?'⭐':'☆').join(' ');feedback.textContent=['Hooray! A perfect match!','You found it! Well done!','Super matching!'][matched.size%3];if(matched.size===total){window.setTimeout(showCelebration,550);}return;}
  const first=selected.button;first.classList.remove('selected');first.classList.add('wrong');card.classList.add('wrong');selected=null;playTone(false);feedback.textContent='Almost! Have another look. You can do it!';window.setTimeout(()=>{first.classList.remove('wrong');card.classList.remove('wrong');},420);
}
function playTone(correct:boolean){try{const AudioCtor=window.AudioContext;if(!AudioCtor)return;soundContext??=new AudioCtor();if(soundContext.state==='suspended')void soundContext.resume();const oscillator=soundContext.createOscillator();const gain=soundContext.createGain();oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.type='sine';oscillator.frequency.value=correct?660:240;gain.gain.setValueAtTime(.0001,soundContext.currentTime);gain.gain.exponentialRampToValueAtTime(.12,soundContext.currentTime+.025);gain.gain.exponentialRampToValueAtTime(.0001,soundContext.currentTime+.18);oscillator.start();oscillator.stop(soundContext.currentTime+.19);}catch{/* Sound is an optional enhancement. */}}
function launchCelebration(){balloonLayer.replaceChildren();confettiLayer.replaceChildren();const colors=['#ff6fae','#ffd45c','#79d9ff','#a98bff','#8de6c2','#ff9a70'];for(let i=0;i<14;i++){const balloon=document.createElement('i');balloon.className='balloon';balloon.style.setProperty('--left',Math.random()*100+'%');balloon.style.setProperty('--balloon-color',colors[i%colors.length]);balloon.style.setProperty('--duration',5+Math.random()*4+'s');balloon.style.setProperty('--delay',Math.random()*1.8+'s');balloon.style.setProperty('--drift',(Math.random()*100-50)+'px');balloonLayer.append(balloon);}for(let i=0;i<70;i++){const bit=document.createElement('i');bit.className='confetti';bit.style.setProperty('--left',Math.random()*100+'%');bit.style.setProperty('--confetti-color',colors[i%colors.length]);bit.style.setProperty('--duration',3+Math.random()*3+'s');bit.style.setProperty('--delay',Math.random()*1.5+'s');bit.style.setProperty('--rotation',Math.random()*360+'deg');confettiLayer.append(bit);}}
function showCelebration(){const rounds=Number(localStorage.getItem('gamepad_learn_rounds')||'0')+1;localStorage.setItem('gamepad_learn_rounds',String(rounds));$('celebration-title').textContent=age===3?'You are a little superstar!':'Amazing work, super matcher!';$('celebration-copy').textContent='You matched every pair. You earned '+(age===3?'4':'6')+' shiny stars!';celebration.hidden=false;launchCelebration();playTone(true);window.CrickIQAnalytics?.track('learn_matching_completed',{age_band:age,activity,round});}
function hideCelebration(){celebration.hidden=true;balloonLayer.replaceChildren();confettiLayer.replaceChildren();}
function chooseActivity(next:Activity){activity=next;document.querySelectorAll<HTMLButtonElement>('.activity-tab').forEach(button=>button.classList.toggle('active',button.dataset.activity===next));const titles:Record<Activity,[string,string]>={pictures:['Picture Pairs','Find the picture that belongs with each one.'],letters:['Letter Friends','Match the big letter with its little friend.'],numbers:['Count & Match','Match each number with the right group.']};activityTitle.textContent=titles[next][0];activityPrompt.textContent=titles[next][1];hideCelebration();startRound();}
document.querySelectorAll<HTMLButtonElement>('.age-option').forEach(button=>button.addEventListener('click',()=>{age=Number(button.dataset.age);welcome.hidden=true;game.hidden=false;levelLabel.textContent=age===3?'LITTLE LEARNER · 4 PAIRS':'SUPER MATCHER · 6 PAIRS';chooseActivity('pictures');}));
document.querySelectorAll<HTMLButtonElement>('.activity-tab').forEach(button=>button.addEventListener('click',()=>chooseActivity(button.dataset.activity as Activity)));
$('change-player').addEventListener('click',()=>{hideCelebration();game.hidden=true;welcome.hidden=false;});
$('new-round').addEventListener('click',startRound);
$('play-again').addEventListener('click',()=>{hideCelebration();startRound();});
$('back-to-activities').addEventListener('click',()=>{hideCelebration();chooseActivity('pictures');game.scrollIntoView({behavior:'smooth'});});
window.CrickIQAnalytics?.track('learn_matching_opened',{});
