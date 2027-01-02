// Tienda: precios en diamantes. Cada arma reemplaza a la base de su casilla.
export const SKINS={
  zeta:{n:'Zeta Cyborg',p:0,m:0,cyber:1}, sakura:{n:'Sakura Mujer',p:0,m:1,cyber:4,sakura:1,pase:1}, sakuraH:{n:'Sakura Hombre',p:0,m:0,cyber:3,sakura:1,pase:1}, ninja:{n:'Ninja Roja',p:0,m:1,cyber:2},
};
export const WALLS={ // Paredes Glow. img: dibujo en skins/paredes/, g: color del brillo
  psakura:{n:'Pared Glow Sakura',p:1,img:'sakura.png',g:0xff4fd0,pase:1},
  pmagma:{n:'Pared Glow Magma',p:0,img:'magma.png',g:0xff5a1f},
  pdragon:{n:'Pared Glow Dragón',p:0,img:'dragon.png',g:0xf2b600},
};
export const GUNS={ // slot: a qué arma base reemplaza
  akfuria:{n:'AK-47 Furia Carmesí',p:500,slot:'fusil',dmg:31,rate:.12,mag:30,spread:.028,c:0xe0101a,art:1},
  magnum:{n:'Magnum Real',p:500,slot:'pistola',dmg:39,rate:.55,mag:7,c:0xffc21a},
  rayo:{n:'Subfusil Rayo',p:700,slot:'fusil',dmg:20,rate:.075,mag:40,spread:.03,range:90,c:0x27d8ff},
  dragon:{n:'AR Dragón',p:900,slot:'fusil',dmg:33,rate:.14,mag:25,c:0xe0311f},
  trueno:{n:'Escopeta Trueno',p:800,slot:'escopeta',dmg:11,rate:.6,mag:5,c:0x8a4dff},
  halcon:{n:'Halcón de Hielo',p:1200,slot:'francotirador',dmg:125,rate:1.85,mag:3,c:0xbff4ff},
};
const R=(n,slot,gold,dmg,rate,mag,c,more={})=>({n,slot,gold,dmg,rate,mag,c,...more});
Object.assign(GUNS,{
  revolver:R('Revólver','pistola',400,34,.45,6,0x9aa3ad), deagle:R('Desert Eagle','pistola',600,45,.6,7,0xd8b45a),
  mp5:R('MP5','fusil',900,19,.08,30,0x6f7c8a,{spread:.028,range:90}), ump:R('UMP','fusil',1000,22,.095,30,0x7a8a5a,{spread:.026,range:100}),
  ak:R('AK-47','fusil',1500,31,.12,30,0x9a5a2a,{spread:.028}), scar:R('SCAR','fusil',1700,28,.105,30,0xc2a878,{spread:.016}),
  m60:R('M60','fusil',2200,27,.1,80,0x4d5a3a,{spread:.032,reload:3.5}), m1887:R('M1887','escopeta',1400,18,.7,2,0xb5763a),
  awm:R('AWM','francotirador',2800,150,1.8,5,0x3f7a4a),
});
export function statOf(WEAPONS,loadout,slot){const g=GUNS[loadout?.[slot]];return g?.slot===slot?{...WEAPONS[slot],...g}:WEAPONS[slot]}

// ===== TUS SKINS =====
// ROPA: m:0 = cuerpo de hombre, m:1 = cuerpo de mujer. p = precio en diamantes.
// color: tiñe el personaje. ropa: nombre de una imagen de la carpeta skins/ropa/
// ARMAS: copiá una línea y cambiá el nombre interno, n, p y c (color)
Object.assign(GUNS,{
  magnumrosa:{...GUNS.magnum,n:'Magnum Rosa',p:300,c:0xff4fa3},
  akverde:{...GUNS.akfuria,art:0,n:'AK-47 Tóxica',p:400,c:0x39ff14},
  halconoro:{...GUNS.halcon,n:'Halcón Dorado',p:600,c:0xffc21a},
});
// SKINS DE ARMAS (solo cambian el aspecto). model: a que arma va. El dibujo de cada una esta en src/skins3d.js
const W=(n,p,model,slot)=>({n,p,model,slot});
export const WSKINS={
  sk_sakura:W('Pistola Sakura',250,'pistola','pistola'), sk_calavera:W('Revólver Calavera',500,'revolver','pistola'),
  sk_faraon:W('Desert Eagle Faraón',700,'deagle','pistola'), sk_circuito:W('MP5 Circuito',550,'mp5','fusil'),
  sk_tiburon:W('UMP Tiburón',550,'ump','fusil'), sk_galaxia:W('Fusil AR Galaxia',600,'fusil','fusil'),
  sk_dragon:W('AK-47 Dragón Imperial',900,'ak','fusil'), sk_glaciar:W('SCAR Glaciar',750,'scar','fusil'),
  sk_toro:W('M60 Toro de Guerra',800,'m60','fusil'), sk_magma:W('Escopeta Magma',600,'escopeta','escopeta'),
  sk_corsario:W('M1887 Corsario',650,'m1887','escopeta'), sk_cobra:W('Francotirador Cobra',750,'francotirador','francotirador'),
  sk_campeon:W('AWM Campeón',1000,'awm','francotirador'),
};
if(globalThis.ZF)globalThis.ZF.ids=[...Object.keys(SKINS),'av_sakura'];

// ===== HABILIDADES ===== (hasta 2 por personaje)
export const ABILITIES={
  veloz:{n:'Paso Veloz',d:'Corrés un 5 % más rápido',run:1.05},
  medico:{n:'Curación Rápida',d:'El botiquín tarda 2 s en vez de 3 s',heal:2},
};
export const OWN_ABILITY={zeta:'medico',ninja:'veloz'};
export function abilitiesOf(list,skin){
  if(!Array.isArray(list))return[OWN_ABILITY[skin]||'medico'];
  return[...new Set(list)].filter(k=>Object.hasOwn(ABILITIES,k)).slice(0,2);
}
export const runMult=a=>a.reduce((m,k)=>m*(ABILITIES[k].run||1),1);
export const healTime=a=>a.reduce((t,k)=>Math.min(t,ABILITIES[k].heal||3),3);
// paquetes de diamantes que se compran con PayPal (precio en dólares). Los usan el juego y el servidor
export const DIAMOND_PACKS={chico:{dia:100,usd:'1.00'},medio:{dia:550,usd:'5.00'},grande:{dia:1200,usd:'10.00'}};
