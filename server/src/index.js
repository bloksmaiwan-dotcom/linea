/* Kleine server voor Linea: verstuurt herinneringen en bewaart reacties.
   Meldingen gaan zonder inhoud de deur uit; de tekst staat in sw.js van de app. */

/* ---------- Database: tabellen en sleutels maakt de server zelf aan ---------- */
let klaar;
const start=db=>klaar??=db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS sleutel (id INTEGER PRIMARY KEY CHECK (id=1), publiek TEXT NOT NULL, prive TEXT NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS melding (id INTEGER PRIMARY KEY, adres TEXT NOT NULL UNIQUE, tijd TEXT NOT NULL, zone TEXT NOT NULL, volgende INTEGER NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS melding_volgende ON melding (volgende)'),
  db.prepare("CREATE TABLE IF NOT EXISTS reactie (id INTEGER PRIMARY KEY, soort TEXT NOT NULL, tekst TEXT NOT NULL, plek TEXT NOT NULL, datum INTEGER NOT NULL, klaar INTEGER NOT NULL DEFAULT 0)"),
  db.prepare('CREATE INDEX IF NOT EXISTS reactie_datum ON reactie (datum)'),
]).catch(e=>{klaar=undefined;throw e});

const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const EC={name:'ECDSA',namedCurve:'P-256'};
async function sleutels(db){
  let r=await db.prepare('SELECT publiek,prive FROM sleutel WHERE id=1').first();
  if(!r){
    const k=await crypto.subtle.generateKey(EC,true,['sign','verify']);
    await db.prepare('INSERT OR IGNORE INTO sleutel (id,publiek,prive) VALUES (1,?,?)')
      .bind(b64(await crypto.subtle.exportKey('raw',k.publicKey)),JSON.stringify(await crypto.subtle.exportKey('jwk',k.privateKey))).run();
    r=await db.prepare('SELECT publiek,prive FROM sleutel WHERE id=1').first();
  }
  return r;
}

/* ---------- Herinneringen ---------- */
/* alleen echte pushdiensten, zodat niemand de server naar andere adressen kan laten sturen */
const DIENST=/^(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
export function goedAdres(a){
  try{const u=new URL(a);return typeof a==='string'&&a.length<1000&&u.protocol==='https:'&&!u.port&&!u.username&&DIENST.test(u.hostname)}catch{return false}
}
const klokken=new Map();
function klok(zone){
  if(!klokken.has(zone))klokken.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}));
  return klokken.get(zone);
}
/* plaatselijke tijd, uitgedrukt alsof het UTC is */
function plaatselijk(ms,zone){
  const p=Object.fromEntries(klok(zone).formatToParts(ms).map(x=>[x.type,+x.value]));
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
}
/* eerstvolgende keer dat het in deze zone zo laat is; morgen=true slaat vandaag over */
export function volgende(tijd,zone,nu=Date.now(),morgen=false){
  const [u,m]=tijd.split(':').map(Number),hier=new Date(plaatselijk(nu,zone));
  for(let d=morgen?1:0;d<3;d++){
    const doel=Date.UTC(hier.getUTCFullYear(),hier.getUTCMonth(),hier.getUTCDate()+d,u,m);
    let t=doel-(plaatselijk(nu,zone)-Math.floor(nu/6e4)*6e4);
    t+=doel-plaatselijk(t,zone); /* zomer- en wintertijd */
    if(t>nu)return t;
  }
}
const goedeTijd=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const goedeZone=z=>{try{return typeof z==='string'&&z.length<60&&!!klok(z)}catch{return false}};

