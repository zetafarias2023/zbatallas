const OWNER='fariaszeta794@gmail.com';
const DB='https://chatcracks-default-rtdb.firebaseio.com/zonaFinal/mod.json',KEY=process.env.FIREBASE_DB_SECRET;
let S={roles:{},bans:{},reports:[],notice:null},canSave=false;
if(KEY)try{const r=await fetch(DB+'?auth='+KEY);if(!r.ok)throw 0;Object.assign(S,await r.json());S.roles||={};S.bans||={};S.reports||=[];canSave=true}catch{console.error('No se pudo leer la moderación de Firebase')}
else console.warn('Sin FIREBASE_DB_SECRET: baneos y roles se pierden al reiniciar');
const save=()=>canSave&&fetch(DB+'?auth='+KEY,{method:'PUT',body:JSON.stringify(S)}).catch(()=>{});
const k=e=>e.replace(/\./g,','); // Firebase no admite puntos en las claves
const rank=e=>e===OWNER?3:S.roles[k(e)]==='admin'?2:S.roles[k(e)]==='soporte'?1:0;
export const banned=uid=>{const b=S.bans[uid];return !!b&&(!b.until||b.until>Date.now())};
export function createMod(host,kick){
  const users=new Map(),mails=new Map(),send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
  const me=u=>send(u.ws,{t:'me',rank:rank(u.email),notice:S.notice,banned:banned(u.uid)});
  const panel=u=>rank(u.email)&&send(u.ws,{t:'panel',reports:S.reports,bans:S.bans,roles:S.roles,online:[...users.values()].map(x=>({uid:x.uid,name:x.name,juega:host.room(x.uid).length?1:0})),sospechosos:host.sospechosos()});
  setInterval(()=>{for(const u of users.values())if(u.watch&&rank(u.email))send(u.ws,{t:'view',uid:u.watch,list:host.room(u.watch)})},200);
  return function add(ws,pay){
    const u={ws,uid:pay.sub,email:pay.email_verified?String(pay.email).toLowerCase():'',name:pay.name||'Jugador',last:0};
    users.set(u.uid,u);mails.set(u.uid,u.email);me(u);
    ws.on('close',()=>{if(users.get(u.uid)===u)users.delete(u.uid)});
    return raw=>{
      let m;try{m=JSON.parse(raw)}catch{return}
      const r=rank(u.email),txt=(v,n)=>String(v||'').slice(0,n);
      if(m.a==='name'){u.name=txt(m.name,16)||u.name;return}
      if(m.a==='room')return send(ws,{t:'room',list:host.room(u.uid).filter(p=>p.uid!==u.uid)});
      if(m.a==='report'){
        const x=host.room(u.uid).find(p=>p.uid===m.uid);if(!x||Date.now()-u.last<30000)return;u.last=Date.now();
        S.reports.unshift({id:u.last,uid:x.uid,name:x.name,by:u.name,why:txt(m.why,200)});S.reports.length=Math.min(S.reports.length,100);save();return;
      }
      if(!r)return;
      if(m.a==='watch'){u.watch=m.uid||null;return}
      if(m.a==='ban'||m.a==='kick'){
        const target=rank(mails.get(m.uid)||'');if(!m.uid||target>=r)return;
        if(m.a==='ban'){
          const max=r===1?168:87600,h=Math.min(Math.max(Number(m.hours)||0,0),max)||(r===1?24:0); // 0 = permanente (solo admin)
          S.bans[m.uid]={name:txt(m.name,16),why:txt(m.why,200),by:u.email,until:h?Date.now()+h*36e5:0};save();
          const t=users.get(m.uid);if(t)send(t.ws,{t:'me',rank:0,banned:true});
        }
        kick(m.uid);
      }
      else if(m.a==='unban'&&r>=2){delete S.bans[m.uid];save()}
      else if(m.a==='done'){S.reports=S.reports.filter(x=>x.id!==m.id);save()}
      else if(m.a==='role'&&r===3){const e=txt(m.email,80).trim().toLowerCase();if(!e)return;if(['admin','soporte'].includes(m.role))S.roles[k(e)]=m.role;else delete S.roles[k(e)];save();users.forEach(me)}
      else if(m.a==='notice'&&r===3){S.notice=m.text?{id:Date.now(),text:txt(m.text,300),url:/^https:\/\//.test(m.url)?txt(m.url,200):''}:null;save();users.forEach(me)}
      panel(u);
    };
  };
}
