import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import server,{volgende,goedAdres,verstuur} from '../src/index.js';

const SITE='https://voorbeeld.nl/linea/',Z='Europe/Amsterdam',iso=t=>new Date(t).toISOString().slice(0,16);
/* kleine namaak van D1 bovenop SQLite */
function d1(){
  const s=new DatabaseSync(':memory:');
  const prep=(q,a=[])=>({bind:(...b)=>prep(q,b),run:async()=>s.prepare(q).run(...a),all:async()=>({results:s.prepare(q).all(...a)}),first:async()=>s.prepare(q).get(...a)??null});
  return {prepare:q=>prep(q),batch:l=>Promise.all(l.map(x=>x.run()))};
}
const env={SITE,DB:d1(),WACHTWOORD:'geheim-woord'};
const post=(pad,o,origin='https://voorbeeld.nl')=>server.fetch(new Request('https://s.nl'+pad,{method:'POST',headers:{Origin:origin},body:JSON.stringify(o)}),env);

test('volgende keer, ook rond zomer- en wintertijd',()=>{
  assert.equal(iso(volgende('19:00',Z,Date.parse('2026-12-24T10:00Z'))),'2026-12-24T18:00');
  assert.equal(iso(volgende('19:00',Z,Date.parse('2026-12-24T18:00Z'))),'2026-12-25T18:00');
  assert.equal(iso(volgende('19:00',Z,Date.parse('2026-12-24T10:00Z'),true)),'2026-12-25T18:00');
  assert.equal(iso(volgende('19:00',Z,Date.parse('2027-03-27T20:00Z'))),'2027-03-28T17:00');
  assert.equal(iso(volgende('19:00',Z,Date.parse('2026-10-24T20:00Z'))),'2026-10-25T18:00');
  assert.equal(iso(volgende('08:15','America/New_York',Date.parse('2026-12-25T02:30Z'))),'2026-12-25T13:15');
  assert.ok(volgende('02:30',Z,Date.parse('2027-03-27T20:00Z'))>0);
});
test('alleen echte pushdiensten',()=>{
  assert.ok(goedAdres('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(goedAdres('https://web.push.apple.com/abc'));
  for(const a of ['http://fcm.googleapis.com/x','https://fcm.googleapis.com.fout.nl/x','https://fout.nl/','https://a@fcm.googleapis.com/',null])assert.ok(!goedAdres(a));
});
test('herinnering: aanzetten, versturen, oefenen, verlopen en uitzetten',async()=>{
  const goed='https://fcm.googleapis.com/fcm/send/goed',weg='https://web.push.apple.com/weg',tijd='19:00',zone=Z;
  assert.equal((await post('/melding',{adres:goed,tijd,zone})).status,200);
  assert.equal((await post('/melding',{adres:weg,tijd,zone})).status,200);
  assert.equal((await post('/melding',{adres:goed,tijd:'25:00',zone})).status,400);
  assert.equal((await post('/melding',{adres:goed,tijd,zone:'Mars/Hier'})).status,400);
  assert.equal((await post('/melding',{adres:goed,tijd,zone},'https://fout.nl')).status,403);
  const {volgende:nu}=await env.DB.prepare('SELECT volgende FROM melding WHERE adres=?').bind(goed).first();
  const echt=globalThis.fetch,naar=[];
  globalThis.fetch=async(a,o)=>{naar.push([a,o]);return new Response(null,{status:a===weg?410:201})};
  try{
    assert.equal(await verstuur(env,nu),2);assert.equal(naar.length,2);
    assert.equal(await verstuur(env,nu),0,'niet twee keer');
    /* handtekening klopt met de sleutel die de app krijgt */
    const [,t,k]=naar[0][1].headers.Authorization.match(/^vapid t=(.+), k=(.+)$/),[h,p,z]=t.split('.'),un=s=>Buffer.from(s,'base64url');
    const pk=await crypto.subtle.importKey('raw',un(k),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pk,un(z),Buffer.from(h+'.'+p)));
    assert.equal(JSON.parse(un(p)).aud,new URL(naar[0][0]).origin);
    assert.equal(await env.DB.prepare('SELECT * FROM melding WHERE adres=?').bind(weg).first(),null,'verlopen adres gewist');
  }finally{globalThis.fetch=echt}
  assert.equal((await (await post('/geoefend',{adres:goed})).json()).bekend,true);
  await post('/melding/uit',{adres:goed});
  assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM melding').first().then(r=>r.n),0);
});
test('reacties: bewaren, afschermen en veilig tonen',async()=>{
  assert.equal((await post('/reactie',{soort:'tip',tekst:'<script>x</script>',plek:'Lijn M1'})).status,200);
  assert.equal((await post('/reactie',{soort:'tip',tekst:'robot',website:'x'})).status,200);
  assert.equal((await post('/reactie',{soort:'constructor',tekst:'x'})).status,400);
  assert.equal((await post('/reactie',{soort:'tip',tekst:' '})).status,400);
  const kijk=w=>server.fetch(new Request('https://s.nl/reacties',{headers:w?{Authorization:'Basic '+btoa('x:'+w)}:{}}),env);
  assert.equal((await kijk()).status,401);assert.equal((await kijk('fout')).status,401);
  const t=await (await kijk('geheim-woord')).text();
  assert.ok(t.includes('&#60;script&#62;')&&!t.includes('<script>')&&!t.includes('robot'));
  assert.equal((await server.fetch(new Request('https://s.nl/reacties'),{...env,WACHTWOORD:''})).status,503);
});
