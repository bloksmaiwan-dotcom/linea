{
/* ---------- Lessen inlezen ---------- */
const FULL={};
for(const [lang,txt] of Object.entries(LES)){const o=FULL[lang]={};let cur;
 for(const r of txt.split('\n')){if(!r.trim())continue;
  if(r[0]==='#'){const [id,s]=r.slice(2).trim().split('/');(o[id]=o[id]||[])[+s]=cur=[]}else cur.push(r.split('='))}}
/* een station heeft 3 ritten (12 woorden, 6 zinnen) en daarna 2 extra ritten met de rest (8 woorden, 2 zinnen) */
const RIDES=3,EXTRA=2,af=k=>!!FULL[k]; /* af = er zijn lessen voor deze taal */

/* ---------- Toestand: per taal eigen lijnen, ritten en woordkennis ---------- */
const KEY='linea';
let S={name:'',lang:null,view:'welkom',net:{},days:[]};
try{S=Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
S.pref=Object.assign({what:'beide',how:['kiezen','bouwen','typen'],sound:true,streak:true},S.pref);
if(!['welkom','thuis','pick','lines','pref','home','map','volg','words','set'].includes(S.view))S.view='home';
if(S.lang&&!af(S.lang))S.lang=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const net=()=>{const n=S.net[S.lang]||(S.net[S.lang]={on:['basis']});n.done=n.done||[];n.rides=n.rides||{};n.srs=n.srs||{};return n};
const app=document.getElementById('app'),$=q=>app.querySelector(q),$$=q=>[...app.querySelectorAll(q)];
const esc=s=>String(s).replace(/[&<>"']/g,m=>'&#'+m.charCodeAt(0)+';');
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
/* een paar stations heten per taal anders (EIGEN in data.js) */
LINES.forEach(l=>{const s=l.s;Object.defineProperty(l,'s',{get:()=>{const e=EIGEN[S.lang]?.[l.id];return e?s.map((n,i)=>e[i]||n):s}})});
const L=()=>LANG[S.lang],col=o=>`--c:${o.c};--ci:${o.ci}`;
/* paginakleur is neutraal (--taal); --k is de taalkleur voor kleine accenten */
const colT=()=>`--c:var(--taal);--ci:${L().ci};--k:${L().c}`;
const no=l=>(L()?.p||'M')+(LINES.findIndex(x=>x.id===l.id)+1),bul=l=>`<span class="bul" style="${col(l)}">${l.rev?'↻':no(l)}</span>`;
const fill=s=>s.replace('{n}',S.name.trim()||'Sam').replace('{t}',L().nl);
const plain=s=>s.replace(/[\[\]]/g,'');

/* datum, altijd lokaal */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
const num=s=>{const [y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)};
/* rustige reeks: telt oefendagen en blijft staan bij hoogstens twee rustdagen achter elkaar */
const REST=2;
function streak(){const d=[...S.days].sort();if(!d.length||num(day())-num(d.at(-1))>REST+1)return 0;
 let c=1;for(let i=d.length-1;i>0&&num(d[i])-num(d[i-1])<=REST+1;i--)c++;return c}

/* ---------- Lesstof ---------- */
const full=l=>FULL[S.lang]?.[l.id];
const has=(l,i)=>!!full(l)?.[i];
const rides=(l,i)=>net().rides[l.id+':'+i]||0;
const stDone=(l,i)=>has(l,i)&&rides(l,i)>=RIDES;
const soon='<span class="tag">Binnenkort</span>';
const item=(nl,a,note)=>({k:a.split('|')[0],nl:fill(nl),a:fill(a).split('|'),note,w:!/[.!?]$/.test(a)});
function lesson(l,i,k){const p=S.pref.what;
 return[...(p==='zinnen'?[]:full(l)[i].slice(k*4,k*4+4).map(x=>item(x[1],x[0],x[2]))),...(p==='woorden'?[]:zinnen(l,i,k))]}
function zinnen(l,i,k){return(k<RIDES?full(l)[i].slice(20+k*2,22+k*2):full(l)[i].slice(23+k,24+k)).map(x=>item(x[1],x[0],x[2]))}
/* extra ritten staan niet bij de gehaalde ritten: ze zijn klaar als je alles eruit al kent */
const extras=(l,i)=>stDone(l,i)?Array.from({length:EXTRA},(_,j)=>RIDES+j).filter(k=>!lesson(l,i,k).every(x=>net().srs[x.k])):[];
let dc={};
function dict(){const id=S.lang+'|'+S.name;if(dc.id!==id){const m=new Map();
 for(const st of Object.values(FULL[S.lang]||{}))for(const b of st)for(const x of b||[]){const t=item(x[1],x[0],x[2]);if(!m.has(t.k))m.set(t.k,t)}
 dc={id,m}}return dc.m}

/* herhalen: vak 1 t/m 6, volgende keer na 1, 2, 4, 8, 16 of 32 dagen */
const LV=['Net geleerd','Begint te zitten','Ken je goed','Zit vast'],lvl=b=>b<2?0:b<4?1:b<6?2:3;
const known=()=>Object.entries(net().srs).filter(([k])=>dict().has(k)).map(([k,v])=>({t:dict().get(k),...v}));
const due=()=>known().filter(w=>w.d<=day());

/* ---------- Geluid ---------- */
const voice=()=>{try{return speechSynthesis.getVoices().find(v=>v.lang.replace('_','-').startsWith(S.lang))}catch(e){}};
const noVoice=()=>{try{return speechSynthesis.getVoices().length>0&&!voice()}catch(e){return true}};
const canHear=()=>S.pref.sound&&!noVoice();
const hush=()=>{try{speechSynthesis.cancel()}catch(e){}};
function speak(t,slow){if(!S.pref.sound)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(plain(t));u.lang=L().code;const v=voice();if(v)u.voice=v;u.rate=slow?.6:.92;speechSynthesis.speak(u)}catch(e){}}

/* ---------- Kaart ---------- */
/* Per zone een eigen kaart met vier lange lijnen. Eén tekening, per zone gespiegeld, zodat ze niet hetzelfde zijn.
   b = lijnnummer, p = bochten, s = de vijf stations */
const NET=[
 {b:[28,66],p:[[28,66],[56,66],[190,200],[270,200],[338,132]],s:[[78,88],[122,132],[212,200],[290,180],[338,132]]},
 {b:[310,24],p:[[310,24],[310,50],[120,240],[120,380]],s:[[294,66],[263,97],[198,162],[120,256],[120,380]]},
 {b:[160,24],p:[[160,24],[160,80],[250,170],[250,380]],s:[[160,62],[183,103],[250,236],[250,280],[250,380]]},
 {b:[24,300],p:[[24,300],[170,300],[190,320],[338,320]],s:[[68,300],[158,300],[204,320],[290,320],[338,320]]}];
const bocht=(p,r=16)=>p.reduce((d,b,i)=>{const a=p[i-1],c=p[i+1];if(!a)return 'M'+b;if(!c)return d+'L'+b;
 const naar=q=>{const x=q[0]-b[0],y=q[1]-b[1],l=Math.hypot(x,y),t=Math.min(r,l/2)/l;return[b[0]+x*t,b[1]+y*t].map(v=>v.toFixed(1))};return d+`L${naar(a)}Q${b} ${naar(c)}`},'');
/* lange stationsnamen over twee regels */
const breek=t=>{if(t.length<13||!t.includes(' '))return[t];const w=t.split(' ');let best=[t],m=99;for(let i=1;i<w.length;i++){const r=[w.slice(0,i).join(' '),w.slice(i).join(' ')],l=Math.max(...r.map(x=>x.length));if(l<m){m=l;best=r}}return best};
const meet=(()=>{const c=document.createElement('canvas').getContext('2d');return t=>{c.font='600 9.5px Archivo,Arial,sans-serif';return c.measureText(t).width}})();
/* zoekt voor elke naam de plek met de minste overlap met lijnen, stations en andere namen */
function namen(net){const H=11,punt=net.flatMap(g=>{const o=[];g.p.forEach((a,i)=>{const b=g.p[i+1];if(b){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);for(let k=0;k<=n;k++)o.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,4])}});return[...o,...g.s.map(q=>[...q,6]),...[[-8,0],[8,0]].map(d=>[g.b[0]+d[0],g.b[1],11])]});
 const alle=net.flatMap(g=>g.s.map((q,i)=>{const r=breek(g.l.s[i]),w=Math.max(...r.map(meet))+1,h=r.length*H;
  const opt=[0,4].flatMap(e=>[[1,0],[-1,0],[0,-1],[0,1],[1,-1],[1,1],[-1,-1],[-1,1]].map(v=>[...v,e,0])).concat([-14,14].flatMap(v=>[[0,-1,0,v],[0,1,0,v]])).map(([a,b,e,v],k)=>{const d=(a&&b?6:9)+e,x=q[0]+a*d-(a<0?w:a?0:w/2)+v,y=q[1]+b*d-(b<0?h:b?0:h/2);
   const buiten=Math.max(0,4-x)+Math.max(0,x+w-356)+Math.max(0,4-y)+Math.max(0,y+h-396);
   return{x,y,w,h,a,kost:k*.4+buiten*40+punt.reduce((n,[u,v,m])=>n+(u>x-m&&u<x+w+m&&v>y-m&&v<y+h+m?(m===4?20:40):0),0)}});
  return{r,g,i,opt,kies:0}}));
 const raak=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)+3)*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)+1);
 /* veel verschillende beginstanden proberen en de beste houden */
 let best=1e9,keus,zaad=7;const kans=()=>(zaad=zaad*16807%2147483647)/2147483647;
 for(let p=0;p<40;p++){for(const t of alle)t.kies=p?kans()*20|0:0;
  for(let n=0;n<6;n++)for(const t of alle){let m=1e9;t.opt.forEach((o,k)=>{const c=o.kost+alle.reduce((z,u)=>z+(u===t?0:raak(o,u.opt[u.kies])),0);if(c<m){m=c;t.kies=k}})}
  const som=alle.reduce((z,t,a)=>z+t.opt[t.kies].kost+alle.reduce((y,u,b)=>y+(b>a?raak(t.opt[t.kies],u.opt[u.kies]):0),0),0);if(som<best){best=som;keus=alle.map(t=>t.kies)}}
 alle.forEach((t,i)=>{t.kies=keus[i]});
 return alle.map(t=>({...t.opt[t.kies],r:t.r,g:t.g,i:t.i,H}))}
