# Sobremesas · spanske samtalekort

*Sobremesa* (es.) – den gode praten som blir igjen rundt bordet etter maten.
Appen heter **Sobremesas** – flertall, for mange gode samtaler (og fordi sobremesas.no var ledig).

En liten, vakker web-app med **400 spanske samtalekort for to** – 100 kort på hvert av
nivåene B1, B2, C1 og C2. Laget for å brukes sammen med noen: trekk et kort, ta en
kaffe, og snakk spansk.

Hvert kort har:

- **Et hovedspørsmål** på spansk, tilpasset nivået
- **Oppfølgingsspørsmål** («Spør hverandre videre»)
- **Nyttige gloser** med norsk oversettelse
- **En liten utfordring** – et grammatikkgrep, en lek eller en vri som gjør samtalen bedre

Språket på samtalekortene og spillkortene ble gått gjennom 29. desember 2026, på spansk og
norsk.

I tillegg: favoritter, taletimer (2 min hver),
«X dager på rad»-teller, og fremdrift per nivå (kortene stokkes, ingen gjentakelser før
du har vært gjennom alle).

## ¿Sabías que…?

Øverst i **Favoritter** ligger en sammenslått boks. Et trykk åpner dagens korte faktum om
Spania, på spansk, med knappen «På norsk» for oversettelsen. Alle får det samme hele dagen, og ingen kommer igjen før alle
har vært vist. Faktaene ligger i `js/data/sabias.js`, rundt 175 stykker. De handler mest
om Fuengirola og det man når derfra med bil, pluss Benalmádena, Marbella, Puerto Banús,
San Sebastián, Madrid og Sevilla, og er helst ting som er lite kjent og som man kan gjøre.

Hvert faktum ble kontrollert mot kilder på nett i desember 2026, og alle ble gått gjennom
på nytt 28. desember 2026 sammen med tekstene til stoppene i Reisen: 98 av 296 ble rettet
eller byttet ut, og språket ble vasket på spansk og norsk. Åpningstider, stengte
steder og gratis inngang endrer seg, så lista bør ses over en gang iblant.

## Reisen

Fanen **Reisen** er en biltur gjennom Spania, etter mønster av togreisen i Panikkfri.
Bilen er tegnet etter Mamá og Papás egen: en oransje Citroën C4.
Hver dag har ett stopp på en runde gjennom fastlands-Spania, fra Fuengirola og hjem igjen:
125 stopp, altså fire måneder. Stoppet regnes ut fra datoen (`START` i `js/viaje.js`), så
to telefoner alltid er enige om dagens sted uten å snakke sammen.

Reisen starter hjemme for alle: før første tur står bilen i Fuengirola, foran blokken i
Higuerón West (`VIAJE_CASA` i `js/viaje-arte.js`), uansett hvilken dag man begynner. Første spill kjører bilen derfra til dagens sted. 28. desember 2026 er
det Mijas, og Fuengirola blir selv dagens sted når runden er kjørt.

Et fullført spill kjører bilen til dagens stopp. Seiersskjermen får knappen «Kjør
videre». Da kjører bilen turen på seks og et halvt sekund: den forlater stedet den sto,
et landskap med olivenlunder, en vindmølle og en landsby glir forbi, og dagens sted kommer
først til syne litt over halvveis, med severdigheten helt til slutt. Så går de to ut og
stiller seg ved siden av bilen, og stedets kort åpner seg. Med «Reduser bevegelse» slått
på står bilen framme med en gang. Det er ett sted per dag: et spill til samme dag
låser ikke opp noe nytt. Ankomsten huskes til den er vist (`pending`), så den går ikke
tapt om man velger omkamp eller appen lastes på nytt før man har sett bilen kjøre inn.

Under bildet står én setning: første gang hva reisen er, siden hvor langt det er i
luftlinje til dagens sted, og etter dagens tur at et nytt sted venter i morgen. Knappen under går til spillet
hele dagen: «Til spillet» før dagens tur, «Spill en runde til» etterpå. Reisen i
menyen har en prikk så lenge dagens sted venter.