async function pas(sleutel,dienst,site){
  const e=new TextEncoder(),deel=o=>b64(e.encode(JSON.stringify(o)));
  const tekst=deel({typ:'JWT',alg:'ES256'})+'.'+deel({aud:dienst,exp:Math.floor(Date.now()/1000)+12*3600,sub:site});
  return tekst+'.'+b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},sleutel,e.encode(tekst)));
}
/* gratis Workers mogen 50 verzoeken per beurt doen; elke minuut 40 meldingen blijft daar ruim onder */
const PER_BEURT=40,TE_LAAT=2*36e5;
export async function verstuur(env,nu=Date.now()){
  const db=env.DB;await start(db);
  const {results}=await db.prepare('SELECT id,adres,tijd,zone,volgende FROM melding WHERE volgende<=? ORDER BY volgende LIMIT ?').bind(nu,PER_BEURT).all();
  if(!results.length)return 0;
  /* eerst de volgende keer vastleggen, zodat niemand dezelfde melding twee keer krijgt */
  const plan=JSON.stringify(results.map(r=>[r.id,volgende(r.tijd,r.zone,nu,false)]));
  await db.prepare('UPDATE melding SET volgende=(SELECT json_extract(j.value,\'$[1]\') FROM json_each(?1) j WHERE json_extract(j.value,\'$[0]\')=melding.id) WHERE id IN (SELECT json_extract(value,\'$[0]\') FROM json_each(?1))').bind(plan).run();
  const s=await sleutels(db),prive=await crypto.subtle.importKey('jwk',JSON.parse(s.prive),EC,false,['sign']),passen={},weg=[];
  await Promise.all(results.filter(r=>nu-r.volgende<TE_LAAT).map(async r=>{
    const dienst=new URL(r.adres).origin;
    try{
      const jwt=await(passen[dienst]??=pas(prive,dienst,env.SITE));
      const a=await fetch(r.adres,{method:'POST',redirect:'manual',headers:{TTL:'14400',Urgency:'normal',Authorization:`vapid t=${jwt}, k=${s.publiek}`}});
      if(a.status===404||a.status===410)weg.push(r.id);
      else if(a.status>=400)console.log('melding mislukt',a.status,dienst);
      await a.body?.cancel();
    }catch(e){console.log('melding mislukt',dienst,String(e))}
  }));
  if(weg.length)await db.prepare('DELETE FROM melding WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(weg)).run();
  return results.length;
}

/* ---------- Reacties ---------- */
const SOORT={lijn:'Idee voor een lijn',tip:'Tip',probleem:'Probleem',fout:'Fout in een les'};
const PER_DAG=300;
const esc=s=>String(s).replace(/[&<>"']/g,m=>'&#'+m.charCodeAt(0)+';');
async function gelijk(a,b){
  const h=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const [x,y]=await Promise.all([h(a),h(b)]);let v=0;for(let i=0;i<x.length;i++)v|=x[i]^y[i];return v===0;
}
async function mag(req,env){
  try{
    const [soort,code]=(req.headers.get('Authorization')||'').split(' ');
    if(soort!=='Basic')return false;
    const t=new TextDecoder().decode(Uint8Array.from(atob(code),c=>c.charCodeAt(0)));
    return await gelijk(t.slice(t.indexOf(':')+1),env.WACHTWOORD);
  }catch{return false}
}
async function lijst(db){
  const {results}=await db.prepare('SELECT * FROM reactie ORDER BY klaar, datum DESC LIMIT 300').all();
  const dag=new Intl.DateTimeFormat('nl-NL',{timeZone:'Europe/Amsterdam',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  return `<!DOCTYPE html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reacties op Linea</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:680px;margin:auto;padding:24px 20px}article{border-top:1px solid #8886;padding:16px 0}article p{margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}small{opacity:.75}.k{opacity:.55}button{font:inherit;min-height:44px;padding:0 16px;margin-right:8px}</style>
<h1>Reacties op Linea</h1>${results.length?results.map(r=>`<article class="${r.klaar?'k':''}"><strong>${esc(SOORT[r.soort]||r.soort)}</strong> <small>${dag.format(r.datum)}</small><p>${esc(r.tekst)}</p>${r.plek?`<p><small>${esc(r.plek)}</small></p>`:''}<form method="post"><input type="hidden" name="id" value="${r.id}"><button name="doe" value="${r.klaar?'open':'klaar'}">${r.klaar?'Weer openzetten':'Afgehandeld'}</button>${r.klaar?'<button name="doe" value="weg">Verwijderen</button>':''}</form></article>`).join(''):'<p>Er zijn nog geen reacties.</p>'}</html>`;
}

/* ---------- Verzoeken ---------- */
export default {
  async fetch(req,env){
    const u=new URL(req.url),pad=req.method+' '+u.pathname,bron=new URL(env.SITE).origin,db=env.DB;
    const kop={'Access-Control-Allow-Origin':bron,Vary:'Origin','Cache-Control':'no-store'};
    const zeg=(o,status=200)=>Response.json(o,{status,headers:kop});
    try{
      if(u.pathname==='/reacties'){
        const veilig={'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none';style-src 'unsafe-inline';form-action 'self'"};
        if(!env.WACHTWOORD||env.WACHTWOORD.length<8)return new Response('Stel eerst in Cloudflare een WACHTWOORD van minstens 8 tekens in.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
        if(!await mag(req,env))return new Response('Wachtwoord nodig',{status:401,headers:{'WWW-Authenticate':'Basic realm="Linea", charset="UTF-8"'}});
        await start(db);
        if(req.method==='POST'){
          if(req.headers.get('Origin')!==u.origin)return new Response('Niet toegestaan',{status:403});
          const f=await req.formData(),id=+f.get('id'),doe=f.get('doe');
          if(doe==='weg')await db.prepare('DELETE FROM reactie WHERE id=? AND klaar=1').bind(id).run();
          else await db.prepare('UPDATE reactie SET klaar=? WHERE id=?').bind(doe==='klaar'?1:0,id).run();
          return new Response(null,{status:303,headers:{Location:'/reacties'}});
        }
        return new Response(await lijst(db),{headers:veilig});
      }
      if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...kop,'Access-Control-Allow-Methods':'GET,POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'}});
      if(pad==='GET /')return zeg({linea:'ok'});
      if(pad==='GET /sleutel'){await start(db);return zeg({sleutel:(await sleutels(db)).publiek})}
      if(req.method!=='POST')return zeg({fout:'onbekend'},404);
      if(req.headers.get('Origin')!==bron)return zeg({fout:'niet toegestaan'},403);
      const tekst=await req.text();if(tekst.length>8000)return zeg({fout:'te lang'},413);
      let o;try{o=JSON.parse(tekst)}catch{}if(!o||typeof o!=='object')return zeg({fout:'ongeldig'},400);
      await start(db);
      switch(u.pathname){
        case '/melding':
          if(!goedAdres(o.adres)||!goedeTijd(o.tijd)||!goedeZone(o.zone))return zeg({fout:'ongeldig'},400);
          await db.prepare('INSERT INTO melding (adres,tijd,zone,volgende) VALUES (?1,?2,?3,?4) ON CONFLICT(adres) DO UPDATE SET tijd=?2,zone=?3,volgende=?4')
            .bind(o.adres,o.tijd,o.zone,volgende(o.tijd,o.zone,Date.now(),!!o.geoefend)).run();
          return zeg({ok:true});
        case '/geoefend':{ /* vandaag geen herinnering meer nodig */
          const r=await db.prepare('SELECT id,tijd,zone FROM melding WHERE adres=?').bind(String(o.adres)).first();
          if(r)await db.prepare('UPDATE melding SET volgende=? WHERE id=?').bind(volgende(r.tijd,r.zone,Date.now(),true),r.id).run();
          return zeg({ok:true,bekend:!!r})}
        case '/melding/uit':
          await db.prepare('DELETE FROM melding WHERE adres=?').bind(String(o.adres)).run();
          return zeg({ok:true});
        case '/reactie':{
          const t=typeof o.tekst==='string'?o.tekst.trim():'';
          if(!Object.hasOwn(SOORT,o.soort)||!t||t.length>2000)return zeg({fout:'ongeldig'},400);
          if(o.website)return zeg({ok:true}); /* onzichtbaar veld, alleen ingevuld door robots */
          const {n}=await db.prepare('SELECT COUNT(*) n FROM reactie WHERE datum>?').bind(Date.now()-864e5).first();
          if(n>=PER_DAG)return zeg({fout:'vol'},429);
          await db.prepare('INSERT INTO reactie (soort,tekst,plek,datum) VALUES (?,?,?,?)').bind(o.soort,t,String(o.plek||'').slice(0,300),Date.now()).run();
          return zeg({ok:true})}
      }
      return zeg({fout:'onbekend'},404);
    }catch(e){console.error(e);return zeg({fout:'storing'},500)}
  },
  async scheduled(_,env,ctx){ctx.waitUntil(verstuur(env))}
};
