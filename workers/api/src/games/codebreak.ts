import type { GameAdapter, GameContext, GameManifest } from '@crickiq/game-engine';

export interface CodeBreakConfig { id:string; schemaVersion:number; date:string; length:number; symbols:string[]; maxAttempts:number; allowRepeats:boolean; secret:string; difficulty:'easy'|'medium'|'hard'; }
export interface CodeBreakGuess { value:string; exact:number; misplaced:number; }
export interface CodeBreakState { guesses:CodeBreakGuess[]; status:'playing'|'won'|'lost'; }
export type CodeBreakCommand = {type:'guess'; value:string};

export const CODEBREAK_MANIFEST:GameManifest = {
  id:'codebreak',slug:'codebreak',name:'CodeBreak',
  description:'Crack the hidden sequence. Every guess gives you clues, not the answer.',
  version:'1.0.0',contractVersion:1,status:'active',mode:'daily',
  audience: 'general', category: 'logic',
  difficulty:['easy','medium','hard'],estimatedMinutes:3
};
function hash(value:string):number { let h=2166136261; for(let i=0;i<value.length;i++) h=Math.imul(h^value.charCodeAt(i),16777619)>>>0; return h||1; }
function random(seed:number){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function createDailyCodeBreak(date:string):CodeBreakConfig {
  const parsed=new Date(date+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date) throw new Error('Invalid UTC challenge date.');
  const symbols=['A','B','C','D','E','F'],length=4,seed=hash('codebreak:'+date),rng=random(seed);
  const secret=Array.from({length},()=>symbols[Math.floor(rng()*symbols.length)]!).join('');
  const config={id:'codebreak-'+date,schemaVersion:1,date,length,symbols,maxAttempts:8,allowRepeats:true,difficulty:'medium' as const} as CodeBreakConfig;
  Object.defineProperty(config,'secret',{value:secret,enumerable:false,writable:false});
  return config;
}
export function scoreCodeBreakGuess(secret:string,guess:string) {
  let exact=0; const remainingSecret:string[]=[],remainingGuess:string[]=[];
  for(let i=0;i<secret.length;i++){if(secret[i]===guess[i]) exact++;else {remainingSecret.push(secret[i]!);remainingGuess.push(guess[i]!);}}
  let misplaced=0;
  for(const symbol of remainingGuess){const index=remainingSecret.indexOf(symbol);if(index>=0){misplaced++;remainingSecret.splice(index,1);}}
  return {exact,misplaced};
}
export function validateCodeBreakState(config:CodeBreakConfig,state:CodeBreakState,complete=false) {
  const errors:string[]=[];
  if(!state||!Array.isArray(state.guesses)||state.guesses.length>config.maxAttempts) return {valid:false,errors:['Invalid guess history.']};
  for(const guess of state.guesses) if(typeof guess.value!=='string'||guess.value.length!==config.length||[...guess.value].some(s=>!config.symbols.includes(s))||!Number.isInteger(guess.exact)||!Number.isInteger(guess.misplaced)) errors.push('A guess is malformed.');
  if(state.guesses.some(g=>g.exact+g.misplaced>config.length)) errors.push('Clue counts are impossible.');
  if(!['playing','won','lost'].includes(state.status)) errors.push('Invalid game status.');
  if(complete&&state.status==='playing') errors.push('The challenge is not finished.');
  return {valid:errors.length===0,errors};
}
export const CodeBreakAdapter:GameAdapter<CodeBreakConfig,CodeBreakState,CodeBreakCommand>={
  manifest:CODEBREAK_MANIFEST,
  createInitialState:()=>({guesses:[],status:'playing'}),
  applyCommand:(state,command,config)=>{
    if(state.status!=='playing') return {accepted:false,state,complete:false,reason:'This challenge is already finished.'};
    const value=(command.value||'').toUpperCase();
    if(value.length!==config.length||[...value].some(s=>!config.symbols.includes(s))) return {accepted:false,state,complete:false,reason:'Enter a valid sequence using the available symbols.'};
    if(!config.allowRepeats&&new Set(value).size!==value.length) return {accepted:false,state,complete:false,reason:'Repeated symbols are not allowed.'};
    if(state.guesses.some(g=>g.value===value)) return {accepted:false,state,complete:false,reason:'You already tried that sequence.'};
    const clue=scoreCodeBreakGuess(config.secret,value),won=clue.exact===config.length;
    const guesses=[...state.guesses,{value, ...clue}];
    const lost=!won&&guesses.length>=config.maxAttempts;
    return {accepted:true,state:{guesses,status:won?'won':lost?'lost':'playing'},complete:won||lost};
  },
  validateProgress:(state,config)=>{
    const base=validateCodeBreakState(config,state,false); if(!base.valid)return base;
    for(const guess of state.guesses){const actual=scoreCodeBreakGuess(config.secret,guess.value);if(actual.exact!==guess.exact||actual.misplaced!==guess.misplaced)return {valid:false,errors:['Guess feedback does not match the challenge.']};}
    if(state.status==='won'||state.status==='lost') return CodeBreakAdapter.validateCompletion(state,config,{sessionId:'validation',playerId:'validation',challengeDate:config.date,now:config.date+'T00:00:00.000Z'});
    if(state.guesses.length>=config.maxAttempts) return {valid:false,errors:['Attempt limit reached without a terminal state.']};
    return base;
  },
  validateCompletion:(state,config)=>{
    const base=validateCodeBreakState(config,state,true);if(!base.valid)return base;
    for(const guess of state.guesses){const actual=scoreCodeBreakGuess(config.secret,guess.value);if(actual.exact!==guess.exact||actual.misplaced!==guess.misplaced)return {valid:false,errors:['Guess feedback does not match the challenge.']};}
    const last=state.guesses[state.guesses.length-1];
    if(state.status==='won'&&(!last||last.value!==config.secret)) return {valid:false,errors:['The submitted guesses do not crack the daily code.']};
    if(state.status==='lost'&&(state.guesses.length!==config.maxAttempts||last?.value===config.secret)) return {valid:false,errors:['The loss state is not valid.']};
    return base;
  },
  calculateScore:(state,_config,context:GameContext)=>{
    const seconds=Math.max(0,Math.min(86400,(Date.parse(context.now)-Date.parse(context.startedAt||context.now))/1000));
    return state.status==='lost' ? 0 : Math.max(100,1000-state.guesses.length*60-Math.floor(seconds)*2);
  }
};
