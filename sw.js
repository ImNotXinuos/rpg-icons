const CACHE="titans-rpg-tiwar-v34";
const SHELL=["./","./index.html","./game.js","./game-enhancements.js","./api-client.js","./data/game-config.json","./manifest.webmanifest","./assets/characters/hero_states.webp","./assets/equipment-layers/manifest.json","./assets/equipment-layers/voidwalker_hood.png","./assets/equipment-layers/voidwalker_mantle.png","./assets/equipment-layers/voidwalker_leggings.png","./assets/equipment-layers/voidwalker_boots.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin===self.location.origin && (url.pathname.startsWith("/api/") || url.pathname==="/healthz"))return;
  if(url.origin===self.location.origin){
    const appCode=url.pathname==="/" || /\.(?:html|js)$/.test(url.pathname);
    if(appCode){event.respondWith(fetch(req,{cache:"no-store"}).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}return res;}).catch(()=>caches.match(req).then(hit=>hit||caches.match("./index.html"))));return;}
    event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}return res;}).catch(()=>caches.match("./index.html"))));
  } else if(url.hostname==="raw.githubusercontent.com" && url.pathname.includes("/icons/")){
    event.respondWith(caches.match(req).then(hit=>hit||fetch(req,{mode:"no-cors"}).then(res=>{caches.open(CACHE).then(c=>c.put(req,res.clone()));return res;}).catch(()=>hit)));
  }
});