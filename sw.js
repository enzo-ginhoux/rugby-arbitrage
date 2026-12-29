// Service worker de l'application : fonctionnement hors connexion, version de chacun, notifications
const CACHE='avantage-bbde98c630';
const FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
const BASE=new URL('./',self.location).pathname,AIG='avantage-aiguille',PDFC='avantage-pdfjs-6.2.108',VER=/^\d+\.\d+\.\d+$/;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'no-cache'})))).then(()=>self.skipWaiting()));});
// On n'efface que les anciennes pages publiques : la bêta et les autres versions ont leurs propres réserves
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>/^avantage-[0-9a-f]{10}$/.test(n)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>caches.open(AIG)).then(c=>c.put(BASE+'sw',new Response('1'))).then(()=>self.clients.claim()));});
const page=h=>new Response('<!DOCTYPE html><html lang="fr" style="background:#143642"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#143642"><title>Avantage</title><script>'+h+'</script>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
const attend=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
/** La page publique : réseau d'abord. Si rien n'arrive en quatre secondes, la dernière page connue s'ouvre et la nouvelle attend la fois suivante. */
async function racine(e,u){
  if(!u.searchParams.has('public')){
    const t=await (await caches.open(AIG)).match(BASE+'version'),v=t?await t.text():'';
    if(VER.test(v)&&await caches.match(BASE+'v/'+v+'/'))return page('location.replace("'+BASE+'v/'+v+'/"+location.search+location.hash)'); // sa version, tout de suite
  }
  const c=await caches.open(CACHE),la=await c.match('index.html');
  const net=fetch(BASE,{cache:'no-cache',credentials:'same-origin'}).then(async x=>{if(!x.ok)return null;const p=c.put('index.html',x.clone()).catch(()=>0);if(la)await p;else e.waitUntil(p);return x;}).catch(()=>null);
  e.waitUntil(net);return la?await attend(net,4000)||la:await net||Response.error();
}
/** Une version donnée : celle de l'appareil s'ouvre tout de suite. Si elle n'y est plus et que le réseau manque, on revient à la page publique. */
async function version(e,v){
  const k=BASE+'v/'+v+'/',c=await caches.open('avantage-v-'+v),m=await c.match(k);
  const net=fetch(k,{cache:'no-cache',credentials:'same-origin'}).then(async x=>{if(!x.ok)return null;await c.put(k,x.clone());return x;}).catch(()=>null);
  if(m){e.waitUntil(net);return m;}
  return await net||page('location.replace("'+BASE+'?public=1")');
}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==self.location.origin||u.pathname.indexOf(BASE)!==0)return;
  const p=u.pathname.slice(BASE.length);
  if(r.mode==='navigate'){const m=p.match(/^v\/(\d+\.\d+\.\d+)\/(index\.html)?$/);
    if(m)e.respondWith(version(e,m[1]));else if(p===''||p==='index.html')e.respondWith(racine(e,u));return;}
  if(/^(beta|videos|v)\//.test(p)||p==='version.json')return; // le réseau, sans intermédiaire
  if(/(^|\/)(pdf(\.worker)?\.min\.mjs|maplibre-gl-[\d.]+\.(js|css)|carte-geo-\d+\.js)$/.test(p)){e.respondWith(caches.open(PDFC).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res;}))));return;}
  e.respondWith(caches.open(CACHE).then(c=>c.match(r)).then(m=>m||fetch(r)));
});
// Notifications (Firebase Cloud Messaging) : message de la Ligue ou réponse à un signalement
const mienne=x=>x.url.indexOf(self.registration.scope)===0&&x.url.indexOf(self.registration.scope+'beta/')!==0;
self.addEventListener('push',e=>{let p={};try{p=e.data?e.data.json():{};}catch(x){try{p={data:{body:e.data.text()}};}catch(y){}}
  const d=Object.assign({},p.data||{},p.notification||{}),t=d.title||'Avantage';
  e.waitUntil(Promise.all([self.registration.showNotification(t,{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'avantage',renotify:true,data:{lien:d.lien||'',mid:d.mid||''}}),
    self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.filter(mienne).forEach(c=>c.postMessage({t:'avantage-msg'})))]));});
// Notification touchée : l'application s'ouvre là où mène le message, dans la version de la personne
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{},l=d.lien||'msg',m=d.mid||'',sc=self.registration.scope;
  const url=sc+'?ouvrir='+encodeURIComponent(l)+(m?'&m='+encodeURIComponent(m):'');
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{const c=L.find(mienne);
    if(c){c.postMessage({t:'avantage-ouvrir',l:l,m:m});return c.focus().catch(()=>{});}return self.clients.openWindow(url);}));});
