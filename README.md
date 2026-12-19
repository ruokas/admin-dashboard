# ED Hub 3.0 · Darbo stalas

Privatus nuorodų puslapis. Node.js 24, `npm ci`, `npm start` ir http://127.0.0.1:3030. Paskyrų duomenys vietoje saugomi SQLite, „Sites“ aplinkoje D1. Statinis režimas 3.0 versijai netinka. [Saugykla ir atnaujinimas](docs/sites.md).

## Ankstesnės versijos dokumentacija

Statinis HTML + ES moduliais paremtas prietaisų skydas, skirtas greitam informacijos dalijimui ED skyriuje. Statiniu režimu visas turinys saugomas naršyklėje, todėl sprendimą galima publikuoti per GitHub Pages ar bet kurią kitą statinių failų talpyklą.

## ED Hub 2.0 ir „Sites“

Privatus „Sites“ variantas naudoja platformos tapatybę ir D1. Viršutinėje juostoje matoma saugykla ir įrašymo būsena. Naudokite tik bandomuosius duomenis. [Diegimas ir patikra](docs/sites.md).

## „Tušo“ sąsaja

Projektų portfelyje pasirinkite termino ženklą darbo kortelei arba projekto pavadinimą visiems jo darbams. Rodyklės perkelia 10 dienų, iki 580 px pločio – 5 dienas. Kai visi terminai ateityje arba praeityje, pradinis intervalas priderinamas prie artimiausio termino. Mygtukas „Projektų sąrašas“ grąžina grupuotą rodinį. Oranžinė spalva žymi kliūtis arba perspėjimus.

Maršrutuose pasirinkite „Sąsajos“ sistemoms, susijusiems darbams, dokumentams ir projektams peržiūrėti. „Dienos darbai“ rodo ankstesnę interaktyvią schemą. Visos skiltys pasiekiamos per meniu. Būsenos filtras darbų sąraše nekeičia bendros analitikos. Joje rodoma visos erdvės eiga ir atskirų projektų pažanga.

## Projektai ir vadovo apžvalga

Atverkite „Meniu → Projektų portfelis“ arba „Meniu → Vadovo apžvalga“. Projektui pasirinkite sritį, susietą sistemą ir žinių bazės įrašą. Priskirkite esamą darbą arba sukurkite naują. Kortelėje pakeiskite būseną, atsakomybę, terminą ir prioritetą, tuomet spauskite „Išsaugoti pakeitimus“. Komentarai ir kontrolinio sąrašo pakeitimai įrašomi iškart.

Vadovo suvestinė apima priskirtus darbus. Bendra analitika apima ir darbus be projekto. Pašalinus projektą jo darbai išlieka. Atsakomybė yra tekstinė žyma, kuri nesuteikia prieigos ir nesiunčia pranešimų. Istorija rodoma darbo kortelėje nuo projektų modulio naudojimo pradžios. Ji saugoma kartu su darbu, todėl ištrynus darbą jo istorija taip pat pašalinama.

## Pasirenkamas vietinis serveris

Su Node.js 24 paleiskite `npm start`. Naršyklėje atverkite `http://127.0.0.1:3030` ir susikurkite bandomąją paskyrą. Šis režimas saugo erdves ir jų turinį faile `~/.ed-hub/hub.sqlite`. Sesija trunka iki 8 valandų. Atsijungimas yra darbo erdvių meniu. Nauji duomenys iš kito skirtuko matomi perkrovus. Atvira registracija skirta tik vietiniam bandymui. Nenaudokite šio serverio viešai ar jautriems duomenims. Statinis režimas lieka atskiras. [Perkėlimo į „Sites“ gairės](docs/sites.md).

## Darbų maršrutai

Pagrindinis vaizdas rodo po tris šiandienos ir vėluojančius nebaigtus darbus. Paspauskite „Šiandien“, kad atvertumėte kalendorių. Viršuje esantis meniu atveria ankstesnę apžvalgą, pranešimus, lentą, analitiką ir skydelį. Tiesioginės nuorodos „#routes“ ir „#overview“ atveria atitinkamus vaizdus.

Pasirinkite „Sistemos“ ir pridėkite nuorodą. Kurdami darbą arba paspaudę jo pavadinimą, pasirinkite sistemą. Mygtukas linijos gale atveria nuorodą kitame skirtuke. Apskritimas žymi atlikimą. Pasikartojantis darbas išsaugo ryšį su sistema. Pašalinus nuorodą, darbas išlieka.

