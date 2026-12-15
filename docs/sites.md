# ED Hub 2.0 „Sites“ aplinkoje

Privati bandomoji versija skirta tik demonstraciniams duomenims. Prieigos prie svetainės suteikimas nesukuria bendros erdvės. Kiekvienas naudotojas mato tik savo įrašus. Organizacijų ir komandų teisių modelio nėra.

## Veikimas

- Statinis „index.html“ naudoja naršyklės saugyklą. „npm start“ naudoja vietines paskyras ir SQLite. Šių režimų duomenys automatiškai neperkeliami.
- „npm run build:sites“ iš esamų ES modulių ir stilių sukuria vieną Worker modulį „dist/server/index.js“. Vietinis registracijos serveris neįtraukiamas. „account.js“ prieš įkeldamas „app.js“ sukonfigūruoja paskyrą. Nutrūkus ryšiui siūloma bandyti dar kartą arba atsisiųsti neišsaugotą kopiją.
- „server/sites.js“ skirtas tik „Sites“ tarpinei prieigai, kuri nustato oai-authenticated-user-id. Nepublikuoti tiesiogiai kaip atskiro Worker. X-ED-User saugo nuo pasikeitusios paskyros kitame skirtuke ir nesuteikia teisių.
- „server/spaces.js“ aptarnauja SQLite ir D1. Turinys yra vienas JSON dokumentas erdvei. D1 variante riba 1 900 000 UTF-8 baitų. Sąlyginis UPDATE tikrina savininką, erdvę ir versiją. Pasenęs įrašas atmetamas (409). Pervadinimas nekeičia turinio versijos. Ankstesnės turinio versijos nekaupiamos.
- „.openai/hosting.json“ nurodo D1 jungtį DB. „Sites“ diegimo paketas turi apimti „drizzle/“ migracijas ir žurnalą. 0000 yra pirmoji D1 schema. Toliau pridėkite naujas numeruotas migracijas, nekeiskite pritaikytų failų. Vietinis SQLite failas nekeičiamas.

## Patikra

Su Node.js 24 paleiskite „npm ci“, „npm test“, „npm run lint“ ir „npm run build:sites“. „tests/sites.test.js“ tikrina Worker su SQLite pagrindu imituota D1 sąsaja. „npm start“ paleidžia vietinį SQLite variantą 3030 prievade.

Prieš plečiant prieigą patikrinkite dvi platformos paskyras ir dvi naršykles su sintetiniais duomenimis. Patikrinkite atsijungimą, pervadinimą, išsaugojimą perkrovus, konfliktą dviejuose skirtukuose ir JSON eksporto bei importo ciklą. Importuokite tik į naują tuščią erdvę, palyginkite darbų, sistemų, kortelių ir žinių įrašų skaičius. Palikite originalias kopijas. Realiems duomenims reikia atskiro organizacijos leidimo.

## Maršrutai

Maršrutai naudoja tos pačios erdvės „spaces.raw“ dokumentą ir versijų kontrolę. Neprivalomas „tasks[].systemId“ nurodo „groups[].items[].id“ toje pačioje erdvėje. Ankstesnėms kopijoms ir D1 schemai migracijos nereikia. Prototipo demonstraciniai įrašai į diegiamą paketą neįtraukiami.
