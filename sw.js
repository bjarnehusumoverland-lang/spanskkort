/* Sobremesas · service worker */
const VERSION = "sobremesas-v73";
const SHELL = [
  "./",
  "index.html",
  "app.html",
  "css/landing.css",
  "assets/familie-utklipp.png",
  "julekort/qr.png",
  "assets/mor.png",
  "assets/far.png",
  "css/style.css",
  "js/app.js",
  "js/spill.js",
  "js/viaje.js",
  "js/viaje-arte.js",
  "js/data/juego-b1.js",
  "js/data/juego-b2.js",
  "js/data/juego-c1.js",
  "js/data/juego-c2.js",
  "js/varsler.js",
  "js/push-config.js",
  "js/data/b1.js",
  "js/data/b2.js",
  "js/data/c1.js",
  "js/data/c2.js",
  "js/data/sabias.js",
  "js/data/ruta.js",
  "manifest.webmanifest",
  "icons/favicon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
];

importScripts("js/data/b1.js", "js/data/b2.js", "js/data/c1.js", "js/data/c2.js", "js/varsler.js", "js/push-config.js");

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(async (keys) => {
      // Ligger det en eldre utgave her, er dette en oppdatering og ikke første installasjon
      const upgrade = keys.some((k) => k.startsWith("sobremesas-v") && k !== VERSION);
      await Promise.all(keys.filter((k) => k !== VERSION && k !== "sobremesa-state" && k !== "sobremesa-fonts").map((k) => caches.delete(k)));
      await self.clients.claim();
      if (upgrade) await refreshClients();
    })
  );
});

/* Etter en oppdatering kjører sidene som alt er åpne, fortsatt den gamle
   utgaven. De får beskjed, og laster seg selv på nytt så snart det ikke
   forstyrrer (se reloadWhenIdle i app.js). En side som ikke svarer, er fra
   før denne ordningen fantes eller ligger i bakgrunnen, og lastes på nytt
   herfra. */
async function refreshClients() {
  const list = await self.clients.matchAll({ type: "window" });
  await Promise.all(list.map((c) => new Promise((done) => {
    const ch = new MessageChannel();
    const t = setTimeout(() => {
      if ("navigate" in c) c.navigate(c.url).catch(() => {});
      done();
    }, 1500);
    ch.port1.onmessage = () => { clearTimeout(t); done(); };
    try { c.postMessage({ type: "sobremesa-updated" }, [ch.port2]); } catch (err) { /* venter ut tiden */ }
  })));
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;

  // Fonter: cache først, hent ved behov
  if (url.hostname.includes("fonts.g")) {
    e.respondWith(
      caches.open("sobremesa-fonts").then(async (c) => {
        const hit = await c.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res.ok || res.type === "opaque") c.put(e.request, res.clone());
        return res;
      })
    );
    return;
  }

  // App-skall: server fra cache, oppdater i bakgrunnen (stale-while-revalidate)
  if (url.origin === location.origin) {
    e.respondWith(
      caches.open(VERSION).then(async (c) => {
        const hit = await c.match(e.request);
        // Workeren må holdes i live til den nye utgaven er hentet OG lagret.
        // Ellers kan oppdateringen bli avbrutt når svaret alt er sendt fra
        // hurtigbufferen.
        const keep = (p) => { try { e.waitUntil(p); } catch (err) { /* ignorer */ } };
        const refresh = fetch(e.request, { cache: "no-cache" })
          .then((res) => {
            if (res.ok) keep(c.put(e.request, res.clone()).catch(() => {}));
            return res;
          })
          .catch(() => hit);
        keep(refresh);
        return hit || refresh;
      })
    );
  }
});

/* ── Daglig varsel via Periodic Background Sync (Android/Chrome) ── */

