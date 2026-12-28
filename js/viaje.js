/* Sobremesas · bilturen («Reisen»-fanen)
   Bilen står hjemme i Fuengirola til første tur. Hver dag har ett stopp på
   en runde gjennom Spania, likt for alle, og et fullført spill kjører bilen
   dit. Kartet viser bare stedene man faktisk har kjørt til, i den rekkefølgen
   man kom dit, så det er ingen hull å se. Ideen er hentet fra togreisen i
   Panikkfri. */
(function () {
  "use strict";

  const RUTA = self.RUTA || [];
  const SABIAS = self.SABIAS || [];
  const ARTE = self.VIAJE_ARTE || {}; // stedets egen tegning, se js/viaje-arte.js
  const N = RUTA.length;

  /* Stoppet for en dato regnes ut fra denne dagen, så to telefoner alltid er
     enige om dagens sted. Reisen starter hjemme i Fuengirola (HOME), så dagen
     etter, 28. desember 2026, er Mijas det første stedet bilen kjører til.
     Fuengirola blir selv dagens sted når runden er kjørt: da er bilen hjemme. */
  const START = "2026-12-27";
  const HOME = 0;

  const dayNum = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / 86400000);
  };
  const START_DAY = dayNum(START);
  const stopIndex = (dateStr) => (((dayNum(dateStr) - START_DAY) % N) + N) % N;

  /* Felt i RUTA */
  const NAME = 0, REGION = 1, LAT = 2, LON = 3, MOTIF = 4, CAPTION = 5, ES = 6, NO = 7;

  /* Fakta fra «¿Sabías que…?» som hører til et stopp. Noen stopp samler flere steder. */
  const ALSO = {
    "Marbella": ["Marbella", "Puerto Banús", "San Pedro Alcántara"],
    "Santiponce": [],
  };
  function factsFor(stop) {
    const places = ALSO[stop[NAME]] || [stop[NAME]];
    return SABIAS.filter((f) => places.includes(f[0]));
  }

  /* Et sted i Reisen er enten et stopp i RUTA (et tall) eller hjemme (CASA):
     blokken i Higuerón West, der turen starter og slutter. På kartet ligger
     hjemme der Fuengirola ligger. */
  const CASA = "casa";
  const CASA_STOP = RUTA.length
    ? ["Hjemme", "Fuengirola", RUTA[HOME][LAT], RUTA[HOME][LON], "", "Higuerón West", "Aquí empieza y termina el viaje: en casa, en Higuerón West.", "Her starter og slutter reisen: hjemme i Higuerón West."]
    : null;
  const stopOf = (p) => (p === CASA ? CASA_STOP : RUTA[p]);
  const artOf = (p) => (p === CASA ? self.VIAJE_CASA : ARTE[RUTA[p][NAME]]);

  /* Avstanden i luftlinje mellom to steder, i hele kilometer */
  function distKm(a, b) {
    const rad = Math.PI / 180;
    const [la1, lo1, la2, lo2] = [stopOf(a)[LAT], stopOf(a)[LON], stopOf(b)[LAT], stopOf(b)[LON]].map((v) => v * rad);
    const h = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2;
    return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
  }

  const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];
  const dateNo = (s) => {
    const [, m, d] = s.split("-").map(Number);
    return d + ". " + MONTHS[m - 1];
  };

  /* ── Kartet ──
     Tegnet for hånd fra grove omriss (lengdegrad, breddegrad), som verdenskartet
     i Panikkfri. Det er et bilde, ikke et kart å finne fram etter. */

  const LON0 = -9.9, LON1 = 4.7, LAT0 = 44.25, LAT1 = 35.55;
  const KX = Math.cos((40 * Math.PI) / 180); // en lengdegrad er kortere enn en breddegrad her
  const MAP_W = 600;
  const MAP_H = Math.round((MAP_W * (LAT0 - LAT1)) / ((LON1 - LON0) * KX));
  const project = (lon, lat) => [((lon - LON0) / (LON1 - LON0)) * MAP_W, ((LAT0 - lat) / (LAT0 - LAT1)) * MAP_H];

  const IBERIA = [
    [-9.27, 42.9], [-8.4, 43.37], [-7.69, 43.79], [-7.04, 43.55], [-5.85, 43.66], [-4.75, 43.42], [-3.8, 43.47], [-2.95, 43.42],
    [-2.75, 43.45], [-1.98, 43.32], [-1.78, 43.37], [-1.4, 43.05], [-0.7, 42.9], [0.0, 42.7], [0.7, 42.8], [1.4, 42.6],
    [1.9, 42.45], [2.5, 42.35], [3.17, 42.43], [3.32, 42.32], [3.18, 42.25], [3.2, 42.05], [3.13, 41.85], [2.8, 41.67],
    [2.18, 41.38], [1.8, 41.23], [1.25, 41.11], [0.87, 40.72], [0.6, 40.6], [0.48, 40.47], [0.4, 40.36], [-0.02, 39.97],
    [-0.32, 39.45], [-0.22, 39.18], [-0.15, 38.99], [0.11, 38.84], [0.23, 38.73], [0.05, 38.64], [-0.13, 38.53], [-0.48, 38.34],
    [-0.68, 37.98], [-0.69, 37.63], [-0.98, 37.58], [-1.3, 37.56], [-1.58, 37.4], [-1.82, 37.18], [-2.19, 36.72], [-2.46, 36.83],
    [-3.02, 36.75], [-3.52, 36.72], [-3.87, 36.74], [-4.1, 36.72], [-4.3, 36.71], [-4.42, 36.71], [-4.47, 36.66], [-4.5, 36.61], [-4.53, 36.585], [-4.6, 36.55], [-4.63, 36.53], [-4.7, 36.5], [-4.74, 36.485], [-4.88, 36.505], [-4.99, 36.48], [-5.15, 36.42], [-5.35, 36.12],
    [-5.6, 36.01], [-6.03, 36.18], [-6.3, 36.53], [-6.36, 36.78], [-6.55, 37.0], [-6.95, 37.2], [-7.4, 37.17], [-7.9, 37.0],
    [-8.95, 37.0], [-8.87, 37.95], [-8.9, 38.5], [-9.5, 38.78], [-9.38, 39.36], [-8.87, 40.15], [-8.75, 40.64], [-8.68, 41.15],
    [-8.84, 41.7], [-8.88, 41.9], [-8.85, 42.2], [-9.0, 42.5],
  ];
  /* Portugal, som ligger lysere oppå, så Spania trer fram */
  const PORTUGAL = [
    [-7.4, 37.17], [-7.9, 37.0], [-8.95, 37.0], [-8.87, 37.95], [-8.9, 38.5], [-9.5, 38.78], [-9.38, 39.36], [-8.87, 40.15],
    [-8.75, 40.64], [-8.68, 41.15], [-8.84, 41.7], [-8.88, 41.9], [-8.2, 42.1], [-8.1, 41.82], [-7.2, 41.9], [-6.6, 41.95],
    [-6.2, 41.6], [-6.8, 41.0], [-6.85, 40.3], [-6.9, 39.7], [-7.5, 39.65], [-7.0, 39.0], [-7.3, 38.45], [-7.0, 38.0], [-7.5, 37.55],
  ];
  const FRANCE = [
    [-1.78, 43.37], [-1.45, 43.6], [-1.25, 44.4], [4.8, 44.4], [4.8, 43.4], [3.9, 43.5], [3.5, 43.3], [3.05, 43.0], [3.05, 42.6],
    [3.17, 42.43], [2.5, 42.35], [1.9, 42.45], [1.4, 42.6], [0.7, 42.8], [0.0, 42.7], [-0.7, 42.9], [-1.4, 43.05],
  ];
  const AFRICA = [[-6.2, 35.4], [-5.93, 35.78], [-5.4, 35.92], [-5.3, 35.7], [-4.9, 35.4]];
  const ISLANDS = [
    [[2.35, 39.6], [3.1, 39.95], [3.45, 39.7], [3.1, 39.3], [2.7, 39.4]],
    [[3.8, 40.05], [4.3, 39.95], [4.25, 39.85], [3.85, 39.93]],
    [[1.25, 38.95], [1.6, 39.1], [1.6, 38.85], [1.3, 38.85]],
  ];
  const outline = (o) => o.map(([lon, lat], i) => (i ? "L" : "M") + project(lon, lat).map((v) => v.toFixed(1)).join(" ")).join("") + "Z";

  /* ── Stemplene: ett for hver region bilen kommer til ── */

  const INK = {
    "Andalucía": "#2F7F5F", "Extremadura": "#7A4E3D", "Castilla y León": "#8A3F52", "Comunidad de Madrid": "#A63E3E",
    "Castilla-La Mancha": "#A6602E", "Galicia": "#3F6B8A", "Asturias": "#2F6F9A", "Cantabria": "#2F7F8A", "País Vasco": "#5F7A3A",
    "Navarra": "#A8405F", "La Rioja": "#7A2E47", "Aragón": "#B98718", "Cataluña": "#96391A", "Comunidad Valenciana": "#C06A1F",
    "Región de Murcia": "#5B4E8A",
  };
  /* Bilen som lite merke, 44 bred og 22 høy: i stemplene og på kartet */
  const carIcon = (body, glass, hub, wheel) => `<path d="M1.5 16.5 L1 11 Q1 8.5 3 7.5 L6 6.5 Q11 2 18 0.8 Q25 0 29 1.2 Q31 1.6 32.5 3.5 L36 7 Q41.5 7.5 42.6 10.5 L43 16.5Z" fill="${body}"/>
          <path d="M10 7.2 Q13.5 3.8 17.5 2.6 V7.2Z M19.5 2.2 Q24 1.6 28 2.4 Q29.5 2.8 30.5 4 L33 7.2 H19.5Z" fill="${glass}"/>
          <circle cx="10.5" cy="17" r="4.2" fill="${wheel || body}"/><circle cx="34" cy="17" r="4.2" fill="${wheel || body}"/>
          <circle cx="10.5" cy="17" r="1.7" fill="${hub}"/><circle cx="34" cy="17" r="1.7" fill="${hub}"/>`;
  let stampNo = 0;
  function stampSVG(region) {
    const id = "v-st-" + stampNo++;
    const ink = INK[region] || "#7A4E3D";
    const name = region.toUpperCase();
    const tilt = (region.length % 5) * 3 - 6;
    return `<svg class="v-stamp" viewBox="0 0 120 120" role="img" aria-label="Stempel for ${region}">
      <defs><path id="${id}a" d="M20 60 A40 40 0 0 1 100 60"/><path id="${id}b" d="M24 64 A36 36 0 0 0 96 64"/></defs>
      <g transform="rotate(${tilt} 60 60)" opacity=".9">
        <circle cx="60" cy="60" r="54" fill="none" stroke="${ink}" stroke-width="3"/>
        <circle cx="60" cy="60" r="46" fill="none" stroke="${ink}" stroke-width="1.4"/>
        <text font-size="${name.length > 15 ? 7.6 : name.length > 11 ? 9 : 10.5}" font-weight="700" letter-spacing="1.4" fill="${ink}"><textPath href="#${id}a" startOffset="50%" text-anchor="middle">${name}</textPath></text>
        <text font-size="8" font-weight="600" letter-spacing="2" fill="${ink}"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">EL VIAJE</textPath></text>
        <g transform="translate(38 50)">${carIcon(ink, "#FFFDF8", "#FFFDF8")}</g>
        <path d="M30 80 H90" stroke="${ink}" stroke-width="1.4"/>
      </g>
    </svg>`;
  }

  /* ── Bildene: en liten tegning av det stedet er kjent for ──
     Hvert motiv er tegnet én gang i en firkant på 200 × 200, og brukes av
     alle stoppene med samme slags severdighet. Bildeteksten sier hva det er. */

  const SKY = '<rect width="200" height="200" fill="#CFE6EE"/><circle cx="158" cy="40" r="15" fill="#F6C560"/>';
  const HILL = '<path d="M0 132 Q52 96 104 124 T200 112 V200 H0Z" fill="#B9C79A"/>';
  const GROUND = '<rect y="152" width="200" height="48" fill="#E3D5B3"/>';
  const SEA = '<rect y="118" width="200" height="82" fill="#5FA3AD"/><path d="M0 132 q12 -5 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 M0 150 q12 -5 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" fill="none" stroke="#FFFDF8" stroke-opacity=".5" stroke-width="2"/>';
  const house = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FFFDF8"/><path d="M${x - 2} ${y} L${x + w / 2} ${y - h * 0.42} L${x + w + 2} ${y}Z" fill="#BE4B23"/><rect x="${x + w / 2 - 2}" y="${y + h * 0.45}" width="4" height="${h * 0.3}" fill="#6B4260"/>`;
  const palm = (x, y, s) => `<path d="M${x} ${y} q${3 * s} ${-22 * s} ${1 * s} ${-44 * s}" stroke="#7A5A3A" stroke-width="${3.4 * s}" fill="none" stroke-linecap="round"/><g fill="none" stroke="#3F7A4A" stroke-width="${3.2 * s}" stroke-linecap="round"><path d="M${x + s} ${y - 44 * s} q${-16 * s} ${-10 * s} ${-26 * s} ${2 * s}"/><path d="M${x + s} ${y - 44 * s} q${16 * s} ${-10 * s} ${26 * s} ${2 * s}"/><path d="M${x + s} ${y - 44 * s} q${-8 * s} ${-18 * s} ${-20 * s} ${-14 * s}"/><path d="M${x + s} ${y - 44 * s} q${8 * s} ${-18 * s} ${20 * s} ${-14 * s}"/><path d="M${x + s} ${y - 44 * s} q${2 * s} ${-16 * s} ${-2 * s} ${-22 * s}"/></g>`;
  const tower = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>${[0, 1, 2].map((i) => `<rect x="${x - 2 + (i * (w + 4 - 6)) / 2}" y="${y - 6}" width="6" height="7" fill="${c}"/>`).join("")}`;
  const arches = (x, y, n, w, h, c) => Array.from({ length: n }, (_, i) => `<path d="M${x + i * w + 2} ${y} v${-h * 0.55} a${w / 2 - 2} ${w / 2 - 2} 0 0 1 ${w - 4} 0 v${h * 0.55}Z" fill="${c}"/>`).join("");
  const cypress = (x, y, h) => `<path d="M${x} ${y} q-7 ${-h * 0.55} 0 ${-h} q7 ${h * 0.45} 0 ${h}Z" fill="#3F6A4A"/>`;

  const MOTIVOS = {
    castillo: () => SKY + HILL + '<path d="M0 150 Q100 104 200 150 V200 H0Z" fill="#A9BC8A"/>' + '<rect x="62" y="96" width="76" height="44" fill="#D9B88A"/>' + tower(50, 80, 22, 60, "#C9A674") + tower(128, 80, 22, 60, "#C9A674") + tower(88, 66, 24, 40, "#D9B88A") + '<path d="M92 140 v-16 a8 8 0 0 1 16 0 v16Z" fill="#6B4A2E"/><path d="M100 60 v-16 l14 5 l-14 5" fill="#BE4B23" stroke="#6B4A2E" stroke-width="1.5"/>',
    pueblo: () => SKY + '<path d="M0 160 Q100 70 200 160 V200 H0Z" fill="#B9C79A"/>' + house(40, 128, 30, 26) + house(74, 112, 30, 30) + house(108, 124, 32, 28) + house(140, 138, 26, 22) + house(58, 150, 34, 24) + house(98, 152, 36, 24) + '<rect x="84" y="78" width="12" height="36" fill="#FFFDF8"/><path d="M82 78 L90 64 L98 78Z" fill="#BE4B23"/>',
    puerto: () => SKY + SEA + '<rect y="166" width="200" height="34" fill="#D9CBB0"/>' + house(18, 96, 26, 24) + house(48, 92, 28, 28) + house(80, 98, 24, 22) + '<path d="M104 150 h44 l-7 12 h-30Z" fill="#BE4B23"/><path d="M126 150 v-44" stroke="#5A4A3A" stroke-width="2"/><path d="M128 108 l22 36 h-22Z" fill="#FFFDF8"/><path d="M150 160 h34 l-6 10 h-22Z" fill="#2B5D66"/><path d="M167 160 v-30" stroke="#5A4A3A" stroke-width="2"/><path d="M169 132 l14 24 h-14Z" fill="#F6E7C4"/>',
    playa: () => SKY + SEA + '<path d="M0 158 Q70 144 200 162 V200 H0Z" fill="#EFD9A4"/>' + palm(36, 168, 1) + '<path d="M120 172 l22 -34 l22 34Z" fill="#BE4B23"/><path d="M142 138 v40" stroke="#5A4A3A" stroke-width="2"/><path d="M131 155 h22" stroke="#FFFDF8" stroke-width="3"/><rect x="150" y="174" width="28" height="5" rx="2" fill="#2B5D66"/>',
    catedral: () => SKY + GROUND + '<rect x="58" y="92" width="84" height="62" fill="#DCC9A6"/><rect x="58" y="44" width="24" height="110" fill="#CDB78F"/><rect x="118" y="44" width="24" height="110" fill="#CDB78F"/><path d="M56 44 L70 18 L84 44Z" fill="#8A6A4A"/><path d="M116 44 L130 18 L144 44Z" fill="#8A6A4A"/><path d="M82 92 L100 70 L118 92Z" fill="#C4AD84"/><circle cx="100" cy="108" r="10" fill="#6B4260"/><circle cx="100" cy="108" r="5" fill="#F6C560"/><path d="M90 154 v-18 a10 10 0 0 1 20 0 v18Z" fill="#6B4A2E"/><rect x="66" y="64" width="8" height="14" rx="4" fill="#6B4A2E"/><rect x="126" y="64" width="8" height="14" rx="4" fill="#6B4A2E"/>',
    plaza: () => SKY + GROUND + '<rect x="14" y="74" width="172" height="80" fill="#E7C98F"/><rect x="14" y="66" width="172" height="10" fill="#BE4B23"/>' + arches(18, 154, 7, 24, 40, "#8A5A2E") + Array.from({ length: 7 }, (_, i) => `<rect x="${25 + i * 24}" y="84" width="10" height="16" fill="#6B4260"/><path d="M${22 + i * 24} 101 h16" stroke="#5A4A3A" stroke-width="2"/>`).join("") + '<path d="M100 186 v-22" stroke="#5A4A3A" stroke-width="3"/><circle cx="100" cy="160" r="5" fill="#F6C560"/>',
    faro: () => SKY + SEA + '<path d="M0 200 V150 Q40 120 110 138 Q150 150 150 200Z" fill="#8A7A5E"/><path d="M62 132 L68 62 H88 L94 132Z" fill="#FFFDF8"/><path d="M65 100 H91 L89 84 H67Z" fill="#BE4B23"/><rect x="66" y="50" width="24" height="14" fill="#F6C560"/><path d="M64 50 L78 38 L92 50Z" fill="#5A4A3A"/><path d="M90 56 L190 30 V82Z" fill="#F6E7A4" opacity=".55"/>',
    romano: () => SKY + GROUND + '<path d="M30 154 A70 70 0 0 1 170 154Z" fill="#D9C7A4"/><path d="M48 154 A52 52 0 0 1 152 154M66 154 A34 34 0 0 1 134 154" fill="none" stroke="#B8A27A" stroke-width="3"/><rect x="34" y="62" width="132" height="10" fill="#E9DCC0"/>' + [44, 68, 92, 116, 140].map((x) => `<rect x="${x}" y="72" width="10" height="56" fill="#F3EAD6"/><rect x="${x - 2}" y="126" width="14" height="5" fill="#D9C7A4"/>`).join(""),
    vinedo: () => SKY + HILL + '<path d="M0 148 Q100 118 200 148 V200 H0Z" fill="#C9B77A"/>' + Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, i) => `<circle cx="${14 + i * 22 + (r % 2) * 8}" cy="${152 + r * 8}" r="4.2" fill="#5E7B4A"/>`).join("")).join("") + house(134, 112, 34, 26),
    marisma: () => '<rect width="200" height="200" fill="#F3DDB8"/><circle cx="150" cy="70" r="20" fill="#F6C560"/><rect y="104" width="200" height="96" fill="#8FB7B5"/><path d="M0 104 H200" stroke="#6E9A98" stroke-width="2"/>' + [22, 50, 150, 178].map((x) => `<path d="M${x} 150 v-34 M${x + 6} 152 v-26 M${x - 6} 152 v-22" stroke="#6B7A3A" stroke-width="3" stroke-linecap="round"/>`).join("") + [82, 112].map((x) => `<path d="M${x} 170 v-26" stroke="#C06A6A" stroke-width="2.4"/><ellipse cx="${x + 2}" cy="140" rx="12" ry="8" fill="#F29A9A"/><path d="M${x + 11} 137 q8 -16 2 -26" stroke="#F29A9A" stroke-width="4" fill="none" stroke-linecap="round"/>`).join(""),
    montana: () => SKY + '<path d="M0 150 L48 64 L92 150Z" fill="#8FA08A"/><path d="M60 150 L122 38 L190 150Z" fill="#7A8C7A"/><path d="M122 38 L104 70 L116 64 L124 76 L134 62 L142 74Z" fill="#FFFDF8"/><path d="M48 64 L38 82 L48 78 L56 86Z" fill="#FFFDF8"/><rect y="150" width="200" height="50" fill="#A9BC8A"/>' + cypress(28, 176, 36) + cypress(46, 180, 28) + cypress(166, 178, 34),
    puente: () => SKY + '<rect y="60" width="200" height="140" fill="#B9D7DC"/><path d="M0 60 H64 V200 H0Z" fill="#C4A77A"/><path d="M136 60 H200 V200 H136Z" fill="#C4A77A"/><path d="M52 60 H148 V86 H52Z" fill="#DCC9A6"/><path d="M64 200 V118 a36 36 0 0 1 72 0 V200Z" fill="#B9D7DC"/><path d="M64 86 V200 M136 86 V200" stroke="#DCC9A6" stroke-width="14"/><path d="M88 200 q12 -30 0 -60" stroke="#FFFDF8" stroke-opacity=".7" stroke-width="5" fill="none"/>' + house(8, 44, 22, 18) + house(162, 44, 24, 18),
    cueva: () => SKY + GROUND + '<path d="M0 36 Q60 26 120 44 Q170 56 200 44 V110 Q150 96 100 104 Q50 112 0 100Z" fill="#8A7A5E"/><path d="M0 100 Q50 112 100 104 Q150 96 200 110 V118 H0Z" fill="#6E6048"/>' + house(20, 126, 32, 28) + house(60, 124, 34, 30) + house(102, 126, 32, 28) + house(142, 128, 34, 26),
    muralla: () => SKY + GROUND + '<rect x="0" y="104" width="200" height="50" fill="#D9B88A"/>' + Array.from({ length: 13 }, (_, i) => `<rect x="${2 + i * 16}" y="96" width="9" height="9" fill="#D9B88A"/>`).join("") + tower(18, 80, 26, 74, "#C9A674") + tower(86, 72, 28, 82, "#C9A674") + tower(156, 80, 26, 74, "#C9A674") + '<path d="M92 154 v-22 a8 8 0 0 1 16 0 v22Z" fill="#6B4A2E"/>',
    monasterio: () => SKY + HILL + GROUND + '<rect x="24" y="100" width="152" height="54" fill="#E3D2AE"/><rect x="24" y="92" width="152" height="10" fill="#96563A"/><rect x="84" y="70" width="32" height="84" fill="#D6C29A"/><path d="M84 70 a16 16 0 0 1 32 0Z" fill="#96563A"/><rect x="140" y="52" width="16" height="50" fill="#D6C29A"/><path d="M138 52 L148 34 L158 52Z" fill="#96563A"/>' + Array.from({ length: 4 }, (_, i) => `<rect x="${34 + i * 13}" y="116" width="6" height="14" rx="3" fill="#6B4A2E"/>`).join("") + '<path d="M94 154 v-20 a6 6 0 0 1 12 0 v20Z" fill="#6B4A2E"/>',
    desierto: () => '<rect width="200" height="200" fill="#F7D9A8"/><circle cx="152" cy="42" r="18" fill="#F6C560"/><path d="M0 150 L20 96 H54 L66 150Z" fill="#C7733A"/><path d="M84 150 L100 70 H136 L152 150Z" fill="#B5612E"/><path d="M150 150 L162 112 H184 L196 150Z" fill="#C7733A"/><rect y="150" width="200" height="50" fill="#E3A86A"/><path d="M40 190 v-28 M40 174 h-8 v-8 M40 180 h8 v-10" stroke="#5E7B4A" stroke-width="5" fill="none" stroke-linecap="round"/>',
    rio: () => SKY + '<rect x="0" y="92" width="200" height="34" fill="#D9C7A4"/>' + house(20, 70, 26, 24) + house(52, 66, 28, 28) + house(140, 70, 28, 24) + '<rect x="96" y="40" width="16" height="56" fill="#DCC9A6"/><path d="M94 40 L104 22 L114 40Z" fill="#8A6A4A"/><rect y="126" width="200" height="74" fill="#5FA3AD"/><rect x="0" y="118" width="200" height="12" fill="#C9A674"/>' + arches(4, 160, 6, 32, 46, "#5FA3AD") + '<path d="M0 176 q12 -5 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" fill="none" stroke="#FFFDF8" stroke-opacity=".5" stroke-width="2"/>',
    palacio: () => SKY + GROUND + '<rect x="20" y="76" width="160" height="56" fill="#E7C6A0"/><rect x="20" y="68" width="160" height="10" fill="#96563A"/><rect x="82" y="52" width="36" height="80" fill="#DDB98E"/><rect x="82" y="44" width="36" height="10" fill="#96563A"/>' + arches(24, 132, 7, 22, 34, "#6B4260") + '<rect x="40" y="140" width="120" height="44" fill="#8FC2C8"/><path d="M40 152 h120 M40 166 h120" stroke="#FFFDF8" stroke-opacity=".5" stroke-width="2"/>' + cypress(22, 186, 44) + cypress(178, 186, 44),
    molinos: () => SKY + '<path d="M0 160 Q100 96 200 160 V200 H0Z" fill="#C9B77A"/>' + [[46, 132], [100, 110], [152, 134]].map(([x, y]) => `<rect x="${x - 10}" y="${y - 30}" width="20" height="34" fill="#FFFDF8"/><path d="M${x - 12} ${y - 30} L${x} ${y - 46} L${x + 12} ${y - 30}Z" fill="#3A302A"/><g stroke="#5A4A3A" stroke-width="2.4" stroke-linecap="round"><path d="M${x} ${y - 32} l-20 -16 M${x} ${y - 32} l20 -16 M${x} ${y - 32} l-18 16 M${x} ${y - 32} l18 16"/></g>`).join(""),
    ciudad: () => SKY + '<rect y="140" width="200" height="60" fill="#5FA3AD"/><rect y="132" width="200" height="10" fill="#D9CBB0"/><path d="M14 132 Q30 70 62 96 Q84 60 108 104 Q120 86 132 132Z" fill="#C9D1D6"/><path d="M30 132 Q40 96 60 108 Q78 84 96 132Z" fill="#E6EBEE"/><rect x="140" y="62" width="18" height="70" fill="#B9C3C9"/><rect x="162" y="84" width="22" height="48" fill="#D3DADF"/><path d="M0 162 q12 -5 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" fill="none" stroke="#FFFDF8" stroke-opacity=".5" stroke-width="2"/>',
    palmeral: () => SKY + '<rect y="150" width="200" height="50" fill="#D9C79A"/><path d="M84 200 Q96 170 100 150 Q104 170 116 200Z" fill="#EFE3C4"/>' + palm(26, 172, 0.9) + palm(60, 160, 1.15) + palm(138, 160, 1.15) + palm(174, 174, 0.9) + palm(100, 150, 0.7),
  };

  /* Det som ligger bak stedets tegning, mellom himmelen og bakken: hav, åser,
     fjell eller slette. w er bredden på bildet, og base er høyden på bakken. */
  function backdrop(kind, w, base) {
    const X = (v) => ((v * w) / 360).toFixed(1);
    const waves = (y) => `<path d="M0 ${y} ${Array.from({ length: Math.ceil(w / 24) }, () => "q6 -4 12 0 t12 0").join(" ")}" fill="none" stroke="#FFFDF8" stroke-opacity=".5" stroke-width="1.6"/>`;
    if (kind === "mar") {
      return `<path d="M0 ${base - 46} Q${X(46)} ${base - 70} ${X(110)} ${base - 46}Z" fill="#A9BEB4"/>
        <rect y="${base - 46}" width="${w}" height="46" fill="#5FA3AD"/>${waves(base - 32)}${waves(base - 14)}`;
    }
    if (kind === "sierra") {
      return `<path d="M0 ${base} L${X(36)} ${base - 72} L${X(84)} ${base - 34} L${X(132)} ${base - 96} L${X(196)} ${base - 30} L${X(244)} ${base - 78} L${X(300)} ${base - 36} L${w} ${base - 64} V${base}Z" fill="#9AA89A"/>
        <path d="M${X(132)} ${base - 96} L${X(118)} ${base - 74} L${X(128)} ${base - 78} L${X(136)} ${base - 70} L${X(146)} ${base - 78}Z" fill="#FFFFFF"/>
        <path d="M${X(36)} ${base - 72} L${X(27)} ${base - 54} L${X(36)} ${base - 58} L${X(44)} ${base - 52}Z" fill="#FFFFFF"/>
        <path d="M0 ${base - 20} Q${X(90)} ${base - 44} ${X(190)} ${base - 22} T${w} ${base - 26} V${base} H0Z" fill="#A9BC8A"/>`;
    }
    if (kind === "llano") {
      return `<path d="M0 ${base - 30} Q${X(120)} ${base - 42} ${X(240)} ${base - 30} T${w} ${base - 34} V${base} H0Z" fill="#E3D09A"/>
        <path d="M0 ${base - 12} Q${X(180)} ${base - 20} ${w} ${base - 12} V${base} H0Z" fill="#D4BE84"/>`;
    }
    return `<path d="M0 ${base - 38} Q${X(60)} ${base - 78} ${X(130)} ${base - 50} T${X(260)} ${base - 66} T${w} ${base - 52} V${base} H0Z" fill="#CBD3AE"/>
      <path d="M0 ${base - 20} Q${X(90)} ${base - 52} ${X(190)} ${base - 28} T${w} ${base - 34} V${base} H0Z" fill="#A9BC8A"/>`;
  }

  function printHTML(i, opts) {
    const stop = stopOf(i);
    const own = artOf(i);
    const draw = own
      ? () => `<rect width="200" height="200" fill="#CFE6EE"/><circle cx="170" cy="30" r="13" fill="#F6C560"/>${backdrop(own[0], 200, 165)}
          <rect y="165" width="200" height="35" fill="${own[0] === "mar" ? "#EFD9A4" : "#D9CBB0"}"/>
          <g transform="translate(30 15)">${own[1]()}</g>`
      : MOTIVOS[stop[MOTIF]] || MOTIVOS.pueblo;
    const tilt = i === CASA ? 2 : [-3, 2, -2, 3][i % 4];
    return `<figure class="v-print ${opts && opts.big ? "big" : ""} ${opts && opts.developing ? "developing" : ""}" style="--tilt:${opts && opts.big ? 0 : tilt}deg">
      <span class="v-print-pic"><svg viewBox="0 0 200 200" aria-hidden="true">${draw()}</svg></span>
      <figcaption lang="es">${stop[CAPTION]}</figcaption>
    </figure>`;
  }

  self.VIAJE = function (api) {
    const { state, save, $, $$, esc, todayStr, avatar, goTab, rerender } = api;

    /* visits: [dato, stopp], i den rekkefølgen bilen kom dit.
       pending: bilen har kjørt, men ankomsten er ikke vist ennå. Den ligger i
       tilstanden, så den ikke går tapt om appen lastes på nytt i mellomtiden. */
    state.viaje = Object.assign({ visits: [], pending: false }, state.viaje || {});
    if (!Array.isArray(state.viaje.visits)) state.viaje.visits = [];
    // Ryddes bare når ruten er lastet. Mangler rutefila én gang (N er 0), ville
    // alle besøkene ellers blitt strøket og reisen lagret tom.
    if (N) state.viaje.visits = state.viaje.visits.filter((v) => Array.isArray(v) && typeof v[0] === "string" && Number.isInteger(v[1]) && v[1] >= 0 && v[1] < N);

    const visits = () => state.viaje.visits;
    const visitedToday = () => visits().some((v) => v[0] === todayStr());
    const lastVisit = () => (visits().length ? visits()[visits().length - 1] : null);
    if (!lastVisit()) state.viaje.pending = false;
    /* Der bilen står nå: det siste stedet, eller hjemme før første tur */
    const position = () => (lastVisit() ? lastVisit()[1] : CASA);
    /* Stedet man har kjørt tilbake til ved å trykke på kartet. null følger
       bilen. Det huskes bare så lenge appen er åpen, og et nytt sted nullstiller det. */
    let shown = null;
    let moving = false; // bilen kjører til stedet man trykket på
    /* Utsnittet av kartet. null velger selv: et nærbilde når bilen står tett på
       andre steder, ellers hele Spania. "all" er hele Spania, valgt med knappen.
       Et utsnitt er nærbildet man fikk ved å trykke der flere steder lå tett. */
    let zoomed = null;
    const current = () => (shown === null ? position() : shown);

    let timers = [];
    const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };

    /* Et fullført spill kjører bilen til dagens stopp. Har det alt vært der i
       dag, skjer det ingenting: ett sted per dag. */
    function unlock() {
      if (!N || visitedToday()) return null;
      const i = stopIndex(todayStr());
      visits().push([todayStr(), i]);
      state.viaje.pending = true;
      shown = null;
      zoomed = null;
      save();
      return RUTA[i][NAME];
    }

    /* Regionen ble nådd for første gang med dette besøket */
    function firstInRegion(visitNo) {
      const region = RUTA[visits()[visitNo][1]][REGION];
      return !visits().slice(0, visitNo).some((v) => RUTA[v[1]][REGION] === region);
    }

    /* ── Bilen og stedet ── */

    /* Kroppen under hodet: tegnet, med frakk, armer og bein som kan røre seg.
       I bilen synes bare hodet i vinduet. Kroppen kommer fram idet de går ut.
       p = 0 har kåpe, p = 1 har jakke og bukse. */
    function bodySVG(p) {
      const coat = p === 0 ? "#A8405F" : "#3F5F94";
      const deep = p === 0 ? "#7F2E47" : "#2C4570";
      const legs = p === 0 ? "#3A302A" : "#4A4E5A";
      const torso = p === 0
        ? "M15 5 Q26 0 37 5 L43 37 Q26 42 9 37Z"
        : "M13 5 Q26 0 39 5 L40 35 Q26 38 12 35Z";
      const arm = (side, x) => `<g class="v-arm ${side}" style="transform-origin:${x}px 9px">
          <rect x="${x - 3.5}" y="6" width="7" height="23" rx="3.5" fill="${deep}"/>
          <circle cx="${x}" cy="30" r="3.6" fill="#EBC3A2"/>
        </g>`;
      const leg = (side, x) => `<g class="v-leg ${side}" style="transform-origin:${x}px 34px">
          <rect x="${x - 3.6}" y="32" width="7.2" height="23" rx="3" fill="${legs}"/>
          <ellipse cx="${x + 1.2}" cy="57" rx="5.6" ry="3" fill="#2A261F"/>
        </g>`;
      return `<svg class="v-body" viewBox="0 0 52 62" aria-hidden="true">
        <g class="v-fig">
          ${leg("l", 20.5)}${leg("r", 31.5)}
          ${arm("l", 11.5)}
          <path d="${torso}" fill="${coat}"/>
          <path d="M18 3.5 Q26 7.5 34 3.5 L34 9 Q26 12.5 18 9Z" fill="#BE4B23"/>
          <rect x="29" y="8" width="5.5" height="13" rx="2" fill="#BE4B23"/>
          ${arm("r", 40.5)}
        </g>
      </svg>`;
    }

    /* Veien: bilen står i den nærmeste filen, og de to går ut på veiskulderen */
    const road = (w) => `<rect y="170" width="${w}" height="30" fill="#7A756F"/>
          <rect y="168.5" width="${w}" height="2.5" fill="#CFC6B3"/>
          <g fill="#F3EEE2" opacity=".85">${Array.from({ length: Math.ceil(w / 29) }, (_, i) => `<rect x="${6 + i * 29}" y="177.2" width="15" height="1.6"/>`).join("")}</g>
          <rect y="193.5" width="${w}" height="6.5" fill="#D9CBB0"/>
          <rect y="192.6" width="${w}" height="1.2" fill="#F3EEE2" opacity=".85"/>`;
    const ROAD = road(360);

    /* Turen til dagens sted: en lang remse som glir forbi bak bilen. Først
       stedet dere kjører fra, så et stykke landskap, og til slutt dagens sted,
       som først kommer til syne når turen nesten er over. Remsa er 1440 bred:
       360 + 720 + 360. Stedene toner over i landskapet, så det ikke blir en
       skarp kant der havet eller fjellene deres slutter. Farten står i
       v-trip i css/style.css: bilen kjører ut, holder jevn fart og bremser inn. */
    const TRIP_W = 1440;
    const TRIP_MS = 6500;
    const olive = (x, k) => `<rect x="${x - 1.5 * k}" y="${170 - 12 * k}" width="${3 * k}" height="${12 * k}" fill="#7A5A3A"/><ellipse cx="${x}" cy="${170 - 17 * k}" rx="${11 * k}" ry="${8.5 * k}" fill="#6F8B5A"/>`;
    const LANDSCAPE = `<path d="M300 170 V142 Q380 106 470 128 T650 112 T830 126 T1010 110 T1140 140 V170Z" fill="#CBD3AE"/>
          <path d="M300 170 V155 Q400 135 500 150 T700 142 T900 150 T1140 155 V170Z" fill="#A9BC8A"/>
          ${house(452, 131, 20, 15)}${house(476, 136, 16, 12)}
          ${cypress(398, 170, 34)}${cypress(411, 170, 26)}
          ${olive(540, 1)}${olive(566, 1.15)}${olive(597, 0.95)}${olive(626, 1.1)}
          <rect x="694" y="134" width="14" height="36" fill="#FFFDF8"/><path d="M692 134 L701 122 L710 134Z" fill="#3A302A"/>
          <path d="M701 131 l-16 -13 M701 131 l16 -13 M701 131 l-14 13 M701 131 l14 13" stroke="#5A4A3A" stroke-width="2" stroke-linecap="round"/>
          ${cypress(768, 170, 30)}
          ${house(798, 148, 26, 22)}
          ${olive(850, 1.1)}${olive(880, 0.9)}
          ${house(948, 122, 16, 12)}${house(968, 116, 18, 14)}${house(990, 124, 15, 11)}
          <rect x="976" y="98" width="6" height="18" fill="#FFFDF8"/><path d="M974 98 L979 90 L984 98Z" fill="#BE4B23"/>
          ${cypress(924, 170, 32)}${olive(1040, 1.05)}${olive(1068, 0.9)}${cypress(1104, 170, 28)}`;
    const TRIP_DEFS = `<defs>
            <linearGradient id="v-fo" gradientUnits="userSpaceOnUse" x1="318" x2="360"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
            <mask id="v-mo" maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="200"><rect width="360" height="200" fill="url(#v-fo)"/></mask>
            <linearGradient id="v-fi" gradientUnits="userSpaceOnUse" x1="0" x2="42"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
            <mask id="v-mi" maskUnits="userSpaceOnUse" x="0" y="0" width="460" height="200"><rect width="460" height="200" fill="url(#v-fi)"/></mask>
          </defs>`;
    const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

    /* Bilen: en oransje Citroën C4 sett fra siden, på vei mot høyre. Tegnet
       med litt høyere vinduer enn den ekte, så hodene får plass i dem. */
    const wheel = (x) => `<g class="v-wheel" style="transform-origin:${x}px 78.5px">
              <circle cx="${x}" cy="78.5" r="18.5" fill="#1F1C1A"/>
              <circle cx="${x}" cy="78.5" r="12.5" fill="#D5D9DC"/>
              ${[0, 72, 144, 216, 288].map((a) => `<path d="M${x - 3.6} 78.5 L${x - 1.8} 66.5 H${x + 1.8} L${x + 3.6} 78.5Z" fill="#2B2826" transform="rotate(${a} ${x} 78.5)"/>`).join("")}
              <circle cx="${x}" cy="78.5" r="3.8" fill="#2B2826"/>
            </g>`;
    const CAR = `<svg viewBox="0 0 250 100" aria-hidden="true">
            <ellipse cx="126" cy="97.5" rx="116" ry="2.6" fill="#000" opacity=".16"/>
            <path d="M72 10 L63 1" stroke="#1F1C1A" stroke-width="1.2" stroke-linecap="round"/>
            <path d="M9 80 L5 58 Q4 45 11 41 L21 36.5 Q43 17 74 9 Q106 3 140 7 Q150 8 157 14 L180 38.5 Q210 38 231 43.5 Q246 47.5 246.5 59 L246.5 74 Q246.5 80 240 80Z" fill="#D8621F"/>
            <path d="M10 44.5 Q110 42.5 180 40.5 Q210 40 231 45.5" fill="none" stroke="#F3A05C" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
            <path d="M5.5 60 H246.5 V74 Q246.5 80 240 80 H9Z" fill="#B14E15" opacity=".5"/>
            <path d="M23 36 Q44 19 68 12 L72 16 Q51 24 33 39.5Z" fill="#23262B"/>
            <path d="M15 37.5 L24 34.5 L26.5 37.5 L18 40.5Z" fill="#1F1C1A"/>
            <path d="M43 43 Q58 21 80 11.5 Q112 5.5 146 10.5 Q152 11 156 16 L175 43Z" fill="#1F1C1A"/>
            <path d="M52 40 Q62 26 76 17 L76 40Z" fill="#3B4650"/>
            <path d="M80 40 V15.5 Q97 11 115 10.5 V40Z" fill="#C6DAE1"/>
            <path d="M120 40 V10.5 Q134 10 146 12.5 Q150 13 153 17 L169 40Z" fill="#C6DAE1"/>
            <path d="M45 42 H175" stroke="#E6E9EB" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M166 35 h9 q3 0 3 3 v3 h-12Z" fill="#1F1C1A"/>
            <path d="M118 43 V68 M78 43 Q76 58 80 68" fill="none" stroke="#A8480F" stroke-width="1.1"/>
            <rect x="126" y="49" width="11" height="2.6" rx="1.3" fill="#A8480F"/><rect x="86" y="49" width="11" height="2.6" rx="1.3" fill="#A8480F"/>
            <path d="M5.5 47.5 L21 43 L30 46.5 L21 49 L28 52 L6 54.5Z" fill="#C6281C"/>
            <path d="M226 44 L242 48 L245.5 52 L231 48.5Z" fill="#FBF6E6"/>
            <path d="M235 54 L246 56 L246.3 61 L237 59Z" fill="#2B2826"/><circle cx="242" cy="57.8" r="1.6" fill="#FBF6E6"/>
            <path d="M4.5 69 L247 67 V77 Q247 85 239 85 H11 Q4.5 85 4.5 78Z" fill="#1F1C1A"/>
            <circle cx="55" cy="78.5" r="24" fill="#1F1C1A"/><circle cx="197" cy="78.5" r="24" fill="#1F1C1A"/>
            <rect x="109" y="73.5" width="34" height="5.5" rx="2.75" fill="none" stroke="#C9CDD0" stroke-width="1.2"/>
            ${wheel(55)}${wheel(197)}
          </svg>`;

    /* Det som står bak bilen på et sted: det stedet er kjent for. Mangler
       tegningen, står et vanlig hus der. */
    function behindOf(p) {
      const own = artOf(p);
      return own
        ? `${backdrop(own[0], 360, 170)}<g transform="translate(206 20)">${own[1]()}</g>`
        : `<path d="M0 132 Q60 92 130 120 T260 104 T360 118 V200 H0Z" fill="#CBD3AE"/>
          <path d="M0 150 Q90 118 190 142 T360 136 V200 H0Z" fill="#A9BC8A"/>
          <g fill="#FFFDF8"><rect x="38" y="126" width="9" height="8"/><rect x="50" y="122" width="10" height="11"/><rect x="63" y="128" width="8" height="7"/></g>
          <rect x="262" y="104" width="84" height="66" fill="#F3E6CC"/>
          <path d="M254 106 L304 78 L354 106Z" fill="#BE4B23"/>
          <path d="M296 170 v-26 a8 8 0 0 1 16 0 v26Z" fill="#6B4A2E"/>
          <rect x="270" y="130" width="14" height="16" rx="2" fill="#2B5D66"/><rect x="324" y="130" width="14" height="16" rx="2" fill="#2B5D66"/>`;
    }

    function sceneHTML(at, off, driving) {
      // Hjemme står bilen foran blokken i Higuerón West, og skiltet sier Fuengirola
      const sign = esc(at === CASA ? RUTA[HOME][NAME] : RUTA[at][NAME]);
      // En ankomst som ikke er vist: da kjører bilen hele turen fra stedet den sto
      const trip = !!state.viaje.pending && !calm();
      const from = visits().length > 1 ? visits()[visits().length - 2][1] : CASA;
      const sky = `<defs><linearGradient id="v-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#F4D7A6"/><stop offset="1" stop-color="#FBEFD9"/></linearGradient></defs>
          <rect width="360" height="200" fill="url(#v-sky)"/>
          <circle cx="150" cy="40" r="18" fill="#F6C560"/>`;
      return `<div class="v-scene ${trip ? "trip" : state.viaje.pending || driving ? "arriving" : off ? "landed still" : "still"}" id="v-scene">
        <svg class="v-bg" viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          ${sky}
          ${trip ? "" : behindOf(at) + ROAD}
        </svg>
        ${trip ? `<svg class="v-strip" viewBox="0 0 ${TRIP_W} 200" aria-hidden="true">
          ${TRIP_DEFS}
          ${LANDSCAPE}
          <g mask="url(#v-mo)">${behindOf(from)}</g>
          <g transform="translate(${TRIP_W - 360} 0)"><g mask="url(#v-mi)">${behindOf(at)}</g></g>
          ${road(TRIP_W)}
        </svg>` : ""}
        <div class="v-sign" lang="es"><span>${sign}</span></div>
        <div class="v-car">
          ${CAR}
          <span class="v-seat s0">${bodySVG(0)}${avatar(0)}</span>
          <span class="v-seat s1">${bodySVG(1)}${avatar(1)}</span>
        </div>
      </div>`;
    }

    /* ── Kartet ── */

    /* Stedene man kan trykke på: hjemme og alle man har kjørt til, med plassen på kartet */
    function mapPlaces() {
      const seen = new Set(visits().map((x) => x[1]));
      // Hjemme ligger der Fuengirola ligger. Er Fuengirola også besøkt som dagens
      // sted, flyttes ringen for hjemme litt mot nordøst, der Higuerón West ligger.
      const [fx, fy] = project(RUTA[HOME][LON], RUTA[HOME][LAT]);
      const out = [{ id: CASA, name: "Hjemme", x: seen.has(HOME) ? fx + 13 : fx, y: seen.has(HOME) ? fy - 11 : fy }];
      seen.forEach((i) => {
        const [x, y] = project(RUTA[i][LON], RUTA[i][LAT]);
        out.push({ id: i, name: RUTA[i][NAME], x: x, y: y });
      });
      return out;
    }

    /* Utsnittet som rommer punktene, i kartets format. Det blir aldri smalere
       enn MIN_W, og holder seg innenfor kartet. */
    const MIN_W = 30;
    function fitView(pts) {
      const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      // luft rundt, og litt ekstra til høyre og over, der navnene og bilen står
      const w = Math.min(MAP_W, Math.max(MIN_W, (x1 - x0) * 1.7, ((y1 - y0) * 1.7 * MAP_W) / MAP_H));
      const h = (w * MAP_H) / MAP_W;
      const x = Math.max(0, Math.min(MAP_W - w, (x0 + x1) / 2 - w * 0.47));
      const y = Math.max(0, Math.min(MAP_H - h, (y0 + y1) / 2 - h * 0.5));
      return { x: x, y: y, w: w, h: h };
    }
    /* På kartet over hele Spania ligger nabosteder oppå hverandre: hjemme og
       Mijas er bare et par piksler fra hverandre. Står bilen tett på andre
       steder, viser kartet derfor et nærbilde av dem, så man ser hvor den står. */
    const FULL = { x: 0, y: 0, w: MAP_W, h: MAP_H };
    const TIGHT = 24; // så nær, i kartets mål, at prikkene går i ett på en telefon
    function mapView() {
      if (zoomed === "all") return FULL;
      if (zoomed) return zoomed;
      const places = mapPlaces();
      const here = places.find((q) => q.id === current()) || places[0];
      const near = places.filter((q) => Math.hypot(q.x - here.x, q.y - here.y) <= TIGHT);
      return near.length > 1 ? fitView(near) : FULL;
    }

    function mapSVG() {
      const v = visits();
      const at = current();
      const view = mapView();
      const k = view.w / MAP_W; // merkene tegnes i full størrelse og krympes med utsnittet
      // ruten starter hjemme, også når første stopp ligger langt unna
      const route = [HOME].concat(v.map((x) => x[1]));
      const pts = route.map((i) => project(RUTA[i][LON], RUTA[i][LAT]));
      const line = pts.length > 1 ? pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("") : "";
      const names = v.map((x) => RUTA[x[1]][NAME]).join(", ");
      const places = mapPlaces();
      const here = places.find((q) => q.id === at) || places[0];
      const pulse = '<circle r="17" fill="#E9B95A" class="v-pulse"/>';
      // Trykk fanges av kartet selv (se bind), for stedene kan ligge for tett til
      // at hvert kan ha sin egen trykkflate. Sirklene er for tastaturet.
      const tap = (q) => `<circle r="18" fill="transparent" class="v-dot" role="button" tabindex="0" data-go="${q.id}" aria-label="${esc(q.name)}. Kjør dit"/>`;
      const mark = (q, inner) => `<g transform="translate(${q.x.toFixed(2)} ${q.y.toFixed(2)}) scale(${k.toFixed(4)})">${inner}</g>`;
      // Navnet står til høyre for prikken, eller til venstre når det ikke er plass
      // Bilen står inne i navneskiltet til stedet den er på, så den aldri dekker en nabo
      const CAR_W = 40;
      const tagW = (q, big) => q.name.length * (big ? 17 : 14) * 0.62 + 22 + (big ? CAR_W : 0);
      const tag = (q, big) => {
        const fs = big ? 17 : 14, hh = big ? 32 : 26;
        const w = tagW(q, big);
        const x0 = (q.x - view.x) / k > MAP_W - w - 24 ? -16 - w : 16;
        const tx = x0 + (big ? CAR_W : 0);
        return `<rect x="${x0}" y="${-hh / 2}" width="${w}" height="${hh}" rx="${hh / 2}" fill="#FDFAF4" stroke="#7A4E3D" stroke-opacity="${big ? 0.5 : 0.25}"/>
          ${big ? `<g transform="translate(${x0 + 9} -9.5) scale(0.82)">${carIcon("#D8621F", "#C6DAE1", "#D5D9DC", "#1F1C1A")}</g>` : ""}
          <text x="${tx + (w - (big ? CAR_W : 0)) / 2}" y="${big ? 6 : 5}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="#3A302A"${big ? "" : ' fill-opacity=".75"'}>${esc(q.name)}</text>`;
      };
      // I et nærbilde får alle stedene navn, så man ser hva man trykker på
      const close = view.w < 140;
      const thin = 'vector-effect="non-scaling-stroke"'; // strekene skal være like tynne i et nærbilde
      return `<svg class="v-map" viewBox="${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}" role="img" aria-label="${v.length ? "Kart over Spania. Stedene dere har besøkt: " + esc(names) + ". Bilen står " + (at === CASA ? "hjemme" : "i " + esc(here.name)) + "." : "Kart over Spania. Bilen står hjemme i " + esc(RUTA[HOME][NAME]) + ", der reisen starter."}">
        <rect width="${MAP_W}" height="${MAP_H}" fill="#D9E7EA"/>
        <g fill="#EFE9DC" stroke="#DDD2BC" stroke-width="0.8" stroke-linejoin="round">
          <path d="${outline(FRANCE)}" ${thin}/><path d="${outline(AFRICA)}" ${thin}/>
        </g>
        <g fill="#F3EBDB" stroke="#D6C8AE" stroke-width="1" stroke-linejoin="round">
          <path d="${outline(IBERIA)}" ${thin}/>${ISLANDS.map((o) => `<path d="${outline(o)}" ${thin}/>`).join("")}
        </g>
        <path d="${outline(PORTUGAL)}" fill="#EFE9DC" stroke="#DDD2BC" stroke-width="0.8" stroke-linejoin="round" ${thin}/>
        ${line ? `<path d="${line}" fill="none" stroke="#7A4E3D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${thin}/>` : ""}
        ${places.map((q) => {
          const now = at === q.id;
          return mark(q, `${now ? pulse : ""}
            ${q.id === CASA
              ? `<circle r="${now ? 7.5 : 5.5}" fill="#FDFAF4" stroke="#7A4E3D" stroke-width="3"/>`
              : `<circle r="${now ? 8.5 : 6.5}" fill="#5F8A6B" stroke="#FDFAF4" stroke-width="2.6"/>`}
            ${tap(q)}`);
        }).join("")}
        <g pointer-events="none">
          ${close ? places.filter((q) => q.id !== at).map((q) => mark(q, tag(q, false))).join("") : ""}
          ${mark(here, tag(here, true))}
        </g>
      </svg>${view.w < MAP_W ? '<button class="v-zoom-out" id="v-zoom-out">Hele Spania</button>' : ""}`;
    }

    /* Kartet tegnes på nytt for seg, uten at fanen hopper til toppen */
    function redrawMap() {
      const wrap = $(".v-map-wrap");
      if (!wrap) return;
      wrap.innerHTML = mapSVG();
      bindMap(wrap);
    }

    /* Tastaturet går rett til stedet som har fokus. Et trykk regnes ut fra der
       fingeren traff: ett sted i nærheten kjører dit. Ligger flere under
       fingeren, zoomer kartet inn på dem, så man kan velge det riktige. */
    function bindMap(wrap) {
      const place = (s) => (s === CASA ? CASA : +s);
      $$("[data-go]", wrap).forEach((b) => b.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTo(place(b.dataset.go)); }
      }));
      const out = $("#v-zoom-out", wrap);
      if (out) out.addEventListener("click", () => { zoomed = "all"; redrawMap(); });
      const map = $(".v-map", wrap);
      if (!map) return;
      map.addEventListener("click", (e) => {
        const box = map.getBoundingClientRect();
        if (!box.width) return;
        const view = mapView();
        const x = view.x + ((e.clientX - box.left) / box.width) * view.w, y = view.y + ((e.clientY - box.top) / box.height) * view.h;
        const reach = (24 * view.w) / box.width; // en fingerbredde, i kartets mål
        const near = mapPlaces()
          .map((q) => [Math.hypot(q.x - x, q.y - y), q])
          .filter((d) => d[0] <= reach)
          .sort((a, b) => a[0] - b[0])
          .map((d) => d[1]);
        if (!near.length) return;
        if (near.length > 1 && view.w > MIN_W * 1.05) {
          const next = fitView(near);
          if (next.w < view.w * 0.9) { zoomed = next; redrawMap(); return; }
        }
        goTo(near[0].id);
      });
    }

    /* ── Fanen ── */

    function view() {
      if (!N) return `<div class="empty"><div class="big">Reisen mangler</div>Last appen på nytt med nett, så hentes den.</div>`;
      const v = visits();
      const here = lastVisit();
      const at = current();
      const home = at === CASA;
      const today = visitedToday();
      const arriving = !!state.viaje.pending;
      const name = home ? "" : esc(RUTA[at][NAME]);
      // Skiltet sier hvor bilen står. Teksten sier hva som venter: første gang
      // hva reisen er, siden hvor langt det er til dagens sted. Etter dagens
      // tur sier den hvor dere er, også når dere har kjørt tilbake til et sted.
      const km = distKm(at, stopIndex(todayStr()));
      const status = arriving
        ? "Dere kjører …"
        : today
          ? `Dere er ${home ? "hjemme" : `i <b lang="es">${name}</b>`}. I morgen venter et nytt sted.`
          : !here
            ? "Hver dag venter et nytt sted i Spania. Fullfør et spill, så kjører dere dit."
            : km > 0
              ? `Dagens sted ligger ${km} km unna. Fullfør et spill, så kjører dere dit.`
              : "Fullfør et spill, så kjører dere til dagens sted.";

      const regions = [];
      v.forEach((x) => { const r = RUTA[x[1]][REGION]; if (!regions.includes(r)) regions.push(r); });

      const seen = [];
      v.slice().reverse().forEach((x) => { if (!seen.includes(x[1])) seen.push(x[1]); });

      return `
        ${sceneHTML(at, today, moving)}
        <p class="v-status" id="v-status" aria-live="polite">${status}</p>
        ${arriving ? "" : `<button class="btn-next v-go" id="v-go">${today ? "Spill en runde til →" : "Til spillet →"}</button>`}
        ${!arriving && !home ? `<button class="btn-secondary v-go" id="v-here" data-stop="${at}">Se ${name}</button>` : ""}

        <div class="section-label v-label"><span>Kartet</span><span>${!v.length ? "" : v.length === 1 ? "1 sted besøkt" : v.length + " steder besøkt"}</span></div>
        <div class="v-map-wrap">${mapSVG()}</div>

        ${regions.length ? `<div class="section-label">Stempler i passet</div>
          <div class="v-stamps">${regions.map((r) => `<span class="v-stamp-box">${stampSVG(r)}</span>`).join("")}</div>` : ""}

        <div class="section-label">Bildene fra reisen</div>
        <div class="v-album">
          ${seen.map((i) => `<button class="v-print-btn" data-stop="${i}" aria-label="${esc(RUTA[i][NAME])}. Vis stedet">${printHTML(i)}<span class="v-print-name" lang="es">${esc(RUTA[i][NAME])}</span></button>`).join("")}
          <button class="v-print-btn" data-stop="${CASA}" aria-label="Hjemme. Vis stedet">${printHTML(CASA)}<span class="v-print-name">Hjemme</span></button>
        </div>
      `;
    }

    /* ── Stedets kort ── */

    function openPlace(i, arrival) {
      const stop = stopOf(i);
      if (!stop || $(".v-sheet-backdrop")) return;
      const home = i === CASA;
      const visitNo = home ? -1 : visits().map((x) => x[1]).lastIndexOf(i);
      const when = visitNo >= 0 ? visits()[visitNo][0] : "";
      const newRegion = arrival && visitNo >= 0 && firstInRegion(visitNo);
      const more = home ? [] : factsFor(stop).slice(0, 3);
      const title = home ? esc(stop[NAME]) : `<span lang="es">${esc(stop[NAME])}</span>`;

      const el = document.createElement("div");
      el.className = "v-sheet-backdrop";
      el.innerHTML = `
        <div class="v-sheet" role="dialog" aria-modal="true" aria-labelledby="v-sheet-title">
          <div class="v-sheet-pic">${printHTML(i, { big: true, developing: arrival })}</div>
          <div class="nytt-tag" lang="es">${esc(stop[REGION])}${when && !arrival ? " · " + dateNo(when) : ""}</div>
          <h2 id="v-sheet-title">${arrival ? `Dere er framme i ${title}` : title}</h2>
          ${stop[ES] ? `<p class="v-es" lang="es">${esc(stop[ES])}</p><p class="v-no" hidden>${esc(stop[NO])}</p>` : ""}
          ${stop[ES] || more.length ? `<button class="help-toggle" id="v-no-toggle" aria-expanded="false">På norsk <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ""}
          ${newRegion ? `<div class="v-newstamp"><span class="v-stamp-box big">${stampSVG(stop[REGION])}</span><div><div class="nytt-tag">Nytt stempel i passet</div><b lang="es">${esc(stop[REGION])}</b></div></div>` : ""}
          ${more.length ? `<div class="v-more"><div class="help-label" lang="es">Más sobre ${esc(stop[NAME])}</div>${more.map((f) => `<p class="v-es small" lang="es">${esc(f[1])}</p><p class="v-no" hidden>${esc(f[2])}</p>`).join("")}</div>` : ""}
          <button class="btn-next" id="v-close">${arrival ? "Se kartet" : "Lukk"}</button>
        </div>`;
      document.body.appendChild(el);

      const tog = $("#v-no-toggle", el);
      if (tog) tog.addEventListener("click", () => {
        const show = tog.getAttribute("aria-expanded") !== "true";
        $$(".v-no", el).forEach((p) => { p.hidden = !show; });
        tog.setAttribute("aria-expanded", String(show));
      });
      const close = () => {
        el.classList.add("closing");
        setTimeout(() => el.remove(), 220);
        if (arrival) {
          const map = $(".v-map-wrap");
          if (map) map.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };
      $("#v-close", el).addEventListener("click", close);
      el.addEventListener("click", (e) => { if (e.target === el && !arrival) close(); });
    }

    /* Et trykk på kartet kjører bilen tilbake til et sted dere har vært. Fanen
       tegnes på nytt fra toppen, så man ser bilen kjøre inn. */
    function goTo(p) {
      if (state.viaje.pending) return;
      if (p === current()) {
        const top = $("#view");
        if (top) top.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      shown = p === position() ? null : p;
      zoomed = null; // kartet velger utsnitt på nytt for stedet bilen kjører til
      moving = true;
      rerender();
    }

    function bind(root) {
      stopTimers();
      const go = $("#v-go", root);
      if (go) go.addEventListener("click", () => goTab("spill"));

      const place = (s) => (s === CASA ? CASA : +s);
      const press = (sel, key, fn) => $$(sel, root).forEach((b) => {
        b.addEventListener("click", () => fn(place(b.dataset[key])));
        b.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(place(b.dataset[key])); }
        });
      });
      press("[data-stop]", "stop", (p) => openPlace(p, false));

      const wrap = $(".v-map-wrap", root);
      if (wrap) bindMap(wrap);
      const here = lastVisit();

      const scene = $("#v-scene", root);
      // De går ut: beina går mens de flytter seg fram foran bilen
      const land = () => {
        if (!scene.isConnected) return;
        scene.classList.remove("arriving");
        scene.classList.add("landed", "walking");
        timers.push(setTimeout(() => scene.classList.remove("walking"), 1000));
      };

      if (moving) {
        // Bilen kjører inn til stedet man trykket på. Har dagens tur vært kjørt,
        // går de to ut. Ellers blir de sittende, klare til dagens sted.
        moving = false;
        const out = visitedToday();
        timers.push(setTimeout(() => {
          if (!scene.isConnected) return;
          if (out) land(); else scene.classList.remove("arriving");
        }, calm() ? 0 : 2900));
        return;
      }

      if (!state.viaje.pending) return;
      // Bilen kjører inn, de to går ut, og stedets kort åpner seg. Ankomsten
      // regnes først som vist når kortet er oppe: forlater man fanen før det,
      // kjører bilen inn på nytt neste gang.
      const arrive = () => {
        if (!scene.isConnected) return;
        state.viaje.pending = false;
        save();
        rerender();
        openPlace(here[1], true);
      };
      if (calm()) { land(); timers.push(setTimeout(arrive, 400)); return; }
      // Hele turen vises først når bilen kjører til et nytt sted (se sceneHTML)
      const drive = scene.classList.contains("trip") ? TRIP_MS + 100 : 2900;
      timers.push(setTimeout(land, drive));
      timers.push(setTimeout(arrive, drive + 1200));
    }

    /* Noe venter i Reisen: en ankomst som ikke er sett, eller dagens sted */
    const waiting = () => !!N && (!!state.viaje.pending || !visitedToday());

    /* Bilen er på vei inn: da skal ikke en oppdatering laste siden på nytt */
    const busy = () => !!state.viaje.pending || moving;

    return { view: view, bind: bind, unlock: unlock, stop: stopTimers, waiting: waiting, busy: busy };
  };
})();
