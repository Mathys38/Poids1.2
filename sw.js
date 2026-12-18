const CACHE="perte-de-poids-v2.0-r2";
const ASSETS=["./","./index.html","./style-v2.0.css","./app-v2.0.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icons/home.png","./icons/walk.png","./icons/menu.png","./icons/journal.png","./icons/progress.png","./icons/water.png","./icons/profile.png","./icons/settings.png","./icons/clock.png","./icons/bag.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&(k.startsWith("objectif")||k.startsWith("Objectif")||k.startsWith("perte-de-poids"))).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{const request=event.request;if(request.method!=="GET"||new URL(request.url).origin!==self.location.origin)return;event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)))}return response}).catch(async()=>await caches.match(request)||(request.mode==="navigate"?await caches.match("./index.html"):Response.error())));});

self.addEventListener("message",event=>{if(event.data&&event.data.type==="SKIP_WAITING")self.skipWaiting();});