- **Kartet** viser bare stedene man faktisk har kjørt til, i den rekkefølgen man kom dit,
  som én linje. Dager uten spill synes ikke, så det er ingen hull. To telefoner kan
  derfor vise litt ulike ruter.
  Bilen står i navneskiltet til stedet dere er på. Nabosteder ligger oppå hverandre på
  kartet over hele Spania (hjemme og Mijas er et par piksler fra hverandre), så når bilen
  står tett på andre steder, viser kartet et nærbilde av dem, med navn på alle. Knappen
  «Hele Spania» zoomer ut, og et trykk der flere steder ligger tett, zoomer inn igjen.
  Et trykk på et sted dere har vært, eller på hjemme, kjører bilen tilbake dit: bildet øverst bytter til det stedet, og setningen under sier
  hvor dere er («Dere er hjemme. I morgen venter et nytt sted.»). Det flytter ikke ruten,
  og neste dags sted er det samme uansett hvor bilen står.
- **Bildet øverst** viser det stedet er kjent for bak bilen, slik at man ser hvor man er:
  Giralda i Sevilla, akvedukten i Segovia, Guggenheim i Bilbao. Hvert av de 125 stoppene
  har sin egen tegning i `js/viaje-arte.js`.
- **Stedets kort** har samme tegning som et bilde, en kort tekst på spansk med «På norsk»,
  og inntil tre fakta fra «¿Sabías que…?» om samme sted.
- **Stempler i passet**: ett for hver region bilen kommer til.
- **Bildene fra reisen**: ett fra hvert sted, nyeste først, og til slutt hjemme: blokken i
  Higuerón West.

Stoppene ligger i `js/data/ruta.js`. Tekstene ble kontrollert mot kilder på nett i desember
2026, på samme måte som «¿Sabías que…?». De 21 felles motivene (`MOTIVOS` i `js/viaje.js`)
brukes bare hvis et stopp skulle mangle sin egen tegning.

## Spill

Fanen **Spill** er en egen modus for to spillere som deler på telefonen. Den som har
turen kaster terningen, og terningen bestemmer kategori:

- **Adivina** – les spørsmålet stille, bestem svaret ditt, les det høyt. Den andre gjetter.
- **Explica** – forklar ordet på spansk uten å si det. 60 sekunder.
- **Mímica** – mim. Den andre må si ordet på spansk. 60 sekunder.
- **Traduce** – glosesprint. Den som kastet, leser glosene høyt på norsk og ser fasiten.
  Den andre svarer på spansk. Fem riktige på 60 sekunder gir kortet. Glosene er de samme
  som står på samtalekortene på nivået, og kortene dere alt har vært gjennom, kommer først.
- **Categoría** – ordduell. Telefonen ligger mellom spillerne med én halvdel til hver.
  Si et ord og trykk på din halvdel. Klokka går litt fortere for hvert ord, og den som
  nøler for lenge, taper.
- **Caza el error** – finn feilen. Telefonen ligger mellom spillerne, og begge ser samme
  setning med én feil. Etter en kort nedtelling gjelder det å trykke på ordet som er feil.
  Trykker man på et annet ord, er man ute av runden. Etterpå vises den riktige setningen og
  en kort forklaring på begge halvdeler. Runden varer i 30 sekunder.
- **Reto** – tungekrøll og små språkutfordringer. Den andre er dommer. Kort med ett riktig
  svar, som verbbøyninger, viser fasiten når dommeren har svart, før poenget deles ut.
- **Tú eliges** – velg kategori selv.

Den som kaster terningen, holder telefonen og viser kortet. Den andre kan vinne det: ved å
gjette riktig i Adivina, Explica og Mímica, ved å svare riktig i Traduce, eller ved å klare
utfordringen i Reto. Skjermen
sier bare hvem som kaster, og kortet sier hvem som kan vinne. Hver spiller kaster to ganger
på rad (A B B A A B B …), så telefonen bare bytter hender annenhver gang. Categoría og
Caza el error er ekstrarunder som begge kan vinne, og de bruker ikke opp turen. Først til 3, 5 eller 10 kort vinner, men ingen vinner før
begge har hatt like mange kort å vinne: når den ene når målet og den andre har ett til gode,
får den andre en siste sjanse. Står det likt etterpå, avgjør en duell. Hver side av terningen
kan slås av og på i fanen, så terningen bare veksler mellom kategoriene dere vil ha med.
Et avbrutt spill kan fortsettes senere, og ord dere bommet på i Explica, Mímica og Traduce samles
under «Ord å øve på».

