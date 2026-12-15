# ED Hub perkėlimas į „Codex Sites“

Šiame pakete nėra paskelbtos svetainės, prisijungimo duomenų ar naudotojų duomenų. Prieš diegiant reikia patikrinti konkrečioje darbo srityje prieinamas „Sites“ funkcijas.

## Ką tęsti „Sites“ aplinkoje

1. Atverti projektą iš šio paketo. Pagrindinis statinės versijos failas yra `index.html`. JS moduliai ir stiliai naudojami be kompiliavimo. Patikrinti, kad platforma palaiko santykinius ES modulių kelius ir URL parametrą `space`.
2. Nustatyti, kokią autentifikaciją ir duomenų saugyklą teikia platforma. Jei jos prieinamos, naudoti platformos tapatybę ir serverio patikrintas naudotojo teises. Vietinio `server/server.js` nereikėtų viešinti. Jo SQLite schema ir automatinis testas rodo, kokį veikimą reikia išsaugoti.
3. Prieš įkeliant `app.js` iškviesti `configureAccount(backend)` iš `connection.js`. Vietinis pavyzdys yra `account.js`. Platformos adapteris turi grąžinti `login`, erdvių žemėlapį `names` su pagrindine erdve `main`, funkcijas `name(id, name)`, `logout()`, `read(id)` ir `write(id, raw, revision)`. Atnaujinti versijai skirtus tekstus `hub.js` ir `workspaces.js`. Tai projekto vidinė sąsaja. „Sites“ API pavadinimus reikia patikrinti pačioje platformoje.
4. Kiekvieną įrašą susieti su autentifikuotu savininku ir erdve. Skaitymas grąžina `{raw, revision}`, kur `raw` yra JSON tekstas arba `null` naujai erdvei. Įrašymas turi atominiu būdu palyginti versiją ir grąžinti naują. Nesutapus versijoms perduoti `Error('conflict')`. Nenukreipti naudotojo į tuščią vietinę saugyklą, jei nutrūko ryšys.
5. Patikrinti su dviem bandomosiomis paskyromis ir dviem naršyklėmis. Vienos paskyros darbai turi išlikti, kitos paskyros turi būti nematomi. Patikrinti pervadinimą, atsijungimą, pasenusių pakeitimų atmetimą, JSON eksporto ir importo ciklą.
6. Patvirtinus prieigos ribas, iš senos naršyklės eksportuoti erdves atskirai. Kiekvieną kopiją importuoti į naują tuščią erdvę ir palyginti darbų, sistemų, kortelių ir žinių įrašų skaičius. Palikti originalias kopijas. Iki organizacijos leidimo naudoti tik demonstracinius duomenis.

## Vietinis patikrinimas

Su Node.js 24 paleisti `npm ci`, `npm test` ir `npm run lint`. Komanda `npm start` įjungia tik vietinį SQLite bandymų serverį 3030 prievade. Statinėje versijoje veikia naršyklės saugykla.
