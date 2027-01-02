// Cobro de diamantes con PayPal. El pago se confirma acá (nunca en el juego) y se anota en Firebase: zonaFinal/pagos/<uid>
import {DIAMOND_PACKS} from './items.js';
const CUENTA='fariaszeta794@gmail.com';
const {PAYPAL_CLIENT_ID:ID,PAYPAL_SECRET:SECRET,PAYPAL_MODE,FIREBASE_DB_SECRET:KEY,PUBLIC_URL,RENDER_EXTERNAL_URL}=process.env;
const API=PAYPAL_MODE==='sandbox'?'https://api-m.sandbox.paypal.com':'https://api-m.paypal.com';
const DB='https://chatcracks-default-rtdb.firebaseio.com/zonaFinal/pagos/';
const BASE=(PUBLIC_URL||RENDER_EXTERNAL_URL||'').replace(/\/+$/,'');
const listo=()=>ID&&SECRET&&KEY&&BASE;

async function paypal(path,body){
  const t=await fetch(API+'/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+Buffer.from(ID+':'+SECRET).toString('base64'),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
  if(!t.ok)throw Error('PayPal rechazó las claves ('+t.status+')');
  const r=await fetch(API+path,{method:body===undefined?'GET':'POST',headers:{authorization:'Bearer '+(await t.json()).access_token,'content-type':'application/json'},body:body&&JSON.stringify(body)});
  const d=await r.json();if(!r.ok)throw Error('PayPal '+r.status+' '+(d.name||''));return d;
}
const json=(res,code,d)=>{res.writeHead(code,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(d))};
const page=(res,texto)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Z Batallas</title><body style="background:#0b1122;color:#fff;font:700 20px system-ui;text-align:center;padding:15vh 20px">'+texto)};
async function leer(q){let s='';for await(const c of q){s+=c;if(s.length>500)throw Error('Pedido demasiado grande')}return JSON.parse(s)}

const ultimo=new Map();
async function crear(q,res,verify){
  if(!listo())return json(res,503,{error:'Las compras todavía no están configuradas.'});
  let uid;try{uid=(await verify(String(q.headers.authorization||'').replace(/^Bearer /,''))).sub}catch{return json(res,401,{error:'Volvé a entrar a tu cuenta.'})}
  if(Date.now()-(ultimo.get(uid)||0)<3000)return json(res,429,{error:'Esperá unos segundos.'});ultimo.set(uid,Date.now());
  const {pack}=await leer(q);if(!Object.hasOwn(DIAMOND_PACKS,pack))return json(res,400,{error:'Paquete desconocido.'});
  const p=DIAMOND_PACKS[pack];
  const order=await paypal('/v2/checkout/orders',{intent:'CAPTURE',
    purchase_units:[{custom_id:uid+'|'+pack,description:p.dia+' diamantes de Z Batallas',amount:{currency_code:'USD',value:p.usd},payee:{email_address:CUENTA}}],
    application_context:{brand_name:'Z Batallas',user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING',return_url:BASE+'/paypal/volver',cancel_url:BASE+'/paypal/cancelado'}});
  json(res,200,{url:order.links.find(l=>l.rel==='approve'||l.rel==='payer-action').href});
}
// PayPal devuelve al jugador acá: se cobra y se entregan los diamantes. Recargar la página no cobra ni entrega dos veces
async function volver(url,res){
  const id=url.searchParams.get('token')||'';
  if(!listo()||!/^[A-Z0-9]{10,30}$/.test(id))return page(res,'Enlace de pago no válido.');
  let order=await paypal('/v2/checkout/orders/'+id);
  if(order.status==='APPROVED')order=await paypal('/v2/checkout/orders/'+id+'/capture',{});
  const unit=order.purchase_units?.[0],cap=unit?.payments?.captures?.[0];
  if(!cap)return page(res,'El pago no se completó. No se te cobró nada.');
  if(cap.status!=='COMPLETED')return page(res,'PayPal todavía está revisando el pago. Recargá esta página más tarde para recibir tus diamantes.');
  const [uid,pack]=String(cap.custom_id||unit.custom_id||'').split('|'),p=DIAMOND_PACKS[pack];
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!p||cap.amount.currency_code!=='USD'||cap.amount.value!==p.usd)throw Error('El pago '+cap.id+' no coincide con ningún paquete');
  const r=await fetch(DB+uid+'/'+cap.id+'.json?auth='+KEY,{method:'PUT',body:JSON.stringify({dia:p.dia,usd:p.usd,order:id,at:cap.create_time||''})});
  if(!r.ok)throw Error('No se pudo anotar el pago '+cap.id);
  page(res,'✔ ¡Gracias! Te llegaron '+p.dia+' 💎.<br><br>Ya podés volver al juego.');
}
// devuelve true si el pedido era de PayPal
export function handlePaypal(q,res,verify){
  const url=new URL(q.url,'http://x');if(!url.pathname.startsWith('/paypal/'))return false;
  const fail=e=>{console.error('PayPal:',e.message);if(res.headersSent)return;
    url.pathname==='/paypal/volver'?page(res,'Hubo un problema al confirmar el pago. Recargá esta página; si sigue igual, escribinos a '+CUENTA+'.'):json(res,500,{error:'No se pudo iniciar el pago.'})};
  if(q.method==='POST'&&url.pathname==='/paypal/crear')crear(q,res,verify).catch(fail);
  else if(url.pathname==='/paypal/volver')volver(url,res).catch(fail);
  else if(url.pathname==='/paypal/cancelado')page(res,'Pago cancelado. No se te cobró nada.');
  else{res.writeHead(404);res.end()}
  return true;
}