## ED Hub skiltys

Apatinė juosta sujungia maršrutus, darbus (#tasks), sistemas (#systems), žinių bazę (#library) ir analitiką (#analytics). Meniu pasieksite skydelį (#board) ir apžvalgą. Darbų sąrašas, lenta (#kanban) ir kalendorius (#calendar) rodo tuos pačius darbus. Analitikoje pasirinkus dieną atveriamas jos kalendorius. Kuriant darbą iš kalendoriaus siūloma pasirinkta data. Šalia eksporto pasirinkę „Greitas įvedimas“ išskleisite trumpą darbo formą.

Sistemų sąraše paspaudę pavadinimą matysite susijusius darbus ir žinių bazės įrašus. Rodyklė atveria pačią sistemą. Žinių bazėje pasirinkite įrašą, kad atvertumėte jo turinį ir redagavimo veiksmus. Skydelyje išlieka individualus kortelių išdėstymas ir nuorodų paieška.

## ED Hub ir darbo erdvės

- **Apžvalga** rodo šiandienos bei vėluojančius darbus ir iki penkių sistemų. Žvaigždute prisegtos nuorodos rodomos pirmiausia. Paiešką atveria `Ctrl+K` arba `/`.
- **Darbai** leidžia keisti pavadinimus, terminus ir atlikimo būseną. Darbo terminas savaime nesukuria priminimo.
- **Sistemos** rodo skydelio HTTP ir HTTPS nuorodas. Naujos nuorodos atsiranda skydelio grupėje „Sistemos“.
- **Skydelis** atveria kortelių redaktorių. Grįžti į apžvalgą galima paspaudus „← ED Hub“.
- Paspauskite **Mano erdvė** šalia logotipo, kad sukurtumėte, pervadintumėte, perjungtumėte ar eksportuotumėte erdvę. Norėdami atkurti kopiją saugiai, sukurkite tuščią erdvę ir joje pasirinkite **Skydelis → Redaguoti → Duomenys → Importuoti**. Importas pakeičia atvertos erdvės turinį.
- Pagrindinė erdvė naudoja ankstesnį raktą `ed_dashboard_lt_v1`. Kitų erdvių raktai turi priesagą `:<id>`. Parametras `?space=<id>` pasirenka erdvę toje pačioje naršyklėje. Vien nuoroda duomenų neperduoda. Erdvės nesuteikia prieigos kontrolės. Priminimams palikite atitinkamą skirtuką atvertą.

## Apžvalga ir pranešimai

- **Apžvalga → Pritaikyti** leidžia paslėpti rodiklius, pasirinkti dienos darbus, sistemas ar žinių bazę ir pakeisti skilčių eilę. Nustatymai išlieka konkrečioje darbo erdvėje. Norėdami grąžinti pradinį vaizdą spauskite **Atkurti → Išsaugoti**.
- Varpelio meniu rodo neatliktus darbus, kurių terminai jau praėjo, yra šiandien arba rytoj. Paspaudus pranešimą atsiveria atitinkama kalendoriaus diena. Pasikeitus terminui ar jo būsenai pranešimas vėl rodomas kaip neskaitytas. Tai programos vidiniai pranešimai.
- „Sites“ ir vietinio serverio režimais atvertas langas kas 10 sekundžių ir grįžus į jį tikrina erdvės versiją. Kol atverta redagavimo forma, atnaujinimas palauks. Nutrūkus ryšiui neuždarykite lango. Programa laiko neišsaugotus pakeitimus atmintyje ir automatiškai kartoja įrašymą atkūrus ryšį.
- Jei kitur jau įrašyta naujesnė versija, jos automatiškai neperrašome. Kai šiame lange pakeistas tik vieno darbo pavadinimas, galima palyginti abu pavadinimus ir pritaikyti savąjį naujesnei kopijai. „Atverti serverio kopiją“ po patvirtinimo atmeta visus šiame lange neišsaugotus pakeitimus. Prieš tai galite atsisiųsti JSON kopiją.
- Jei kitame skirtuke pakeista ta pati erdvė, prieš perkraudami atsisiųskite neišsaugotų pakeitimų kopiją. Jai peržiūrėti naudokite atskirą tuščią erdvę. Jei nepavyksta perskaityti pradinio JSON, išsaugokite pasiūlytą originalo kopiją.

## Duomenų saugyklos sąsaja

`workspace-store.js` darbo erdvės turiniui naudoja `browserStore(localStorage)`. Funkcija `openWorkspace` priima saugyklą su `read(space)` ir `write(space, raw, revision)` metodais. Skaitymas grąžina JSON tekstą `raw` (neradus įrašo – `null`) ir versiją `revision`. Įrašymas patikrina versiją ir grąžina naują. Adapteris gali naudoti asinchroninius metodus. Naršyklės versijų patikra nėra atominė. Serverio adapteris turėtų tikrinti prieigos teises ir versiją vienoje įrašymo operacijoje. Serverio režimais erdvių pavadinimai saugomi duomenų bazėje. Tema lieka naršyklėje.

## Sistemos, žinių bazė ir analitika

- **Sistemos → Importuoti iš skaičiuoklės**. Nukopijuokite du stulpelius be antraščių iš „Excel“ ar „Google Sheets“. Pirmame stulpelyje turi būti pavadinimas, antrame – HTTP arba HTTPS adresas. Peržiūrėkite, kurios eilutės bus praleistos, ir pasirinkite **Importuoti**. Vėlesni skaičiuoklės pakeitimai automatiškai neperkeliami.
- **Žinių bazė → Naujas įrašas**. Išsaugokite instrukciją ir pasirinktinai susiekite ją su sistema. Knygos piktograma prie sistemos atveria jos įrašus. Bendra paieška apima įrašo pavadinimą, tekstą ir susietos sistemos pavadinimą.
- **Analitika** rodo pasirinktos erdvės atliktų darbų dalį tarp visų įrašytų darbų. Septynių dienų diagrama skaičiuoja tik aktyvius darbus pagal jų terminą nuo šiandien. Pasirinkta diena atsiveria kalendoriuje.

## Darbų planavimas

- Skiltyje **Darbai** pasirinkite **Sąrašas**, **Lenta** arba **Kalendorius**. Lentoje kortelę galima vilkti į kitą stulpelį arba pakeisti būseną išskleidžiamajame sąraše. Paspaudę pavadinimą redaguosite darbą.
- Kalendoriuje pasirinkite dieną, kad pamatytumėte jos darbus. Naujo darbo terminas automatiškai atitiks pasirinktą datą. Varnelė reiškia, kad visi tos dienos darbai atlikti.
- Pasikartojantis darbas kitą terminą sukuria užbaigus dabartinį. Terminas skaičiuojamas nuo suplanuotos datos. Pakartotinai užbaigus tą patį darbą kopija nesukuriama. Norėdami sustabdyti kartojimą, redaguokite būsimą darbą ir pasirinkite **Nekartoti**.
- **Eksportuoti .ics** atsisiunčia visus aktyvius šios erdvės darbus kaip visos dienos įvykius. Failą galima importuoti į kalendoriaus programą. Tai vienkartinė kopija, į kurią patenka tik jau sukurti terminai.

## Trumpai
- Kortelės nuorodoms, grafiko įterpiniams, pastaboms ir priminimams su drag-and-drop bei rankenomis dydžiui keisti.
- Klaviatūros trumpiniai (`/`, `Ctrl+K`, `?`) ir pagalbos modalas greitam darbui.
- JSON eksportas/importas atsarginėms kopijoms; pasirenkamas Google Sheets sinchronizavimas.
- Lengvai keičiamas puslapio pavadinimas, emoji ar paveikslėlio ikona, šviesi/tamsi tema ir CSS akcentų spalvos.

## Naudojimas
### Publikavimas per GitHub Pages
1. Fork'inkite arba nukopijuokite šį repo į savo GitHub paskyrą.
2. Įjunkite **Pages** (`Settings → Pages`) ir pasirinkite `main` šaką su `/root` direktorija.
3. Aplikacija bus pasiekiama adresu `https://<user>.github.io/admin-dashboard/` (pakeiskite `<user>` savo vardu).

### Vietinis darbas
1. Įsidiekite priklausomybes: `npm install`.
2. Paleiskite statinį serverį (`npx http-server .`, `python -m http.server` ar pan.) ir atverkite `http://localhost:8080/index.html`.
3. Kodo kokybę tikrinkite:
   - `npm test` – vienetiniams testams (`node:test`).
   - `npm run lint` – ESLint.
   - `npm run format` – Prettier (rašymo režimu).

## Pagrindinės funkcijos
### Kortelės ir grupės
- Redagavimo režimas įjungiamas mygtuku **Redaguoti** (kartotinas paspaudimas).
- Korteles (grupes) galima vilkti, keisti jų plotį/aukštį rankenomis kampuose. Laikant `Shift` pažymėkite kelias korteles ir keiskite jų dydį sinchroniškai.
- Tipai:
  - **Nuorodų grupė** – nuorodų sąrašas su pasirenkamomis piktogramomis, anotacijomis, `Open all` mygtuku.
  - **Chart** – „Publish to web“ Google Sheets diagramų ar kitų `iframe` įterpinių kortelė.
  - **Pastabos** – viena kortelė su tekstu, reguliuojamu šriftu, paraštėmis ir akcento spalva.
  - **Priminimų kortelė** – laikmačiams ir individualiems priminimams (aktyvinama iš „＋ Pridėti“ meniu).
- Kortelių spalvos pasirenkamos grupės formoje (paletė + `input type="color"`).

### Įrašai
- Kiekvienas įrašas turi pavadinimą, URL, pasirenkamą piktogramą, anotaciją ir (jei reikia) priminimo nustatymus.
- Nuorodos atsidaro naujame lange, o `embed`/`chart` tipai atvaizduojami pačiame skydelyje. Neredagavimo režime paspaudus kortelę galima peržiūrėti įterpinio peržiūrą.
- Įrašai grupėje perrikiuojami vilkimu. Galimas pertempimas tarp grupių.
- Kontekstinis meniu (trys taškai) leidžia greitai perkelti įrašą aukštyn/žemyn, redaguoti, peržiūrėti ar pašalinti.

### Priminimai
- Greiti laikmačiai (+5/+10/+15/+30 min.), individualūs laikmačiai ir konkretūs datos/laiko priminimai.
- Priminimų sąrašas rodo likusį laiką, leidžia atidėti (`Snooze`) ar redaguoti įrašą.
- Naršyklės pranešimai prašo `Notification` leidimo. Nesuteikus leidimo naudojamas vidinis „alert“ ir paryškinamas susijęs elementas.
- Priminimus galima priskirti tiek pastabų kortelei, tiek konkretiems įrašams, tiek kurti individualius.

### Paieška ir pagalba
- Paieškos laukas filtruoja įrašus realiu laiku pagal pavadinimą, URL ar anotaciją; tuščias rezultatas rodo aiškų pranešimą.
- `Ctrl+K` atveria pridėjimo meniu, `/` fokusuoja paiešką, `?` – pagalbos modalą su instrukcijomis.

### Puslapio pavadinimas ir ikona
- Antraštės lauką galima redaguoti tiesiogiai. Tuščias pavadinimas neredagavimo režime rodo pilką placeholderį.
- Ikonos laukas priima emoji arba iki 200 KB dydžio paveikslėlį (`png`, `jpeg`, `gif`, `webp`, `svg`). Įkėlus paveikslėlį emoji reikšmė išvaloma.

### Tema ir spalvos
- Mygtukas **Tema** perjungia šviesią/tamsią temą (`localStorage` raktas `ed_dash_theme`).
- Akcentų spalvos paremtos CSS klasėmis `.color-emerald`, `.color-sky`, `.color-rose`, `.color-amber`, `.color-violet`. Numatytai naudojama `emerald`; klasę galite pakeisti rankiniu būdu (`document.documentElement.classList.add('color-sky')`).
- Visi spalvų tokenai ir semantiniai kintamieji aprašyti `styles/base.css`.

## Duomenų saugojimas ir atsarginės kopijos
- Būsena saugoma `localStorage` po raktu `ed_dashboard_lt_v1` (grupės, įrašai, priminimai, pavadinimas, ikonos, temos nustatymai).
- **Duomenų meniu**: mygtukas „Duomenys“ redagavimo režime išskleidžia importo ir eksporto parinktis.
- **Eksportas**: parinktis „Eksportuoti“ išsaugo JSON failą (`<pavadinimas>-<timestamp>.json`).
- **Importas**: parinktis „Importuoti“ leidžia pasirinkti anksčiau eksportuotą JSON; importuojant atnaujinamas pavadinimas, ikona, kortelės, priminimai.
- **Google Sheets** (pasirenkama):
  1. `storage.js` faile atnaujinkite `SCRIPT_URL` į savo Apps Script „web app“ adresą.
  2. `app.js` faile atkomentuokite `const sheets = sheetsSync(...)` ir prijunkite `sheets.export()`/`sheets.import()` prie reikiamų mygtukų.
  3. Apps Script turėtų palaikyti `action: "export" | "import"` ir grąžinti JSON struktūrą, atitinkančią `storage.js` tipą.

## Privatumas ir leidimai
- Primenimų pranešimai gali būti matomi užrakintame įrenginyje – prieš įjungdami įsitikinkite, kad tai leidžia skyriuje galiojančios taisyklės.
- Statiniu režimu visa informacija išlieka vartotojo naršyklėje; jokių duomenų automatiškai nesiunčiama į serverius.
- „Clear data“ atlikite iš naršyklės „Application → Local Storage“ ar paspaudę `localStorage.removeItem('ed_dashboard_lt_v1')` konsolėje.

## Klaviatūros trumpiniai
- `/` – fokusuoja paiešką.
- `Ctrl+K` (`⌘K`) – atveria pridėjimo meniu.
- `?` arba `Shift+/` – pagalbos langas.
- `Esc` – uždaro atidarytą meniu ar dialogą.

## Projekto struktūra
- `index.html` – pagrindinis puslapis ir UI skeletas.
- `app.js` – būsenos valdymas, įvykių logika, renderio koordinavimas.
- `render.js` – DOM renderis, drag/resize logika, priminimų kortelės UI.
- `forms.js` – dialogai (grupės, įrašai, grafikai, pastabos, priminimai, temos).
- `storage.js` – `localStorage` skaitymas/rašymas, migracijos, „seed“ duomenys, Sheets integracijos adapteris.
- `reminders.js`, `reminder-input.js`, `reminder-form-state.js` – priminimų planavimas, validacija ir formos būsena.
- `styles/` – baziniai stiliai, komponentų CSS ir temų kintamieji.
- `tests/` – `node:test` rinkiniai (`exportJson`, priminimų forma, priminimų įvestis, dydžių žemėlapis, pastabų migracija).

## Testavimas ir kokybės kontrolė
1. `npm test` – turi praeiti visi testai.
2. `npm run lint` – užtikrina, kad nėra lint klaidų.
3. `npm run format` – suvienodina kodo stilių.

## Smoke test (UI)
1. Paleiskite aplikaciją, įjunkite **Redaguoti**.
2. Sukurkite grupę, pridėkite kelias nuorodas (įskaitant `sheet`/`embed` tipą) ir patikrinkite, ar `Open all` atidaro nuorodas.
3. Sukurkite pastabų kortelę, pakeiskite šriftą, paraštes, spalvą, patikrinkite drag-and-drop tarp grupių.
4. Laikykite `Shift`, pasirinkite kelias korteles ir pakeiskite jų dydį – visos turi išlaikyti tą patį naują dydį.
5. Pridėkite priminimų kortelę, paleiskite greitą laikmatį ir individualų priminimą, patvirtinkite pranešimus bei „Snooze“ funkciją.
6. Priskirkite priminimą konkrečiam įrašui ir patikrinkite, ar kortelė gauna žymeklį ⏰.
7. Perjunkite šviesią/tamsią temą, įkelkite antraštės paveikslėlį ir išvalykite ikoną.
8. Naudodami paiešką suraskite įrašą, išvalykite lauką per „Išvalyti“ mygtuką.
9. Atlikite JSON eksportą, išvalykite `localStorage`, importuokite failą ir patikrinkite, ar visos kortelės bei priminimai atsistatė.

## Našumo profilis (Chrome Performance)
1. Atidarykite aplikaciją Chrome naršyklėje ir įjunkite **DevTools** (`Ctrl+Shift+I`).
2. Skiltyje **Performance** spauskite **Record** ir atlikite tipinius veiksmus (paiešką, vilkimą, priminimo kūrimą) 5–10 s.
3. Sustabdykite įrašymą ir išanalizuokite kadrų laiką, skriptų vykdymą bei atmintį.
4. Palyginimui išsisaugokite profilį prieš ir po kodo pakeitimų.

## Supabase integracija
- [docs/supabase-integration-plan.md](docs/supabase-integration-plan.md) – nuoseklus 8 žingsnių planas, kaip pridėti Supabase autentifikaciją ir nustatymų sinchronizaciją (lentelės SQL, failų pakeitimai, smoke testai).
- Rekomenduojama kiekvieną etapą diegti atskirai ir po sėkmės žymėti releasus (`v0.2.0-alpha1`, `v0.2.0-alpha2`, …), kad būtų paprasta grįžti į stabilų lokalų režimą, jei nuotolinis saugojimas sukeltų trikdžių.

## Licencija
Projektas platinamas pagal [MIT licenciją](LICENSE).
