import {GUNS} from './items.js';
export const MAP = 200; // mitad del mapa
export const MAXHP = 200; // vida máxima
export const VIDA_DESDE = 20; // 1v20: segundos hasta que se activa la vida extra
export const WEAPONS = {
  pistola:  {n:'Pistola',   dmg:21, rate:.30, mag:12, reload:1.1, spread:.012, range:90,  pellets:1, auto:false, len:.28},
  fusil:    {n:'Fusil AR',  dmg:26, rate:.11, mag:30, reload:1.8, spread:.022, range:150, pellets:1, auto:true,  len:.75},
  escopeta: {n:'Escopeta',  dmg:14, rate:.90, mag:6,  reload:2.2, spread:.075, range:35,  pellets:8, auto:false, len:.65},
  francotirador:{n:'Francotirador',dmg:96,rate:1.4,mag:5,reload:2.6,spread:.001,range:350,pellets:1,auto:false,len:1.05},
};
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
// ---------- modos PvP ----------
export const FREEZE = 15; // segundos quieto al empezar cada ronda
export const MODES = {
  '1v1':{n:'Duelo 1v1', map:'El Depósito', rounds:5, team:1, half:18, spawn:15},
  '2v2':{n:'Duplas 2v2', map:'La Plaza',   rounds:7, team:2, half:28, spawn:24},
  br:    {n:'BR Clasificatoria', map:'La Isla', rounds:1, team:1, half:160, spawn:0}, // solo contra bots
};
// gana el primer equipo que junta 'rounds' rondas; un empate se repite
// en PvP la zona se cierra al centro para que la ronda no sea eterna
export function pvpZone(mode,t){
  const br=mode==='br',espera=br?90:50,R=MODES[mode].half*1.5,k=Math.min(1,Math.max(0,(t-espera)/(br?210:40))),r=R+(3-R)*k;
  return{x:0,z:0,r,next:{x:0,z:0,r:3},wait:Math.max(0,espera-t)};
}
// ---------- tienda de la partida (PvP) ----------
export const GOLD={start:1500,win:2500,lose:1400,kill:300};
const G=id=>[GUNS[id].n,GUNS[id].gold];
export const BUY={revolver:G('revolver'),deagle:G('deagle'),mp5:G('mp5'),ump:G('ump'),
  fusil:['Fusil AR',1200],ak:G('ak'),scar:G('scar'),m60:G('m60'),
  escopeta:['Escopeta',900],m1887:G('m1887'),francotirador:['Francotirador',1800],awm:G('awm'),
  chaleco:['Chaleco',500],casco:['Casco',400],botiquin:['Botiquín',200],pared:['Pared Glow',150]};
export const slotOf=k=>GUNS[k]?.slot||k;
export function has(s,k){return k==='chaleco'?s.armor>=100:k==='casco'?s.helmet:k==='botiquin'?s.meds>=5:k==='pared'?s.walls>=15:s.guns.includes(k)}
export function buy(s,k){
  if(!Object.hasOwn(BUY,k)||s.gold<BUY[k][1]||has(s,k))return false;s.gold-=BUY[k][1];
  if(k==='chaleco')s.armor=100;else if(k==='casco')s.helmet=true;else if(k==='botiquin')s.meds++;else if(k==='pared')s.walls++;
  else{const casilla=x=>slotOf(x)==='pistola'?'pistola':'larga';s.guns=[...s.guns.filter(x=>casilla(x)!==casilla(k)),k]} // una sola arma por casilla
  return true;
}
