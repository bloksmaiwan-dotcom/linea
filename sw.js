/* Offline: eerst het netwerk (dan heb je altijd de nieuwste versie), na 3 seconden of zonder internet de bewaarde kopie.
   Komt er een bestand bij, zet het dan in FILES en hoog het nummer van CACHE op. */
const CACHE='linea-10',FILES=['./','style.css','data.js','steden.js','it.js','es.js','fr.js','de.js','app.js','manifest.webmanifest','fonts/archivo.woff2','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable.png'];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('linea-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(registration.scope))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE),key=r.mode==='navigate'?registration.scope:r.url;
  const net=fetch(r).then(x=>{if(x.ok)c.put(key,x.clone());return x});net.catch(()=>{});
  const oud=await c.match(key,{ignoreSearch:true});if(!oud)return net;
  return Promise.race([net.catch(()=>oud),new Promise(ok=>setTimeout(()=>ok(oud),3000))])})())});

/* dagelijkse herinnering; de server stuurt alleen een seintje, de tekst staat hier */
addEventListener('push',e=>e.waitUntil(registration.showNotification('Je metro staat klaar',{body:'Tijd voor een korte rit?',tag:'linea',lang:'nl',icon:'icons/icon-192.png'})));
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(c=>c.url.startsWith(registration.scope));return c?c.focus():clients.openWindow(registration.scope)}))});