Spillerne kan ha hvert sitt nivå, som velges under navnet før spillet starter. Nivået kan
også byttes midt i et spill, i panelet «Dere er midt i et spill»: da trekkes neste kort på
det nye nivået. Kortene en
spiller kan vinne, trekkes alltid på spillerens eget nivå: har Mamá B2 og Papá B1, får Mamá
B2-kort og Papá B1-kort. I Caza el error får hver sin setning på eget nivå.
Ordduellen har alltid én felles kategori, hentet fra det laveste av de to nivåene, så begge
kan være med. Der ligger forskjellen i tiden: den på høyest nivå får kortere tid per ord.
Har begge samme nivå, deler de kort i ekstrarundene som før. Uten eget valg følger en
spiller nivået fra Kort-fanen.

Nye brukere får spillet og reisen presentert i én melding rett etter velkomstskjermen
(«Spill dere gjennom Spania»). De som alt har appen, får «Nytt i appen» med de to siste
utgavene slått sammen til én stor oppdatering: Reisen, Traduce, Caza el error, eget nivå,
«¿Sabías que…?» og at dagens kort er tatt ut. Også de som alt har lest om Traduce og
Caza el error, får hele lista. Den må
lukkes med en av knappene, og knappene virker ikke de første to sekundene, så den ikke
forsvinner ulest. Når den er lukket, kommer den aldri igjen. Kommer det noe nytt senere,
økes `NEWS` i `js/spill.js`: da får de som har lest den forrige meldingen, en ny med bare
det som er kommet til.

Spillkortene ligger i `js/data/juego-{b1,b2,c1,c2}.js`, 244 kort per nivå. Traduce har ingen
egne kort, men henter glosene fra samtalekortene i `js/data/{b1,b2,c1,c2}.js`. Nivåene skiller
seg slik: på B1 og B2 er Mímica handlinger, og Explica har ingen forbudte ord. På C1 har
Explica to forbudte ord per kort, og Mímica er faste uttrykk som mimes bokstavelig. På C2
har Explica tre forbudte ord, og Mímica er ordtak og sjeldnere uttrykk. Duellen gir 8, 7,
6 og 5 sekunder per ord fra B1 til C2.

## Oppdateringer

Appen ligger i en hurtigbuffer på telefonen, så den virker uten nett. Hver gang innholdet
endres, må `VERSION` i `sw.js` økes. Da henter telefonen den nye utgaven neste gang appen
åpnes med nett, og siden lastes på nytt av seg selv etter noen sekunder. Det skjer ikke
midt i et spill, en taletid eller mens noen skriver: da venter omlastingen til det er
ledig. Appen ser også etter ny utgave hver gang den kommer fram igjen på skjermen, hver
halvtime mens den ligger framme, og når nettet kommer tilbake, siden en installert app kan
ligge åpen i dagevis. I tillegg ser den etter ny utgave i bakgrunnen når dagens varsel
kommer, slik at oppdateringen alt er hentet neste gang appen åpnes.

## Kjøre lokalt

```bash
python3 -m http.server 4173
```

Åpne <http://localhost:4173>. (En hvilken som helst statisk server fungerer –
appen er ren HTML/CSS/JS uten byggesteg.)

## Varsler

Under **Mer → Påminnelser** velger man klokkeslett og ukedager for «nytt kort»-varsel.

En nettapp kan ikke selv sette en alarm på telefonen. For at varselet skal komme når
appen er lukket, må det sendes utenfra. Derfor finnes det tre veier:

1. **Push-tjenesten** (`push/`) sender et signal til telefonen på valgt minutt, og
   appen viser dagens varsel. Virker på Android, og på iPhone når appen ligger på
   hjemskjermen (iOS 16.4 eller nyere). Krever at tjenesten er publisert, se under.
2. **Uten tjenesten** vises varsler bare mens appen er åpen. Innstillingene sier
   tydelig fra når det er slik.
3. **Kalenderpåminnelse (.ics)** virker på alle telefoner uten noen tjeneste. Knappen
   lager en gjentakende kalenderhendelse med valgt tid og dager.

Varselet er et puff om å trekke et kort, og åpner Kort-fanen. Appen hadde før et eget
«dagens kort» som varselet åpnet. Det er tatt ut, men merket `#daily` fra eldre varsler og
kalenderpåminnelser virker fortsatt, og åpner Kort-fanen.

### Push-tjenesten

Tjenesten er en liten Cloudflare Worker på gratisnivået. Den lagrer én ting per
telefon: push-adressen fra nettleseren, valgt klokkeslett, ukedager og tidssone.
Ingen navn, e-postadresser eller annet. Hvert minutt sjekker den hvem som skal ha
varsel, og sender et tomt signal. Selve varselteksten velges på telefonen.

