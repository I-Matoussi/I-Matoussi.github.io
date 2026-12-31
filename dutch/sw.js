const CACHE = "vdm-v64";
const FILES = ["./", "index.html", "course.json", "manifest.json", "lion-192.png", "lion-512.png", "thumb.png", "figtree.woff2", "gabarito.woff2", "my.json", "lion-mark.png", "lion-m1.png", "lion-m2.png", "lion-m3.png", "lion-m4.png", "lion-m5.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"}))))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "vdm-photos" && k !== "vdm-state").map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method === "GET" && /(^|\.)wikimedia\.org$/.test(url.hostname)) {
    e.respondWith(caches.open("vdm-photos").then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))).catch(() => fetch(e.request)));
    return;
  }
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, {cache: "no-cache", credentials: "same-origin"}).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request).then(m => m || caches.match("index.html"))));
});

/* while the app is closed: the lion's mood on the icon and, if allowed, one message a day */
const LINES = {"1":[["Nog één lesje vandaag?","One more little lesson today?"],["Ik heb de thee al gezet.","I have already made the tea."],["Vijf minuten, en dan mag je gaan.","Five minutes, and then you may go."]],"2":[["Ik miste je gisteren.","I missed you yesterday."],["Waar was je gisteren?","Where were you yesterday?"],["Er is net een blaadje gevallen.","A petal has just fallen."]],"3":[["Het regent hier, en ik heb geen paraplu.","It is raining here, and I have no umbrella."],["Mijn manen hangen een beetje.","My mane is drooping a little."],["Ik heb je woorden voor je bewaard.","I have kept your words safe for you."]],"4":[["Mijn manen verwelken. Kom je me water geven?","My mane is wilting. Will you come and water me?"],["Ik praat nu maar met de tulp.","I am just talking to the tulip now."],["Eén les, en ik bloei weer.","One lesson, and I will bloom again."]],"5":[["Ik slaap. Maak me wakker als je terug bent.","I am asleep. Wake me when you are back."],["Het is winter in mijn hoofd. Eén les, en het dooit.","It is winter in my head. One lesson, and it thaws."],["De sneeuw ligt op mijn bril.","The snow is lying on my glasses."]]};
const dayStr = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
async function lion(now) {
  const c = await caches.open("vdm-state"), m = await c.match("state"); if (!m) return "none";
  const s = await m.json(); if (!s.last) return "none";
  const d = now || new Date(), t = dayStr(d), gap = Math.round((new Date(t + "T12:00") - new Date(s.last + "T12:00")) / 864e5), h = d.getHours();
  try { if (self.navigator.setAppBadge) gap > 1 ? await self.navigator.setAppBadge(Math.min(99, gap - 1)) : await self.navigator.clearAppBadge(); } catch (e) {}
  if (!s.call || gap < 1 || h < (gap === 1 ? 17 : 9) || h > 21) return "quiet";
  if (gap > 7 && gap % 7 || gap > 35) return "quiet";
  const p = await c.match("sent"); if (p && await p.text() === t) return "sent";
  const lv = gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 3 : gap < 7 ? 4 : 5, l = LINES[lv][gap % LINES[lv].length];
  await self.registration.showNotification(l[0], {body: l[1], lang: "nl", icon: "lion-m" + lv + ".png", badge: "lion-mark.png", tag: "lion", renotify: true});
  await c.put("sent", new Response(t)); return "shown " + lv;
}
self.addEventListener("periodicsync", e => { if (e.tag === "lion") e.waitUntil(lion()); });
self.addEventListener("message", e => { if (e.data && e.data.lion && e.ports[0]) e.waitUntil(lion(e.data.now ? new Date(e.data.now) : null).then(r => e.ports[0].postMessage(r), x => e.ports[0].postMessage("error " + x))); });
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(l => { const w = l.find(x => x.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow("./"); })); });