const onthoud={};const plekken=(z,net)=>{const k=S.lang+z+'|'+(document.fonts?.check('600 9.5px Archivo')?1:0);return(onthoud[k]??=namen(net)).map(t=>({...t,g:net.find(g=>g.l===t.g.l)}))};
function map(z,act){const n=net(),nx=nextStop(),fx=z%2,fy=z%3===2,sp=([x,y])=>[fx?360-x:x,fy?404-y:y];
 const lijnen=ZONES[z].l.map((l,j)=>({l,on:n.on.includes(l.id),b:sp(NET[j].b),p:NET[j].p.map(sp),s:NET[j].s.map(sp)})),orde=[...lijnen].sort((a,b)=>a.on-b.on),k=g=>g.on?g.l.c:'var(--grijs)';
 return `<svg class="map" viewBox="0 0 360 404" aria-hidden="true">${plattegrond(S.lang)}
 ${orde.map(g=>`<g data-a="${act}" data-v="${g.l.id}"><path class="rand" d="${bocht(g.p)}"/><path class="l" d="${bocht(g.p)}" stroke="${k(g)}"/></g>`).join('')}
 ${orde.map(g=>g.s.map(([x,y],i)=>`${nx&&nx.l===g.l&&nx.i===i?`<circle cx="${x}" cy="${y}" r="11" fill="${g.l.c}" opacity=".35"/>`:''}<circle cx="${x}" cy="${y}" r="4.4" fill="${stDone(g.l,i)?'var(--ink)':'var(--bg)'}" stroke="${k(g)}" stroke-width="2.4"/>`).join('')
  +`<g data-a="${act}" data-v="${g.l.id}"><rect x="${g.b[0]-17}" y="${g.b[1]-11}" width="34" height="22" rx="6" fill="${k(g)}"/><text x="${g.b[0]}" y="${g.b[1]+4.5}" text-anchor="middle" style="fill:${g.on?g.l.ci:'var(--bg)'};font-weight:800;font-size:12.5px">${no(g.l)}</text></g>`).join('')}
 ${plekken(z,lijnen).map(t=>t.r.map((r,q)=>`<text class="n${t.g.on?'':' uit'}" x="${t.a>0?t.x:t.a<0?t.x+t.w:t.x+t.w/2}" y="${(t.y+8.7+q*t.H).toFixed(1)}" text-anchor="${t.a>0?'start':t.a<0?'end':'middle'}">${r}</text>`).join('')).join('')}</svg>
 <div class="leg">${lijnen.map(g=>`<button data-a="${act}" data-v="${g.l.id}" class="${g.on?'':'uit'}" style="${col(g.l)}">${bul(g.l)}<span>${g.l.t}${g.on?'':'<small>Niet gekozen</small>'}</span></button>`).join('')}</div>`}
const kaarten=act=>ZONES.map((z,i)=>z.l.some(l=>net().on.includes(l.id))?`<section class="zk"><h2>${z.t}</h2>${map(i,act)}</section>`:'').join('');

/* ---------- De metro: een kop met lijnnummer en een wagon per rit; gehaalde ritten kleuren in ---------- */
function train(l,done,n=RIDES){const G=128,h=n*G,g='#39434f',
 stel=x=>`<rect x="${x}" y="41" width="22" height="4" rx="1.5" fill="#11151a"/><circle cx="${x+5}" cy="45" r="3.4" fill="#59636e"/><circle cx="${x+17}" cy="45" r="3.4" fill="#59636e"/>`,
 deur=x=>`<rect x="${x}" y="8" width="30" height="31" rx="1.5" fill="#d3d9de"/><rect x="${x+3}" y="11" width="10.5" height="15" rx="1.5" fill="${g}"/><rect x="${x+16.5}" y="11" width="10.5" height="15" rx="1.5" fill="${g}"/><path d="M${x+15} 8V39" stroke="#8b96a1"/>`,
 car=(i,on)=>{const x=i*G;return `<g ${on?'':'opacity=".3"'}>${stel(x+12)}${stel(x+90)}<rect x="${x}" y="3" width="124" height="38" rx="4" fill="#eef1f3" stroke="#9aa5af"/><rect x="${x+8}" y="11" width="32" height="13" rx="2" fill="${g}"/><rect x="${x+84}" y="11" width="32" height="13" rx="2" fill="${g}"/>${on?`<rect x="${x+.5}" y="28" width="123" height="6" fill="${l.c}"/>`:''}${deur(x+47)}</g>`};
 return `<svg class="metro" viewBox="-1 0 ${h+126} 49" aria-hidden="true">${Array.from({length:n},(_,i)=>car(n-1-i,i<done)).join('')}${stel(h+12)}${stel(h+76)}
  <path d="M${h+4} 3H${h+74}C${h+96} 3 ${h+110} 17 ${h+120} 34Q${h+123} 41 ${h+116} 41H${h+4}Q${h} 41 ${h} 37V7Q${h} 3 ${h+4} 3Z" fill="#eef1f3" stroke="#9aa5af"/><path d="M${h+.5} 28H${h+116.5}Q${h+118} 31 ${h+119.5} 34H${h+.5}Z" fill="${l.c}"/>
  <path d="M${h+66} 11H${h+76}Q${h+92} 11 ${h+103} 24H${h+66}Z" fill="${g}"/><text x="${h+32}" y="24" text-anchor="middle" fill="#262c34" style="font:800 17px Archivo,Arial,sans-serif">${l.rev?'':no(l)}</text></svg>`}
let rode='';
function depot(){const x=nextStop();if(!x)return `<div class="spoor"><div class="in">${train({c:L().c,rev:1},RIDES)}</div></div>`;
 const d=full(x.l)?rides(x.l,x.i):0,key=S.lang+x.l.id+x.i+d,go=rode!==key;rode=key;
 return `<div class="spoor${go?' aan':''}"><button class="in" data-a="les" data-v="${x.l.id}:${x.i}" aria-label="Stap in bij ${x.l.s[x.i]}, ${d} van ${full(x.l)?RIDES:1} ritten gehaald">${train(x.l,d,full(x.l)?RIDES:1)}</button></div>`}