Publisere første gang (krever en gratis Cloudflare-konto):

```bash
cd push
npx wrangler login
npx wrangler kv namespace create SUBS      # lim id-en inn i wrangler.toml
npx wrangler secret put VAPID_PRIVATE_KEY < .vapid-privat.json
npx wrangler deploy
```

`deploy` skriver ut adressen til tjenesten. Lim den inn som `url` i
`js/push-config.js`, og publiser appen på nytt.

Nøkkelparet lages med `node push/lag-nokler.mjs`. Den private nøkkelen ligger i
`push/.vapid-privat.json`, som er utelatt fra git, og hos Cloudflare som hemmelighet.
Tjenesten testes lokalt med `node push/test.mjs`.

Grenser på gratisnivået: rundt 45 varsler på samme minutt. Det holder for familien
og en liten test, men må ses på igjen ved mange brukere.

## Julekort til utskrift

[julekort/index.html](julekort/index.html) er et A6-julekort (passer i C6-konvolutt) med
forsidedesignet og en QR-kode til appen: Cmd+P, papirstørrelse A6, ingen marger,
«skriv ut bakgrunner» på, tosidig («vend på kortsiden»).

QR-koden peker på https://sobremesas.no. Skulle adressen endres, lag ny kode med:

```bash
osascript -l JavaScript verktoy/lag-qr.js "https://ny-adresse.no" julekort/qr.png
```

… og oppdater adresselinjen i `julekort/index.html` (klassen `.url`).

## Publisere (sobremesas.no + GitHub Pages)

Alt er relative stier, så appen kan legges rett på GitHub Pages.
(HTTPS kreves for service worker og varsler – Pages ordner sertifikatet.)

1. **Push** repoet til GitHub.
2. **GitHub → Settings → Pages**: «Deploy from a branch» → `main` → `/ (root)` → Save.
3. Samme sted, under **Custom domain**: skriv `sobremesas.no` → Save.
   (`CNAME`-filen i repoet holder innstillingen fast.)
4. **Hos Domeneshop** (Mine domener → sobremesas.no → DNS-innstillinger):
   - Slett eventuelle ferdigoppsatte A-/AAAA-pekere (domeneparkering).
   - Legg inn **fire A-poster** med tomt vertsnavn-felt (selve domenet):
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - Valgfritt, men anbefalt – fire **AAAA-poster** samme sted:
     `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - Én **CNAME-post** med vertsnavn `www` som peker på
     `bjarnehusumoverland-lang.github.io`
5. Vent på DNS (minutter til et par timer). Når Pages-siden viser grønn hake
   for domenet, huk av **«Enforce HTTPS»**.

Deretter svarer https://sobremesas.no (og www-varianten) med landingssiden,
og QR-koden på julekortet virker.

## Struktur

```
index.html            – julelandingsside (forsiden)
css/landing.css       – landingssidens design (vinterkveld, snø, lysslynge)
assets/familie.jpg    – forsidebildet
app.html              – appskall
css/style.css         – design (Fraunces + Inter, varm papir-palett)
js/app.js             – logikk for kort, varsler, ics og tilstand
js/spill.js           – spillmodusen (Spill-fanen)
js/viaje.js           – bilturen (Reisen-fanen): bil, kart, stempler og bilder
js/viaje-arte.js      – én tegning per stopp av det stedet er kjent for
js/data/ruta.js       – de 125 stoppene på bilturen
js/data/juego-*.js    – spillkort, 4 × 244
js/varsler.js         – varseltekstene
js/push-config.js     – adresse og offentlig nøkkel for push-tjenesten
js/data/{b1,b2,c1,c2}.js – 4 × 100 kort
js/data/sabias.js     – «¿Sabías que…?», korte fakta om Spania, vist i Favoritter
sw.js                 – offline-cache, mottak av push og visning av varsler
manifest.webmanifest  – PWA-manifest
icons/                – appikoner
push/                 – push-tjenesten (Cloudflare Worker), nøkkelskript og tester
```

Appen har ingen avhengigheter og ingen sporing. Kort, fremdrift og favoritter ligger
bare i `localStorage` på telefonen. Det eneste som lagres utenfor telefonen er
push-adressen og varseltidspunktet, og bare hvis man slår på varsler.
