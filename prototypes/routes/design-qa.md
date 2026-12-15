# ED Hub · Darbų maršrutų prototipo patikra

Paleidimas iš repozitorijos šaknies su Node.js 24 – `node prototypes/routes/preview.js`. Adresas http://127.0.0.1:4317/. Naudoti tik bandomuosius duomenis. Pirmą kartą sukuriami trys pavyzdžiai atskiroje šio adreso naršyklės saugykloje. Meniu „Dabartinė apžvalga“ atveria ankstesnį rodinį su tais pačiais duomenimis. Šoninio meniu „Maršrutai“ grąžina į prototipą.

## Palyginimas su antruoju maketu

Atspirties taškas – 1487 × 1058 px maketas „Darbų maršrutai“. Patikrinta vietinėje Chrome naršyklėje su Playwright, naudojant sintetinius darbus.

- Pirmoje versijoje vidurinė linija jungėsi su papildomu posūkiu, o telefono vaizde virš datos likdavo trumpa linija (P2). Pradinis taškas dabar lygiuojamas pagal vidurinę stotelę. Pašalintas paveldėtas mygtukų judėjimas. Pakartotinėse 1487 × 1058 ir 390 × 844 ekrano kopijose linijos jungiasi su stotelėmis ir sistemų mygtukais.
- Puslapiavimo valdikliai likdavo matomi, kai pakako vieno puslapio (P2). Pataisytas paslėptų elementų stilius. Patikrinta su 0, 3 ir 20 darbų. Seną apžvalgą blokavęs modulio kelio filtras (P1) pataisytas ir patikrintas perėjimas į abi puses.
- Tipografija ir tarpai artimi maketui. Sisteminio šrifto antraštė kiek siauresnė (P3). Palikta tamsiai mėlyna drobė ir trys linijų spalvos, vėlavimas įvardijamas ir tekstu. Ženklas bei piktogramos iš ED Hub, grafas braižomas pagal valdiklių koordinates. Vietoj besikartojančios saugojimo būsenos apačioje pateikta nuoroda „Sistemos“. Meniu atveriamas trimis taškais.
- Telefone linija vertikali. Patikrinti 375, 390, 768, 1366 ir 1487 px pločiai. Bandant 375 px pločiu ilgi darbų pavadinimai tilpo, pasiektas paskutinis puslapis.
- Išbandytas demonstracinis OPTAS atvėrimas, atlikimas ir atšaukimas, naujas darbas be ryšio, susiejimas su ESIS, perkrovimas, Ctrl K, tuščia paieška, temos keitimas ir erdvės meniu. Tikras prisijungimas prie išorinių sistemų ir D1 neįtraukti. Naudotojų darbo greitis nematuotas.

## Patikros sąrašas

- [x] Peržiūrėti darbalaukio ir telefono ekranus po pataisų.
- [x] Patikrinti pagrindinius veiksmus ir grįžimą į apžvalgą.
- [x] Patikrinti ilgą sąrašą ir tuščią būseną.

final result: passed
