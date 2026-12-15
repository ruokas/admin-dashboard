import { initialize, states } from './project-model.js';
const roles = [
  'Koordinatorius',
  'IT komanda',
  'Skyriaus vadovas',
  'Mokymų komanda',
];
const rows = [
  [
    0,
    'Pamainų planavimas',
    'Shift Visualizer · OPTAS',
    'Patikrinti, kaip savaitgalio pamainų planas atitinka numatomą srautą.',
    'Savaitgalio scenarijai',
    'Patikrinti valandų sumą|Palyginti du grafiko variantus|Paruošti plano peržiūrą',
    '421',
  ],
  [
    0,
    'Skyriaus darbų aptarimas',
    'KANBAN lenta',
    'Sutarti, kuriuos darbus komanda užbaigs iki kito susitikimo.',
    'Aptarimo darbotvarkė',
    'Surinkti klausimus|Atrinkti savaitės prioritetus|Paskelbti susitarimus',
    '441',
  ],
  [
    1,
    'Naujasis Priėmimo skyrius',
    'Architektas',
    'Prieš tvirtinant planą palyginti du pacientų judėjimo variantus ir užfiksuoti pasirinktą maršrutą.',
    'A ir B variantų palyginimas',
    'Sužymėti įėjimus|Patikrinti atstumus|Pasirinkti registracijos vietą|Atnaujinti patalpų planą|Pristatyti planą komandai',
    '44321',
  ],
  [
    1,
    'IT sistemos ir skaitmenizavimas',
    'ED Hub · GitHub',
    'Sujungti skyriaus kuriamų priemonių būsenas vienoje apžvalgoje.',
    'Sistemų registras',
    'Atrinkti sistemas|Sutarti dėl versijų šaltinio|Parengti atnaujinimų sąrašą|Išbandyti paiešką',
    '4321',
  ],
  [
    2,
    'Insulto simuliacijos',
    'Mokymai',
    'Suplanuoti komandos simuliaciją ir surinkti dalyvių grįžtamąjį ryšį.',
    'Simuliacijos eiga',
    'Parengti scenarijų|Suderinti mokymų laiką|Surinkti atsiliepimus',
    '421',
  ],
  [
    2,
    'MASCAS pasirengimas',
    'Protokolai',
    'Surengti stalo pratybas ir užregistruoti aptarimo išvadas.',
    'Pratybų planas',
    'Parinkti pratybų formatą|Patvirtinti pratybų datą|Paruošti dalyvių atmintinę|Aptarti išvadas',
    '4310',
  ],
];
const reasons = {
  22: [
    'Kur įrengti registraciją?',
    'A variante trumpesnis kelias nuo įėjimo. B variante lieka daugiau vietos laukimui. Reikia pasirinkti vieną variantą prieš atnaujinant planą.',
    [
      'Palyginti kelią nuo abiejų įėjimų',
      'Įvertinti laukimo zoną',
      'Užrašyti pasirinktą variantą',
    ],
  ],
  31: [
    'Kur tikrinsime sistemos versiją?',
    'Repozitorijos versija gali skirtis nuo įdiegtos. Sutarkite, kurį šaltinį rodys skyriaus apžvalga.',
    [
      'Palyginti leidimų žymas',
      'Patikrinti diegimo žurnalą',
      'Užrašyti šaltinį',
    ],
  ],
  51: [
    'Kurią dieną vyks pratybos?',
    'Galimos dvi datos. Prieš siunčiant kvietimą reikia suderinti salės ir instruktorių laiką.',
    [
      'Patikrinti salės užimtumą',
      'Suderinti su instruktoriais',
      'Užrašyti datą',
    ],
  ],
};
const seed = () =>
  rows.flatMap(([g, , , goal, , names, seq], i) =>
    names.split('|').map((name, j) => {
      const id = i * 10 + j,
        s = +seq[j],
        r = reasons[id];
      return {
        id,
        i,
        name,
        s,
        role: s === 3 ? 2 : g === 2 ? 3 : i === 3 ? 1 : 0,
        priority: s === 3 ? 'Aukštas' : 'Įprastas',
        due: '2026-12-' + (16 + i + j),
        checks: r?.[2] || [
          'Peržiūrėti medžiagą',
          'Suderinti rezultatą su komanda',
        ],
        checked: s === 4 ? [0, 1] : r ? [0] : [],
        description: r?.[1] || goal,
      };
    }),
  );

export function addExamples(data, links, uid) {
  if (data.projects?.length || data.projectExamples) return false;
  initialize(data, uid);
  const systems = [
    'Grafikai',
    'Suvestinės',
    'Architektas',
    'GitHub',
    'Mokymai',
    'Mokymai',
  ];
  data.projects = rows.map(([group, title, source, goal, document], i) => {
    const systemId = links.find((l) => l.item.title === systems[i])?.item.id;
    let articleId =
      systemId &&
      (data.articles || []).find((a) => a.systemId === systemId)?.id;
    if (!articleId) {
      articleId = uid();
      (data.articles ??= []).push({
        id: articleId,
        title: document,
        text:
          goal +
          '\n' +
          rows[i][5]
            .split('|')
            .map((name, index) => index + 1 + '. ' + name)
            .join('\n'),
      });
    }
    return {
      id: uid(),
      title,
      group,
      source,
      goal,
      document,
      systemId,
      articleId,
    };
  });
  for (const sample of seed()) {
    const p = data.projects[sample.i],
      stage = Object.keys(states)[sample.s];
    data.tasks.push({
      id: uid(),
      projectId: p.id,
      title: sample.name,
      due: sample.due,
      period: 'none',
      stage,
      done: stage === 'done',
      role: roles[sample.role],
      priority: sample.priority,
      systemId: p.systemId,
      description: sample.description,
      question: reasons[sample.id]?.[0],
      checks: sample.checks.map((text, i) => ({
        text,
        done: sample.checked.includes(i),
      })),
    });
  }
  data.projectExamples = true;
  return true;
}
