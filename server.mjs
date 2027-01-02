// Servidor de partidas de Z Batallas (Render)
import http from 'node:http';
import {WebSocketServer} from 'ws';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {createHost} from './host.js';
import {createMod,banned} from './mod.mjs';
import {handlePaypal} from './paypal.mjs';

const PROJECT='chatcracks';
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
// solo entran jugadores con una cuenta válida del juego
const verify=async token=>(await jwtVerify(token,keys,{issuer:'https://securetoken.google.com/'+PROJECT,audience:PROJECT})).payload;

const server=http.createServer((q,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','authorization, content-type');
  if(q.method==='OPTIONS'){res.writeHead(204);return res.end()}
  if(handlePaypal(q,res,verify))return;
  if(q.url==='/status'){const stats=host.stats();res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});return res.end(JSON.stringify({ok:true,online:new Set([...players.keys(),...social.keys()]).size,playersInRooms:stats.players,activeRooms:stats.rooms,updatedAt:Date.now()}))}
  res.writeHead(200,{'content-type':'text/plain; charset=utf-8'});res.end('Servidor de Z Batallas funcionando');
});
const wss=new WebSocketServer({server,maxPayload:8192});
const players=new Map(),social=new Map(); // partida / menú
const host=createHost((uid,data)=>{const ws=players.get(uid)||social.get(uid);if(ws?.readyState===1)ws.send(data)});

wss.on('connection',ws=>{
  let uid=null,busy=false,onMod=null;
  const limit=setTimeout(()=>{if(!uid)ws.close()},15000);
  ws.on('message',async raw=>{
    const text=raw.toString();
    if(onMod)return onMod(text);
    if(uid){if(players.get(uid)===ws)host.message(uid,text);return}
    if(busy)return;busy=true;
    try{
      const m=JSON.parse(text);if(m.t!=='auth')throw 0;
      const pay=await verify(m.token),id=pay.sub;if(ws.readyState!==1)return;
      if(m.mod){clearTimeout(limit);onMod=mod(ws,pay);return}
      if(banned(id))throw 0;
      // conexión del menú: no reemplaza ni saca a la de la partida
      if(m.social){clearTimeout(limit);social.set(id,ws);ws.on('close',()=>{if(social.get(id)===ws)social.delete(id)});
        onMod=t=>{let x;try{x=JSON.parse(t)}catch{return}if(x?.t==='spec')host.message(id,t)};ws.send('{"t":"authok"}');return}
      const old=players.get(id);if(old){host.leave(id);old.close()}
      uid=id;players.set(uid,ws);clearTimeout(limit);ws.send('{"t":"authok"}');
    }catch{ws.close()}
  });
  ws.on('close',()=>{clearTimeout(limit);if(uid&&players.get(uid)===ws){players.delete(uid);host.leave(uid)}});
  ws.on('error',()=>{});
});
const mod=createMod(host,id=>{host.leave(id);players.get(id)?.close();social.get(id)?.close()});
server.listen(process.env.PORT||3000,()=>console.log('Servidor listo'));

