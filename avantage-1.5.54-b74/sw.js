// Service worker de l'application : fonctionnement hors connexion et notifications
const CACHE='avantage-9097ac753e';
const FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
const BASE=new URL('./',self.location).pathname,AIG='avantage-aiguille',PDFC='avantage-pdfjs-6.2.108';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'no-cache'})))).then(()=>self.skipWaiting()));});
// On efface les anciennes pages publiques et les versions données par la 1.5.53 : tout le monde a la même. La bêta garde ses propres réserves
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>(/^avantage-[0-9a-f]{10}$/.test(n)&&n!==CACHE)||/^avantage-v-/.test(n)).map(n=>caches.delete(n)))).then(()=>caches.open(AIG)).then(c=>c.delete(BASE+'version').then(()=>c.put(BASE+'sw',new Response('1')))).then(()=>self.clients.claim()));});
const attend=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
/** La page publique : réseau d'abord. Si rien n'arrive en quatre secondes, la dernière page connue s'ouvre et la nouvelle attend la fois suivante. */
async function racine(e){
  const c=await caches.open(CACHE),la=await c.match('index.html');
  const net=fetch(BASE,{cache:'no-cache',credentials:'same-origin'}).then(async x=>{if(!x.ok)return null;const p=c.put('index.html',x.clone()).catch(()=>0);if(la)await p;else e.waitUntil(p);return x;}).catch(()=>null);
  e.waitUntil(net);return la?await attend(net,4000)||la:await net||Response.error();
}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==self.location.origin||u.pathname.indexOf(BASE)!==0)return;
  const p=u.pathname.slice(BASE.length);
  if(r.mode==='navigate'){if(/^v\//.test(p))e.respondWith(Response.redirect(new URL(BASE,self.location).href));else if(p===''||p==='index.html')e.respondWith(racine(e));return;} // « v/… » n'existe plus : on revient à l'application
  if(/^(beta|videos|v)\//.test(p))return; // le réseau, sans intermédiaire
  if(/(^|\/)(pdf(\.worker)?\.min\.mjs|maplibre-gl-[\d.]+\.(js|css)|carte-geo-\d+\.js)$/.test(p)){e.respondWith(caches.open(PDFC).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res;}))));return;}
  e.respondWith(caches.open(CACHE).then(c=>c.match(r)).then(m=>m||fetch(r)));
});
// Notifications (Firebase Cloud Messaging) : message de la Ligue ou réponse à un signalement
const mienne=x=>x.url.indexOf(self.registration.scope)===0&&x.url.indexOf(self.registration.scope+'beta/')!==0;
self.addEventListener('push',e=>{let p={};try{p=e.data?e.data.json():{};}catch(x){try{p={data:{body:e.data.text()}};}catch(y){}}
  const d=Object.assign({},p.data||{},p.notification||{}),t=d.title||'Avantage';
  e.waitUntil(Promise.all([self.registration.showNotification(t,{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'avantage',renotify:true,data:{lien:d.lien||'',mid:d.mid||''}}),
    self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.filter(mienne).forEach(c=>c.postMessage({t:'avantage-msg'})))]));});
// Notification touchée : l'application s'ouvre là où mène le message
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{},l=d.lien||'msg',m=d.mid||'',sc=self.registration.scope;
  const url=sc+'?ouvrir='+encodeURIComponent(l)+(m?'&m='+encodeURIComponent(m):'');
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{const c=L.find(mienne);
    if(c){c.postMessage({t:'avantage-ouvrir',l:l,m:m});return c.focus().catch(()=>{});}return self.clients.openWindow(url);}));});