/* ---------- Bouwstenen ---------- */
const SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4zM15.5 9a4.5 4.5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12"/></svg>';
const TABS=[['home','Vandaag','<path d="M6 4h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM4 11h16M8 21l2-3M16 21l-2-3"/>'],['map','Lijnen','<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5V13l5 5h4.5"/>'],['words','Woorden','<path d="M4 5h10a3 3 0 0 1 3 3v12H7a3 3 0 0 1-3-3zM8 10h5M8 14h5M20 8v12"/>'],['set','Instellingen','<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>']];
const nav=()=>`<nav class="nav" style="${colT()}" aria-label="Hoofdmenu">${depot()}<div class="in tabs">${TABS.map(([v,t,i])=>`<button data-a="go" data-v="${v}" ${(S.view==='volg'?'map':S.view)===v?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg>${t}</button>`).join('')}</div></nav>`;
/* vlag: [kleur, x, y, breedte, hoogte] op 30 x 20 */
const FLAG={it:[['#008c45',0,0,10,20],['#fff',10,0,10,20],['#cd212a',20,0,10,20]],es:[['#aa151b',0,0,30,20],['#f1bf00',0,5,30,10]],fr:[['#002654',0,0,10,20],['#fff',10,0,10,20],['#ce1126',20,0,10,20]],de:[['#000',0,0,30,7],['#d00',0,6.67,30,7],['#ffce00',0,13.33,30,6.67]]};
const vlag=k=>`<svg class="vl" viewBox="0 0 30 20" aria-hidden="true">${FLAG[k].map(([c,x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('')}</svg>`;
const flag=()=>`<button class="flag" data-a="go" data-v="pick" aria-label="Je leert ${L().nl}. Andere taal kiezen">${vlag(S.lang)}</button>`;
const top=(t,b='')=>`<div class="top" style="${colT()}"><div class="in"><h1>${t}</h1>${b}${flag()}</div></div>`;
/* gekozen lijnen: in eigen volgorde als die is ingesteld, anders in de volgorde van het net */
const onLines=()=>{const n=net();return n.eigen?n.on.map(id=>LINES.find(l=>l.id===id)).filter(Boolean):LINES.filter(l=>n.on.includes(l.id))};
function nextStop(){for(const l of onLines()){const i=l.s.findIndex((_,i)=>has(l,i)&&!stDone(l,i));if(i>=0)return{l,i}}}
const many=(n,a,b)=>`${n} ${n===1?a:b}`;
const opt=(k,v,t,d,on)=>`<button data-a="pref" data-v="${k}:${v}" aria-pressed="${on}"><i></i><span><b>${t}</b><small>${d}</small></span></button>`;
const prefs=()=>{const p=S.pref;return `<div style="${colT()}">
 <section class="q"><h2>Wat wil je leren?</h2><p class="mut">Dit geldt voor nieuwe ritten.</p><div class="ch">${opt('what','beide','Woorden en zinnen','4 woorden en 2 zinnen per rit',p.what==='beide')}${opt('what','woorden','Alleen woorden','4 woorden per rit',p.what==='woorden')}${opt('what','zinnen','Alleen zinnen','2 zinnen per rit, met meer oefening',p.what==='zinnen')}</div></section>
 <section class="q"><h2>Hoe oefen je graag?</h2><p class="mut">Kies er één of meer.</p><div class="ch m">${opt('how','typen','Typen','Je schrijft het antwoord zelf, dit oefen je dan het meest',p.how.includes('typen'))}${opt('how','bouwen','Bouwen','Je legt letters of woorden in de juiste volgorde',p.how.includes('bouwen'))}${opt('how','kiezen','Kiezen','Je kiest uit een paar antwoorden',p.how.includes('kiezen'))}</div></section>
 <section class="q"><h2>Wil je geluid?</h2><p class="mut">${p.sound&&noVoice()?`Dit apparaat heeft geen ${L().nl}e stem. Daarom krijg je nu geen luisteroefeningen.`:'Je lessen passen zich hierop aan.'}</p><div class="ch">${opt('sound','1','Met geluid','Je hoort de uitspraak en krijgt luisteroefeningen',p.sound)}${opt('sound','0','Zonder geluid','Alles gaat met lezen en schrijven, ook in de trein',!p.sound)}</div></section></div>`};

/* ---------- Schermen ---------- */
let wf=-1,wq='',kaart=false,openL='';const openZ=new Set([0]);
const wordRows=()=>{const q=bare(wq),ws=known().filter(w=>(wf<0||lvl(w.b)===wf)&&(!q||bare(w.t.a[0]+' '+w.t.nl).includes(q))).sort((a,b)=>a.b-b.b||a.t.a[0].localeCompare(b.t.a[0]));
 return ws.length?ws.map(w=>`<div class="wd">${S.pref.sound?`<button class="spk" data-a="say" data-v="${esc(w.t.a[0])}" aria-label="Luister">${SPK}</button>`:''}<div><b lang="${S.lang}">${esc(plain(w.t.a[0]))}</b><small>${esc(w.t.nl)}</small></div><span class="pip" role="img" aria-label="${LV[lvl(w.b)]}">${LV.map((_,i)=>`<i class="${i<=lvl(w.b)?'y':''}"></i>`).join('')}</span></div>`).join(''):'<p class="mut" style="padding:16px 0">Geen woorden gevonden.</p>'};
/* grote metro voor het welkomstscherm: neutraal rijtuig met een band in de kleuren van alle talen */
let nr=0;
function metro(cs){const id='romp'+nr++,E='#262c34',glas='#39434f',deur=x=>`<rect x="${x}" y="66" width="156" height="292" rx="10" fill="#d9dee3"/>${[x+8,x+82].map(v=>`<rect x="${v}" y="76" width="66" height="282" rx="6" fill="#eef1f3"/><rect x="${v+9}" y="92" width="48" height="142" rx="8" fill="${glas}"/>`).join('')}<path d="M${x+78} 76V358" stroke="${E}" stroke-width="3"/>`,
 raam=(x,w)=>`<rect x="${x}" y="92" width="${w}" height="122" rx="12" fill="${glas}"/><path d="M${x+w*.62} 92h${w*.16}l-46 122h-${w*.16}z" fill="#fff" opacity=".07"/>`,
 stel=x=>`<rect x="${x}" y="376" width="190" height="20" rx="6" fill="#0f1317"/>${[x+42,x+148].map(v=>`<circle cx="${v}" cy="394" r="22" fill="#0f1317"/><circle cx="${v}" cy="394" r="9" fill="#59636e"/>`).join('')}`,
 romp='M-900 34H1330C1440 34 1500 120 1548 262Q1574 340 1572 352Q1570 376 1540 376H-900Z';
 return `<defs><clipPath id="${id}"><path d="${romp}"/></clipPath></defs>
 <g class="rijdt">${stel(1240)}${stel(640)}${stel(60)}<path d="${romp}" fill="#eef1f3"/><g clip-path="url(#${id})"><rect x="-900" y="34" width="2500" height="16" fill="#c9d0d6"/>
 ${cs.map((c,i)=>`<rect x="-900" y="${262+i*52/cs.length}" width="2500" height="${52/cs.length+.5}" fill="${c}"/>`).join('')}<rect x="-900" y="352" width="2500" height="26" fill="#c9d0d6"/>
 ${raam(-40,230)}${deur(230)}${raam(426,230)}${raam(676,230)}${deur(946)}${raam(1142,120)}
 <path d="M1300 92H1352C1408 92 1448 138 1480 214H1312Q1300 214 1300 202Z" fill="${glas}"/><path d="M1372 94L1326 214H1356L1398 102Z" fill="#fff" opacity=".07"/><path d="M1500 318H1572V334H1512Q1500 334 1500 326Z" fill="#fff"/></g></g>`}
const TALEN=Object.values(LANG).map(l=>l.c);
const grote=(cs=TALEN)=>`<div class="groot" aria-hidden="true"><svg viewBox="0 0 1640 420" preserveAspectRatio="xMaxYMax slice">${metro(cs)}<path d="M-900 417H1640" stroke="#7b8590" stroke-width="5"/></svg></div>`;
const icoon=()=>`<svg class="ico" viewBox="1180 -10 440 440" role="img" aria-label="App-icoon van Linea"><rect x="1180" y="-10" width="440" height="440" fill="#262c34"/>${metro(TALEN)}</svg>`;

/* uitleg beginscherm */
let toest=/android/i.test(navigator.userAgent)?'android':'iphone';
const STAP={iphone:['Open deze pagina in Safari.','Tik op het deelicoon: een vierkantje met een pijl omhoog. Zie je het niet? Tik dan eerst op de drie puntjes.','Kies “Zet op beginscherm”. Staat er “Open als webapp”? Laat dat dan aan staan.','Tik op “Voeg toe”. De metro staat nu tussen je apps.'],
 android:['Open deze pagina in Chrome.','Tik op de drie puntjes rechtsboven.','Kies “Toevoegen aan startscherm” of “App installeren”.','Bevestig je keuze. De metro staat nu tussen je apps.']};
let terug='welkom';
const V={
welkom:()=>`<div class="wel on"><div class="in kop"><b>Linea</b></div>${grote()}
 <div class="in"><h1>Welkom aan boord</h1><p>Leer een taal zoals je de metro neemt. Kies je lijnen, stap in en kom elke rit een halte verder.</p><div class="row"><button class="btn" data-a="go" data-v="pick">Stap in</button>${los()?'':'<button class="btn alt" data-a="go" data-v="thuis">Zet op je beginscherm</button>'}</div></div></div>`,
thuis:()=>`<div class="top" style="--c:#4a5663;--ci:#fff"><div class="in"><h1>Op je beginscherm</h1><button data-a="go" data-v="${terug}">Terug</button></div></div><div class="in page nar" style="--c:#5f6d7b">
 <div class="app">${icoon()}<p>Zo open je Linea als een gewone app, met een eigen icoon en zonder adresbalk.</p></div>
 <div class="seg" role="group" aria-label="Kies je telefoon"><button data-a="toest" data-v="iphone" aria-pressed="${toest==='iphone'}">iPhone</button><button data-a="toest" data-v="android" aria-pressed="${toest==='android'}">Android</button></div>
 <ol class="halte">${STAP[toest].map(t=>`<li>${t}</li>`).join('')}</ol>
 <section class="card"><h2>Je voortgang staat op je telefoon</h2><p>Je lijnen, woorden en stempels worden opgeslagen op het apparaat waarop je leert. Je hebt dus geen account nodig.</p>${SERVER?'<p>Alleen als je een herinnering aanzet of een bericht stuurt, gaat er iets naar een server.</p>':''}<p>Op een ander apparaat begin je opnieuw. Wis je de gegevens van je browser of verwijder je de app, dan is je voortgang weg. Bij Instellingen kun je een reservekopie bewaren.</p>${toest==='iphone'?'<p><strong>Zet de app het liefst op je beginscherm voordat je begint.</strong> Je iPhone neemt voortgang uit Safari niet mee naar de app.</p>':''}</section></div>`,
pick:()=>`<div class="pick"><header><div class="in"><h1>Wat is de bestemming?</h1><p class="mut">Kies een taal. Elke taal heeft een eigen metronet.</p></div></header>
 <div class="signs">${Object.entries(LANG).map(([k,l])=>`<button class="sign" data-a="lang" data-v="${k}" style="${col(l)}" ${af(k)?'':'disabled'}><svg viewBox="0 0 100 100" aria-hidden="true">${l.art}</svg><span class="in"><b lang="${k}">${l.city}</b><span class="tl">${vlag(k)}${l.nl}${af(k)?'':` ${soon}`}${S.net[k]?.ready?` · ${many(S.net[k].on.length,'lijn','lijnen')}`:''}</span></span></button>`).join('')}</div></div>`,
lines:()=>{const n=net(),k=n.on.length;return top('Kies je metrolijnen')+
 `<div class="in page nar">${n.ready?'':`<label class="name">Hoe heet je?<input id="nm" maxlength="30" autocomplete="given-name" placeholder="Je naam komt terug in de zinnen" value="${esc(S.name)}"></label>`}
 <h2>Wat wil je leren?</h2><p class="mut" style="margin:4px 0 14px">Open een zone en zet aan wat je wilt leren. Je kunt dit later altijd wijzigen.</p>${ZONES.map((z,i)=>{const c=z.l.filter(l=>n.on.includes(l.id)).length;return `<details class="zone" data-z="${i}" ${openZ.has(i)?'open':''}><summary><h3>${z.t}</h3><span>${c?`${c} gekozen`:''}</span></summary><div>${z.l.map(l=>`<button class="tog" data-a="tog" data-v="${l.id}" aria-pressed="${n.on.includes(l.id)}" style="${col(l)}">${bul(l)}<div><b>${l.t}</b><small>${l.d}${full(l)?'':'. Binnenkort'}</small></div><span class="sw"></span></button>`).join('')}<button class="lnk" data-a="zone" data-v="${i}">${c===z.l.length?'Alles in deze zone uitzetten':'Hele zone kiezen'}</button></div></details>`}).join('')}</div>
 <div class="foot"><div class="in"><span>${k?many(k,'lijn','lijnen')+' gekozen':'Kies minstens één lijn'}</span><button class="btn" data-a="go" data-v="${n.ready?'map':'pref'}" ${k?'':'disabled'}>${n.ready?'Klaar':'Verder'}</button></div></div>`},
pref:()=>top('Hoe leer je graag?','<button data-a="go" data-v="lines">Terug</button>')+`<div class="in page nar">${prefs()}<p class="mut">Je kunt dit later altijd aanpassen bij Instellingen.</p></div><div class="foot"><div class="in"><span></span><button class="btn" data-a="open">Naar mijn metronet</button></div></div>`,
home:()=>{const x=nextStop(),d=due().length,kn=known().length,s=streak(),t=day(),wd=(new Date().getDay()+6)%7;
 const hero=x?`<section class="card hero" style="${col(x.l)}"><div><p class="ln">${bul(x.l)}${x.l.t}</p><h2>${x.l.s[x.i]}</h2>${full(x.l)?`<p>Rit ${rides(x.l,x.i)+1} van ${RIDES}</p>`:''}</div><div class="trip" aria-hidden="true">${x.l.s.map((_,i)=>`<i class="${stDone(x.l,i)?'d':i===x.i?'n':''}"></i>`).join('')}</div><button class="btn" data-a="les" data-v="${x.l.id}:${x.i}">Stap in</button></section>`
 :`<section class="card hero" style="${colT()}"><div><h2>${onLines().some(full)?'Je hebt alles gehaald wat er nu is':'Je lijnen komen binnenkort'}</h2><p>${onLines().some(full)?'Nieuwe stations volgen. Herhaal ondertussen je woorden.':'Deze lijnen zijn nog in aanbouw. Kies er een bij die al rijdt, zoals M1, Eerste woorden.'}</p></div><button class="btn" data-a="go" data-v="lines">Lijnen kiezen</button></section>`;
 return top(S.name.trim()?`Ciao, ${esc(S.name.trim())}`.replace('Ciao',{it:'Ciao',es:'Hola',fr:'Salut',de:'Hallo'}[S.lang]):L().city)+`<div class="in page today">${hero}
 <section class="card"><h3>${kn?(d?many(d,'woord of zin','woorden en zinnen')+' om te herhalen':'Je bent bij met herhalen'):'Herhalen'}</h3><p class="mut">${kn?(d?'Een korte ronde houdt ze vers.':'Je mag altijd extra oefenen.'):'Na je eerste rit komen je woorden hier terug, net voordat je ze vergeet.'}</p>${kn?`<button class="btn ${d?'':'alt'}" data-a="rev">${d?'Herhaal nu':'Toch oefenen'}</button>`:''}</section>
 ${S.pref.streak?`<section class="kaart" style="${colT()}"><header><h3>Rittenkaart</h3><span lang="${S.lang}">${L().city}</span></header>
  <div class="vak">${['ma','di','wo','do','vr','za','zo'].map((n,i)=>{const dd=day(i-wd),y=S.days.includes(dd);return `<div class="${dd===t?'t':''}"><span>${n}</span>${y?`<svg viewBox="0 0 44 44" role="img" aria-label="geoefend" style="transform:rotate(${[-12,8,-6,11,-9,6,-14][i]}deg)"><circle cx="22" cy="22" r="20"/><circle cx="22" cy="22" r="16" class="d"/><text x="22" y="27">${+dd.slice(8)}</text></svg>`:`<b>${+dd.slice(8)}</b>`}</div>`}).join('')}</div>
  <footer><strong>${s?many(s,'oefendag','oefendagen')+' in je reeks':'Je eerste stempel krijg je na een rit'}</strong><p>Twee dagen rust mag, dan loopt je reeks gewoon door.</p></footer></section>`:''}</div>`+nav()},
map:()=>{const x=nextStop(),on=onLines(),nu=on.filter(full),st=on.filter(l=>!full(l));
 const lijst=()=>`${nu.map(l=>{const g=l.s.filter((_,i)=>stDone(l,i)).length;return `<details class="strip" id="s-${l.id}" style="${col(l)}" ${l.id===(openL||(x?.l||nu[0]).id)?'open':''}><summary>${bul(l)}<div><h3>${l.t}</h3><small>${l.d}</small></div></summary><div class="stops">${l.s.map((s,i)=>{const nx=x&&x.l===l&&x.i===i,r=rides(l,i),ex=extras(l,i).length;return `<button class="stop${stDone(l,i)?' done':''}${nx?' nx':''}" data-a="les" data-v="${l.id}:${i}"><i></i><em>${s}${r&&r<RIDES?`<small>${r} van ${RIDES} ritten</small>`:ex?`<small>Nog ${many(ex,'extra rit','extra ritten')} als je wilt</small>`:''}</em>${nx?'<span>Stap in</span>':''}</button>`}).join('')}</div></details>`}).join('')}
 ${st.length?`<section class="straks"><h2>Binnenkort</h2><p class="mut">Deze lijnen heb je gekozen. Ze gaan open zodra de lessen klaar zijn.</p>${st.map(l=>`<div id="s-${l.id}" style="${col(l)}">${bul(l)}<div><b>${l.t}</b><small>${l.d}</small></div></div>`).join('')}</section>`:''}`;
 return top('Mijn lijnen')+`<div class="in page nar" style="${colT()}"><div class="seg" role="group" aria-label="Weergave"><button data-a="wg" data-v="lijst" aria-pressed="${!kaart}">Lijst</button><button data-a="wg" data-v="kaart" aria-pressed="${kaart}">Kaart</button></div>
 <div class="acties">${on.length>1?'<button data-a="go" data-v="volg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4"/></svg>Volgorde aanpassen</button>':''}<button data-a="go" data-v="lines"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Lijnen kiezen</button></div>
 ${kaart?kaarten('mapgo')+'<p class="mut">Donkere stations heb je gehaald. Zones waarin je nog geen lijn hebt gekozen, zie je hier niet.</p>':lijst()}</div>`+nav()},
volg:()=>{const on=onLines(),pijl=(l,i,d)=>`<button class="pijl" data-a="schuif" data-v="${l.id}:${d}" aria-label="${l.t} ${d<0?'omhoog':'omlaag'}" ${on[i+d]?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d<0?'M12 19V5M6 11l6-6 6 6':'M12 5v14M6 13l6 6 6-6'}"/></svg></button>`;
 return top('Volgorde','<button data-a="go" data-v="map">Klaar</button>')+`<div class="in page nar"><p class="mut">De bovenste lijn komt het eerst. Bij Vandaag stap je steeds in op de eerste lijn die nog niet af is.</p>
 <ol class="volg">${on.map((l,i)=>`<li data-id="${l.id}"><span class="greep" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg></span>${bul(l)}<div><b>${l.t}</b>${full(l)?'':'<small>Binnenkort</small>'}</div>${pijl(l,i,-1)}${pijl(l,i,1)}</li>`).join('')}</ol>
 ${net().eigen?'<button class="lnk" data-a="gewoon">Terug naar de standaardvolgorde</button>':''}<p role="status" class="stil" id="vs"></p></div>`+nav()},
words:()=>{const w=known(),d=due().length,c=LV.map((_,i)=>w.filter(x=>lvl(x.b)===i).length),m=Math.max(1,...c);
 return top('Mijn woorden')+`<div class="in page nar" style="${colT()}">${w.length?`<section class="card"><h2>${many(w.length,'woord of zin','woorden en zinnen')} geleerd</h2><div class="lv">${LV.map((t,i)=>`<button data-a="wf" data-v="${i}" aria-pressed="${wf===i}"><span>${t}</span><span><u style="width:${100*c[i]/m}%"></u></span><span>${c[i]}</span></button>`).join('')}</div><button class="btn" data-a="rev">${d?`Herhaal ${Math.min(d,10)} ${d===1?'kaart':'kaarten'}`:'Oefen je zwakste woorden'}</button></section>
 <label class="name" style="margin:24px 0 6px">Zoek een woord<input id="wq" type="search" autocomplete="off" value="${esc(wq)}"></label><div id="wl">${wordRows()}</div>`
 :`<section class="card"><h2>Hier komt je woordenlijst</h2><p>Na elke rit zie je welke woorden je kent en hoe goed ze al zitten.</p><button class="btn" data-a="go" data-v="home">Naar je eerste rit</button></section>`}</div>`+nav()},
set:()=>top('Instellingen')+`<div class="in page nar">${prefs()}<section class="q" style="${colT()}"><h2>Je reeks</h2><p class="mut">Je krijgt nooit meldingen over je reeks.</p><div class="ch">${opt('streak','1','Reeks tonen','Je ziet je oefendagen bij Vandaag',S.pref.streak)}${opt('streak','0','Reeks verbergen','Je oefent zonder te tellen',!S.pref.streak)}</div></section>
 ${herinner()}
 <section class="q"><label class="name">Je naam<input id="nm" maxlength="30" autocomplete="given-name" value="${esc(S.name)}"></label><h2 style="margin-bottom:12px">Je leert ${L().nl}</h2><button class="btn alt" data-a="go" data-v="pick">Andere taal kiezen</button></section>
 ${SERVER?'<section class="q"><h2>Idee of probleem?</h2><p class="mut">Mis je een lijn, heb je een tip of werkt er iets niet? Laat het weten.</p><button class="btn alt" data-a="reactie">Bericht schrijven</button></section>':''}
 <section class="q" id="kopie"><h2>Reservekopie</h2><p class="mut">Je voortgang staat alleen op dit apparaat. Bewaar een kopie als bestand, bijvoorbeeld als je een nieuwe telefoon krijgt.</p>${melding?`<p role="status"><strong>${melding}</strong></p>`:''}<div class="row"><button class="btn alt" data-a="bewaar">Kopie bewaren</button><button class="btn alt" data-a="kiesKopie">Kopie terugzetten</button></div><input type="file" id="kopief" accept=".json,application/json" hidden></section>
 ${los()?'':`<section class="q"><h2>Linea op je beginscherm</h2><p class="mut">Open Linea als een gewone app, ook zonder internet.</p><button class="btn alt" data-a="go" data-v="thuis">Bekijk de uitleg</button></section>`}</div>`+nav(),
les:()=>{const l=R.l,e=R.q[R.i],pc=Math.round(100*R.i/R.q.length);
 return `<div class="les" style="${col(l)}"><div class="in ltop"><button class="x" data-a="go" data-v="${R.from}" aria-label="Les stoppen">×</button><div class="trk"><i style="width:${pc}%"></i><b style="left:${pc}%">${train(l,0,0)}</b></div></div><div class="ex"><div class="in">${e.k==='intro'?intro(e):E[e.k](e)}</div></div>
 <div class="fb" id="fb"><div class="in">${['intro','paren'].includes(e.k)?'':'<button class="lnk" data-a="weet">Weet ik niet</button>'}<button class="btn" id="main" data-a="${['intro','paren'].includes(e.k)?'nxt':'chk'}" ${e.k==='intro'?'':'disabled'}>${['intro','paren'].includes(e.k)?'Verder':'Controleer'}</button></div></div></div>`},
vertrek:()=>`<button class="wel vertrek" data-a="gaan" style="${col(R.l)}"><span class="in kop">${bul(R.l)}<b>${R.l.t}</b></span>${grote([R.l.c])}<span class="in"><small>Volgend station</small><strong>${R.l.s[R.st]}</strong><span class="p">Een station bestaat uit ${RIDES} korte ritten.</span></span></button>`,
end:()=>{const f=full(R.l),more=f&&R.k<RIDES-1,s=streak(),rev=R.l.rev,ex=f&&!more?extras(R.l,R.st):[];return `<div class="wel on" style="${col(R.l)}"><div class="in kop">${rev?'<b>Herhalen</b>':`${bul(R.l)}<b>${R.l.s[R.st]}</b>`}</div>${grote([R.l.c])}<div class="in"><h1 lang="${S.lang}">${L().done}</h1><p>${rev?`Je hebt ${many(R.n,'kaart','kaarten')} herhaald.`:more?`Rit ${R.k+1} van ${RIDES} gehaald.`:R.k<RIDES?'Station gehaald.':'Extra rit gehaald.'} ${R.bad.size?`${many(R.bad.size,'woord of zin komt','woorden en zinnen komen')} morgen nog eens terug.`:'Alles in één keer goed.'}${S.pref.streak&&s>1?` Je reeks staat op ${s} oefendagen.`:''}</p><div class="row end">${more?`<button class="btn" data-a="les" data-v="${R.l.id}:${R.st}:${R.k+1}">Volgende rit</button>`:''}<button class="btn ${more?'alt':''}" data-a="go" data-v="${R.from}">Klaar</button>${ex.length?`<button class="btn alt" data-a="les" data-v="${R.l.id}:${R.st}:${ex[0]}">Extra rit</button>`:''}</div></div></div>`}};

/* ---------- Oefeningen: kiezen, bouwen of typen; h = op gehoor ---------- */
const toks=s=>s.replace(/[.,!?¿¡]/g,'').split(/\s+/).filter(Boolean);
const chars=()=>`<div class="row">${[...L().ch].map(c=>`<button class="chr" data-a="chr" data-v="${c}">${c}</button>`).join('')}</div>`;
const field=`<textarea id="ans" rows="2" enterkeyhint="go" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Jouw antwoord"></textarea>`;
const hear=t=>S.pref.sound?`<div class="row"><button class="btn alt" data-a="say" data-v="${esc(t)}">Luister</button><button class="btn alt" data-a="slow" data-v="${esc(t)}">Langzaam</button></div>`:'';
const ask=(e,t,h)=>e.h?`<p class="mut">${h}</p><h2>Wat hoor je?</h2>${hear(e.it.a[0])}<button class="lnk" data-a="deaf">Ik kan nu niet luisteren</button>`:`<p class="mut">${t}</p><h2>${esc(e.it.nl)}</h2>`;
const opts=b=>`<div class="row">${b.map(w=>`<button class="tile" aria-pressed="false" lang="${S.lang}" data-a="opt" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
const intro=e=>`<p class="mut">${e.it.w?'Nieuw woord':'Nieuwe zin'}</p><div class="big"><b lang="${S.lang}">${esc(plain(e.it.a[0]))}</b><span>${esc(e.it.nl)}</span></div>${e.it.note?`<p>${esc(e.it.note)}</p>`:''}${hear(e.it.a[0])}`;
const E={
kiezen:e=>ask(e,`Kies het juiste antwoord in het ${L().nl}`,'Luister en kies')+opts(e.b),
bouwen:e=>ask(e,`${e.let?'Leg de letters goed':'Bouw de zin'} in het ${L().nl}`,e.let?'Luister en leg de letters goed':'Luister en bouw de zin')+`<div class="row line ${e.let?'let':''}" id="ln"></div><div class="row ${e.let?'let':''}" id="bk">${e.b.map((w,i)=>`<button class="tile" lang="${S.lang}" data-a="tile" data-v="${i}">${esc(w)}</button>`).join('')}</div>`,
paren:e=>`<p class="mut">Koppelen</p><h2>Tik de paren aan</h2><div class="paren">${e.l.map((x,i)=>[[x,plain(x.a[0]),'v',S.lang],[e.r[i],e.r[i].nl,'n','nl']].map(([y,t,z,g])=>`<button class="tile" aria-pressed="false" lang="${g}" data-a="paar" data-z="${z}" data-v="${esc(y.k)}">${esc(t)}</button>`).join('')).join('')}</div>`,
typen:e=>ask(e,`Typ in het ${L().nl}`,'Luister en typ')+field+chars()};
let R=null;
/* maakt een oefening; pool = andere kaarten voor de foute antwoorden */
function mk(it,k,pool,h){const e={k,it,h};
 const others=mix([...pool].filter(y=>y.k!==it.k&&y.nl!==it.nl)),a=plain(it.a[0]);
 if(k==='kiezen')e.b=mix([a,...[...new Set(others.filter(y=>y.w===it.w).map(y=>plain(y.a[0])))].filter(w=>!it.a.includes(w)).slice(0,it.w?3:2)]);
 if(k==='bouwen'){const t=toks(a);
  if(t.length<2||it.w&&t.length<4){e.let=1;e.b=mix([...a.replace(/[\s.,!?¿¡-]/g,'')])}
  else{const h=new Set(t.map(w=>w.toLowerCase()));e.b=mix([...t,...others.filter(y=>!y.w).flatMap(y=>toks(plain(y.a[0]))).filter(w=>!h.has(w.toLowerCase())&&h.add(w.toLowerCase())).slice(0,3)])}}
 return e}
const paren=l=>({k:'paren',it:l[0],l,r:mix(l)});
const hows=()=>['kiezen','bouwen','typen'].filter(h=>S.pref.how.includes(h));
function begin(o){R={i:0,ch:[],bad:new Set(),seen:new Set(),from:S.view==='end'?R.from:S.view==='map'||S.view==='words'?S.view:'home',...o};const eerst=!o.l.rev&&!o.l.s.some((_,i)=>rides(o.l,i))&&!net().gezien?.includes(o.l.id)&&!matchMedia('(prefers-reduced-motion:reduce)').matches;S.view=eerst?'vertrek':'les';draw();scrollTo(0,0);if(eerst){(net().gezien??=[]).push(o.l.id);save();const r=R;setTimeout(()=>{if(R===r&&S.view==='vertrek')A.gaan()},2600)}}
function start(v){const [id,si,kk]=v.split(':'),l=LINES.find(x=>x.id===id),st=+si,k=kk?+kk:stDone(l,st)?extras(l,st)[0]??0:rides(l,st),its=lesson(l,st,k),q=[],hs=hows(),snd=canHear();
 const pool=full(l)?full(l)[st].map(x=>item(x[1],x[0],x[2])):its,only=full(l)&&S.pref.what==='zinnen';
 /* opbouw: een nieuw item, het vorige meteen oefenen, dan koppelen, dan alles nog eens met de zwaarste vorm; bij typen typ je alles dus minstens twee keer */
 const zwaar=hs.at(-1),ws=its.filter(x=>x.w),zs=its.filter(x=>!x.w),h=Math.ceil(ws.length/2),orde=ws.length&&zs.length?[...ws.slice(0,h),zs[0],...ws.slice(h),...zs.slice(1)]:its;
 const eerst=it=>(only?hs:[!it.w&&hs.includes('bouwen')?'bouwen':zwaar]).forEach(h=>q.push(mk(it,h,pool)));
 orde.forEach((it,i)=>{q.push({k:'intro',it});if(i)eerst(orde[i-1])});eerst(orde.at(-1));
 if(hs.includes('kiezen')&&ws.length>3)q.push(paren(ws));
 else if(zwaar==='typen'&&hs.includes('bouwen'))mix(ws).slice(0,2).forEach(it=>q.push(mk(it,'bouwen',pool)));
 /* de zinnen komen twee keer in de laatste ronde, samen met die van de vorige rit */
 const oud=k&&full(l)&&S.pref.what!=='woorden'?zinnen(l,st,k-1).filter(x=>net().srs[x.k]):[];
 const r1=mix(its),r2=mix([...zs,...oud]);if(r2.length>1&&r2[0].k===r1.at(-1).k)r2.push(r2.shift());
 [...r1,...r2].forEach((it,i)=>q.push(mk(it,zwaar,pool,snd&&i%3===1)));
 begin({l,st,k,q})}
function review(){const d=due(),w=(d.length?d:known()).sort((a,b)=>a.b-b.b||(a.d<b.d?-1:1)).slice(0,10),hs=hows(),snd=canHear(),pool=[...dict().values()];if(!w.length)return;
 const q=mix(w).map((x,i)=>mk(x.t,hs.at(i%4===3?0:-1),pool,snd&&i%3===1)),ws=w.map(x=>x.t).filter(x=>x.w);
 if(hs.includes('kiezen')&&ws.length>3)q.splice(4,0,paren(mix(ws).slice(0,5)));
 begin({l:{rev:1,c:L().c,ci:L().ci},st:0,k:0,n:w.length,q})}

const LIDW={it:/^(il|lo|la|i|gli|le|un|uno|una) |^(l|un)'/,es:/^(el|la|los|las|un|una|unos|unas) /,fr:/^(le|la|les|un|une|des) |^l'/,de:/^(der|die|das|ein|eine) /};
const norm=s=>s.toLowerCase().replace(/[’`´]/g,"'").replace(/[.,!?¿¡;:-]/g,' ').replace(/\s+/g,' ').trim();
const bare=s=>norm(s).replace(/ß/g,'ss').replace(/œ/g,'oe').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function lev(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]}
function check(weet){const e=R.q[R.i],right=e.it.a.map(plain);
 const x=e.k==='bouwen'?R.ch.map(i=>e.b[i]).join(e.let?'':' '):e.k==='kiezen'?R.opt:$('#ans').value;
 if(!weet&&(!x||!norm(x)))return;
 const sq=s=>e.let?norm(s).replace(/ /g,''):norm(s);
 let ok=!weet&&right.some(a=>sq(a)===sq(x)),note='';
 if(!ok&&!weet&&e.k==='typen'){const art=s=>norm(s).replace(LIDW[S.lang],''),z=e.it.w&&right.find(a=>art(a)!==norm(a)&&bare(art(a))===bare(x)),h=right.find(a=>bare(a)===bare(x)),t=right.find(a=>a.length>9&&lev(bare(a),bare(x))===1);
  if(z){ok=true;note='Leer het lidwoord erbij: '+z}else if(h){ok=true;note='Let op de accenten: '+h}else if(t){ok=true;note='Kleine typfout. Juist is: '+t}}
 vast();const n=net(),k=e.it.k;R.seen.add(k);
 if(!ok){if(!R.bad.has(k)){const o=n.srs[k];n.srs[k]={b:Math.max(1,(o?.b||1)-1),d:day(1)};R.bad.add(k);save()}R.q.push({...e})}
 $$('.ex button:not([data-a=say]):not([data-a=slow])').forEach(b=>b.disabled=true);
 const veld=$('#ans'),tikt=veld&&document.activeElement===veld;if(veld){veld.enterKeyHint='next';if(!tikt)veld.disabled=true}
 const full=plain(e.it.a[0]),f=$('#fb');f.className='fb '+(ok?'ok':'bad');
 f.innerHTML=`<div class="in"><div class="msg" role="status"><h3>${ok?'Goed!':'Nog niet goed'}</h3><p>${esc(ok?note||full:'Juist is: '+full)}</p>${e.h?`<p>${esc(e.it.nl)}</p>`:''}${ok?'':'<p class="mut">Deze komt straks nog een keer terug.</p>'}${SERVER?'<button class="lnk" data-a="fout">Klopt dit niet?</button>':''}</div><button class="btn" id="main" data-a="nxt">Verder</button></div>`;
 if(!tikt)$('#main').focus();if(!e.h||!ok)speak(full)}
/* koppelen: tik links en rechts aan; een foute keuze telt niet mee */
function paar(v,b){const e=R.q[R.i],aan=z=>$(`.paren [data-z=${z}][aria-pressed=true]`);vast();
 $$(`.paren [data-z=${b.dataset.z}]`).forEach(x=>x.setAttribute('aria-pressed',x===b));if(b.dataset.z==='v')speak(b.textContent);
 const l=aan('v'),n=aan('n');if(!l||!n)return;const goed=l.dataset.v===n.dataset.v;
 for(const x of [l,n]){x.setAttribute('aria-pressed','false');x.classList.remove('mis');if(goed){x.disabled=true;x.classList.add('klaar')}else{void x.offsetWidth;x.classList.add('mis')}}
 if(goed&&!$('.paren .tile:not(:disabled)')){$('#main').disabled=false;$('#main').focus()}}
function next(){R.i++;R.ch=[];R.opt=null;
 if(R.i>=R.q.length){const n=net();
  for(const k of R.seen)if(!R.bad.has(k)){const o=n.srs[k];if(!o||o.d<=day()||!R.l.rev){const b=!o?1:o.d<=day()?Math.min(6,o.b+1):o.b;n.srs[k]={b,d:o&&o.d>day()?o.d:day([1,2,4,8,16,32][b-1])}}}
  if(!S.days.includes(day()))S.days.push(day());
  if(SERVER&&M.adres)stuur('/geoefend',{adres:M.adres}).catch(()=>{});
  if(!R.l.rev){if(full(R.l)){if(R.k<RIDES){const y=R.l.id+':'+R.st;n.rides[y]=Math.max(n.rides[y]||0,R.k+1)}}else if(!n.done.includes(R.l.id))n.done.push(R.l.id)}
  S.view='end'}draw()}
/* de oefening staat midden op het scherm; vanaf de eerste tik blijft ze op haar plek staan */
function vast(){const i=$('.ex .in');if(!i||i.style.paddingTop)return;const y=i.firstElementChild.getBoundingClientRect().top-i.getBoundingClientRect().top;i.style.paddingTop=y+'px';i.style.alignContent='start'}
/* met het toetsenbord open past de les in het stuk scherm dat overblijft */
const vv=window.visualViewport;
function pas(){if(vv.scale>1.05)return;const st=document.documentElement.style,open=innerHeight-vv.height>120;
 document.documentElement.classList.toggle('kb',open);
 if(open){st.setProperty('--vh',vv.height+'px');st.setProperty('--vt',vv.offsetTop+'px')}else{st.removeProperty('--vh');st.removeProperty('--vt')}
 const t=$('#ans');if(open&&t&&document.activeElement===t)t.scrollIntoView({block:'nearest'})}
if(vv)for(const k of ['resize','scroll'])vv.addEventListener(k,pas);
function tiles(){const e=R.q[R.i];$('#ln').innerHTML=R.ch.map(i=>`<button class="tile" lang="${S.lang}" data-a="untile" data-v="${i}">${esc(e.b[i])}</button>`).join('');
 $$('#bk .tile').forEach((b,i)=>b.classList.toggle('used',R.ch.includes(i)));$('#main').disabled=!R.ch.length}

function draw(){if(['les','end','vertrek'].includes(S.view)&&!R)S.view='home';if(!S.lang&&!['welkom','thuis'].includes(S.view))S.view='pick';
 save();app.innerHTML=V[S.view]();app.style.height=['pick','end','welkom','vertrek'].includes(S.view)?'100%':'';
 if(S.view==='les'){const e=R.q[R.i];if(e.k==='intro'||e.h)speak(e.it.a[0]);$('#ans')?.focus()}}
const keep=(f,q)=>{const y=scrollY;f();draw();scrollTo(0,y);if(q)$(q)?.focus({preventScroll:true})};
/* staat de app al op het beginscherm? */
const los=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
/* reservekopie: alle voortgang als bestand, en weer terug */
let melding='';
const klopt=o=>o&&typeof o==='object'&&o.net&&typeof o.net==='object'&&!Array.isArray(o.net)&&Array.isArray(o.days)&&Object.entries(o.net).every(([k,n])=>LANG[k]&&n&&Array.isArray(n.on)&&(!n.rides||Object.values(n.rides).every(Number.isFinite))&&(!n.srs||Object.values(n.srs).every(x=>x&&Number.isFinite(x.b)&&/^\d{4}-\d\d-\d\d$/.test(x.d))));
async function bewaar(){const f=new File([JSON.stringify({app:'linea',...S,view:'home'})],`linea-voortgang-${day()}.json`,{type:'application/json'});
 try{if(los()&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}
async function herstel(f){try{const o=JSON.parse(await f.text());if(!klopt(o))throw 0;
  if((S.days.length||Object.keys(S.net).length)&&!confirm('Je voortgang op dit apparaat wordt vervangen door de reservekopie. Doorgaan?'))return;
  S={name:String(o.name||'').slice(0,30),lang:af(o.lang)?o.lang:null,view:'set',net:o.net,days:o.days.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)),pref:{...S.pref,...o.pref}};
  if(!Array.isArray(S.pref.how)||!S.pref.how.length)S.pref.how=['kiezen','bouwen','typen'];melding='Je voortgang is teruggezet.'}
 catch(e){melding='Dit bestand is geen reservekopie van Linea.'}
 draw();$('#kopie')?.scrollIntoView({block:'center'});melding=''}
/* ---------- Server: herinneringen en reacties (alleen als SERVER is ingevuld) ---------- */
async function stuur(pad,o){const c=new AbortController(),t=setTimeout(()=>c.abort(),15e3);
 try{const a=await fetch(SERVER+pad,{signal:c.signal,...(o&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)})});if(!a.ok)throw Error(a.status);return await a.json()}finally{clearTimeout(t)}}
/* herinnering hoort bij dit apparaat, dus los van de voortgang en de reservekopie */
const MK='linea-melding';let M={tijd:'19:00',adres:''},mBezig=false,mFout='';
try{M={...M,...JSON.parse(localStorage.getItem(MK)||'{}')}}catch(e){}
const mBewaar=()=>{try{localStorage.setItem(MK,JSON.stringify(M))}catch(e){}};
const kanMelden=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const iOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const geoefend=()=>S.days.includes(day());
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone;
const herinner=()=>{if(!SERVER)return '';let b;
 if(!kanMelden())b=iOS()&&!los()?`<p>Op een iPhone of iPad werkt dit alleen als Linea op je beginscherm staat.</p><button class="btn alt" data-a="go" data-v="thuis">Bekijk de uitleg</button>`:'<p>Deze browser kan geen herinneringen tonen.</p>';
 else if(Notification.permission==='denied')b='<p>Je hebt meldingen van Linea geblokkeerd. Zet ze weer aan bij de instellingen van je telefoon of browser.</p>';
 else b=`<label class="name">Hoe laat?<input id="mt" type="time" required value="${M.tijd}"></label><button class="btn alt" data-a="${M.adres?'meldUit':'meldAan'}" ${mBezig?'disabled':''}>${mBezig?'Even wachten':M.adres?'Herinnering uitzetten':'Herinnering aanzetten'}</button>`;
 return `<section class="q" id="herinner"><h2>Herinnering</h2><p class="mut">${M.adres?`Staat aan. Je krijgt om ${M.tijd} een melding, behalve op dagen dat je al hebt geoefend.`:'Hooguit één melding per dag, en alleen als je die dag nog niet hebt geoefend.'}</p>${mFout?`<p role="alert"><strong>${mFout}</strong></p>`:''}${b}<p class="mut klein">Hiervoor bewaart een server het meldingsadres van je apparaat, het tijdstip en je tijdzone. Zet je de herinnering uit, dan wordt dat gewist.</p></section>`};
const mToon=()=>{if(S.view==='set')keep(()=>{},'#herinner .btn')};
async function meldAan(){if(mBezig)return;mBezig=true;mFout='';
 try{const vraag=Notification.requestPermission();if(await vraag!=='granted'){mBezig=false;mToon();return}
  mToon();const reg=await navigator.serviceWorker.ready,{sleutel}=await stuur('/sleutel');
  const k=Uint8Array.from(atob(sleutel.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  let sub=await reg.pushManager.getSubscription();const oud=sub?.options?.applicationServerKey;
  if(sub&&oud&&String(new Uint8Array(oud))!==String(k)){await sub.unsubscribe();sub=null}
  sub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});
  await stuur('/melding',{adres:sub.endpoint,tijd:M.tijd,zone:zone(),geoefend:geoefend()});M.adres=sub.endpoint;M.zone=zone();mBewaar()}
 catch(e){mFout='Aanzetten lukt nu niet. Controleer je internet en probeer het opnieuw.'}
 mBezig=false;mToon()}
async function meldUit(){if(mBezig)return;mBezig=true;mFout='';mToon();
 try{await stuur('/melding/uit',{adres:M.adres});const reg=await navigator.serviceWorker.ready;await (await reg.pushManager.getSubscription())?.unsubscribe();M.adres='';mBewaar()}
 catch(e){mFout='Uitzetten lukt nu niet. Controleer je internet en probeer het opnieuw.'}
 mBezig=false;mToon()}
async function meldTijd(t){if(!/^\d\d:\d\d$/.test(t)||t===M.tijd)return;const oud=M.tijd;M.tijd=t;mFout='';
 if(M.adres)try{await stuur('/melding',{adres:M.adres,tijd:t,zone:zone(),geoefend:geoefend()})}catch(e){M.tijd=oud;mFout='De nieuwe tijd is niet bewaard. Controleer je internet en probeer het opnieuw.'}
 mBewaar();if(S.view==='set')keep(()=>{},'#mt')}
/* bij het openen: klopt het meldingsadres nog, en is de tijdzone hetzelfde? */
async function meldCheck(){if(!SERVER||!M.adres||!kanMelden())return;
 try{const reg=await navigator.serviceWorker.ready,sub=Notification.permission==='granted'&&await reg.pushManager.getSubscription();
  if(!sub){const a=M.adres;M.adres='';mBewaar();if(S.view==='set')draw();await stuur('/melding/uit',{adres:a});return}
  if(sub.endpoint!==M.adres||zone()!==M.zone){const a=M.adres;await stuur('/melding',{adres:sub.endpoint,tijd:M.tijd,zone:zone(),geoefend:geoefend()});if(a!==sub.endpoint)await stuur('/melding/uit',{adres:a});M.adres=sub.endpoint;M.zone=zone();mBewaar()}}
 catch(e){}}

/* reactie: een venster boven de app, zodat je les gewoon blijft staan */
const SOORT=[['lijn','Idee voor een lijn'],['tip','Tip'],['probleem','Probleem']];
function reactie(plek){const d=document.createElement('dialog');d.className='re';d.setAttribute('aria-labelledby','reh');
 d.innerHTML=`<form><h2 id="reh">${plek?'Wat klopt er niet?':'Idee, tip of probleem'}</h2>${plek?`<p class="mut">${esc(plek)}</p>`:`<fieldset><legend>Waar gaat het over?</legend>${SOORT.map(([k,t],i)=>`<label><input type="radio" name="soort" value="${k}" ${i?'':'checked'}><span>${t}</span></label>`).join('')}</fieldset>`}
 <label class="name">${plek?'Wat zou er moeten staan?':'Je bericht'}<textarea name="tekst" rows="4" maxlength="2000" required></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
 <p class="mut klein">Je bericht is anoniem, dus je krijgt geen antwoord. Zet er geen persoonlijke gegevens in.</p><p role="alert"></p><div class="row"><button class="btn">Versturen</button><button class="btn alt" type="button" data-x>Annuleren</button></div></form>`;
 document.body.append(d);d.addEventListener('close',()=>d.remove());d.addEventListener('click',e=>{if(e.target.closest('[data-x]'))d.close()});
 d.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target),t=f.get('tekst').trim(),b=d.querySelector('.btn'),fout=d.querySelector('[role=alert]');
  if(!t){fout.textContent='Schrijf eerst een bericht.';return}
  b.disabled=true;b.textContent='Even wachten';fout.textContent='';
  try{await stuur('/reactie',{soort:plek?'fout':f.get('soort'),tekst:t,website:f.get('website'),plek:plek||''});
   d.innerHTML='<h2 id="reh" tabindex="-1">Bedankt!</h2><p>Je bericht is verstuurd.</p><div class="row"><button class="btn" data-x>Sluiten</button></div>';d.querySelector('.btn').focus()}
  catch(x){b.disabled=false;b.textContent='Versturen';fout.textContent='Versturen lukt nu niet. Je bericht staat er nog, probeer het straks opnieuw.'}});
 d.showModal();d.querySelector('textarea').focus()}
/* eigen volgorde bewaren en melden */
function zetVolg(ids,id,q){keep(()=>{const n=net();n.on=ids;n.eigen=1},q);const i=ids.indexOf(id);$('#vs').textContent=`${LINES.find(l=>l.id===id).t} staat nu op plek ${i+1} van ${ids.length}.`}
/* slepen aan de greep */
app.addEventListener('pointerdown',ev=>{const g=ev.target.closest('.greep');if(!g||ev.button)return;ev.preventDefault();
 const li=g.closest('li'),ol=li.parentNode,oud=[...ol.children].map(x=>x.dataset.id)+'';let y0=ev.clientY,y=y0,raf=0;g.setPointerCapture(ev.pointerId);li.classList.add('sleep');
 /* de buren verhuizen, niet de gesleepte rij zelf: anders verliest de vinger zijn greep */
 const zet=()=>{const vorig=li.previousElementSibling,volgend=li.nextElementSibling,d=y-y0;
  if(volgend&&d>volgend.offsetHeight/2){const h=volgend.offsetHeight;li.before(volgend);y0+=h}else if(vorig&&-d>vorig.offsetHeight/2){const h=vorig.offsetHeight;li.after(vorig);y0-=h}
  li.style.transform=`translateY(${Math.max(li.previousElementSibling?-1e4:-8,Math.min(li.nextElementSibling?1e4:8,y-y0))}px)`};
 /* aan de rand van het scherm schuift de lijst mee */
 const rand=()=>{const s=y<90?-7:y>innerHeight-170?7:0;if(s){const v=scrollY;scrollBy(0,s);y0-=scrollY-v;zet()}raf=requestAnimationFrame(rand)};raf=requestAnimationFrame(rand);
 const mv=e=>{y=e.clientY;zet()},klaar=()=>{cancelAnimationFrame(raf);g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',klaar);g.removeEventListener('pointercancel',klaar);
  li.classList.remove('sleep');li.style.transform='';const ids=[...ol.children].map(x=>x.dataset.id);if(ids+''!==oud)zetVolg(ids,li.dataset.id)};
 g.addEventListener('pointermove',mv);g.addEventListener('pointerup',klaar);g.addEventListener('pointercancel',klaar)});
const A={
 schuif:v=>{const [id,d]=v.split(':'),ids=onLines().map(l=>l.id),i=ids.indexOf(id),j=i+ +d;[ids[i],ids[j]]=[ids[j],ids[i]];
  zetVolg(ids,id,`[data-v="${id}:${ids[j+ +d]?d:-d}"]`)},
 gewoon:()=>keep(()=>{delete net().eigen},'.volg .pijl:not(:disabled)'),
 meldAan,meldUit,reactie:()=>reactie(''),fout:()=>{const i=R.q[R.i].it;reactie(`${R.l.rev?'Herhalen':`Lijn ${no(R.l)}, ${R.l.s[R.st]}`}: ${plain(i.a[0])} = ${i.nl}`)},
 bewaar,kiesKopie:()=>$('#kopief').click(),
 lang:v=>{S.lang=v;wf=-1;wq='';A.go(net().ready?'home':'lines')},
 go:v=>{hush();if(v==='thuis')terug=S.view;S.view=v;draw();scrollTo(0,0)},
 tog:(v,b)=>keep(()=>{const n=net();n.on=n.on.includes(v)?n.on.filter(x=>x!==v):[...n.on,v]},b.closest('.tog')&&`.tog[data-v="${v}"]`),
 zone:v=>keep(()=>{const n=net(),ids=ZONES[v].l.map(l=>l.id),a=ids.every(i=>n.on.includes(i));n.on=n.on.filter(i=>!ids.includes(i));if(!a)n.on.push(...ids)},`.zone .lnk[data-v="${v}"]`),
 pref:v=>keep(()=>{const [k,x]=v.split(':'),p=S.pref;if(k==='how'){const h=p.how.includes(x)?p.how.filter(y=>y!==x):[...p.how,x];if(h.length)p.how=h}else p[k]=k==='what'?x:x==='1';if(v==='sound:1')speak({it:'Ciao!',es:'¡Hola!',fr:'Bonjour !',de:'Hallo!'}[S.lang])},`[data-v="${v}"]`),
 open:()=>{net().ready=1;A.go('home')},
 mapgo:v=>{if(!net().on.includes(v)){openZ.add(LINES.find(l=>l.id===v).z);return A.go('lines')}kaart=false;openL=v;draw();$('#s-'+v).scrollIntoView({block:'center'})},
 wg:v=>keep(()=>{kaart=v==='kaart'},`.seg [data-v="${v}"]`),
 toest:v=>keep(()=>{toest=v},`.seg [data-v="${v}"]`),
 wf:v=>keep(()=>{wf=wf===+v?-1:+v},`.lv [data-v="${v}"]`),
 gaan:()=>{S.view='les';draw()},
 les:start,rev:review,nxt:next,chk:()=>check(),weet:()=>check(1),paar,say:t=>speak(t),slow:t=>speak(t,1),
 deaf:()=>{R.q.slice(R.i).forEach(e=>e.h=false);R.ch=[];R.opt=null;hush();draw()},
 tile:v=>{const e=R.q[R.i];vast();R.ch.push(+v);tiles();if(!e.let&&!e.h)speak(e.b[v])},untile:v=>{R.ch=R.ch.filter(i=>i!==+v);tiles()},
 opt:(v,b)=>{R.opt=v;$$('.ex .tile').forEach(t=>t.setAttribute('aria-pressed',t===b));$('#main').disabled=false},
 chr:v=>{const t=$('#ans');t.setRangeText(v,t.selectionStart,t.selectionEnd,'end');t.focus();$('#main').disabled=false}};
app.addEventListener('click',ev=>{const b=ev.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset.v,b)});
app.addEventListener('toggle',ev=>{const z=ev.target.dataset?.z;if(z!=null)ev.target.open?openZ.add(+z):openZ.delete(+z)},true);
app.addEventListener('change',ev=>{if(ev.target.id==='mt')meldTijd(ev.target.value);if(ev.target.id==='kopief'&&ev.target.files[0])herstel(ev.target.files[0])});
app.addEventListener('input',ev=>{const t=ev.target;if(t.id==='nm'){S.name=t.value;save()}if(t.id==='ans')$('#main').disabled=!t.value.trim();if(t.id==='wq'){wq=t.value;$('#wl').innerHTML=wordRows()}});
/* Enter is in de les de hoofdknop: eerst Controleer, bij de volgende druk Verder. Wie met Tab naar een andere knop gaat, bedient met Enter die knop. */
let tab=false;
addEventListener('pointerdown',()=>tab=false,true);
addEventListener('keydown',ev=>{if(ev.key==='Tab')tab=true;
 if(ev.key!=='Enter'||ev.isComposing||!['les','end','vertrek'].includes(S.view)||$('dialog[open]'))return;
 const b=S.view==='les'?$('#main'):$(S.view==='end'?'.end .btn':'.vertrek'),t=ev.target.closest?.('button');
 if(tab&&t&&t!==b&&t.getAttribute('aria-pressed')!=='true')return;
 ev.preventDefault();if(b&&!b.disabled&&!ev.repeat)b.click()});
/* na het controleren blijft het toetsenbord open, maar het antwoord staat vast */
app.addEventListener('beforeinput',ev=>{if(ev.target.id==='ans'&&$('#main')?.dataset.a==='nxt')ev.preventDefault()});
try{speechSynthesis.getVoices()}catch(e){}
/* #welkom toont het welkomstscherm ook aan wie al begonnen is */
const hash=()=>{if(location.hash==='#welkom')S.view='welkom'};
addEventListener('hashchange',()=>{hash();draw()});hash();draw();
/* offline werken en voortgang niet laten opruimen door de browser */
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
navigator.storage?.persist?.().catch(()=>{});
meldCheck();
}
