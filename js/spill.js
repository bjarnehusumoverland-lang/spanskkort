/* Sobremesas · spillmodus («Spill»-fanen)
   To spillere, én telefon: kast terningen, løs oppgaven på kortet, først til målet.
   Lobbyen tegnes i fanen. Selve spillet går i fullskjerm over appen. */
(function () {
  "use strict";

  const DATA = self.JUEGO || {};
  const DECKS = self.DECKS || {};

  /* Glosesprinten har ingen egne kort. Den bruker glosene fra samtalekortene
     på samme nivå, så spillet repeterer ordene fra samtalene. GLOSA_FROM husker
     hvilket samtalekort hver glose kommer fra. */
  const GLOSA_FROM = {};
  Object.keys(DATA).forEach((lvl) => {
    const seen = new Set();
    const list = [];
    const from = [];
    (DECKS[lvl] || []).forEach((card, i) =>
      (card.v || []).forEach((w) => {
        if (seen.has(w[0])) return;
        seen.add(w[0]);
        list.push([w[0], w[1]]);
        from.push(i);
      })
    );
    DATA[lvl].traduce = list;
    GLOSA_FROM[lvl] = from;
  });

  const icon = (inner) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>";

  const CATS = {
    adivina: {
      name: "Adivina", no: "Gjett svaret",
      rule: "Gjett hva den andre svarer på spørsmålet.",
      icon: icon('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.7a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.3 1-1.3 1.9"/><path d="M12 16.7h.01"/>'),
    },
    explica: {
      name: "Explica", no: "Forklar ordet",
      rule: "Forklar ordet på spansk uten å si det.",
      icon: icon('<path d="M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8a1.5 1.5 0 0 1-1.5 1.5h-7L8 20v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z"/><path d="M8 9.5h8M8 12.5h5"/>'),
    },
    mimica: {
      name: "Mímica", no: "Mimelek",
      rule: "Mim. Den andre sier ordet på spansk.",
      icon: icon('<path d="M5 4.5h14V12a7 7 0 0 1-14 0z"/><path d="M9 9.5h.01M15 9.5h.01"/><path d="M9.3 13.3c1.6 1.6 3.8 1.6 5.4 0"/>'),
    },
    traduce: {
      name: "Traduce", no: "Glosesprint",
      rule: "Si glosene på spansk. Fem riktige på ett minutt.",
      icon: icon('<path d="M4 8.5h14"/><path d="m14.5 5 3.5 3.5-3.5 3.5"/><path d="M20 15.5H6"/><path d="M9.5 12 6 15.5 9.5 19"/>'),
    },
    categoria: {
      name: "Categoría", no: "Ordduell",
      rule: "Ordduell. Den som nøler for lenge, taper.",
      icon: icon('<path d="M12 3c1 3 4.5 5 4.5 9.5a4.5 4.5 0 0 1-9 0c0-1.8.8-3 1.8-4 .3 1.4 1 2.2 1.7 2.5C10.6 8.5 11 5.5 12 3z"/>'),
    },
    error: {
      name: "Caza el error", no: "Finn feilen",
      rule: "Trykk på ordet som er feil. Førstemann vinner.",
      icon: icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.3 15.3 4.7 4.7"/><path d="m8.5 8.5 4 4M12.5 8.5l-4 4"/>'),
    },
    reto: {
      name: "Reto", no: "Utfordring",
      rule: "Tungekrøll og små språkutfordringer.",
      icon: icon('<path d="M13 3 5.5 13.5H11l-1 7.5 7.5-10.5H12z"/>'),
    },
    elige: {
      name: "Tú eliges", no: "Velg selv",
      rule: "Velg kategori selv.",
      icon: icon('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'),
    },
  };

  const FACES = ["adivina", "explica", "mimica", "traduce", "categoria", "error", "reto", "elige"];
  const PLAYABLE = FACES.filter((f) => f !== "elige");
  /* Ekstrarunder: telefonen ligger på bordet, og begge kan vinne kortet */
  const LEVELS = ["B1", "B2", "C1", "C2"].filter((l) => DATA[l]);
  const DUELS = ["categoria", "error"];
  const isDuel = (cat) => DUELS.includes(cat);
  const WORD_SECS = 60;                                 // Explica, Mímica og Traduce
  const SPRINT_GOAL = 5;                                // riktige gloser som gir kortet i Traduce
  const ERROR_SECS = 30;                                // Caza el error
  const DUEL_SECS = { B1: 8, B2: 7, C1: 6, C2: 5 };     // per ord i duellen, ved start
  const DUEL_MIN = 4;
  const DEFAULT_NAMES = ["Mamá", "Papá"];
  const AVATARS = ["assets/mor.png", "assets/far.png"];
  const DIE_SVG = icon('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" stroke-width="2.6"/>');
  const PAUSE_SVG = icon('<path d="M9 6v12M15 6v12"/>');

  self.SPILL = function (api) {
    const { state, save, $, $$, esc, shuffle, toast, touchStreak, confirmTap, rerender, lue, onGameWon, goViaje } = api;

    /* ── Tilstand ── */

    state.juego = Object.assign(
      { names: DEFAULT_NAMES.slice(), levels: [null, null], target: 5, sound: true, cats: {}, game: null, queues: {}, repaso: [], stats: { played: 0, wins: [0, 0] } },
      state.juego || {}
    );
    const J = () => state.juego;
    const game = () => J().game;
    // spill startet før hver spiller fikk sitt eget nivå
    if (J().game && !Array.isArray(J().game.levels)) {
      const old = DATA[J().game.level] ? J().game.level : "B1";
      J().game.levels = [old, old];
    }
    const name = (p) => J().names[p] || DEFAULT_NAMES[p];
    /* To roller per kort. g.turn er den som kan VINNE kortet. Den andre, kasteren,
       holder telefonen: kaster terningen, viser kortet og er dommer. Skjermen
       snakker bare om kasteren («Papá kaster»), så det er én beskjed å forholde
       seg til. Hvem som kan vinne, står på kortet. */
    const thrower = (g) => 1 - g.turn;

    /* Sidene på terningen kan slås av og på. Alt er med til noe annet er valgt. */
    const catOn = (f) => J().cats[f] !== false;

    function playableOn() {
      const g = game();
      const lvls = g && Array.isArray(g.levels) ? g.levels : [playerLevel(0), playerLevel(1)];
      const has = PLAYABLE.filter((f) => lvls.every((l) => (DATA[l][f] || []).length));
      const list = has.filter(catOn);
      return list.length ? list : has;
    }

    // «Tú eliges» gir bare mening når det finnes noe å velge mellom
    function activeFaces() {
      const list = playableOn();
      return catOn("elige") && list.length > 1 ? list.concat("elige") : list;
    }

    function contentLevel() {
      return DATA[state.level] ? state.level : "B1";
    }

    function hasContent() {
      return !!DATA.B1;
    }

    /* Hver spiller kan ha sitt eget nivå. Kortene en spiller kan vinne, trekkes
       alltid på spillerens nivå, så dere kan konkurrere selv om den ene er
       kommet lenger enn den andre. Uten eget valg følger spilleren nivået fra
       Kort-fanen. */
    function playerLevel(p) {
      const l = (J().levels || [])[p];
      return DATA[l] ? l : contentLevel();
    }

    const mixed = (g) => g.levels[0] !== g.levels[1];

    /* Nivået et kort trekkes på. Ordduellen har alltid én felles kategori, og
       den hentes fra det laveste av de to nivåene, så begge kan være med. Der
       ligger forskjellen i tiden per ord. Ellers er det spillerens eget nivå. */
    const cardLevel = (g, p) =>
      g.cat === "categoria" ? LEVELS.find((l) => g.levels.includes(l)) : g.levels[p];

    /* Hver kategori har sin egen bunke som stokkes tilfeldig. Ingen kort kommer
       igjen før hele bunken er brukt, og bunken huskes mellom spill og mellom
       hver gang appen åpnes. Når bunken stokkes på nytt, legges de sist brukte
       kortene bakerst, så et kort aldri kommer igjen rett etter at det ble brukt. */
    function draw(level, cat) {
      const n = DATA[level][cat].length;
      const queues = (J().queues[level] = J().queues[level] || {});
      J().recent = J().recent || {};
      const recents = (J().recent[level] = J().recent[level] || {});
      const recent = Array.isArray(recents[cat]) ? recents[cat] : [];

      let q = Array.isArray(queues[cat]) ? queues[cat].filter((i) => i < n) : [];
      if (!q.length) {
        const fresh = shuffle([...Array(n).keys()]);
        q = fresh.filter((i) => !recent.includes(i)).concat(fresh.filter((i) => recent.includes(i)));
        // Glosesprinten tar først glosene fra samtalekortene dere har vært gjennom
        if (cat === "traduce") {
          const talked = new Set((state.history && state.history[level]) || []);
          if (state.current && state.current[level] >= 0) talked.add(state.current[level]);
          const from = GLOSA_FROM[level] || [];
          q = q.filter((i) => talked.has(from[i])).concat(q.filter((i) => !talked.has(from[i])));
        }
      }
      const idx = q.shift();
      queues[cat] = q;
      recents[cat] = recent.filter((i) => i !== idx).concat(idx).slice(-Math.floor(n / 2));
      return idx;
    }

    /* Kortet til spiller p. På vanlige kort er det ett kort, på nivået til den
       som kan vinne det. I Caza el error har hver sitt kort når nivåene er ulike. */
    function cardFor(g, p) {
      return DATA[cardLevel(g, p)][g.cat][g.cards ? g.cards[p] : g.card];
    }

    function cardOf(g) {
      return cardFor(g, g.turn);
    }

    function newGame(startTurn) {
      J().game = {
        scores: [0, 0],
        turn: typeof startTurn === "number" ? startTurn : (Math.random() < 0.5 ? 0 : 1),
        target: J().target,
        levels: [playerLevel(0), playerLevel(1)],
        phase: "roll",
        cat: null,
        card: null,
        cards: null,     // ekstrarundene: ett kort per spiller
        lastFace: null,
        turns: [0, 0],   // fullførte turer per spiller (duellen teller ikke)
        duels: 0,
        mode: null,      // "last" = siste sjanse, "tiebreak" = avgjørende duell
        words: [],
        last: null,
        winner: null,
      };
      save();
    }

    /* Ord dere bommet på samles i en øveliste. Klarer dere ordet senere, strykes det. */
    function logWord(g, ok) {
      const c = cardOf(g);
      g.words.push({ es: c[0], no: c[1], ok: ok });
      const list = J().repaso;
      const at = list.findIndex((w) => w[0] === c[0]);
      if (ok && at >= 0) list.splice(at, 1);
      if (!ok && at < 0) {
        list.push([c[0], c[1]]);
        if (list.length > 40) list.shift();
      }
    }

    /* ── Lyd, vibrasjon og skjermlås ── */

    let actx = null;
    function audio() {
      if (!J().sound) return null;
      try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        // «interrupted» er iPhones tilstand etter en telefonsamtale eller skjermlås
        if (actx.state !== "running") {
          const p = actx.resume();
          if (p && p.catch) p.catch(() => {});
        }
      } catch (e) { actx = null; }
      return actx;
    }

    function beep(freq, dur, delay, vol) {
      const ctx = audio();
      if (!ctx) return;
      try {
        const t = ctx.currentTime + (delay || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol || 0.16, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      } catch (e) { /* uten lyd går det også */ }
    }

    function buzz(pattern) {
      try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignorer */ }
    }

    const sound = {
      tick: () => beep(990, 0.05, 0, 0.07),
      tap: () => beep(740, 0.07, 0, 0.12),
      no: () => beep(277, 0.16, 0, 0.13),
      warn: () => beep(660, 0.08, 0, 0.14),
      land: () => { beep(392, 0.1); beep(587, 0.16, 0.09); },
      point: () => { beep(523, 0.12); beep(659, 0.12, 0.11); beep(784, 0.26, 0.22); buzz(40); },
      miss: () => { beep(330, 0.16); beep(247, 0.3, 0.15); },
      timeout: () => { beep(440, 0.16); beep(349, 0.16, 0.17); beep(262, 0.45, 0.34); buzz([120, 60, 220]); },
      win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, i === 5 ? 0.5 : 0.13, i * 0.12)); buzz([60, 40, 60, 40, 200]); },
    };

    let wake = null;
    let wakeWanted = false;
    async function keepAwake(on) {
      wakeWanted = on;
      try {
        if (on && !wake && navigator.wakeLock) {
          const w = await navigator.wakeLock.request("screen");
          // Spillet kan være lukket, eller en annen forespørsel kan ha kommet
          // først, mens vi ventet på svaret
          if (!wakeWanted || wake) {
            w.release().catch(() => {});
            return;
          }
          wake = w;
          w.addEventListener("release", () => { if (wake === w) wake = null; });
        } else if (!on && wake) {
          const w = wake;
          wake = null;
          await w.release();
        }
      } catch (e) { /* støttes ikke overalt, og det er greit */ }
    }

    /* ── Klokker ── */

    let clock = null;
    let spinTimer = null;
    let pending = [];
    let rolling = false;
    let counting = false; // 3-2-1 før setningen i Caza el error

    function startClock(fn) {
      stopClock();
      clock = setInterval(fn, 100);
      fn();
    }

    function stopClock() {
      if (clock) clearInterval(clock);
      clock = null;
    }

    function later(fn, ms) {
      pending.push(setTimeout(fn, ms));
    }

    function stopAll() {
      stopClock();
      if (spinTimer) clearInterval(spinTimer);
      spinTimer = null;
      pending.forEach(clearTimeout);
      pending = [];
      rolling = false;
      counting = false;
    }

    /* Et dobbelttrykk skal ikke gå tvers gjennom til neste skjerm. Knappene der
       ligger ofte akkurat der fingeren alt er, så det andre trykket kunne gi
       et poeng ingen har sett kortet til, eller hoppe over fasiten. Trykk det
       første øyeblikket etter at en skjerm er tegnet, teller derfor ikke. */
    const QUIET_MS = 350;
    let quietUntil = 0;
    function hush() {
      quietUntil = performance.now() + QUIET_MS;
    }

    function mmss(ms) {
      const s = Math.max(0, Math.ceil(ms / 1000));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }

    function reducedMotion() {
      return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    }

    /* ── Lobby (i fanen) ── */

    function avatar(p) {
      if (name(p) === DEFAULT_NAMES[p]) {
        const hat = lue ? `<span class="j-avatar-hat">${lue.replace("peek-lue", "j-lue")}</span>` : "";
        return `<span class="j-avatar ${p === 0 ? "mor" : "far"}"><span class="j-avatar-clip"><img src="${AVATARS[p]}" alt=""></span>${hat}</span>`;
      }
      return `<span class="j-avatar"><span class="j-avatar-clip j-initial">${esc(Array.from(name(p))[0].toUpperCase())}</span></span>`;
    }

    function lobbyView() {
      if (!hasContent()) {
        return `<div class="empty"><div class="big">Spillkortene mangler</div>Last appen på nytt med nett, så hentes de.</div>`;
      }
      const g = game();
      const st = J().stats;
      const top = g && g.phase !== "won"
        ? `<div class="panel j-resume">
            <h3>Dere er midt i et spill</h3>
            <div class="j-resume-score">
              ${avatar(0)}<span>${esc(name(0))}</span><b>${g.scores[0]} – ${g.scores[1]}</b><span>${esc(name(1))}</span>${avatar(1)}
            </div>
            <p class="desc">Først til ${g.target} kort</p>
            <div class="j-resume-levels">
              ${[0, 1].map((p) => `<div class="j-resume-level">
                <span>${esc(name(p))}</span>
                <div class="j-levels" role="group" aria-label="Nivå for ${esc(name(p))}">
                  ${LEVELS.map((l) => `<button class="day-chip ${g.levels[p] === l ? "on" : ""}" data-plevel="${p}:${l}" aria-pressed="${g.levels[p] === l}">${l}</button>`).join("")}
                </div>
              </div>`).join("")}
            </div>
            <button class="btn-next" id="j-continue">Fortsett spillet →</button>
            <button class="btn-secondary btn-danger" id="j-abandon">Avslutt dette spillet</button>
          </div>`
        : `<div class="panel">
            <h3>Hvem spiller?</h3>
            <p class="desc">Dere deler på telefonen. Velg nivå for hver av dere. Kortene du kan vinne, er alltid på ditt nivå.</p>
            <div class="j-names">
              ${[0, 1].map((p) => `<div class="j-seat">
                <label class="j-name">${avatar(p)}<input type="text" data-p="${p}" maxlength="14" value="${esc(name(p))}" aria-label="Navn på spiller ${p + 1}" autocomplete="off" autocapitalize="words"></label>
                <div class="j-levels" role="group" aria-label="Nivå for ${esc(name(p))}">
                  ${LEVELS.map((l) => `<button class="day-chip ${playerLevel(p) === l ? "on" : ""}" data-plevel="${p}:${l}" aria-pressed="${playerLevel(p) === l}">${l}</button>`).join("")}
                </div>
              </div>`).join("")}
            </div>
            <div class="help-label" style="margin-top:14px">Først til</div>
            <div class="j-targets">
              ${[3, 5, 10].map((n) => `<button class="day-chip ${J().target === n ? "on" : ""}" data-target="${n}" aria-pressed="${J().target === n}">${n} kort</button>`).join("")}
            </div>
            <div class="row" style="margin-top:8px">
              <label class="main" for="j-sound">Lyd</label>
              <span class="switch"><input type="checkbox" id="j-sound" ${J().sound ? "checked" : ""}><span class="knob"></span></span>
            </div>
            <button class="btn-next" id="j-start">Start spillet →</button>
          </div>`;

      const note = DATA[state.level]
        ? ""
        : `<div class="j-note">Dette nivået har ingen spillkort ennå. Spillet bruker B1-kortene.</div>`;

      const repaso = J().repaso.length
        ? `<div class="section-label">Ord å øve på</div>
           <div class="panel">
             <p class="desc">Ord dere bommet på i Explica, Mímica og Traduce. De strykes når dere klarer dem.</p>
             <div class="vocab">
               ${J().repaso.slice().reverse().map((w) => `<div class="vocab-row"><span class="vocab-es" lang="es">${esc(w[0])}</span><span class="vocab-no">${esc(w[1])}</span></div>`).join("")}
             </div>
             <button class="btn-secondary" id="j-clear-repaso">Tøm listen</button>
           </div>`
        : "";

      const stats = st.played
        ? `<p class="about">${st.played} spill fullført · ${esc(name(0))} ${st.wins[0]} – ${st.wins[1]} ${esc(name(1))}</p>`
        : "";

      return `
        ${note}
        ${top}
        <div class="section-label">Kategorier på terningen</div>
        <div class="panel j-rules">
          <p class="desc">Slå av dem dere ikke vil ha med. Terningen veksler mellom resten.</p>
          ${FACES.map((f) => `<div class="j-rule j-cat-${f} ${catOn(f) ? "" : "off"}">
            <span class="j-rule-icon">${CATS[f].icon}</span>
            <span class="j-rule-text"><b lang="es">${CATS[f].name}</b>${CATS[f].rule}</span>
            <span class="switch"><input type="checkbox" data-cat="${f}" aria-label="${CATS[f].name} på terningen" ${catOn(f) ? "checked" : ""}><span class="knob"></span></span>
          </div>`).join("")}
        </div>
        ${repaso}
        ${stats}
      `;
    }

    function bindLobby(view) {
      $$(".j-name input", view).forEach((inp) =>
        inp.addEventListener("change", () => {
          const p = +inp.dataset.p;
          J().names[p] = inp.value.trim().slice(0, 14) || DEFAULT_NAMES[p];
          save();
          // Fanen tegnes ikke på nytt her. Endringen kommer idet feltet mister
          // fokus, altså midt i et trykk på noe annet, og da ville knappen
          // eller feltet man trykket på blitt byttet ut under fingeren.
          if (!inp.value.trim()) inp.value = name(p);
          inp.previousElementSibling.outerHTML = avatar(p);
        })
      );

      $$("[data-plevel]", view).forEach((b) =>
        b.addEventListener("click", () => {
          const [p, l] = b.dataset.plevel.split(":");
          const g = game();
          const playing = g && g.phase !== "won";
          // den andre spilleren beholder nivået som vises nå
          J().levels = playing ? g.levels.slice() : [playerLevel(0), playerLevel(1)];
          if (J().levels[+p] === l) return;
          J().levels[+p] = l;
          // Nivået kan byttes midt i et spill. Et kort som alt er trukket, hører
          // til det gamle nivået, så det trekkes et nytt i samme kategori.
          if (playing) {
            g.levels[+p] = l;
            if (g.phase === "intro" || g.phase === "play") pick(g, g.cat);
          }
          save();
          rerender();
        })
      );

      $$("[data-target]", view).forEach((b) =>
        b.addEventListener("click", () => {
          J().target = +b.dataset.target;
          save();
          rerender();
        })
      );

      const snd = $("#j-sound", view);
      if (snd) snd.addEventListener("change", () => {
        J().sound = snd.checked;
        save();
        if (snd.checked) sound.tap();
      });

      // Bryterne virker med en gang, også midt i et spill. Fanen tegnes ikke
      // på nytt, så man ikke mister plassen i lista.
      $$(".j-rule input[data-cat]", view).forEach((inp) =>
        inp.addEventListener("change", () => {
          const f = inp.dataset.cat;
          J().cats[f] = inp.checked;
          if (!PLAYABLE.some(catOn)) {
            J().cats[f] = true;
            inp.checked = true;
            toast("Minst én kategori må være med");
            return;
          }
          inp.closest(".j-rule").classList.toggle("off", !inp.checked);
          save();
        })
      );

      const start = $("#j-start", view);
      if (start) start.addEventListener("click", () => {
        // navnefeltet kan ha fokus uten at «change» har rukket å fyre
        $$(".j-name input", view).forEach((inp) => {
          J().names[+inp.dataset.p] = inp.value.trim().slice(0, 14) || DEFAULT_NAMES[+inp.dataset.p];
        });
        newGame();
        open();
      });

      const cont = $("#j-continue", view);
      if (cont) cont.addEventListener("click", open);

      const abandon = $("#j-abandon", view);
      if (abandon) confirmTap(abandon, "Trykk en gang til for å avslutte", () => {
        J().game = null;
        save();
        rerender();
      });

      const clear = $("#j-clear-repaso", view);
      if (clear) clear.addEventListener("click", () => {
        J().repaso = [];
        save();
        rerender();
      });
    }

    /* ── Spillet (fullskjerm) ── */

    let isOpen = false;

    /* Feltene rundt appen på telefonen, statuslinja øverst og stripa nederst,
       får fargen sin fra theme-color. De følger skjermen, så fargen går helt ut. */
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    function paintChrome(el) {
      if (!themeMeta) return;
      try {
        themeMeta.content = getComputedStyle(el || document.body).backgroundColor;
      } catch (e) { /* uten farge går det også */ }
    }

    function open() {
      const g = game();
      if (!g) return;
      // Et kort som ble avbrutt midt i klokka, starter på nytt fra «gjør klar»
      if (g.phase === "play") g.phase = "intro";
      if (!Array.isArray(g.turns)) g.turns = [0, 0]; // spill startet før turene ble talt
      // spill startet før hver spiller fikk sitt eget nivå
      if (!Array.isArray(g.levels)) g.levels = [g.level, g.level];
      // Kortene kan ha endret seg siden spillet ble lagret
      g.levels = g.levels.map((l) => (DATA[l] ? l : contentLevel()));
      if (g.phase === "intro") {
        if (!g.levels.every((l) => DATA[l][g.cat])) { g.phase = "roll"; g.cat = null; g.card = null; g.cards = null; }
        else {
          if (isDuel(g.cat) && !Array.isArray(g.cards)) g.cards = [g.card, g.card];
          if (!isDuel(g.cat)) g.cards = null;
          const ok = (p) => {
            const i = g.cards ? g.cards[p] : g.card;
            return i >= 0 && i < DATA[cardLevel(g, p)][g.cat].length;
          };
          if (!(isDuel(g.cat) ? [0, 1] : [g.turn]).every(ok)) pick(g, g.cat);
        }
      }
      isOpen = true;
      audio();
      keepAwake(true);
      render();
    }

    function close() {
      const g = game();
      stopAll();
      if (g && g.phase === "play") g.phase = "intro";
      if (g && g.phase === "won") J().game = null;
      save();
      isOpen = false;
      keepAwake(false);
      $("#overlay-root").innerHTML = "";
      paintChrome(null);
      rerender();
    }

    function topHTML(g) {
      // i duellen ligger telefonen på bordet, så ingen er markert
      const duelNow = isDuel(g.cat) && g.phase === "intro";
      return `<header class="j-top">
        <button class="j-close" aria-label="Sett spillet på pause">${PAUSE_SVG}</button>
        <div class="j-scores">
          ${[0, 1].map((p) => `<div class="j-player ${thrower(g) === p && !duelNow ? "on" : ""}">${avatar(p)}<span class="j-pname">${esc(name(p))}</span><b>${g.scores[p]}</b></div>`).join("")}
        </div>
        <div class="j-target">til ${g.target}</div>
      </header>`;
    }

    function render() {
      const g = game();
      stopAll();
      if (!g) return close();
      const root = $("#overlay-root");
      const colored = g.cat && (g.phase === "intro" || g.phase === "play" || g.phase === "result");
      const cls = "juego" + (colored ? " colored j-cat-" + g.cat : "") + (g.phase === "play" && isDuel(g.cat) ? " duel" : "");
      const html =
        g.phase === "roll" ? rollHTML(g) :
        g.phase === "choose" ? chooseHTML(g) :
        g.phase === "intro" ? introHTML(g) :
        g.phase === "play" ? (g.cat === "categoria" ? duelHTML(g) : g.cat === "error" ? errorHTML(g) : playHTML(g)) :
        g.phase === "result" ? resultHTML(g) :
        wonHTML(g);
      root.innerHTML = `<div class="${cls}" data-phase="${g.phase}">${html}</div>`;

      const el = root.firstElementChild;
      paintChrome(el);
      hush();
      el.addEventListener("click", (e) => {
        if (performance.now() < quietUntil) {
          e.stopPropagation();
          e.preventDefault();
        }
      }, true);
      $$(".j-close", el).forEach((b) => b.addEventListener("click", close));

      if (g.phase === "roll") bindRoll(g, el);
      else if (g.phase === "choose") bindChoose(g, el);
      else if (g.phase === "intro") bindIntro(g, el);
      else if (g.phase === "play") {
        if (g.cat === "categoria") bindDuel(g, el);
        else if (g.cat === "error") bindError(g, el);
        else if (g.cat === "traduce") bindSprint(g, el);
        else if (g.cat === "adivina") bindAdivina(g, el);
        else if (g.cat === "reto") bindReto(g, el);
        else bindWord(g, el);
      }
      else if (g.phase === "result") bindResult(g, el);
      else bindWon(g, el);
    }

    function pick(g, cat) {
      g.cat = cat;
      if (isDuel(cat)) {
        // Samme kort til begge, unntatt i Caza el error med ulike nivå: der får
        // hver sin setning på sitt nivå.
        const first = draw(cardLevel(g, 0), cat);
        g.cards = [first, cat === "error" && mixed(g) ? draw(cardLevel(g, 1), cat) : first];
        g.card = first;
      } else {
        g.cards = null;
        g.card = draw(g.levels[g.turn], cat);
      }
      g.phase = "intro";
    }

    /* Terningen */

    function rollHTML(g) {
      return `${topHTML(g)}
        <div class="j-center">
          ${g.mode === "last" ? `<div class="j-badge">Siste sjanse for ${esc(name(g.turn))}</div>` : ""}
          <div class="j-turn"><b>${esc(name(thrower(g)))}</b> kaster</div>
          <button class="j-die-wrap" id="j-die" aria-label="Kast terningen">
            <span class="j-die"><span class="j-die-face">${DIE_SVG}</span></span>
          </button>
          <div class="j-die-label" id="j-die-label" lang="es" aria-live="polite">&nbsp;</div>
        </div>
        <button class="j-btn gold" id="j-roll">Kast terningen</button>`;
    }

    function bindRoll(g, el) {
      const wrap = $("#j-die", el);
      const die = $(".j-die", el);
      const face = $(".j-die-face", el);
      const label = $("#j-die-label", el);
      const btn = $("#j-roll", el);

      const show = (f) => {
        die.className = "j-die faced j-cat-" + f;
        face.innerHTML = CATS[f].icon;
      };

      const roll = () => {
        if (rolling) return;
        rolling = true;
        audio();
        btn.disabled = true;
        // aldri samme side to ganger på rad når det er nok sider å ta av
        const faces = activeFaces();
        const options = faces.length > 2 ? faces.filter((f) => f !== g.lastFace) : faces;
        const result = options[Math.floor(Math.random() * options.length)];
        let i = Math.floor(Math.random() * faces.length);
        wrap.classList.add("rolling");
        spinTimer = setInterval(() => {
          show(faces[i++ % faces.length]);
          sound.tick();
        }, 90);
        later(() => {
          clearInterval(spinTimer);
          spinTimer = null;
          wrap.classList.remove("rolling");
          wrap.classList.add("landed");
          show(result);
          label.textContent = CATS[result].name;
          sound.land();
          g.lastFace = result;
          if (result === "elige") g.phase = "choose";
          else pick(g, result);
          save();
          later(render, 850);
        }, reducedMotion() ? 300 : 950);
      };

      wrap.addEventListener("click", roll);
      btn.addEventListener("click", roll);
    }

    /* «Tú eliges» */

    function chooseHTML(g) {
      return `${topHTML(g)}
        <div class="j-center">
          <div class="j-bigicon gold">${CATS.elige.icon}</div>
          <h2 class="j-cat-name" lang="es">Tú eliges</h2>
          <p class="j-how"><b>${esc(name(g.turn))}</b> velger kategori.</p>
        </div>
        <div class="j-choices${playableOn().length > 5 ? " many" : ""}">
          ${playableOn().map((f) => `<button class="j-choice j-cat-${f}" data-cat="${f}">${CATS[f].icon}<span><b lang="es">${CATS[f].name}</b>${CATS[f].no}</span></button>`).join("")}
        </div>`;
    }

    function bindChoose(g, el) {
      $$(".j-choice", el).forEach((b) =>
        b.addEventListener("click", () => {
          pick(g, b.dataset.cat);
          save();
          render();
        })
      );
    }

    /* Gjør klar: hvem holder telefonen, og hva skal skje */

    function introHTML(g) {
      // a har turen og kan vinne kortet. b er den andre.
      const a = `<b>${esc(name(g.turn))}</b>`;
      const b = `<b>${esc(name(1 - g.turn))}</b>`;
      const hand = `Bare ${esc(name(1 - g.turn))} skal se skjermen`;
      const tiebreak = g.mode === "tiebreak";
      const own = mixed(g);
      // i ordduellen får den på høyest nivå kortere tid per ord
      const quick = own ? (LEVELS.indexOf(g.levels[0]) > LEVELS.indexOf(g.levels[1]) ? 0 : 1) : -1;
      const pace = own ? ` ${esc(name(quick))} får litt kortere tid per ord enn ${esc(name(1 - quick))}.` : "";
      const t = {
        adivina: { how: `${b} leser spørsmålet stille og bestemmer svaret sitt. Så leses det høyt, og ${a} får tre forsøk. Gjetter ${a} riktig, får ${a} kortet.`, go: "Vis spørsmålet", foot: hand },
        explica: { how: `${b} forklarer ordet på spansk uten å si det. ${a} har ${WORD_SECS} sekunder på å gjette, og får kortet hvis det er riktig.`, go: "Vis ordet og start klokka", foot: hand },
        mimica: { how: `${b} mimer uten en lyd. ${a} må si ordet eller uttrykket på spansk innen ${WORD_SECS} sekunder, og får kortet hvis det er riktig.`, go: "Vis ordet og start klokka", foot: hand },
        categoria: {
          how: tiebreak
            ? `Dere står likt etter like mange kort. Vinneren av denne duellen vinner hele spillet. Si et ord i kategorien og trykk på din halvdel.${pace}`
            : `Legg telefonen på bordet mellom dere. Si et ord i kategorien og trykk på din halvdel. Den som nøler for lenge, taper.${pace}`,
          go: "Til duellen", foot: `${esc(name(0))} sitter nederst, ${esc(name(1))} øverst`,
        },
        traduce: { how: `${b} leser glosene høyt på norsk, og ${a} svarer på spansk. Med ${SPRINT_GOAL} riktige på ${WORD_SECS} sekunder får ${a} kortet.`, go: "Vis første glose og start klokka", foot: hand },
        error: {
          how: own
            ? `Legg telefonen på bordet mellom dere. Dere får hver deres setning med én feil. Den som først trykker på ordet som er feil i sin setning, får kortet.`
            : `Legg telefonen på bordet mellom dere. Setningen har én feil. Den som først trykker på ordet som er feil, får kortet.`,
          go: "Til setningen", foot: `${esc(name(0))} sitter nederst, ${esc(name(1))} øverst`,
        },
        reto: { how: `${a} får en liten utfordring, og får kortet hvis den klares. ${b} er dommer.`, go: "Vis utfordringen", foot: "Begge kan se på skjermen" },
      }[g.cat];
      return `${topHTML(g)}
        <div class="j-center">
          <div class="j-bigicon">${CATS[g.cat].icon}</div>
          <h2 class="j-cat-name" lang="es">${CATS[g.cat].name}</h2>
          <div class="j-cat-no">${tiebreak ? "Avgjørende duell" : CATS[g.cat].no}${own && !isDuel(g.cat) ? " · " + g.levels[g.turn] : ""}</div>
          <p class="j-how">${t.how}</p>
        </div>
        <button class="j-btn light" id="j-go">${t.go}</button>
        <div class="j-foot">${t.foot}</div>`;
    }

    function bindIntro(g, el) {
      $("#j-go", el).addEventListener("click", () => {
        audio();
        g.phase = "play";
        save();
        render();
      });
    }

    /* Kortet: Adivina, Explica, Mímica og Reto deler oppsett */

    /* Hjørnemerker som på et spillkort: kategorien og nivået øverst til venstre,
       og det samme snudd nederst til høyre. */
    function corners(g) {
      const mark = `${CATS[g.cat].icon}<i>${g.levels[g.turn]}</i>`;
      return `<span class="j-corner tl" aria-hidden="true">${mark}</span><span class="j-corner br" aria-hidden="true">${mark}</span>`;
    }

    const ORNAMENT = '<span class="j-orn" aria-hidden="true"><i></i></span>';

    function cardShell(g, clockText, panel, hint, actions) {
      return `${topHTML(g)}
        <div class="j-card">
          <div class="j-card-head">
            <span class="j-label" lang="es">${CATS[g.cat].icon}${CATS[g.cat].name}</span>
            <span class="j-clock" id="j-clock" ${clockText ? "" : "hidden"}>${clockText || ""}</span>
          </div>
          ${panel}
          <div class="j-bar" id="j-bar-wrap" ${clockText ? "" : "hidden"}><i id="j-bar"></i></div>
          <p class="j-hint" id="j-hint">${hint}</p>
        </div>
        <div class="j-actions">${actions}</div>`;
    }

    function playHTML(g) {
      const c = cardOf(g);
      const other = esc(name(1 - g.turn));

      if (g.cat === "adivina") {
        const q = esc(c[0]).replace(/([¿¡])/g, '<span class="inverted">$1</span>');
        return cardShell(g, "",
          `<div class="j-panel">
             ${corners(g)}
             <p class="j-q" lang="es">${q}</p>
             ${ORNAMENT}
             <button class="j-no-toggle" id="j-no-toggle" aria-expanded="false">På norsk</button>
             <p class="j-no" id="j-no" hidden>${esc(c[1])}</p>
           </div>`,
          `<span class="j-steps"><span><b>1</b>Bestem svaret ditt i stillhet</span><span><b>2</b>Les spørsmålet høyt</span><span><b>3</b>${esc(name(g.turn))} får tre forsøk, på spansk</span></span>`,
          `<button class="j-btn ghost" data-ok="0">Bommet</button><button class="j-btn light" data-ok="1">Gjettet riktig</button>`);
      }

      if (g.cat === "reto") {
        return cardShell(g, c.s ? mmss(c.s * 1000) : "",
          `<div class="j-panel">
             ${corners(g)}
             <div class="j-reto-title" lang="es">${esc(c.t)}</div>
             ${c.es ? `<p class="j-reto-es${/\S{24,}/.test(c.es) ? " long" : ""}" lang="es">${esc(c.es)}</p>` : ""}
             <p class="j-reto-do">${esc(c.d)}</p>
             ${c.s ? `<button class="j-start-clock" id="j-start-clock">Start klokka · ${c.s} sek</button>` : ""}
             ${c.a ? `<div class="j-fasit" id="j-fasit" hidden><div class="j-fasit-label">Fasit</div><p lang="es">${esc(c.a)}</p></div>` : ""}
           </div>`,
          `${other} er dommer.`,
          `<button class="j-btn ghost" data-ok="0">Ikke helt</button><button class="j-btn light" data-ok="1">Klarte det</button>`);
      }

      if (g.cat === "traduce") {
        return cardShell(g, mmss(WORD_SECS * 1000),
          `<div class="j-panel j-sprint" id="j-sprint">${sprintHTML(c)}</div>
           <div class="j-sprint-dots" id="j-sprint-dots" role="img" aria-label="0 av ${SPRINT_GOAL} riktige">${"<i></i>".repeat(SPRINT_GOAL)}</div>`,
          `Les det norske høyt. ${esc(name(g.turn))} svarer på spansk.`,
          `<button class="j-btn ghost" id="j-wrong">Feil</button><button class="j-btn light" id="j-right">Riktig</button>`);
      }

      const mime = g.cat === "mimica";
      return cardShell(g, mmss(WORD_SECS * 1000),
        `<button class="j-panel j-word" id="j-word" aria-label="Skjul eller vis ordet">${wordHTML(c)}</button>`,
        mime
          ? "Trykk på ordet for å skjule det, så kan du legge fra deg telefonen og mime."
          : (Array.isArray(c[2]) && c[2].length
            ? "Forklar på spansk uten å si ordet eller de forbudte ordene. Trykk på ordet for å skjule det."
            : "Forklar på spansk uten å si ordet. Trykk på ordet for å skjule det."),
        `<button class="j-btn ghost" id="j-pass">Nytt ord</button><button class="j-btn light" id="j-got">Gjettet</button>`);
    }

    function wordHTML(c) {
      const taboo = Array.isArray(c[2]) && c[2].length
        ? `<span class="j-taboo">Ikke si: <i lang="es">${c[2].map(esc).join(" · ")}</i></span>`
        : "";
      return `${corners(game())}<span class="j-word-es" lang="es">${esc(c[0])}</span>${ORNAMENT}<span class="j-word-no">${esc(c[1])}</span>${taboo}<span class="j-word-hidden">Ordet er skjult. Trykk for å se det.</span>`;
    }

    function sprintHTML(c) {
      return `${corners(game())}<span class="j-sprint-no">${esc(c[1])}</span><span class="j-sprint-label">Fasit</span><span class="j-sprint-es" lang="es">${esc(c[0])}</span>`;
    }

    function bindAdivina(g, el) {
      const tog = $("#j-no-toggle", el);
      tog.addEventListener("click", () => {
        const no = $("#j-no", el);
        no.hidden = !no.hidden;
        tog.setAttribute("aria-expanded", String(!no.hidden));
      });
      // Den som har turen gjetter, og får kortet hvis svaret er riktig
      $$("[data-ok]", el).forEach((b) =>
        b.addEventListener("click", () => finish({ ok: b.dataset.ok === "1" }))
      );
    }

    /* Felles nedtelling for Explica, Mímica og Reto */
    function countdown(el, secs, onDone) {
      const total = secs * 1000;
      const deadline = performance.now() + total;
      const clockEl = $("#j-clock", el);
      const bar = $("#j-bar", el);
      let lastSec = -1;
      startClock(() => {
        const left = deadline - performance.now();
        const sec = Math.max(0, Math.ceil(left / 1000));
        clockEl.textContent = mmss(left);
        bar.style.transform = "scaleX(" + Math.max(0, left / total).toFixed(3) + ")";
        if (sec !== lastSec) {
          lastSec = sec;
          if (sec <= 5) el.classList.add("urgent");
          if (sec <= 3 && sec > 0) sound.warn();
        }
        if (left <= 0) {
          stopClock();
          onDone();
        }
      });
    }

    function bindWord(g, el) {
      const word = $("#j-word", el);
      word.addEventListener("click", () => word.classList.toggle("hidden-word"));

      $("#j-pass", el).addEventListener("click", () => {
        logWord(g, false);
        g.card = draw(g.levels[g.turn], g.cat);
        save();
        word.classList.remove("hidden-word");
        word.innerHTML = wordHTML(cardOf(g));
        sound.tap();
      });

      // Den som har turen gjetter, som i Adivina
      $("#j-got", el).addEventListener("click", () => {
        logWord(g, true);
        finish({ ok: true });
      });

      countdown(el, WORD_SECS, () => {
        logWord(g, false);
        sound.timeout();
        finish({ ok: false, note: "Tiden gikk ut.", quiet: true });
      });
    }

    function bindReto(g, el) {
      const c = cardOf(g);
      const startBtn = $("#j-start-clock", el);
      if (startBtn) startBtn.addEventListener("click", () => {
        audio();
        startBtn.remove();
        countdown(el, c.s, () => {
          sound.timeout();
          $("#j-clock", el).textContent = "¡Tiempo!";
          $("#j-hint", el).textContent = "Tiden er ute. Dommeren avgjør.";
        });
      });
      if (!c.a) {
        $$("[data-ok]", el).forEach((b) =>
          b.addEventListener("click", () => finish({ ok: b.dataset.ok === "1" }))
        );
        return;
      }

      // Kort med fasit: første trykk viser fasiten og stopper klokka. Poenget
      // deles ikke ut før dommeren har sett fasiten og gått videre, og svaret
      // kan endres hvis fasiten viser at det ble feil.
      $$("[data-ok]", el).forEach((b) =>
        b.addEventListener("click", () => {
          let ok = b.dataset.ok === "1";
          stopClock();
          el.classList.remove("urgent");
          if (startBtn) startBtn.remove();
          $("#j-fasit", el).hidden = false;
          const hint = $("#j-hint", el);
          const say = () => { hint.textContent = "Dere svarte «" + (ok ? "Klarte det" : "Ikke helt") + "». Stemmer det med fasiten?"; };
          say();
          const actions = $(".j-actions", el);
          actions.innerHTML = `<button class="j-btn ghost" id="j-flip">Endre</button><button class="j-btn light" id="j-confirm">Videre</button>`;
          hush(); // de nye knappene ligger der de gamle lå
          $("#j-flip", actions).addEventListener("click", () => { ok = !ok; say(); });
          $("#j-confirm", actions).addEventListener("click", () => finish({ ok: ok }));
        })
      );
    }

    /* Traduce: glosesprint. Kasteren leser norsk og ser fasiten, den andre
       svarer på spansk. Nok riktige før klokka går ut gir kortet. */
    function bindSprint(g, el) {
      const panel = $("#j-sprint", el);
      const dotsEl = $("#j-sprint-dots", el);
      const dots = $$("i", dotsEl);
      const startedAt = performance.now();
      let right = 0;
      let lockUntil = 0;

      const answer = (ok) => {
        const now = performance.now();
        // et dobbelttrykk skal ikke dømme en glose ingen har sett
        if (now < lockUntil) return;
        lockUntil = now + 400;
        logWord(g, ok);
        if (ok) {
          dots[right].classList.add("on");
          right++;
          dotsEl.setAttribute("aria-label", right + " av " + SPRINT_GOAL + " riktige");
        }
        if (right >= SPRINT_GOAL) {
          const secs = Math.max(1, Math.round((now - startedAt) / 1000));
          finish({ ok: true, note: `${SPRINT_GOAL} riktige på ${secs} sekunder.` });
          return;
        }
        g.card = draw(g.levels[g.turn], g.cat);
        save();
        panel.innerHTML = sprintHTML(cardOf(g));
        if (ok) { sound.tap(); buzz(15); } else sound.no();
      };

      $("#j-right", el).addEventListener("click", () => answer(true));
      $("#j-wrong", el).addEventListener("click", () => answer(false));

      // Glosen som står igjen når tiden går ut, rakk ingen å svare på
      countdown(el, WORD_SECS, () => {
        sound.timeout();
        finish({ ok: false, note: `Tiden gikk ut. ${right} av ${SPRINT_GOAL} riktige.`, quiet: true });
      });
    }

    /* Caza el error: telefonen ligger mellom spillerne, og begge ser samme
       setning. Ett ord er feil. Den som trykker på det først, får kortet.
       Trykker man på et annet ord, er man ute av runden. */

    function errorTokens(s) {
      return s.split(" ").map((t) => ({ text: t.replace(/[\[\]]/g, ""), hit: t.includes("[") }));
    }

    const errorPlain = (s) => s.replace(/[\[\]]/g, "");
    const errorFixHTML = (s) => esc(s).replace(/\[([^\]]+)\]/g, "<b>$1</b>");

    function errorHTML(g) {
      const half = (p) => `
        <div class="j-half j-err active p${p}" data-p="${p}">
          <div class="j-half-in">
            <div class="j-half-name">${esc(name(p))}${mixed(g) ? " · " + g.levels[p] : ""}</div>
            <div class="j-err-body" lang="es"></div>
            <div class="j-half-status"></div>
            <div class="j-bar"><i></i></div>
          </div>
        </div>`;
      return `${half(1)}
        <div class="j-duel-mid">
          <button class="j-close" aria-label="Sett spillet på pause">${PAUSE_SVG}</button>
          <span id="j-count">${mmss(ERROR_SECS * 1000)}</span>
          <span class="j-duel-label" lang="es">${CATS.error.icon}Caza el error</span>
        </div>
        ${half(0)}`;
    }

    function bindError(g, el) {
      // Med ulike nivå har hver sin setning. Ellers er det samme kort to ganger.
      const cards = [cardFor(g, 0), cardFor(g, 1)];
      const tokens = cards.map((c) => errorTokens(c[0]));
      const halves = [$(".j-half.p0", el), $(".j-half.p1", el)];
      const bodyOf = (p) => $(".j-err-body", halves[p]);
      const say = (p, text) => { $(".j-half-status", halves[p]).textContent = text; };
      const total = ERROR_SECS * 1000;
      const out = [false, false];
      let live = false;
      let over = false;
      let deadline = 0;
      let lastSec = -1;

      const end = (winner, timedOut) => {
        // Tiden kan gå ut i samme øyeblikk som begge har trykket feil
        if (over) return;
        over = true;
        live = false;
        stopClock();
        // Pause nå ville kastet resultatet, så knappen sperres til poenget er delt ut
        $$(".j-close", el).forEach((b) => { b.disabled = true; });
        if (winner !== null) { sound.land(); buzz(40); }
        else if (timedOut) sound.timeout();
        else sound.miss();
        halves.forEach((h, p) => {
          h.classList.toggle("active", p === winner);
          h.classList.toggle("out", p !== winner);
          h.classList.add("done");
          bodyOf(p).innerHTML = `<p class="j-err-right">${errorFixHTML(cards[p][1])}</p><p class="j-err-why" lang="no">${esc(cards[p][2])}</p>`;
          say(p, winner === p ? "¡Punto! Du fant feilen"
            : winner !== null ? name(winner) + " fant feilen"
            : timedOut ? "¡Tiempo! Ingen fant feilen"
            : "Ingen fant feilen");
        });
        const count = $("#j-count", el);
        count.outerHTML = `<button class="j-duel-next" id="j-err-next">Videre</button>`;
        const readyAt = performance.now() + 600; // fingrene er fortsatt på skjermen
        $("#j-err-next", el).addEventListener("click", () => {
          if (performance.now() < readyAt) return;
          finish({
            winner: winner,
            note: winner !== null ? "" : (timedOut ? "Tiden gikk ut." : "Begge trykket på feil ord."),
            quiet: true,
          });
        });
      };

      const press = (p, i, e) => {
        if (e) e.preventDefault();
        if (!live || out[p]) return;
        if (tokens[p][i].hit) return end(p, false);
        out[p] = true;
        halves[p].classList.remove("active");
        halves[p].classList.add("out");
        $$(".j-chip", halves[p]).forEach((b, k) => {
          b.disabled = true;
          if (k === i) b.classList.add("wrong");
        });
        say(p, "Feil ord. Du er ute av runden.");
        sound.no();
        buzz(60);
        if (out[0] && out[1]) later(() => end(null, false), 900);
      };

      const tick = () => {
        const left = deadline - performance.now();
        const scale = "scaleX(" + Math.max(0, left / total).toFixed(3) + ")";
        halves.forEach((h) => { $(".j-bar i", h).style.transform = scale; });
        $("#j-count", el).textContent = mmss(left);
        const sec = Math.ceil(left / 1000);
        if (sec !== lastSec) {
          lastSec = sec;
          if (sec <= 3 && sec > 0) sound.warn();
        }
        if (left <= 0 && !over) end(null, true);
      };

      const go = () => {
        halves.forEach((h, p) => {
          bodyOf(p).innerHTML = `<div class="j-chips">${tokens[p].map((t, i) => `<button class="j-chip" data-i="${i}">${esc(t.text)}</button>`).join("")}</div>`;
          say(p, "Trykk på ordet som er feil");
          $$(".j-chip", h).forEach((b, i) => {
            b.addEventListener("pointerdown", (e) => press(p, i, e));
            b.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") press(p, i, e);
            });
          });
        });
        counting = false;
        live = true;
        deadline = performance.now() + total;
        sound.land();
        startClock(tick);
      };

      // Nedtelling før setningen vises, så begge starter likt
      let n = 3;
      const step = () => {
        if (n === 0) return go();
        halves.forEach((h, p) => { bodyOf(p).innerHTML = `<span class="j-err-count">${n}</span>`; });
        sound.tick();
        n--;
        later(step, 700);
      };
      halves.forEach((h, p) => say(p, "Ett ord i setningen er feil"));
      counting = true;
      step();
    }

    /* Categoría: telefonen ligger mellom spillerne. Hver har sin halvdel,
       og klokka går bare hos den som har ordet. */

    function duelHTML(g) {
      const half = (p) => `
        <div class="j-half p${p}" data-p="${p}" role="button" tabindex="0" aria-label="${esc(name(p))} sin halvdel">
          <div class="j-half-in">
            <div class="j-half-name">${esc(name(p))}</div>
            <div class="j-half-cat" lang="es">${esc(cardFor(g, p)[0])}</div>
            <div class="j-half-no">${esc(cardFor(g, p)[1])}</div>
            <div class="j-half-status"></div>
            <div class="j-bar"><i></i></div>
          </div>
        </div>`;
      return `${half(1)}
        <div class="j-duel-mid">
          <button class="j-close" aria-label="Sett spillet på pause">${PAUSE_SVG}</button>
          <span id="j-count">0 ord</span>
          <span class="j-duel-label" lang="es">${CATS.categoria.icon}Categoría</span>
        </div>
        ${half(0)}`;
    }

    function bindDuel(g, el) {
      // tiden per ord følger nivået til den som har ordet
      const base = (p) => DUEL_SECS[g.levels[p]] || DUEL_SECS.B1;
      const halves = [$(".j-half.p0", el), $(".j-half.p1", el)];
      const countEl = $("#j-count", el);
      let active = (g.turn + (g.duels || 0)) % 2; // annenhver duell starter den andre
      let started = false;
      let over = false;
      let count = 0;
      let total = 0;
      let deadline = 0;
      let lockUntil = 0;
      let lastSec = -1;

      const paint = () => {
        halves.forEach((h, p) => {
          const mine = p === active;
          h.classList.toggle("active", over ? !mine : mine);
          h.classList.toggle("lost", over && mine);
          $(".j-half-status", h).textContent = over
            ? (mine ? "¡Tiempo! Du nølte for lenge" : "¡Punto! Du vant duellen")
            : !started
              ? (mine ? "Trykk her for å starte" : name(active) + " starter")
              : (mine ? "Si et ord, og trykk" : "Vent …");
          if (!mine || !started) $(".j-bar i", h).style.transform = "scaleX(1)";
        });
        countEl.textContent = count + " ord";
      };

      // Klokka går litt fortere for hvert ord, så duellen alltid får en vinner
      const arm = () => {
        total = Math.max(DUEL_MIN, base(active) - count * 0.25) * 1000;
        deadline = performance.now() + total;
        lastSec = -1;
      };

      const tick = () => {
        const left = deadline - performance.now();
        $(".j-bar i", halves[active]).style.transform = "scaleX(" + Math.max(0, left / total).toFixed(3) + ")";
        const sec = Math.ceil(left / 1000);
        if (sec !== lastSec) {
          lastSec = sec;
          if (sec <= 2 && sec > 0) sound.warn();
        }
        if (left <= 0) {
          over = true;
          stopClock();
          sound.timeout();
          paint();
          // Duellen er avgjort. Pause nå ville kastet resultatet, så knappen sperres
          // det lille øyeblikket til poenget er delt ut.
          $$(".j-close", el).forEach((b) => { b.disabled = true; });
          const loser = active;
          later(() => finish({
            winner: 1 - loser,
            note: `${name(loser)} nølte for lenge. Dere sa ${count} ord til sammen.`,
            quiet: true,
          }), 1400);
        }
      };

      const press = (p, e) => {
        if (e) e.preventDefault();
        if (over || p !== active) return;
        const now = performance.now();
        if (now < quietUntil) return;
        if (!started) {
          started = true;
          lockUntil = now + 350; // et dobbelttrykk på «start» er ikke et ord
          audio();
          arm();
          paint();
          startClock(tick);
          return;
        }
        if (now < lockUntil) return; // et ord tar litt tid å si
        count++;
        active = 1 - active;
        lockUntil = now + 350;
        arm();
        sound.tap();
        buzz(15);
        paint();
      };

      halves.forEach((h, p) => {
        h.addEventListener("pointerdown", (e) => press(p, e));
        h.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") press(p, e);
        });
      });

      paint();
    }

    /* Rettferdig slutt: ingen vinner før begge har hatt like mange turer.
       Når den ene når målet og den andre har en tur til gode og kan ta igjen,
       får den andre en siste sjanse. Står det likt etterpå, avgjør en duell. */
    function standing(g) {
      const [a, b] = g.scores;
      if (Math.max(a, b) < g.target) return { state: "open" };
      const behind = g.turns[0] === g.turns[1] ? -1 : (g.turns[0] < g.turns[1] ? 0 : 1);
      if (a === b) return behind < 0 ? { state: "tiebreak" } : { state: "last" };
      const lead = a > b ? 0 : 1;
      if (behind === 1 - lead && g.scores[1 - lead] + 1 >= g.scores[lead]) return { state: "last" };
      return { state: "won", who: lead };
    }

    /* Avslutt kortet: del ut poeng, tell turen og se om noen har vunnet.
       Turen er sjansen til å vinne kortet. Duellen kan begge vinne, og den
       bruker ikke opp turen. */
    function finish(res) {
      const g = game();
      if (!g || g.phase !== "play") return;
      stopAll();
      const duel = isDuel(g.cat);
      const who = duel ? res.winner : (res.ok ? g.turn : null);
      // I en ekstrarunde med hver sitt kort vises vinnerens kort etterpå. Fant
      // ingen feilen, har begge alt sett sin egen fasit, og ingenting vises.
      const c = cardFor(g, duel && who !== null ? who : g.turn);
      const bare = g.cat === "error" && who === null && mixed(g);
      if (who !== null) g.scores[who]++;
      if (duel) g.duels = (g.duels || 0) + 1;
      else g.turns[g.turn]++;
      g.last = {
        who: who,
        duel: duel,
        es: bare ? "" : g.cat === "reto" ? c.t : g.cat === "error" ? errorPlain(c[1]) : c[0],
        no: g.cat === "reto" ? "" : g.cat === "error" ? c[2] : c[1],
        note: res.note || "",
      };
      touchStreak(); // et spilt kort teller som en dag i rekka
      const st = standing(g);
      g.next = st.state;
      if (st.state === "won") {
        g.phase = "won";
        g.winner = st.who;
        J().stats.played++;
        J().stats.wins[st.who]++;
        // Et fullført spill kjører bilen til dagens sted, hvis den ikke alt har vært der i dag
        g.viaje = onGameWon ? !!onGameWon() : false;
        sound.win();
      } else {
        g.phase = "result";
        if (who !== null) sound.point();
        else if (!res.quiet) sound.miss();
      }
      save();
      render();
    }

    function pips(g) {
      return `<div class="j-pips">${[0, 1].map((p) => `
        <div class="j-pip-row ${g.last && g.last.who === p ? "scored" : ""}">
          <span class="j-pip-name">${esc(name(p))}</span>
          <span class="j-pip-dots">${Array.from({ length: Math.max(g.target, g.scores[0], g.scores[1]) }, (_, i) => `<i class="${i < g.scores[p] ? "on" : ""}${g.last && g.last.who === p && i === g.scores[p] - 1 ? " new" : ""}"></i>`).join("")}</span>
        </div>`).join("")}</div>`;
    }

    function resultHTML(g) {
      const l = g.last;
      const scored = l.who !== null;
      return `${topHTML(g)}
        <div class="j-center">
          <div class="j-bigicon">${CATS[g.cat].icon}</div>
          <h2 class="j-cat-name" lang="es">${scored ? "¡Punto!" : "¡Casi!"}</h2>
          <p class="j-how">${scored ? `<b>${esc(name(l.who))}</b> får kortet.` : "Ingen får kortet denne gangen."} ${esc(l.note)}</p>
          ${l.es ? `<div class="j-recap"><span lang="es">${esc(l.es)}</span>${l.no ? `<small>${esc(l.no)}</small>` : ""}</div>` : ""}
          ${pips(g)}
          ${g.next === "last" ? `<p class="j-fair">${esc(name(nextTurn(g)))} har ett kort til gode, så spillet er ikke avgjort.</p>` : ""}
          ${g.next === "tiebreak" ? `<p class="j-fair">Dere står likt etter like mange kort. En duell avgjør.</p>` : ""}
        </div>
        <button class="j-btn light" id="j-next">${
          g.next === "tiebreak" ? "Til avgjørende duell"
          : `Videre: ${esc(name(1 - nextTurn(g)))} kaster${nextTurn(g) === g.turn ? " igjen" : ""}`
        }</button>`;
    }

    /* Hvem har neste tur? Duellen er en ekstrarunde, så den som hadde turen
       beholder den. Ellers går turene to og to (A B B A A B B …): da trenger
       telefonen bare å bytte hender annenhver tur. Den som ligger bak i antall
       turer er alltid neste. Står det likt, tar samme spiller én tur til. */
    function nextTurn(g) {
      if (g.last && g.last.duel) return g.turn;
      const [a, b] = g.turns;
      return a === b ? g.turn : (a < b ? 0 : 1);
    }


    function bindResult(g, el) {
      $("#j-next", el).addEventListener("click", () => {
        g.turn = nextTurn(g);
        g.mode = g.next === "last" || g.next === "tiebreak" ? g.next : null;
        if (g.mode === "tiebreak") {
          pick(g, "categoria"); // rett til duellen, uten terningkast
        } else {
          g.phase = "roll";
          g.cat = null;
          g.card = null;
        }
        save();
        render();
      });
    }

    function wonHTML(g) {
      const w = g.winner;
      // samme ord kan ha vært oppe flere ganger: siste utfall gjelder
      const seen = new Map();
      g.words.forEach((x) => seen.set(x.es, x));
      const words = Array.from(seen.values());
      const colors = ["#F6C560", "#BE4B23", "#5E7B4A", "#F7F2E9", "#C98AB4", "#5FA3AD"];
      const confetti = Array.from({ length: 30 }, (_, i) =>
        `<i style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${((i * 0.13) % 1.9).toFixed(2)}s;animation-duration:${(2.6 + (i % 5) * 0.35).toFixed(2)}s"></i>`
      ).join("");
      return `<div class="j-confetti" aria-hidden="true">${confetti}</div>
        <div class="j-center j-won">
          <div class="j-won-avatar">${avatar(w)}</div>
          <div class="j-won-tag" lang="es">¡Enhorabuena!</div>
          <h2 class="j-cat-name" lang="es">¡Ha ganado ${esc(name(w))}!</h2>
          <div class="j-final">${esc(name(0))} <b>${g.scores[0]} – ${g.scores[1]}</b> ${esc(name(1))}</div>
          ${words.length ? `<div class="j-words">
            <div class="help-label">Ord fra runden</div>
            <div class="vocab">
              ${words.map((x) => `<div class="vocab-row"><span class="vocab-es" lang="es"><span class="j-mark ${x.ok ? "ok" : "no"}">${x.ok ? "✓" : "✗"}</span>${esc(x.es)}</span><span class="vocab-no">${esc(x.no)}</span></div>`).join("")}
            </div>
          </div>` : ""}
        </div>
        ${g.viaje ? `<button class="j-btn gold" id="j-viaje">Kjør videre →</button>
        <button class="j-btn ghost" id="j-rematch">Omkamp</button>`
          : `<button class="j-btn gold" id="j-rematch">Omkamp</button>
        <button class="j-btn ghost" id="j-done">Ferdig for nå</button>`}`;
    }

    function bindWon(g, el) {
      $("#j-rematch", el).addEventListener("click", () => {
        newGame(1 - g.winner);
        render();
      });
      const done = $("#j-done", el);
      if (done) done.addEventListener("click", close);
      const kjor = $("#j-viaje", el);
      if (kjor) kjor.addEventListener("click", () => {
        close();
        if (goViaje) goViaje();
      });
    }

    /* Forlater man appen midt i et kort, stopper klokka. Kortet tas opp igjen fra «gjør klar». */
    document.addEventListener("visibilitychange", () => {
      if (!isOpen) return;
      const g = game();
      if (document.hidden) {
        // Kort med klokke i gang tas opp på nytt, og nedtellingen før en setning
        // også: ellers starter runden mens ingen ser på
        if (g && g.phase === "play" && (clock || counting)) {
          g.phase = "intro";
          save();
          render();
        }
      } else {
        keepAwake(true);
      }
    });

    /* ── «Nytt i appen» ──
       Vises til den er lest: den merkes som sett først når man trykker på en
       av knappene, og kommer aldri igjen etter det. Den kan ikke lukkes ved å
       trykke utenfor, og knappene virker ikke det første øyeblikket, så et
       trykk som var på vei mot noe annet ikke lukker den ulest. */

    const READ_MS = 2000;
    /* Utgaven av meldingen. Øk tallet når noe nytt skal fortelles til dem
       som alt har lest den forrige. Utgave 1 var at Spill-fanen kom, utgave 2
       Traduce, Caza el error og eget nivå, utgave 3 Reisen og «¿Sabías que…?», og at dagens kort ble tatt ut. */
    const NEWS = 3;
    const BIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5H3V13l2.2-.9L8 8h7l3.2 4.1 2.3.7c.6.2 1 .7 1 1.4v2.3H19M8 16.5h7M5.2 12.1h13M12 8v4.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="16.7" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="16.7" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';

    /* go(fane) åpner fanen knappen peker på. fresh: brukeren har nettopp valgt
       nivå i velkomsten, og får spillet og reisen presentert som en del av
       appen, ikke som noe nytt. */
    function announce(go, fresh) {
      const seen = J().newsSeen || (J().introSeen ? 1 : 0);
      if (seen >= NEWS || !hasContent() || $(".nytt-backdrop")) return;
      // Har man aldri lest om spillet, er alt nytt, og den første meldingen
      // dekker det. Alle andre får utgave 2 og 3 samlet i én melding, også de
      // som alt har lest utgave 2: slik blir det én stor oppdatering.
      const first = seen === 0;
      const icons = PLAYABLE.map((f) => `<span class="j-cat-${f}">${CATS[f].icon}</span>`);
      const bil = `<span style="--cat:#D8621F">${BIL}</span>`;
      // Én brikke for hver nyhet: reisen, de to nye spillene, «¿Sabías que…?» og kortene
      const nyheter = bil
        + ["traduce", "error"].map((f) => `<span class="j-cat-${f}">${CATS[f].icon}</span>`).join("")
        + '<span style="--cat:#B98718"><b>¿?</b></span>'
        + '<span style="--cat:#5E7B4A"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="3.5" width="13" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 8h6M9 12h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>';

      const el = document.createElement("div");
      el.className = "nytt-backdrop";
      el.innerHTML = `
        <div class="nytt" role="dialog" aria-modal="true" aria-labelledby="nytt-title">
          <div class="nytt-icons" aria-hidden="true">
            ${first ? icons.slice(0, 6).join("") + bil : nyheter}
          </div>
          <div class="nytt-tag">${fresh && first ? "Også i appen" : "Nytt i appen"}</div>
          ${first && fresh
            ? `<h2 id="nytt-title">Spill dere gjennom Spania</h2>
          <p>Kast terningen og kjemp om kortene. Hver dag dere fullfører et spill, kjører dere videre til et nytt sted i Spania.</p>`
            : first
              ? `<h2 id="nytt-title">Julegaven som fortsetter å gi</h2>
          <p>Trodde dere at dere var ferdige med å pakke opp? Nå har appen fått spill. Kast terningen og kjemp om kortene. Hver dag dere fullfører et spill, kjører dere videre til et nytt sted i Spania.</p>`
              : `<h2 id="nytt-title">Julegaven som fortsetter å gi, tar dere med på tur</h2>
          <ul class="nytt-list">
            <li><b>Reisen</b> Hver dag dere fullfører et spill, kjører dere videre til et nytt sted i Spania.</li>
            <li><b lang="es">Traduce</b> Oversett glosene fra samtalekortene før tiden går ut.</li>
            <li><b lang="es">Caza el error</b> Førstemann til å finne feilen i setningen vinner.</li>
            <li><b>Eget nivå</b> Dere kan spille på hvert deres nivå.</li>
            <li><b lang="es">¿Sabías que…?</b> Hver dag en liten ting om Spania, øverst i Favoritter.</li>
            <li><b>Dagens kort</b> Det er tatt ut. Kortene trekker dere fra bunken, som før.</li>
          </ul>`}
          <div class="nytt-actions">
            <button class="btn-next" id="nytt-try">${first ? "Prøv spillet →" : "Se reisen →"}</button>
            <button class="btn-secondary" id="nytt-later">Senere</button>
          </div>
        </div>`;
      document.body.appendChild(el);

      const shownAt = performance.now();
      // Bleke knapper til de virker. En klasse, ikke en animasjon, så det
      // gjelder også for dem som har slått av bevegelse.
      const sheet = $(".nytt", el);
      sheet.classList.add("waiting");
      setTimeout(() => sheet.classList.remove("waiting"), READ_MS);
      let closed = false;
      const done = (open) => {
        if (closed || performance.now() - shownAt < READ_MS) return;
        closed = true;
        J().introSeen = true;
        J().newsSeen = NEWS;
        save();
        el.classList.add("closing");
        setTimeout(() => el.remove(), 220);
        if (open) go(first ? "spill" : "viaje");
      };

      $("#nytt-later", el).addEventListener("click", () => done(false));
      $("#nytt-try", el).addEventListener("click", () => done(true));
    }

    return { view: lobbyView, bind: bindLobby, open: open, announce: announce, avatar: avatar };
  };
})();
