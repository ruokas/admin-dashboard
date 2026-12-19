# ED Hub 3.0

Darbo stalas naudoja paskyros erdvių sąrašą ir /api/desks/{id}. Migracija 0002 prideda desks lentelę. GET iki pirmojo išsaugojimo pateikia ankstesnės erdvės grupes ir tinkamas HTTP bei HTTPS nuorodas. PUT su versijos numeriu sukuria nepriklausomą kopiją arba sąlygiškai ją atnaujina.

Matomas langas tikrina pakeitimus kas 10 sekundžių, grįžus į langą ir užvėrus formą. Tos pačios naršyklės skirtukai apie įrašymą praneša per BroadcastChannel. Pranešime siunčiamas tik erdvės kelias. Atidaryta forma ir neišsaugoti pakeitimai apsaugoti nuo automatinio atnaujinimo.

Gavus 409, vienos esamos nuorodos pakeitimai lyginami su pradine ir serverio versijomis. Skirtingų laukų pakeitimai sujungiami. Jei skiriasi to paties lauko reikšmės, naudotojas pasirenka, kurias palikti. Grupės struktūros ar kelių nuorodų konfliktų atveju serverio versiją galima įkelti patvirtinus vietinių pakeitimų atmetimą.

Po ryšio klaidos išsaugojimas kartojamas atkūrus ryšį ir didėjančiais intervalais nuo 4 iki 30 sekundžių. Iki patvirtinimo pakeitimai laikomi tik atidaryto skirtuko atmintyje. Neužverkite jo ir neperkraukite puslapio, kol rodoma „Neišsaugota“.

Senos lentelės ir ankstesni vietiniai naršyklės įrašai neperrašomi. Jei reikėtų grįžti, naudokite ankstesnį su 0001 suderinamą Worker iš šakos būsenos 385ed7f. Palikite desks lentelę. Ankstesnė programa joje padarytų pakeitimų nerodys. Failai lieka pirminėse sistemose. Nuorodos nesuteikia papildomų prieigos teisių. Nenaudokite pacientų duomenų ar prieigos raktų.

# ED Hub 2.0 „Sites“ aplinkoje

Privati bandomoji versija skirta tik demonstraciniams duomenims. Prieigos prie svetainės suteikimas nesukuria bendros erdvės. Kiekvienas naudotojas mato tik savo įrašus. Organizacijų ir komandų teisių modelio nėra.

## Veikimas

- Statinis „index.html“ naudoja naršyklės saugyklą. „npm start“ naudoja vietines paskyras ir SQLite. Šių režimų duomenys automatiškai neperkeliami.
- „npm run build:sites“ iš esamų ES modulių ir stilių sukuria vieną Worker modulį „dist/server/index.js“. Vietinis registracijos serveris neįtraukiamas. „account.js“ prieš įkeldamas „app.js“ sukonfigūruoja paskyrą. Nutrūkus ryšiui siūloma bandyti dar kartą arba atsisiųsti neišsaugotą kopiją.
- „server/sites.js“ skirtas tik „Sites“ tarpinei prieigai, kuri nustato oai-authenticated-user-id. Nepublikuoti tiesiogiai kaip atskiro Worker. X-ED-User saugo nuo pasikeitusios paskyros kitame skirtuke ir nesuteikia teisių.
- „server/spaces.js“ aptarnauja SQLite ir D1. API perduoda visą erdvės JSON dokumentą, versija bendra visai erdvei. D1 variante riba 1 900 000 UTF-8 baitų. Sąlyginis UPDATE tikrina savininką, erdvę ir versiją. Pasenęs įrašas atmetamas (409). Pervadinimas nekeičia turinio versijos. Visų dokumento versijų archyvo nėra.
- „.openai/hosting.json“ nurodo D1 jungtį DB. „Sites“ diegimo paketas turi apimti „drizzle/“ migracijas ir žurnalą. 0000 yra pirmoji D1 schema. Toliau pridėkite naujas numeruotas migracijas, nekeiskite pritaikytų failų. Vietinis SQLite failas nekeičiamas.

## Patikra

Su Node.js 24 paleiskite „npm ci“, „npm test“, „npm run lint“ ir „npm run build:sites“. „tests/sites.test.js“ tikrina Worker su SQLite pagrindu imituota D1 sąsaja. „npm start“ paleidžia vietinį SQLite variantą 3030 prievade.

Prieš plečiant prieigą patikrinkite dvi platformos paskyras ir dvi naršykles su sintetiniais duomenimis. Patikrinkite atsijungimą, pervadinimą, išsaugojimą perkrovus, konfliktą dviejuose skirtukuose ir JSON eksporto bei importo ciklą. Importuokite tik į naują tuščią erdvę, palyginkite darbų, sistemų, kortelių ir žinių įrašų skaičius. Palikite originalias kopijas. Realiems duomenims reikia atskiro organizacijos leidimo.

## Maršrutai

Maršrutai naudoja bendrą erdvės API ir versijų kontrolę. Neprivalomas „tasks[].systemId“ nurodo „groups[].items[].id“ toje pačioje erdvėje. Ankstesnių kopijų formatas palaikomas.

## 0001_projects

Prieš paleidžiant naują Worker pritaikoma papildoma schema. Senos erdvės lieka „spaces.raw“ iki pirmojo išsaugojimo su projektais. Tada viena D1 batch operacija arba vietinė SQLite transakcija išsaugo pradinį JSON ir versiją „project_backup“, įrašo „projects“ bei „tasks“ ir nustato „spaces.separated“. Kiekvieną operaciją riboja savininkas, erdvė ir versija. Projektų ir darbų įrašai yra šių dviejų sąrašų šaltinis, likę nustatymai, sistemos ir straipsniai lieka „spaces.raw“. Sąrašai perrašomi kartu viena transakcija. Skaitymas, sinchronizavimas ir JSON eksportas pateikia sujungtą dokumentą.

Grįžus prie senesnio Worker, šis nematytų atskirtų įrašų. Naudokite su 0001 suderinamą kodą. Atkūrimą pirmiausia bandykite naujoje erdvėje su eksportuota kopija. „project_backup“ yra tik pradinė kopija prieš atskyrimą. Jos atkūrimą izoliuotoje bazėje tikrina tests/projects.test.js. DEMO pavyzdžiai įrašomi tik pasirinkus atitinkamą mygtuką tuščioje projektų skiltyje erdvėje su DEMO priešdėliu. Įrašai nėra išorinių sistemų duomenys.
