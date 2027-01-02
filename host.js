// generado a partir de server.cjs
import * as shared from './shared.js';
import * as items from './items.js';
export function createHost(opciones,deliver){
if(typeof opciones==='function'){deliver=opciones;opciones={}}
const PVPWAIT=5,WAIT=opciones.brWait??30,timers=[],people=new Map();
let nextId=1;const rooms=new Set();
const send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
const humans=r=>[...r.players.values()].filter(p=>!p.bot);
const all=(r,m)=>{for(const p of humans(r))send(p.ws,m)};
const alive=r=>[...r.players.values()].filter(p=>p.alive);
const size=r=>r.mode==='br'?21:shared.MODES[r.mode].team*2;
const inMatch=r=>r.phase!=='lobby';
function findRoom(mode,code){
  for(const r of rooms)if(r.mode===mode&&r.code===code&&r.players.size<size(r)&&!inMatch(r))return r;
  const r={mode,code,players:new Map(),phase:'lobby',count:null,walls:new Map(),wid:0,taken:new Set(),seed:0,t0:0,score:[0,0],round:1,timer:null};
  rooms.add(r);return r;
}
const teamCount=(r,t)=>[...r.players.values()].filter(p=>p.team===t).length;
function revive(r){
  r.seed=Math.random()*1e9|0;const before=[...r.players.values()].filter(p=>r.mode!=='br'&&p.alive).map(p=>[p,{guns:p.guns,armor:p.armor,helmet:p.helmet,walls:p.walls,meds:p.meds}]);r.taken=new Set();r.walls=new Map();r.cars=new Map();r.t0=Date.now();
  for(const p of r.players.values())Object.assign(p,{revivido:false,alive:true,hp:shared.MAXHP,armor:0,helmet:false,guns:['pistola'],walls:10,nades:5,meds:r.mode==='br'?2:1,healAt:0,last:0,s:null,ac:null});
  for(const[p,kept]of before)Object.assign(p,kept,{walls:Math.max(10,kept.walls)}); // los que sobrevivieron conservan su equipo
}
function start(r){
  r.count=null;r.score=[0,0];r.round=1;for(const p of r.players.values()){p.kills=0;p.alive=false;p.gold=shared.GOLD.start}
  if(r.mode!=='br')return startRound(r);
  r.phase='game';revive(r);r.t0=Date.now();for(const p of r.players.values()){p.armor=100;p.helmet=true}
  all(r,{t:'start',seed:r.seed,ids:[...r.players.values()].map(p=>({bot:!!p.bot,uid:p.uid,id:p.id,name:p.name,skin:p.skin,loadout:p.loadout,wall:p.wall}))});
}
const gear=p=>send(p.ws,{t:'gear',gold:p.gold,guns:p.guns,armor:p.armor,helmet:p.helmet,meds:p.meds,walls:p.walls});
function startRound(r){
  r.phase='game';revive(r);const slots=[0,0];
  const ids=[...r.players.values()].map(p=>({uid:p.uid,id:p.id,name:p.name,pc:p.pc,skin:p.skin,loadout:p.loadout,wall:p.wall,team:p.team,slot:slots[p.team]++}));
  all(r,{t:'round',seed:r.seed,round:r.round,score:r.score,ids});
  for(const p of r.players.values())gear(p);
}
// anti-trampas: solo junta alertas para el panel, no banea a nadie
const alertas=new Map();
function marcar(p,tipo){if(p.bot||!p.uid)return;let a=alertas.get(p.uid);if(!a)alertas.set(p.uid,a={uid:p.uid,flags:{},t:{}});const t=Date.now();a.name=p.name;if(t-(a.t[tipo]||0)<5000)return;a.t[tipo]=t;a.flags[tipo]=(a.flags[tipo]||0)+1}
function moverse(r,p,s,now){
  const c=p.ac;if(!c||now-c.t>3){p.ac={t:now,x:s[0],y:s[1],z:s[2],rapido:0,alto:0};return}
  const dt=now-c.t;if(dt<1)return;
  const auto=[...(r.cars?.values()||[])].includes(p.id),cae=s[5]===5,v=Math.hypot(s[0]-c.x,s[2]-c.z)/dt;p.vel=Math.round(v);
  const gracia=Date.now()-r.t0<4000;
  c.rapido=!gracia&&v>(auto||cae?40:15)?c.rapido+1:0;if(c.rapido>=3)marcar(p,'Va demasiado rápido');
  c.alto=!gracia&&(cae?s[1]>c.y+4:s[1]>(r.mode==='br'?35:14))?c.alto+1:0;if(c.alto>=3)marcar(p,'Vuela');
  Object.assign(c,{t:now,x:s[0],y:s[1],z:s[2]});
}
function punteria(p,v,m,st,now){
  if(now-(p.desde||0)>5){p.desde=now;p.rafaga={}}
  const n=p.rafaga[m.w]=(p.rafaga[m.w]||0)+1;if(n>5/st.rate*1.3+3)marcar(p,'Dispara más rápido que el arma');
  if(Number(m.d)>st.dmg*st.pellets*2.3)marcar(p,'Daño imposible');
  if(p.s&&v.s&&Math.hypot(p.s[0]-v.s[0],p.s[2]-v.s[2])>st.range*1.15+10)marcar(p,'Pega desde demasiado lejos');
}
function soltarAuto(r,p){for(const[i,id]of r.cars||[])if(id===p.id){r.cars.delete(i);all(r,{t:'car',i,by:0})}}
function kill(r,v,by,info={}){
  soltarAuto(r,v);
  // 1v20: pasados los primeros segundos, la primera caída devuelve al jugador al cielo
  if(r.mode==='br'&&!v.revivido&&Date.now()-r.t0>=shared.VIDA_DESDE*1000){
    Object.assign(v,{revivido:true,hp:shared.MAXHP,armor:100,helmet:true,s:null,ac:null,healAt:0});if(by&&by!==v)by.kills++;
    all(r,{t:'down',id:v.id,by:by?by.id:0,name:v.name,killer:by?by.name:'La zona',kills:by?by.kills:0});return;
  }
  v.alive=false;v.hp=0;if(by&&by!==v){by.kills++;if(r.mode!=='br'){by.gold+=shared.GOLD.kill;gear(by)}}
  all(r,{t:'dead',head:!!info.head,w:info.w,id:v.id,by:by?by.id:0,name:v.name,killer:by?by.name:'La zona',kills:by?by.kills:0,place:alive(r).length+1});
}
function finishMatch(r,winner){
  clearTimeout(r.timer);r.phase='end';all(r,{t:'match',winner,score:r.score});
  r.timer=setTimeout(()=>{r.phase='lobby'},7000);
}
function check(r){
  if(r.phase!=='game')return;const a=alive(r);
  if(r.mode==='br'){
    if(a.length<=1){r.phase='end';all(r,{t:'win',id:a[0]?a[0].id:0,name:a[0]?a[0].name:'Nadie'});r.timer=setTimeout(()=>{for(const p of r.players.values())if(p.bot)r.players.delete(p.id);r.phase='lobby'},8000)}
    return;
  }
  const t0=a.some(p=>p.team===0),t1=a.some(p=>p.team===1);if(t0&&t1)return;
  const w=t0?0:t1?1:-1;if(w>=0)r.score[w]++;
  for(const p of r.players.values())p.gold+=p.team===w?shared.GOLD.win:shared.GOLD.lose;
  r.phase='between';all(r,{t:'roundEnd',winner:w,score:r.score});
  if(Math.max(...r.score)>=shared.MODES[r.mode].rounds)r.timer=setTimeout(()=>finishMatch(r,r.score[0]>r.score[1]?0:1),2000);
  else r.timer=setTimeout(()=>{if(w>=0)r.round++;startRound(r)},3500);
}
function onMessage(p,m){
  if(m.t==='spec'){const z=people.get(m.uid)?.room;send(p.ws,{t:'specData',list:z?[...z.players.values()].map(x=>({uid:x.uid,name:x.name,team:x.team,hp:x.hp,alive:x.alive,x:x.s?.[0],z:x.s?.[2]})):[]});return}
  if(m.t==='join'){
    if(p.room||!shared)return;
    const mode='br'; // un solo modo, para no repartir el servidor
    p.skin=Object.hasOwn(items.SKINS,m.skin)?m.skin:'zeta';p.wall=Object.hasOwn(items.WALLS,m.wall)?m.wall:'pmagma';p.loadout={};
    for(const[slot,id]of Object.entries(m.loadout||{}))if(Object.hasOwn(items.GUNS,id)&&items.GUNS[id].slot===slot&&items.GUNS[id].p)p.loadout[slot]=id;
    for(const[k,id]of Object.entries(m.loadout||{}))if(Object.hasOwn(items.WSKINS,id)&&k==='skin_'+items.WSKINS[id].model)p.loadout[k]=id;
    p.abil=items.abilitiesOf(m.abil,p.skin);p.pc=!!m.pc;p.name=String(m.name||'Jugador').replace(/[<>&]/g,'').slice(0,16);
    // el 1v20 tiene una sala pública: todos los que buscan caen juntos, sin importar el código que mande el juego
    const r=findRoom(mode,mode==='br'?'PUB':String(m.code||'').replace(/[^a-z0-9]/gi,'').toUpperCase().slice(0,8));
    p.team=(m.team===0||m.team===1)&&teamCount(r,m.team)<shared.MODES[r.mode].team?m.team:teamCount(r,0)<=teamCount(r,1)?0:1;p.alive=false;r.players.set(p.id,p);p.room=r;
    if(mode==='br'&&humans(r).length<=3)r.count=null; // entró el 2.º o 3.º real: la espera vuelve a empezar
    send(p.ws,{t:'hello',id:p.id,busy:inMatch(r)});return;
  }
  const r=p.room;if(!r)return;
  if(m.as){const b=r.players.get(m.as);if(!b?.bot||r.botHost!==p.id)return;p=b}
  if(m.t==='team'){if(r.phase==='lobby'&&r.mode!=='br'&&teamCount(r,1-p.team)<shared.MODES[r.mode].team)p.team=1-p.team;return}
  if(r.phase!=='game'||!p.alive)return;
  const now=Date.now()/1000,frozen=r.mode!=='br'&&Date.now()-r.t0<shared.FREEZE*1000-200;
  if(m.t==='s'){if(Array.isArray(m.s)&&m.s.length===8&&m.s.every(Number.isFinite)){p.s=m.s;moverse(r,p,m.s,now)}}
  else if(m.t==='buy'){
    if(r.mode==='br'||Date.now()-r.t0>shared.FREEZE*1000+3000)return;
    const s={gold:p.gold,guns:[...p.guns],armor:p.armor,helmet:p.helmet,meds:p.meds,walls:p.walls};if(shared.buy(s,m.item)){Object.assign(p,s);gear(p)}
  }
  else if(m.t==='car'){
    if(r.mode!=='br')return;if(m.off)return soltarAuto(r,p);
    if(!p.s||!Number.isInteger(m.i)||m.i<0||m.i>=18||![m.x,m.z,m.yaw,m.v,m.vida].every(Number.isFinite)||Math.hypot(m.x-p.s[0],m.z-p.s[2])>8)return;
    const dueno=r.cars.get(m.i);if(dueno&&dueno!==p.id)return send(p.ws,{t:'car',i:m.i,by:dueno}); // ya está ocupado
    if(!dueno){soltarAuto(r,p);r.cars.set(m.i,p.id)}
    for(const o of humans(r))if(o!==p)send(o.ws,{t:'car',i:m.i,x:m.x,z:m.z,yaw:m.yaw,v:m.v,vida:m.vida,by:p.id});
  }
  else if(frozen)return;
  else if(m.t==='nade'){
    if(!p.s||!(p.nades>0)||now-(p.lastN||0)<.5||![m.o,m.d].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||Math.hypot(m.o[0]-p.s[0],m.o[2]-p.s[2])>4)return;
    p.lastN=now;p.nades--;const len=Math.hypot(...m.d)||1,d=m.d.map(v=>v/len);all(r,{t:'nade',id:p.id,left:p.nades,o:m.o,d});
    // mismo arco que dibuja el juego, sin contar paredes
    let[x,y,z]=m.o,vx=d[0]*17,vy=d[1]*17+5,vz=d[2]*17;for(let i=0;i<32;i++){vy-=.9;x+=vx*.05;y+=vy*.05;z+=vz*.05;if(y<.16){y=.16;vy*=-.35;vx*=.6;vz*=.6}}
    const ronda=r.round;setTimeout(()=>{if(r.phase!=='game'||r.round!==ronda)return;
      for(const v of r.players.values()){if(!v.alive||!v.s||v===p||(r.mode!=='br'&&v.team===p.team))continue;const k=Math.hypot(v.s[0]-x,v.s[1]-y,v.s[2]-z);if(k>=7)continue;
        v.hp-=130*(1-k/7*.7);send(v.ws,{t:'hp',hp:v.hp,armor:v.armor,from:p.id});if(v.hp<=0)kill(r,v,p,{w:'granada'})}
      check(r)},1600);
  }
  else if(m.t==='shot'){if([m.o,m.e].every(v=>Array.isArray(v)&&v.length===3))for(const o of r.players.values())if(o!==p)send(o.ws,{t:'shot',id:p.id,o:m.o,e:m.e})}
  else if(m.t==='hit'){
    const v=r.players.get(m.id),w=m.w;
    if(!v||!v.alive||(r.mode==='br'&&!v.s)||v===p||!Object.hasOwn(shared.WEAPONS,w)||(r.mode!=='br'&&v.team===p.team))return;
    // control básico anti-trampas: cadencia y daño máximo por arma
    let lo=p.loadout;
    if(r.mode!=='br'){const id=p.guns.find(g=>shared.slotOf(g)===w);if(!id)return;if(items.GUNS[id]?.gold)lo={...lo,[w]:id}}
    const st=items.statOf(shared.WEAPONS,lo,w);punteria(p,v,m,st,now);if(now-p.last<st.rate*.8)return;p.last=now;
    p.hits=(p.hits||0)+1;if(m.head)p.head=(p.head||0)+1;if(p.hits>=15&&p.head/p.hits>.75)marcar(p,'Casi todo a la cabeza');
    const d=Math.min(Math.max(Number(m.d)||0,0),st.dmg*st.pellets*1.8)*(m.head&&v.helmet?.72:1),a=Math.min(v.armor,d*.6);v.armor-=a;v.hp-=d-a;
    send(v.ws,{t:'hp',hp:v.hp,armor:v.armor,from:p.id});
    if(v.hp<=0){kill(r,v,p,{head:!!m.head,w});check(r)}
  }
  else if(m.t==='wall'){
    if(!p.s||p.walls<=0||![m.x,m.y,m.z,m.yaw].every(Number.isFinite)||Math.hypot(m.x-p.s[0],m.z-p.s[2])>7.5)return;
    p.walls--;const id=++r.wid;r.walls.set(id,200);all(r,{t:'wall',style:p.wall,id,by:p.id,x:m.x,y:m.y,z:m.z,yaw:m.yaw});
  }
  else if(m.t==='wallhit'){
    if(!r.walls.has(m.id)||now-(p.lastW||0)<.08)return;p.lastW=now;
    const hp=r.walls.get(m.id)-Math.min(Math.max(Number(m.d)||0,0),100);if(hp<=0)r.walls.delete(m.id);else r.walls.set(m.id,hp);
    all(r,{t:'wallhp',id:m.id,hp});
  }
  else if(m.t==='heal'){
    if(p.meds<=0||now-p.healAt<items.healTime(p.abil||[])-.5)return;p.healAt=now;p.meds--;
    p.hp=Math.min(shared.MAXHP,p.hp+100);send(p.ws,{t:'hp',hp:p.hp,armor:p.armor});
  }
  else if(m.t==='take'){
    if(r.mode!=='br'||!Number.isInteger(m.i)||r.taken.has(m.i))return;r.taken.add(m.i);
    if(m.type==='botiquin')p.meds=Math.min(5,p.meds+1);
    if(m.type==='chaleco')p.armor=100;
    if(m.type==='casco')p.helmet=true;
    if(m.type==='pared')p.walls+=2;
    all(r,{t:'taken',i:m.i,by:p.id});send(p.ws,{t:'hp',hp:p.hp,armor:p.armor});
  }
}
function leave(p){
  const r=p.room;if(!r||!r.players.delete(p.id))return;
  soltarAuto(r,p);
  if(!humans(r).length){clearTimeout(r.timer);rooms.delete(r);return}
  if(r.botHost===p.id&&r.phase==='game'){r.botHost=humans(r)[0].id;send(humans(r)[0].ws,{t:'bots'})}
  all(r,{t:'left',id:p.id});
  if(r.mode!=='br'&&(r.phase==='game'||r.phase==='between')){
    const t=[0,1].find(t=>!teamCount(r,t));
    if(t!==undefined)return finishMatch(r,1-t);
  }
  check(r);
}
timers.push(setInterval(()=>{
  for(const r of rooms){
    if(r.phase==='lobby'){
      const ready=r.mode==='br'?r.players.size>=2:r.players.size===size(r)&&teamCount(r,0)===teamCount(r,1);
      if(ready){if(r.count===null)r.count=r.mode==='br'?WAIT:PVPWAIT;else r.count-=.1;if(r.count<=0||r.mode==='br'&&r.players.size>=size(r)){start(r);continue}}else r.count=null;
      all(r,{t:'lobby',need:size(r),code:r.code,count:r.count===null?null:Math.ceil(r.count),players:[...r.players.values()].map(p=>({uid:p.uid,id:p.id,name:p.name,pc:p.pc,team:p.team}))});
    }else if(r.phase==='game'){
      all(r,{t:'w',p:alive(r).filter(p=>p.s).map(p=>[p.id,...p.s])});
    }
  }
},100));
timers.push(setInterval(()=>{
  for(const r of rooms){
    if(r.phase!=='game')continue;
    const t=(Date.now()-r.t0)/1000,z=r.mode==='br'?shared.pvpZone('br',t):shared.pvpZone(r.mode,t);
    let died=false;
    for(const p of alive(r)){
      if(!p.s||Math.hypot(p.s[0]-z.x,p.s[2]-z.z)<=z.r)continue;
      p.hp-=r.mode==='br'?6:12;send(p.ws,{t:'hp',hp:p.hp,armor:p.armor});if(p.hp<=0){kill(r,p,null);died=true}
    }
    if(died)check(r);
  }
},1000));

const person=uid=>{let p=people.get(uid);if(!p){p={id:nextId++,uid,name:'Jugador',alive:false,ws:{readyState:1,send:x=>deliver(uid,x)}};people.set(uid,p)}return p};
return{
  message(uid,raw){let m;try{m=JSON.parse(raw)}catch{return}if(m&&typeof m==='object')onMessage(person(uid),m)},
  leave(uid){const p=people.get(uid);if(p){leave(p);people.delete(uid)}},
  send:(uid,m)=>deliver(uid,JSON.stringify(m)),
  stats(){let players=0;for(const r of rooms)players+=humans(r).length;return{rooms:rooms.size,players}},
  info(){const r=[...rooms][0];if(!r)return null;const n=shared.MODES[r.mode].team;return{phase:r.phase,players:[...r.players.values()].map(p=>p.uid),free:[n-teamCount(r,0),n-teamCount(r,1)]}},
  room(uid){const r=people.get(uid)?.room;return r?[...r.players.values()].map(p=>({uid:p.uid,name:p.name,team:p.team,hp:p.hp,alive:p.alive,x:p.s?.[0],y:p.s?.[1],z:p.s?.[2],yaw:p.s?.[3],vel:p.vel,kills:p.kills,hits:p.hits,head:p.head})):[]},
  sospechosos(){return[...alertas.values()].map(({uid,name,flags})=>({uid,name,flags}))},
  stop(){timers.forEach(clearInterval);for(const r of rooms)clearTimeout(r.timer);rooms.clear()}
};
}
