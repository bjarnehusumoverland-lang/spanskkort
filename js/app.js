/* Sobremesas · app-logikk */
(function () {
  "use strict";

  const DECKS = self.DECKS || {};
  const LEVELS = ["B1", "B2", "C1", "C2"];
  const LEVEL_DESC = {
    B1: "Trygg i hverdagen",
    B2: "Liker en diskusjon",
    C1: "Vil utfordres",
    C2: "Leker med språket",
  };
  const DAY_LABELS = ["M", "T", "O", "T", "F", "L", "S"]; // man–søn
  const DAY_ICS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

  /* ── Tilstand ── */

  const DEFAULTS = {
    onboarded: false,
    level: "B1",
    queues: {},        // per nivå: gjenstående indekser (stokket)
    current: {},       // per nivå: indeksen som vises nå
    history: {},       // per nivå: tidligere viste kort (for å bla tilbake)
    historySeeded: {}, // per nivå: om eldre sette kort er lagt inn i historikken
    seenCount: {},     // per nivå: antall sett totalt
    favs: [],          // ["B1-12", ...]
    streak: { count: 0, last: "" },
    // days: man–fre (0 = mandag). push: varseltjenesten kjenner denne telefonen,
    // pushSig: hvilke valg tjenesten sist fikk, pushAt: når
    notif: { on: false, time: "09:00", days: [0, 1, 2, 3, 4], push: false, pushSig: "", pushAt: 0 },
    notifiedDate: "",
    reshuffled: {},    // per nivå: bunken er brukt opp og stokket på nytt, si fra ved neste trekk
  };

  /* Juletemaet er på året rundt – appen var tross alt en julegave */
  const NAVIDAD = true;

  const LUE_SVG = `<svg class="peek-lue" viewBox="-110 -92 332 128" aria-hidden="true">
    <path d="M-95,-8 C-85,-62 -35,-88 5,-84 C60,-79 100,-56 128,-32 C155,-16 175,-6 190,4 C165,16 135,8 100,-4 L96,-6 Z" fill="#C2402A"/>
    <path d="M-60,-56 C-10,-72 60,-60 122,-28 C82,-40 20,-48 -38,-44 Z" fill="#A5331F" opacity="0.85"/>
    <circle cx="196" cy="10" r="22" fill="#F2EADA"/>
    <circle cx="190" cy="4" r="8" fill="#FFF8EA"/>
    <g fill="#F2EADA">
      <rect x="-106" y="-17" width="212" height="34" rx="17"/>
      <circle cx="-85" cy="0" r="18"/><circle cx="-43" cy="2" r="19"/><circle cx="0" cy="-1" r="19"/>
      <circle cx="43" cy="2" r="19"/><circle cx="85" cy="0" r="18"/>
    </g>
  </svg>`;

  let state = load();
  let tab = "deck";
  let viaje = null; // bilturen, settes opp etter spillet
  let renderedDay = ""; // dagen fanen sist ble tegnet
  let notifTimeout = null;
  let timerInterval = null;
  // Taletimeren: når den er ute, og hvilket kort den gjelder. Den overlever
  // at visningen tegnes på nytt (fanebytte, nivåbytte).
  let timerEnd = 0;
  let timerCard = "";
  let screenLock = null;
  let screenWanted = false;
  // Rett etter et kortbytte godtas bare knappen man nettopp brukte
  let swapGuardUntil = 0;
  let swapGuardClass = "";
  // Når appen selv har utløst en knapp på slippet, skal nettleserens
  // eget klikk rett etterpå ikke utløse den én gang til
  let swallowNativeUntil = 0;

  // JSON-kopi i stedet for structuredClone, som mangler på eldre iPhoner
  function clone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  function load() {
    try {
      const raw = localStorage.getItem("sobremesa");
      if (!raw) return clone(DEFAULTS);
      const out = Object.assign(clone(DEFAULTS), JSON.parse(raw));
      // Et felt av feil type (ødelagt lager) skal ikke kunne velte appen:
      // det settes tilbake til utgangspunktet. Felt med faste nøkler (streak,
      // notif) fylles ut med det som mangler.
      for (const k of Object.keys(DEFAULTS)) {
        const d = DEFAULTS[k];
        const v = out[k];
        if (!d || typeof d !== "object") continue;
        if (!v || typeof v !== "object" || Array.isArray(v) !== Array.isArray(d)) out[k] = clone(d);
        else if (!Array.isArray(d)) out[k] = Object.assign(clone(d), v);
      }
      if (!Array.isArray(out.notif.days)) out.notif.days = clone(DEFAULTS.notif.days);
      if (!/^\d{2}:\d{2}$/.test(out.notif.time)) out.notif.time = DEFAULTS.notif.time;
      if (!LEVELS.includes(out.level)) out.level = DEFAULTS.level;
      if (typeof out.notifiedDate !== "string") out.notifiedDate = "";
      return out;
    } catch (e) {
      return clone(DEFAULTS);
    }
  }

  function save() {
    // Lageret kan være fullt eller sperret (f.eks. når informasjonskapsler er
    // blokkert). Da skal appen virke videre, bare uten å huske.
    try {
      localStorage.setItem("sobremesa", JSON.stringify(state));
    } catch (e) { /* ignorer */ }
    mirrorToSW();
  }

  /* Speil innstillinger til service workeren (for bakgrunnsvarsler) */
  async function mirrorToSW() {
    if (!("caches" in self)) return;
    try {
      const cache = await caches.open("sobremesa-state");
      // Service workeren skriver hit når den har varslet. Den datoen skal ikke
      // skrives over med en eldre herfra, for da varsler den én gang til samme dag.
      const old = await cache.match("/__state");
      if (old) {
        const st = await old.json().catch(() => null);
        if (st && typeof st.notifiedDate === "string" && st.notifiedDate > state.notifiedDate) {
          state.notifiedDate = st.notifiedDate;
        }
      }
      await cache.put(
        "/__state",
        new Response(JSON.stringify({ notif: state.notif, level: state.level, notifiedDate: state.notifiedDate, tz: timeZone() }), {
          headers: { "Content-Type": "application/json" },
        })
      );
    } catch (e) { /* ignorer */ }
  }

  /* ── Hjelpere ── */

  /* To trykk i stedet for en systemdialog: første trykk spør, andre bekrefter.
     Knappen går tilbake av seg selv etter fire sekunder. Systemdialogen
     (confirm) kan flytte på skjermflaten i en installert app, så menyen
     nederst havner utenfor. */
  function confirmTap(btn, ask, onYes) {
    const label = btn.textContent;
    let askedAt = 0;
    const rest = () => {
      btn.textContent = label;
      btn.classList.remove("armed");
    };
    btn.addEventListener("click", () => {
      const now = performance.now();
      if (!askedAt || now - askedAt > 4000) {
        askedAt = now;
        btn.textContent = ask;
        btn.classList.add("armed");
        setTimeout(() => { if (performance.now() - askedAt >= 4000) rest(); }, 4050);
        return;
      }
      if (now - askedAt < 400) return; // et dobbelttrykk er ikke et svar
      askedAt = 0;
      rest();
      onYes();
    });
  }

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function todayStr(d) {
    const x = d || new Date();
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* ── Kortkø ── */

  function ensureQueue(level) {
    const q = state.queues[level];
    if (!Array.isArray(q) || q.length === 0) {
      // En tom bunke betyr at alle kortene er brukt. Det huskes til neste
      // trekk, så beskjeden kommer også når appen har vært lukket imens.
      if (Array.isArray(q)) state.reshuffled[level] = true;
      state.queues[level] = shuffle([...Array(DECKS[level].length).keys()]);
    }
  }

  function currentCard(level) {
    if (typeof state.current[level] !== "number") drawCard(level, true);
    return state.current[level];
  }

  function drawCard(level, silent) {
    ensureQueue(level);
    const reshuffled = !silent && !!state.reshuffled[level];
    if (reshuffled) delete state.reshuffled[level];
    const q = state.queues[level];
    // aldri samme kort to ganger på rad rett etter en omstokking
    if (q.length > 1 && q[0] === state.current[level]) q.push(q.shift());

    if (typeof state.current[level] === "number") {
      const h = state.history[level] = state.history[level] || [];
      h.push(state.current[level]); // full historikk – bla tilbake helt til starten
      if (h.length > 1000) h.shift();
    }
    const idx = q.shift();
    state.current[level] = idx;
    state.seenCount[level] = (state.seenCount[level] || 0) + 1;
    touchStreak();
    // Har dere alt trukket et kort i dag, trengs ikke dagens puff
    if (!silent) state.notifiedDate = todayStr();
    save();
    if (reshuffled && !silent) {
      toast("Dere har vært gjennom alle " + DECKS[level].length + " kortene – stokker på nytt!");
    }
    return idx;
  }

  function canGoBack(level) {
    return (state.history[level] || []).length > 0;
  }

  /* Bla tilbake: forrige kort hentes fram igjen, og kortet man
     forlot legges øverst i bunken så det ikke går tapt */
  function goBack(level) {
    const h = state.history[level] || [];
    if (!h.length) return false;
    if (!Array.isArray(state.queues[level])) state.queues[level] = [];
    if (typeof state.current[level] === "number") {
      // Rett etter en omstokking ligger kortet alt i bunken. Da skal det
      // flyttes fram, ikke legges inn én gang til.
      const cur = state.current[level];
      state.queues[level] = state.queues[level].filter((i) => i !== cur);
      state.queues[level].unshift(cur);
    }
    state.current[level] = h.pop();
    if (state.seenCount[level] > 1) state.seenCount[level]--;
    save();
    return true;
  }

  /* Rydd i lagret tilstand ved oppstart: ingen kort skal ligge to ganger i
     bunken, og ingenting skal peke utenfor kortstokken */
  function cleanLevel(level) {
    const n = DECKS[level].length;
    const ok = (i) => Number.isInteger(i) && i >= 0 && i < n;
    if (Array.isArray(state.queues[level])) state.queues[level] = [...new Set(state.queues[level])].filter(ok);
    if (Array.isArray(state.history[level])) state.history[level] = state.history[level].filter(ok);
    if (state.current[level] !== undefined && !ok(state.current[level])) delete state.current[level];
  }

  /* Engangsmigrering: kort som ble sett før historikken fantes, legges
     inn bakerst i historikken (rekkefølgen er ukjent), så man kan bla
     tilbake gjennom alt man har sett */
  function seedHistory(level) {
    state.historySeeded = state.historySeeded || {};
    if (state.historySeeded[level]) return;
    state.historySeeded[level] = true;
    const q = state.queues[level];
    if (!Array.isArray(q) || typeof state.current[level] !== "number") return;
    const h = state.history[level] || [];
    const known = new Set([...q, ...h, state.current[level]]);
    const older = [];
    for (let i = 0; i < DECKS[level].length; i++) if (!known.has(i)) older.push(i);
    state.history[level] = older.concat(h);
  }

  function touchStreak() {
    const today = todayStr();
    if (state.streak.last === today) return;
    const yd = new Date();
    yd.setDate(yd.getDate() - 1);
    state.streak.count = state.streak.last === todayStr(yd) ? state.streak.count + 1 : 1;
    state.streak.last = today;
    renderStreak();
  }

  function renderStreak() {
    const el = $("#streak");
    // En rekke som er brutt skal ikke bli stående: den gjelder bare når
    // siste dag var i dag eller i går
    const yd = new Date();
    yd.setDate(yd.getDate() - 1);
    const alive = state.streak.last === todayStr() || state.streak.last === todayStr(yd);
    if (alive && state.streak.count >= 2) {
      el.hidden = false;
      el.textContent = "✶ " + state.streak.count + " dager på rad";
    } else {
      el.hidden = true;
    }
  }

  /* Det som er likt for alle en gitt dag («¿Sabías que…?») går i runder: hver
     runde er en fast, stokket rekkefølge av hele lista. Da kommer alt én gang
     per runde, og det går minst en uke før noe kommer igjen. (Et tilfeldig
     tall per dag ga gjentakelser og ting som aldri kom.) */
  function seededOrder(n, seed) {
    let a = seed >>> 0;
    const rnd = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const arr = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* Rekkefølgen for én runde gjennom n ting, lik for alle som bruker appen.
     Hver runde stokkes på nytt. */
  function roundOrder(n, key, round) {
    const order = seededOrder(n, hashStr(key + "·" + round));
    // Det som kom den siste uka i forrige runde, skal ikke komme igjen i den
    // første uka i denne. Det flyttes bakover innenfor de to første ukene.
    // Slutten av runden står dermed urørt, så neste runde kan regne likt.
    const K = Math.min(7, Math.floor(n / 3));
    const recent = new Set(seededOrder(n, hashStr(key + "·" + (round - 1))).slice(n - K));
    const head = order.slice(0, 2 * K);
    return head.filter((c) => !recent.has(c)).concat(head.filter((c) => recent.has(c)), order.slice(2 * K));
  }

  /* «¿Sabías que…?»: ett kort faktum om Spania per dag, det samme for alle.
     Ingen kommer igjen før alle har vært vist. */
  function sabiasToday() {
    const list = self.SABIAS || [];
    const n = list.length;
    if (!n) return null;
    const [y, m, d] = todayStr().split("-").map(Number);
    const day = Math.round(Date.UTC(y, m - 1, d) / 86400000);
    return list[roundOrder(n, "sabias", Math.floor(day / n))[day % n]];
  }

  function bindSabias(root) {
    const open = $("#sabias-open", root);
    if (open) open.addEventListener("click", () => {
      const body = $("#sabias-body", root);
      body.hidden = !body.hidden;
      open.setAttribute("aria-expanded", String(!body.hidden));
    });
    const btn = $("#sabias-toggle", root);
    if (btn) btn.addEventListener("click", () => {
      const no = $("#sabias-no", root);
      no.hidden = !no.hidden;
      btn.setAttribute("aria-expanded", String(!no.hidden));
    });
  }

  /* Boksen ligger øverst i Favoritter. Fanen tegnes ikke på nytt når appen
     kommer fram igjen, så etter et dagsskifte byttes bare boksen ut. */
  function refreshSabias() {
    const old = $("#view .sabias");
    if (!old) return;
    old.insertAdjacentHTML("afterend", sabiasHTML());
    old.remove();
    bindSabias($("#view"));
  }

  function sabiasHTML() {
    const f = sabiasToday();
    if (!f) return "";
    return `
      <section class="panel sabias" aria-label="Visste du at?">
        <button class="sabias-head" id="sabias-open" aria-expanded="false" aria-controls="sabias-body">
          <span class="sabias-tag" lang="es">¿Sabías que…?</span>
          <span class="sabias-place" lang="es">${esc(f[0])}</span>
          <svg class="sabias-chev" width="14" height="14" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div id="sabias-body" hidden>
        <p class="sabias-es" lang="es">${esc(f[1])}</p>
        <button class="help-toggle" id="sabias-toggle" aria-expanded="false" aria-controls="sabias-no">På norsk <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <p class="sabias-no" id="sabias-no" hidden>${esc(f[2])}</p>
        </div>
      </section>`;
  }

  /* Stopp taletimeren (nytt kort, nytt nivå, eller den er ferdig) */
  function cancelTimer() {
    clearInterval(timerInterval);
    timerEnd = 0;
    holdScreen(false);
  }

  /* Hold skjermen våken mens taletimeren går, der nettleseren støtter det */
  async function holdScreen(on) {
    screenWanted = on;
    try {
      if (on && !screenLock && navigator.wakeLock) {
        const l = await navigator.wakeLock.request("screen");
        if (!screenWanted || screenLock) {
          l.release().catch(() => {});
          return;
        }
        screenLock = l;
        l.addEventListener("release", () => { if (screenLock === l) screenLock = null; });
      } else if (!on && screenLock) {
        const l = screenLock;
        screenLock = null;
        await l.release();
      }
    } catch (e) { /* støttes ikke overalt, og det er greit */ }
  }

  /* ── Kort-HTML ── */

  function cardHTML(level, idx, opts) {
    opts = opts || {};
    const c = DECKS[level][idx];
    const id = level + "-" + idx;
    const faved = state.favs.includes(id);
    const q = esc(c.q).replace(/([¿¡])/g, '<span class="inverted">$1</span>');

    const alt = opts.peekAlt !== undefined ? opts.peekAlt : idx;
    const who = alt % 2 === 0 ? "mor" : "far";
    const peek = NAVIDAD
      ? `<div class="peek-window" aria-hidden="true"><div class="peek ${who}"><img src="assets/${who}.png" alt="">${LUE_SVG}</div></div>`
      : "";

    return `
    <div class="stack">
      ${peek}
      <article class="card" data-id="${id}" data-level="${level}" data-idx="${idx}">
        <div class="card-head">
          <span class="card-tema tema-${level}">${esc(c.t)}</span>
          <span class="card-num">${level} · nr. ${idx + 1}</span>
        </div>
        <h2 class="card-q" lang="es">${q}</h2>
        <div class="card-help">
          <button class="help-toggle" aria-expanded="false">
            Trenger dere hjelp?
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="help-body">
            <div class="help-label">Spør hverandre videre</div>
            <ul class="follow-list" lang="es">
              ${c.f.map((f) => "<li>" + esc(f) + "</li>").join("")}
            </ul>
            <div class="help-label">Nyttige ord</div>
            <div class="vocab">
              ${c.v.map((v) => `<div class="vocab-row"><span class="vocab-es" lang="es">${esc(v[0])}</span><span class="vocab-no">${esc(v[1])}</span></div>`).join("")}
            </div>
            <div class="help-label">Liten utfordring</div>
            <div class="reto">${esc(c.r)}</div>
          </div>
        </div>
        <div class="card-actions">
          ${opts.noNext ? "" : `<button class="icon-btn back-btn" aria-label="Forrige kort">
            <svg viewBox="0 0 24 24"><path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>`}
          <button class="icon-btn fav-btn ${faved ? "faved" : ""}" aria-label="Lagre som favoritt" aria-pressed="${faved}">
            <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.6-7-10a4.1 4.1 0 0 1 7-2.9A4.1 4.1 0 0 1 19 10c0 5.4-7 10-7 10z" fill="${faved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
          </button>
          <button class="timer-chip" aria-label="Start taletid, to minutter hver">⏳ 2 min hver</button>
          ${opts.noNext ? "" : '<button class="btn-next">Nytt kort →</button>'}
        </div>
      </article>
    </div>`;
  }

  function bindCard(container, opts) {
    opts = opts || {};
    const card = $(".card", container);
    if (!card) return;

    const helpBtn = $(".help-toggle", card);
    helpBtn.addEventListener("click", () => {
      const body = $(".help-body", card);
      const open = body.classList.toggle("open");
      helpBtn.setAttribute("aria-expanded", String(open));
    });

    const favBtn = $(".fav-btn", card);
    favBtn.addEventListener("click", () => {
      const id = card.dataset.id;
      const i = state.favs.indexOf(id);
      if (i >= 0) {
        state.favs.splice(i, 1);
        favBtn.classList.remove("faved");
        favBtn.setAttribute("aria-pressed", "false");
        $("svg path", favBtn).setAttribute("fill", "none");
        toast("Fjernet fra favoritter");
      } else {
        state.favs.push(id);
        favBtn.classList.add("faved");
        favBtn.setAttribute("aria-pressed", "true");
        $("svg path", favBtn).setAttribute("fill", "currentColor");
        toast("Lagret – finner den igjen under Favoritter");
      }
      save();
    });

    const timerBtn = $(".timer-chip", card);
    // Klokka regnes fra klokkeslettet den er ute (timerEnd), ikke fra antall
    // tikk: tikkene stopper når skjermen sovner. Den tilhører kortet, så
    // knappen kan byttes ut (fanebytte, nivåbytte) uten at klokka forsvinner.
    const runTimer = () => {
      timerBtn.classList.add("running");
      timerBtn.classList.remove("done");
      const tick = () => {
        const secs = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
        const m = Math.floor(secs / 60);
        const s = String(secs % 60).padStart(2, "0");
        timerBtn.textContent = "⏳ " + m + ":" + s;
        if (secs <= 0) {
          cancelTimer();
          timerBtn.classList.remove("running");
          timerBtn.classList.add("done");
          timerBtn.textContent = "¡Cambio! Bytt";
          try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* ignorer */ }
        }
      };
      clearInterval(timerInterval);
      timerInterval = setInterval(tick, 1000);
      tick();
    };
    timerBtn.addEventListener("click", () => {
      if (timerBtn.classList.contains("running")) {
        cancelTimer();
        timerBtn.classList.remove("running");
        timerBtn.textContent = "⏳ 2 min hver";
        return;
      }
      timerEnd = Date.now() + 120000;
      timerCard = card.dataset.id;
      holdScreen(true); // skjermen skal ikke slukke før tiden er ute
      runTimer();
    });
    if (timerEnd > Date.now() && timerCard === card.dataset.id) runTimer();

    const nextBtn = $(".btn-next", card);
    if (nextBtn) nextBtn.addEventListener("click", () => nextCard(card));

    const backBtn = $(".back-btn", card);
    if (backBtn) backBtn.addEventListener("click", () => backCard(card));

    if (!opts.noSwipe) {
      let x0 = null, y0 = null, t0 = 0, dragging = false, pid = null, lastDx = 0, lastDy = 0;
      let suppressClick = false;
      let startBtn = null;

      // Svelg klikk som ikke skal telle: et drag som endte på en knapp,
      // eller nettleserens eget klikk når appen alt har utløst knappen
      card.addEventListener("click", (e) => {
        const duplicate = e.isTrusted && performance.now() < swallowNativeUntil;
        // Rett etter et kortbytte har knappene flyttet seg. Et raskt ekstra
        // trykk kan da treffe hjertet eller klokka i stedet for «Nytt kort».
        const b = e.target.closest ? e.target.closest("button") : null;
        const stray = performance.now() < swapGuardUntil && !!b && !b.classList.contains(swapGuardClass);
        if (!suppressClick && !duplicate && !stray) return;
        suppressClick = false;
        e.stopPropagation();
        e.preventDefault();
      }, true);

      // Kortet glir mykt tilbake på plass
      const snapBack = () => {
        card.classList.remove("dragging");
        card.style.transition = "transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease";
        card.style.transform = "";
        card.style.opacity = "";
        setTimeout(() => { card.style.transition = ""; }, 320);
      };

      const onMove = (e) => {
        if (x0 === null || e.pointerId !== pid) return;
        // Musa kan ha sluppet knappen utenfor vinduet uten at kortet fikk vite det
        if (e.pointerType === "mouse" && e.buttons === 0) {
          onCancel(e);
          return;
        }
        const dx = e.clientX - x0;
        const dy = e.clientY - y0;
        if (!dragging) {
          if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
            dragging = true;
            // inngangsanimasjonen ville ellers overstyrt draget
            card.style.animation = "none";
            card.classList.add("dragging");
          } else if (Math.abs(dy) > 16) {
            cleanup(); // brukeren ruller siden
            return;
          }
        }
        lastDx = dx;
        lastDy = dy;
        if (dragging) {
          // «gummistrikk» mot høyre når det ikke finnes noe kort å gå tilbake til
          const shown = dx > 0 && !canGoBack(state.level) ? dx * 0.25 : dx;
          card.style.transform = "translateX(" + shown + "px) rotate(" + shown / 50 + "deg)";
          card.style.opacity = String(Math.max(0.35, 1 - Math.abs(shown) / 450));
        }
      };

      const onUp = (e) => {
        if (e.pointerId !== pid) return;
        // Der fingeren slapp er fasit. Bevegelseshendelsene kommer for
        // sjelden når telefonen er opptatt med å tegne forrige kortbytte.
        const hasUpPos = !(e.clientX === 0 && e.clientY === 0);
        const dx = hasUpPos ? e.clientX - x0 : lastDx;
        const dy = hasUpPos ? e.clientY - y0 : lastDy;
        const dt = Math.max(1, performance.now() - t0);
        const btn = startBtn;
        const upX = hasUpPos ? e.clientX : x0 + lastDx;
        const upY = hasUpPos ? e.clientY : y0 + lastDy;
        cleanup();

        const horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
        const far = Math.abs(dx) > 70;
        // rask, kort flikk teller også som et sveip
        const flick = Math.abs(dx) > 30 && dt < 350 && Math.abs(dx) / dt > 0.3;
        const swipe = horizontal && (far || flick);
        const moved = Math.hypot(dx, dy);

        // Et trykk på en knapp avgjøres her, ikke av nettleseren: fingeren
        // får gli litt (typisk rett etter et sveip) uten at trykket går tapt
        let tap = false;
        if (!swipe && btn && btn.isConnected && moved < 24 && dt < 1000) {
          const r = btn.getBoundingClientRect();
          tap = upX >= r.left - 14 && upX <= r.right + 14 && upY >= r.top - 14 && upY <= r.bottom + 14;
        }

        // Et tydelig drag som ikke ble til et sveip skal ikke etterlate et klikk
        suppressClick = swipe || (!tap && moved >= 24);
        setTimeout(() => { suppressClick = false; }, 400);

        if (swipe && dx < 0) {
          card.classList.remove("dragging");
          nextCard(card); // spøkelset starter fra der fingeren slapp
        } else if (swipe && dx > 0 && canGoBack(state.level)) {
          card.classList.remove("dragging");
          backCard(card); // sveip høyre = forrige kort
        } else {
          if (swipe && dx > 0) toast("Dere er ved starten av bunken");
          snapBack();
          if (tap) {
            swallowNativeUntil = performance.now() + 450;
            btn.click();
          }
        }
      };

      // Avbrutt gest (f.eks. at nettleseren tar over for rulling): aldri kortbytte
      const onCancel = (e) => {
        if (e.pointerId !== pid) return;
        cleanup();
        suppressClick = false;
        snapBack();
      };

      function cleanup() {
        x0 = y0 = null;
        dragging = false;
        pid = null;
        startBtn = null;
        lastDx = 0;
        lastDy = 0;
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onCancel);
      }

      card.addEventListener("pointerdown", (e) => {
        if (!e.isPrimary) return; // én finger om gangen
        if (e.pointerType === "mouse" && e.button !== 0) return;
        // Sveip kan starte hvor som helst på kortet, også på knappene:
        // «Nytt kort»-knappen dekker hele bredden der tommelen hviler.
        cleanup(); // rydd bort eventuell gammel, uavsluttet gest
        suppressClick = false;
        card.style.transition = "";
        startBtn = e.target.closest ? e.target.closest("button") : null;
        pid = e.pointerId;
        x0 = e.clientX;
        y0 = e.clientY;
        t0 = performance.now();
        document.addEventListener("pointermove", onMove);
        document.addEventListener("pointerup", onUp);
        document.addEventListener("pointercancel", onCancel);
      });
    }
  }

  /* Sømløst kortbytte: det gamle kortet løftes ut som et «spøkelse»
     som flyr videre OPPÅ (venstre = nytt, høyre = tilbake), mens
     kortet under rendres umiddelbart. Ingen dødtid, ingen tom stabel. */
  function swapCard(cardEl, dir, mutate) {
    if (!cardEl.isConnected) return;
    cancelTimer(); // nytt kort: taletimeren gjaldt det gamle
    swapGuardUntil = performance.now() + 300;
    swapGuardClass = dir < 0 ? "btn-next" : "back-btn";

    // Mål på den utransformerte plassen (stabelen), ikke på det roterte
    // kortets omskrevne boks – ellers hopper spøkelset i størrelse.
    const view = $("#view");
    const vr = view.getBoundingClientRect();
    const box = (cardEl.closest(".stack") || cardEl).getBoundingClientRect();

    // Laget klipper spøkelset til innholdsflaten, så det aldri
    // tegnes over topptekst eller menylinje.
    const layer = document.createElement("div");
    layer.style.cssText =
      "position:fixed;left:0;right:0;top:" + vr.top + "px;height:" + vr.height +
      "px;overflow:hidden;pointer-events:none;z-index:60;";

    const ghost = cardEl.cloneNode(true);
    ghost.classList.remove("dragging");
    ghost.style.position = "absolute";
    ghost.style.left = box.left + "px";
    ghost.style.top = (box.top - vr.top) + "px";
    ghost.style.width = cardEl.offsetWidth + "px";
    ghost.style.margin = "0";
    ghost.style.animation = "none";
    ghost.style.transition = "none";
    ghost.style.transform = cardEl.style.transform || "none"; // fortsett fra slippunktet
    ghost.style.opacity = cardEl.style.opacity || "1";
    layer.appendChild(ghost);
    document.body.appendChild(layer);

    mutate();
    renderTab();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ghost.style.transition = "transform 0.22s ease-in, opacity 0.22s ease-in";
        ghost.style.transform = "translateX(" + (dir * window.innerWidth * 1.1) + "px) rotate(" + (dir * 8) + "deg)";
        ghost.style.opacity = "0";
      });
    });
    setTimeout(() => layer.remove(), 300);
  }

  function nextCard(cardEl) {
    swapCard(cardEl, -1, () => drawCard(state.level));
  }

  function backCard(cardEl) {
    if (!canGoBack(state.level)) {
      toast("Dere er ved starten av bunken");
      return;
    }
    swapCard(cardEl, 1, () => goBack(state.level));
  }

  /* ── Visninger ── */

  function renderTab() {
    $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    if (viaje && tab !== "viaje") viaje.stop();
    paintBadge();
    renderedDay = todayStr();
    const view = $("#view");
    if (tab === "deck") view.innerHTML = deckView();
    else if (tab === "favs") view.innerHTML = favsView();
    else if (tab === "spill") view.innerHTML = spill ? spill.view() : "";
    else if (tab === "viaje") view.innerHTML = viaje ? viaje.view() : "";
    else view.innerHTML = settingsView();
    bindTabContent();
    view.scrollTop = 0;
  }

  /* En prikk på Reisen i menyen når noe venter der: dagens sted, eller en
     ankomst som ikke er sett. Den er borte når bilen har kjørt for dagen. */
  function paintBadge() {
    const b = $('.tab[data-tab="viaje"]');
    if (!b) return;
    const on = !!viaje && viaje.waiting();
    b.classList.toggle("dot", on);
    b.setAttribute("aria-label", on ? "Reisen. Dagens sted venter" : "Reisen");
  }

  function levelChips() {
    return `<div class="levels">${LEVELS.map(
      (l) => `<button class="level-chip ${l === state.level ? "active" : ""}" data-level="${l}"><b>${l}</b><small>${LEVEL_DESC[l]}</small></button>`
    ).join("")}</div>`;
  }

  function deckView() {
    const idx = currentCard(state.level);
    const total = DECKS[state.level].length;
    const left = state.queues[state.level].length;
    return `
      ${levelChips()}
      ${cardHTML(state.level, idx, { peekAlt: state.seenCount[state.level] || 0 })}
      <div class="deck-progress">${left} uleste kort igjen på nivå ${state.level}</div>
      <div class="swipe-hint">Tips: dra kortet – venstre for nytt, høyre for forrige</div>
    `;
  }

  function favsView() {
    if (state.favs.length === 0) {
      return `${sabiasHTML()}<div class="empty">
        <div class="big">Ingen favoritter ennå</div>
        Trykk på hjertet på et kort dere vil snakke om igjen.
      </div>`;
    }
    return `${sabiasHTML()}<div class="section-label">Kort dere har lagret</div>` + state.favs
      .slice()
      .reverse()
      .map((id) => {
        const [lvl, i] = id.split("-");
        const c = DECKS[lvl] && DECKS[lvl][+i];
        if (!c) return "";
        return `<div class="fav-item" data-id="${id}">
          <div class="fav-meta">
            <span class="card-tema tema-${lvl}">${esc(c.t)}</span>
            <button class="fav-remove" data-id="${id}">Fjern</button>
          </div>
          <p class="fav-q" lang="es" data-open="${id}">${esc(c.q)}</p>
        </div>`;
      })
      .join("");
  }

  /* Statusteksten under varselinnstillingene. Den oppdateres for seg selv:
     bygges hele visningen om mens man stiller klokkeslettet eller velger
     dager, mister feltet fokus og siden hopper til toppen. */
  function notifStatusHTML() {
    const n = state.notif;
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    // Statusen skal si hva som faktisk vil skje, ikke love mer enn appen holder
    let status = "";
    if (!n.on) status = "";
    else if (perm === "denied") status = `<div class="notif-status warn">Nettleseren blokkerer varsler for denne siden. Bruk kalenderpåminnelsen under i stedet.</div>`;
    else if (perm !== "granted") status = `<div class="notif-status">Trykk på bryteren igjen for å gi tillatelse til varsler.</div>`;
    else if (pushInSync()) status = `<div class="notif-status">Varslene sendes automatisk, også når appen er lukket. Neste: ${nextTriggerText()}.</div>`;
    else if (n.push) status = `<div class="notif-status">Melder inn endringen til varseltjenesten. Uten nett prøver appen igjen senere.</div>`;
    else if (pushConfigured() && !pushSupported() && isIOS()) status = `<div class="notif-status warn">På iPhone må appen ligge på hjemskjermen for å kunne varsle. Trykk Del-knappen i Safari, velg «Legg til på Hjem-skjerm», åpne appen derfra og slå på varsler der.</div>`;
    else if (pushConfigured() && pushSupported()) status = `<div class="notif-status warn">Fikk ikke kontakt med varseltjenesten. Inntil videre vises varsler bare mens appen er åpen. Appen prøver igjen.</div>`;
    else status = `<div class="notif-status warn">Varsler vises bare mens appen er åpen. Bruk kalenderpåminnelsen under for å bli minnet på når appen er lukket.</div>`;
    return status;
  }

  function refreshNotifStatus() {
    const el = $("#notif-status");
    if (el) el.innerHTML = notifStatusHTML();
  }

  function settingsView() {
    const n = state.notif;

    return `
      <div class="section-label">Nivå</div>
      ${levelChips()}

      <div class="section-label">Påminnelser</div>
      <div class="panel">
        <h3>Nytt kort-varsel</h3>
        <p class="desc">Få et lite puff om å trekke et kort – dere velger når.</p>
        <div class="row">
          <label class="main" for="notif-toggle">Varsler</label>
          <span class="switch"><input type="checkbox" id="notif-toggle" ${n.on ? "checked" : ""}><span class="knob"></span></span>
        </div>
        <div class="row">
          <label class="main" for="notif-time">Klokkeslett</label>
          <input type="time" id="notif-time" value="${n.time}">
        </div>
        <div class="help-label" style="margin-top:12px">Hvilke dager?</div>
        <div class="days">
          ${DAY_LABELS.map((d, i) => `<button class="day-chip ${n.days.includes(i) ? "on" : ""}" data-day="${i}" aria-pressed="${n.days.includes(i)}">${d}</button>`).join("")}
        </div>
        <div id="notif-status">${notifStatusHTML()}</div>
        <button class="btn-secondary" id="test-notif-btn">🔔 Send et testvarsel nå</button>
        <button class="btn-secondary" id="ics-btn">📅 Legg påminnelsen i kalenderen</button>
        <div class="notif-status">Kalenderpåminnelsen virker på alle telefoner, uavhengig av varslene over.</div>
      </div>

      <div class="section-label">Fremdrift</div>
      <div class="panel">
        ${LEVELS.map((l) => {
          const total = DECKS[l].length;
          const left = Array.isArray(state.queues[l]) ? state.queues[l].length : total;
          return `<div class="row"><label class="main">${l} · ${LEVEL_DESC[l]}</label><span style="color:var(--ink-faint);font-size:13.5px">${total - left} av ${total} trukket</span></div>`;
        }).join("")}
        <button class="btn-secondary btn-danger" id="reset-btn">Nullstill fremdrift</button>
      </div>

      <p class="about">
        <i>Sobremesa</i> (es.) – den gode praten som blir igjen rundt bordet etter maten.<br>
        400 samtalekort · B1–C2 · Laget for å brukes to og to.
      </p>
    `;
  }

  /* ── Hendelser per visning ── */

  function bindTabContent() {
    const view = $("#view");

    if (tab === "viaje" && viaje) viaje.bind(view);

    bindSabias(view);

    $$(".level-chip", view).forEach((b) =>
      b.addEventListener("click", () => {
        if (state.level === b.dataset.level) return;
        cancelTimer(); // nytt nivå gir et annet kort: taletimeren gjaldt det gamle
        state.level = b.dataset.level;
        ensureQueue(state.level);
        if (typeof state.current[state.level] !== "number") drawCard(state.level, true);
        save();
        renderTab();
        toast("Nivå " + state.level + " – " + LEVEL_DESC[state.level].toLowerCase());
      })
    );

    if (tab === "deck") bindCard(view, {});

    if (tab === "favs") {
      $$(".fav-remove", view).forEach((b) =>
        b.addEventListener("click", () => {
          state.favs = state.favs.filter((id) => id !== b.dataset.id);
          save();
          // Fjern raden der den står, så lista ikke hopper til toppen
          const row = b.closest(".fav-item");
          if (row) row.remove();
          if (state.favs.length === 0) renderTab();
        })
      );
      $$("[data-open]", view).forEach((p) =>
        p.addEventListener("click", () => {
          const [lvl, i] = p.dataset.open.split("-");
          openFavOverlay(lvl, +i);
        })
      );
    }

    if (tab === "settings") bindSettings(view);
    if (tab === "spill" && spill) spill.bind(view);
  }

  function openFavOverlay(lvl, idx) {
    const root = $("#overlay-root");
    root.innerHTML = `<div class="onboard" style="justify-content:flex-start;padding-top:60px">
      <button class="btn-secondary" id="close-overlay" style="max-width:420px;margin-bottom:18px">← Tilbake til favoritter</button>
      <div style="width:100%;max-width:480px;text-align:left">${cardHTML(lvl, idx, { noNext: true })}</div>
    </div>`;
    bindCard(root, { noSwipe: true });
    $("#close-overlay").addEventListener("click", () => {
      root.innerHTML = "";
      // Hjertet kan ha blitt slått av inne på kortet: da skal kortet ut av lista
      const gone = $$(".fav-item").filter((el) => !state.favs.includes(el.dataset.id));
      gone.forEach((el) => el.remove());
      if (gone.length && state.favs.length === 0) renderTab();
    });
  }

  /* ── Innstillinger ── */

  function bindSettings(view) {
    const toggle = $("#notif-toggle", view);
    toggle.addEventListener("change", async () => {
      if (toggle.checked) {
        if (!("Notification" in window)) {
          // På iPhone finnes varsler bare når appen ligger på Hjem-skjermen
          toast(pushConfigured() && isIOS()
            ? "På iPhone må appen ligge på Hjem-skjermen for å kunne varsle"
            : "Denne nettleseren støtter ikke varsler – bruk kalenderknappen!");
          toggle.checked = false;
          return;
        }
        const perm = await Notification.requestPermission();
        state.notif.on = perm === "granted";
        save();
        if (perm === "granted") {
          requestPersistentStorage();
          const viaService = await syncPush(true);
          toast(viaService ? "Varsler er på – de kommer også når appen er lukket ☕" : "Varsler er på ☕");
        } else {
          toast("Fikk ikke tillatelse – prøv kalenderknappen i stedet");
        }
      } else {
        state.notif.on = false;
        save();
        await unsubscribePush();
      }
      refreshNotifMode();
      toggle.checked = state.notif.on;
      refreshNotifStatus();
    });

    $("#notif-time", view).addEventListener("change", (e) => {
      if (!/^\d{2}:\d{2}$/.test(e.target.value)) return;
      state.notif.time = e.target.value;
      save();
      scheduleNotification();
      queuePushSync();
      refreshNotifStatus();
    });

    $$(".day-chip", view).forEach((b) =>
      b.addEventListener("click", () => {
        const d = +b.dataset.day;
        const i = state.notif.days.indexOf(d);
        if (i >= 0) state.notif.days.splice(i, 1);
        else state.notif.days.push(d);
        state.notif.days.sort((a, b2) => a - b2);
        b.classList.toggle("on");
        b.setAttribute("aria-pressed", b.classList.contains("on"));
        save();
        scheduleNotification();
        queuePushSync();
        refreshNotifStatus();
      })
    );

    $("#ics-btn", view).addEventListener("click", downloadICS);
    $("#test-notif-btn", view).addEventListener("click", sendTestNotification);

    confirmTap($("#reset-btn", view), "Trykk en gang til for å nullstille", () => {
      state.queues = {};
      state.current = {};
      state.seenCount = {};
      state.history = {};
      state.historySeeded = {};
      state.reshuffled = {};
      LEVELS.forEach((l) => { state.historySeeded[l] = true; });
      drawCard(state.level, true);
      save();
      renderTab();
      toast("Fremdriften er nullstilt");
    });
  }

  /* ── Varsler ── */

  function nextTrigger() {
    const n = state.notif;
    if (!n.on || n.days.length === 0) return null;
    const [hh, mm] = n.time.split(":").map(Number);
    const now = new Date();
    for (let add = 0; add < 8; add++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, hh, mm, 0, 0);
      const weekday = (d.getDay() + 6) % 7; // 0 = mandag
      if (n.days.includes(weekday) && d > now) return d;
    }
    return null;
  }

  function nextTriggerText() {
    const d = nextTrigger();
    if (!d) return "ingen dager valgt";
    const days = ["søndag","mandag","tirsdag","onsdag","torsdag","fredag","lørdag"];
    return days[d.getDay()] + " kl. " + state.notif.time;
  }

  /* ── Push: varsler som kommer også når appen er lukket ──
     En nettapp kan ikke sette en lokal alarm, så varselet må sendes
     utenfra. Tjenesten (push/ i repoet) sender et signal på valgt
     minutt, og service workeren viser dagens varsel. */

  function pushConfigured() {
    return !!(self.PUSH && self.PUSH.url && self.PUSH.publicKey);
  }

  function pushSupported() {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  }

  function timeZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Oslo";
    } catch (e) {
      return "Europe/Oslo";
    }
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function b64uToBytes(s) {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* Telefonens push-abonnement. Lages ved behov, og byttes hvis nøkkelen er ny. */
  async function pushSubscription(create) {
    const reg = await navigator.serviceWorker.ready;
    const key = b64uToBytes(self.PUSH.publicKey);
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey) {
      const cur = new Uint8Array(sub.options.applicationServerKey);
      const same = cur.length === key.length && cur.every((b, i) => b === key[i]);
      if (!same) {
        await sub.unsubscribe();
        sub = null;
      }
    }
    if (!sub && create) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    }
    return sub;
  }

  async function pushPost(path, body) {
    const res = await fetch(self.PUSH.url.replace(/\/+$/, "") + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(path + " " + res.status);
    return res.json();
  }

  function pushSignature(endpoint) {
    return [endpoint, state.notif.time, state.notif.days.join(""), timeZone()].join("|");
  }

  /* Vet tjenesten om denne telefonen og de valgene som gjelder nå? */
  function pushInSync() {
    const sig = state.notif.pushSig || "";
    return !!state.notif.push && sig.endsWith("|" + [state.notif.time, state.notif.days.join(""), timeZone()].join("|"));
  }

  /* Meld telefonen og gjeldende valg inn til tjenesten. Feiler det, står
     forrige innmelding ved lag, og appen prøver igjen senere. */
  async function syncPush(force) {
    if (!pushConfigured() || !pushSupported()) return false;
    if (!state.notif.on || Notification.permission !== "granted") return false;
    try {
      const sub = await pushSubscription(true);
      const sig = pushSignature(sub.endpoint);
      const fresh = Date.now() - (state.notif.pushAt || 0) < 7 * 24 * 3600 * 1000;
      if (!force && state.notif.push && state.notif.pushSig === sig && fresh) return true;
      await pushPost("/subscribe", {
        endpoint: sub.endpoint,
        time: state.notif.time,
        days: state.notif.days,
        tz: timeZone(),
      });
      state.notif.push = true;
      state.notif.pushSig = sig;
      state.notif.pushAt = Date.now();
      save();
      return true;
    } catch (e) {
      return false;
    }
  }

  async function unsubscribePush() {
    try {
      if (pushConfigured() && pushSupported()) {
        const sub = await pushSubscription(false);
        if (sub) {
          await pushPost("/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
          await sub.unsubscribe();
        }
      }
    } catch (e) { /* tjenesten rydder selv når telefonen ikke lenger svarer */ }
    state.notif.push = false;
    state.notif.pushSig = "";
    state.notif.pushAt = 0;
    save();
  }

  /* Ved oppstart, retur til appen og når nettet kommer tilbake: sørg for
     at tjenesten har riktige opplysninger. Gjør ingenting når alt stemmer. */
  function resyncPush() {
    if (!state.notif.on) return;
    const before = pushInSync();
    syncPush().then(() => {
      refreshNotifMode();
      if (pushInSync() !== before) refreshNotifStatus();
    });
  }

  /* Etter endret klokkeslett eller dager: vent til brukeren er ferdig med å trykke */
  let pushSyncTimer = null;
  function queuePushSync() {
    clearTimeout(pushSyncTimer);
    pushSyncTimer = setTimeout(async () => {
      await syncPush(true);
      refreshNotifMode();
      refreshNotifStatus();
    }, 1200);
  }

  /* Velg varselvei: tjenesten når den kjenner telefonen, ellers reserven
     som bare virker mens appen er åpen */
  async function refreshNotifMode() {
    scheduleNotification();
    try {
      const reg = await navigator.serviceWorker.ready;
      if (!("periodicSync" in reg)) return;
      if (state.notif.on && !pushInSync()) registerPeriodicSync();
      else await reg.periodicSync.unregister("sobremesa-daily");
    } catch (e) { /* støttes ikke – greit */ }
  }

  function scheduleNotification() {
    clearTimeout(notifTimeout);
    if (!state.notif.on || !("Notification" in window) || Notification.permission !== "granted") return;
    if (pushInSync()) return; // tjenesten sender varselet; to veier ville gitt to varsler
    const d = nextTrigger();
    if (!d) return;
    const ms = Math.min(d.getTime() - Date.now(), 2147000000);
    notifTimeout = setTimeout(fireNotification, ms);
  }

  function dailyVarsel() {
    const v = self.VARSLER || [];
    return v[hashStr(todayStr()) % v.length] || { t: "☕ Tid for et spanskkort", b: "" };
  }

  async function fireNotification() {
    if (!state.notif.on || state.notifiedDate === todayStr()) {
      scheduleNotification();
      return;
    }
    const v = dailyVarsel();
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(v.t, {
          body: v.b,
          icon: "icons/icon-192.png",
          badge: "icons/icon-192.png",
          tag: "sobremesa-daily",
          data: { url: "./app.html#deck" },
        });
        state.notifiedDate = todayStr();
        save();
      }
    } catch (e) { /* ignorer */ }
    scheduleNotification();
  }

  async function sendTestNotification() {
    if (!("Notification" in window)) {
      toast("Denne nettleseren støtter ikke varsler");
      return;
    }
    let perm = Notification.permission;
    if (perm === "default") perm = await Notification.requestPermission();
    if (perm !== "granted") {
      toast("Varsler er blokkert – sjekk nettleserens innstillinger");
      return;
    }

    // Når tjenesten kjenner telefonen, går testen samme vei som de planlagte
    // varslene: tjenesten → push-nettverket → telefonen. Da tester den det
    // som faktisk skal virke når appen er lukket.
    if (pushInSync()) {
      try {
        const sub = await pushSubscription(false);
        const res = sub ? await pushPost("/test", { endpoint: sub.endpoint }) : { ok: false };
        toast(res.ok
          ? "Testvarsel bestilt fra varseltjenesten – det kommer om noen sekunder"
          : "Varseltjenesten fikk ikke levert testvarselet");
      } catch (e) {
        toast("Fikk ikke kontakt med varseltjenesten");
      }
      return;
    }

    const v = (self.VARSLER || [])[Math.floor(Math.random() * (self.VARSLER || []).length)];
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && v) {
        await reg.showNotification(v.t, {
          body: v.b,
          icon: "icons/icon-192.png",
          badge: "icons/icon-192.png",
          data: { url: "./app.html#deck" },
        });
        toast("Testvarsel vist. Planlagte varsler vises bare mens appen er åpen.");
      } else {
        toast("Fikk ikke sendt varsel her – prøv fra installert app");
      }
    } catch (e) {
      toast("Fikk ikke sendt varsel her – prøv fra installert app");
    }
  }

  /* Be nettleseren verne dataene mot automatisk opprydding */
  async function requestPersistentStorage() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        const already = await navigator.storage.persisted();
        if (!already) await navigator.storage.persist();
      }
    } catch (e) { /* ignorer */ }
  }

  async function registerPeriodicSync() {
    try {
      const reg = await navigator.serviceWorker.ready;
      if ("periodicSync" in reg) {
        const status = await navigator.permissions.query({ name: "periodic-background-sync" });
        if (status.state === "granted") {
          await reg.periodicSync.register("sobremesa-daily", { minInterval: 6 * 60 * 60 * 1000 });
        }
      }
    } catch (e) { /* støttes ikke – greit */ }
  }

  /* ── Kalenderpåminnelse (.ics) ── */

  function downloadICS() {
    const n = state.notif;
    if (!n.days.length) {
      toast("Velg minst én dag først");
      return;
    }
    const days = n.days;
    const byday = days.map((d) => DAY_ICS[d]).join(",");
    const [hh, mm] = n.time.split(":").map(Number);

    // første forekomst
    const now = new Date();
    let first = null;
    for (let add = 0; add < 8; add++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, hh, mm, 0, 0);
      const weekday = (d.getDay() + 6) % 7;
      if (days.includes(weekday) && d > now) { first = d; break; }
    }
    if (!first) first = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hh, mm);

    const fmt = (d) =>
      d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") +
      "T" + String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0") + "00";

    const url = location.origin + location.pathname;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Sobremesas//Spanskkort//NO",
      "BEGIN:VEVENT",
      "UID:sobremesa-daily-" + Date.now() + "@sobremesa",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART:" + fmt(first),
      "DURATION:PT15M",
      "RRULE:FREQ=WEEKLY;BYDAY=" + byday,
      "SUMMARY:☕ Spanskkort",
      "DESCRIPTION:Trekk et kort og ta praten: " + url,
      "URL:" + url,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Tid for et spanskkort",
      "TRIGGER:PT0S",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "spanskkort-paminnelse.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("Åpne filen og godta – så ligger påminnelsen i kalenderen");
  }

  /* ── Onboarding ── */

  function showOnboarding() {
    const root = $("#overlay-root");
    let chosen = "B1";
    root.innerHTML = `
      <div class="onboard welcome">
        <h1 class="onboard-mark">Sobremesas</h1>
        <div class="onboard-tag">Spanske samtalekort</div>
        <p class="onboard-lead">Trekk et kort, ta en kaffe, og snakk spansk – sammen. Hvert kort har et spørsmål, oppfølgingsspørsmål, nyttige ord og en liten utfordring.<br><br>Hvilket nivå passer dere?</p>
        <div class="onboard-levels">
          ${LEVELS.map((l) => `
            <button class="onboard-level ${l === chosen ? "chosen" : ""}" data-level="${l}">
              <b class="lvl">${l}</b>
              <span class="txt"><b>${LEVEL_DESC[l]}</b>${{
                B1: "Dere klarer dere i de fleste hverdagssituasjoner.",
                B2: "Dere snakker ledig og kan argumentere for ting.",
                C1: "Dere uttrykker dere presist, også om vanskelige tema.",
                C2: "Dere er nesten som morsmålsbrukere.",
              }[l]}</span>
            </button>`).join("")}
        </div>
        <button class="btn-next" id="onboard-go">Empezamos →</button>
      </div>`;

    $$(".onboard-level", root).forEach((b) =>
      b.addEventListener("click", () => {
        chosen = b.dataset.level;
        $$(".onboard-level", root).forEach((x) => x.classList.toggle("chosen", x === b));
      })
    );

    $("#onboard-go").addEventListener("click", () => {
      state.level = chosen;
      state.onboarded = true;
      paintChrome();
      // Kortet under velkomstskjermen er alt trukket på B1: ikke trekk ett til
      if (typeof state.current[chosen] !== "number") drawCard(chosen, true);
      save();
      root.innerHTML = "";
      renderTab();
      announceSpill(true); // nye brukere får også vite om spillet og reisen
    });
  }

  /* ── Spillmodus (js/spill.js) ── */

  const spill = self.SPILL
    ? self.SPILL({
        state, save, $, $$, esc, shuffle, toast, touchStreak, confirmTap,
        // et fullført spill kjører bilen til dagens sted (se js/viaje.js)
        onGameWon: () => (viaje ? viaje.unlock() : null),
        goViaje: () => { tab = "viaje"; renderTab(); },
        lue: NAVIDAD ? LUE_SVG : "",
        rerender: () => { if (tab === "spill") renderTab(); },
      })
    : null;

  /* Bilturen gjennom Spania («Reisen»-fanen) */
  viaje = self.VIAJE && spill
    ? self.VIAJE({
        state, save, $, $$, esc, todayStr,
        avatar: spill.avatar,
        goTab: (t) => { tab = t; renderTab(); },
        rerender: () => { if (tab === "viaje") renderTab(); },
      })
    : null;

  /* Meldingen om det som er nytt. Vises til den er lest, og aldri etter det.
     fresh: brukeren har nettopp valgt nivå, så ingenting er «nytt» for dem. */
  function announceSpill(fresh) {
    if (spill) setTimeout(() => spill.announce((t) => { tab = t; renderTab(); }, fresh), 700);
  }

  /* ── Oppstart ── */

  $$(".tab").forEach((b) =>
    b.addEventListener("click", () => {
      tab = b.dataset.tab;
      renderTab();
    })
  );

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      // En installert app kan ligge åpen i dagevis. Se derfor etter ny utgave
      // hver gang appen kommer fram igjen, ikke bare når den startes.
      const check = () => { if (!document.hidden) reg.update().catch(() => {}); };
      document.addEventListener("visibilitychange", check);
      // … og mens den ligger framme, og når nettet kommer tilbake
      setInterval(check, 30 * 60 * 1000);
      window.addEventListener("online", check);
    }).catch(() => {});
  }

  /* En ny utgave er hentet. Siden lastes på nytt så snart det ikke forstyrrer:
     ikke midt i et spill, en taletid, velkomsten eller mens noen skriver. */
  let reloading = false;
  function reloadWhenIdle() {
    if (reloading) return;
    reloading = true;
    const busy = () =>
      $("#overlay-root").innerHTML.trim() !== "" ||
      timerEnd > Date.now() ||
      !state.onboarded ||
      !!$(".nytt-backdrop") ||
      !!$(".v-sheet-backdrop") ||
      (tab === "viaje" && !!viaje && viaje.busy()) ||
      /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
    const attempt = () => {
      if (busy()) return false;
      save();
      // Etter omlastingen åpnes appen i fanen man sto i, ikke i Kort
      try { sessionStorage.setItem("sobremesa-tab", tab); } catch (e) { /* ignorer */ }
      location.reload();
      return true;
    };
    if (!attempt()) {
      const iv = setInterval(() => { if (attempt()) clearInterval(iv); }, 1500);
    }
  }

  if (NAVIDAD) document.body.classList.add("navidad");

  /* Statuslinja øverst og stripa nederst på telefonen får fargen sin fra
     theme-color. Den settes til appens egen bakgrunn, så juleutgavens mørke
     himmel går helt ut. Velkomsten er lys, og beholder den lyse fargen. */
  function paintChrome() {
    const meta = $('meta[name="theme-color"]');
    if (!meta) return;
    try {
      meta.content = getComputedStyle(document.body).backgroundColor;
    } catch (e) { /* uten farge går det også */ }
  }

  /* Varselet åpner appen på «#deck». Er appen alt åpen, lastes ikke siden på
     nytt, så merket må følges også etter oppstart. Det fjernes når det er
     brukt, slik at neste trykk på et varsel alltid gir en endring. */
  // «daily» er merket fra den tiden appen hadde dagens kort. Eldre varsler og
  // kalenderpåminnelser bruker det fortsatt, og de åpner nå Kort-fanen.
  const HASH_TABS = { deck: "deck", daily: "deck", spill: "spill" };
  function consumeHash() {
    const h = HASH_TABS[location.hash.slice(1)];
    if (!h) return false;
    tab = h;
    closeFavOverlay();
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch (e) { /* ignorer */ }
    return true;
  }

  // Et åpent favorittkort skal ikke bli liggende over fanen varselet åpner
  function closeFavOverlay() {
    if ($("#close-overlay")) $("#overlay-root").innerHTML = "";
  }

  // Fanen man sto i da appen lastet seg på nytt etter en oppdatering
  try {
    const back = sessionStorage.getItem("sobremesa-tab");
    sessionStorage.removeItem("sobremesa-tab");
    if (["deck", "spill", "viaje", "favs", "settings"].includes(back)) tab = back;
  } catch (e) { /* ignorer */ }

  consumeHash();
  window.addEventListener("hashchange", () => {
    if (consumeHash()) renderTab();
  });

  // Service workeren sier også fra direkte når et varsel trykkes
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.type === "sobremesa-updated") {
        // svaret forteller service workeren at siden ordner omlastingen selv
        if (e.ports && e.ports[0]) e.ports[0].postMessage("ok");
        reloadWhenIdle();
        return;
      }
      const t = e.data && e.data.type === "sobremesa-open" ? HASH_TABS[e.data.tab] : "";
      if (t) {
        tab = t;
        closeFavOverlay();
        renderTab();
      }
    });
  }

  LEVELS.forEach(cleanLevel);
  LEVELS.forEach(seedHistory);
  ensureQueue(state.level);
  renderStreak();
  renderTab();
  save();
  mirrorToSW();
  refreshNotifMode();
  resyncPush();
  if (matchMedia("(display-mode: standalone)").matches || state.notif.on) requestPersistentStorage();
  if (!state.onboarded) showOnboarding();
  else {
    paintChrome();
    announceSpill();
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      scheduleNotification();
      resyncPush();
      mirrorToSW(); // henter også datoen service workeren eventuelt har varslet på
      if (timerEnd > Date.now()) holdScreen(true); // skjermlåsen slippes når appen skjules
      renderStreak(); // dagen kan ha skiftet mens appen lå i bakgrunnen
      // Reisen følger dagen: «I morgen venter et nytt sted» gjelder ikke dagen etter.
      // Kort-fanen tegnes ikke på nytt, for da ville kortet blitt bygget om (og
      // gester avbrutt) ved hver retur. I Favoritter byttes bare «¿Sabías que…?» ut.
      if (renderedDay !== todayStr()) {
        if (tab === "viaje") renderTab();
        else if (tab === "favs") { refreshSabias(); renderedDay = todayStr(); }
      }
      paintBadge();
    }
  });

  window.addEventListener("online", resyncPush);
})();