function todayStr(d) {
  const x = d || new Date();
  return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

async function maybeNotify() {
  try {
    const cache = await caches.open("sobremesa-state");
    const res = await cache.match("/__state");
    if (!res) return;
    const st = await res.json();
    if (!st.notif || !st.notif.on) return;
    if (st.notifiedDate === todayStr()) return;

    const weekday = (new Date().getDay() + 6) % 7; // 0 = mandag
    if (!st.notif.days.includes(weekday)) return;

    const [hh, mm] = st.notif.time.split(":").map(Number);
    const due = new Date();
    due.setHours(hh, mm, 0, 0);
    if (Date.now() < due.getTime()) return;

    const varsler = self.VARSLER || [];
    const v = varsler[hashStr(todayStr()) % varsler.length] || { t: "☕ Tid for et spanskkort", b: "" };

    await self.registration.showNotification(v.t, {
      body: v.b,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: "sobremesa-daily",
      data: { url: "./app.html#deck" },
    });

    st.notifiedDate = todayStr();
    await cache.put("/__state", new Response(JSON.stringify(st), { headers: { "Content-Type": "application/json" } }));
  } catch (e) { /* ignorer */ }
}

/* Se etter ny utgave av appen i bakgrunnen. Da er oppdateringen alt hentet
   neste gang appen åpnes, i stedet for at den først hentes da. */
const checkForUpdate = () => self.registration.update().catch(() => {});

self.addEventListener("periodicsync", (e) => {
  if (e.tag === "sobremesa-daily") e.waitUntil(maybeNotify().then(checkForUpdate));
});

/* ── Push fra varseltjenesten: virker også når appen er lukket ──
   Signalet har ikke noe innhold. Det betyr bare «nå er det tid», og
   dagens varseltekst velges her. Hvert push MÅ vise et varsel, ellers
   trekker iOS tilbake tillatelsen. */

async function markNotifiedToday() {
  try {
    const cache = await caches.open("sobremesa-state");
    const res = await cache.match("/__state");
    if (!res) return;
    const st = await res.json();
    st.notifiedDate = todayStr();
    await cache.put("/__state", new Response(JSON.stringify(st), { headers: { "Content-Type": "application/json" } }));
  } catch (e) { /* ignorer */ }
}

self.addEventListener("push", (e) => {
  const varsler = self.VARSLER || [];
  const v = varsler[hashStr(todayStr()) % varsler.length] || { t: "☕ Tid for et spanskkort", b: "" };
  e.waitUntil(
    self.registration.showNotification(v.t, {
      body: v.b,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: "sobremesa-daily",
      renotify: true,
      data: { url: "./app.html#deck" },
    }).then(markNotifiedToday).then(checkForUpdate)
  );
});

/* Push-tjenesten kan bytte ut telefonens adresse. Meld inn den nye. */
self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil((async () => {
    try {
      const cfg = self.PUSH || {};
      if (!cfg.url || !cfg.publicKey) return;
      const cache = await caches.open("sobremesa-state");
      const res = await cache.match("/__state");
      if (!res) return;
      const st = await res.json();
      if (!st.notif || !st.notif.on) return;

      let sub = e.newSubscription;
      if (!sub) {
        const bin = atob(cfg.publicKey.replace(/-/g, "+").replace(/_/g, "/"));
        const key = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      }
      await fetch(cfg.url.replace(/\/+$/, "") + "/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint, time: st.notif.time, days: st.notif.days, tz: st.tz || "Europe/Oslo" }),
      });
    } catch (err) { /* appen melder inn på nytt neste gang den åpnes */ }
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./app.html";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          // Er appen alt åpen, får den beskjed direkte. Da lastes ingenting på
          // nytt, og det legges ikke et ekstra steg i historikken for hvert varsel.
          // Andre sider (forsiden) sendes til appen.
          let isApp = false;
          try { isApp = new URL(c.url).pathname.endsWith("/app.html"); } catch (err) { /* ignorer */ }
          if (isApp) c.postMessage({ type: "sobremesa-open", tab: url.split("#")[1] || "" });
          else if ("navigate" in c) c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});
