// Service worker : fonctionnement hors connexion
const CACHE='avantage-beta-5833253cfb';
const FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
const PDFC='avantage-pdfjs-6.2.108'; // lecteur PDF et carte du Pilotage, mis en cache au premier usage
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE&&n!==PDFC&&n.startsWith('avantage-beta-')).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  if(r.mode==='navigate'){ // page : réseau d'abord (mises à jour), cache si hors ligne
    e.respondWith(fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put('index.html',c));}return res;}).catch(()=>caches.match('index.html')));return;}
  if(/\/(pdf(\.worker)?\.min\.mjs|maplibre-gl-[\d.]+\.(js|css)|carte-geo-\d+\.js)$/.test(new URL(r.url).pathname)){e.respondWith(caches.open(PDFC).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res;}))));return;}
  e.respondWith(caches.match(r).then(m=>m||fetch(r)));
});
// Notifications (Firebase Cloud Messaging) : message de la Ligue ou réponse à un signalement
self.addEventListener('push',e=>{let p={};try{p=e.data?e.data.json():{};}catch(x){try{p={data:{body:e.data.text()}};}catch(y){}}
  const d=Object.assign({},p.data||{},p.notification||{}),t=d.title||'Avantage';
  e.waitUntil(Promise.all([self.registration.showNotification(t,{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'avantage',renotify:true,data:{lien:d.lien||'',mid:d.mid||''}}),
    self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.forEach(c=>c.postMessage({t:'avantage-msg'})))]));});
// Notification touchée : l'application s'ouvre là où mène le message (un examen, les cas vidéo…), sinon sur l'accueil avec le message
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{},l=d.lien||'msg',m=d.mid||'',sc=self.registration.scope;
  const url=sc+'?ouvrir='+encodeURIComponent(l)+(m?'&m='+encodeURIComponent(m):'');
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{const c=L.find(x=>x.url.indexOf(sc)===0);
    if(c){c.postMessage({t:'avantage-ouvrir',l:l,m:m});return c.focus().catch(()=>{});}return self.clients.openWindow(url);}));});
