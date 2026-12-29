// Servidor de partidas de Z Batallas (Render)
import http from 'node:http';
import {WebSocketServer} from 'ws';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {createHost} from './host.js';

const PROJECT='chatcracks';
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
// solo entran jugadores con una cuenta válida del juego
const verify=async token=>(await jwtVerify(token,keys,{issuer:'https://securetoken.google.com/'+PROJECT,audience:PROJECT})).payload.sub;

const server=http.createServer((q,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
  if(q.method==='OPTIONS'){res.writeHead(204);return res.end()}
  if(q.url==='/status'){const stats=host.stats();res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});return res.end(JSON.stringify({ok:true,online:players.size,playersInRooms:stats.players,activeRooms:stats.rooms,updatedAt:Date.now()}))}
  res.writeHead(200,{'content-type':'text/plain; charset=utf-8'});res.end('Servidor de Z Batallas funcionando');
});
const wss=new WebSocketServer({server,maxPayload:8192});
const players=new Map();
const host=createHost((uid,data)=>{const ws=players.get(uid);if(ws?.readyState===1)ws.send(data)});

wss.on('connection',ws=>{
  let uid=null,busy=false;
  const limit=setTimeout(()=>{if(!uid)ws.close()},15000);
  ws.on('message',async raw=>{
    const text=raw.toString();
    if(uid){if(players.get(uid)===ws)host.message(uid,text);return}
    if(busy)return;busy=true;
    try{
      const m=JSON.parse(text);if(m.t!=='auth')throw 0;
      const id=await verify(m.token);if(ws.readyState!==1)return;
      const old=players.get(id);if(old){host.leave(id);old.close()}
      uid=id;players.set(uid,ws);clearTimeout(limit);ws.send('{"t":"authok"}');
    }catch{ws.close()}
  });
  ws.on('close',()=>{clearTimeout(limit);if(uid&&players.get(uid)===ws){players.delete(uid);host.leave(uid)}});
  ws.on('error',()=>{});
});
server.listen(process.env.PORT||3000,()=>console.log('Servidor listo'));

