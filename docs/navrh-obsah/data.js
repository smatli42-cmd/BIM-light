/* Vymyšlený dlouhý projekt: 4 podlaží, 6 řezů, 8 pohledů, 14 kusů nábytku, 6 výkresů obkladu, 4× 3D, 40 uložených pohledů. */
const PODLAZI = [['1pp', '1.PP', '−3,000'], ['1np', '1.NP', '±0'], ['2np', '2.NP', '+3,000'], ['3np', '3.NP', '+6,000']];
const MISTNOSTI = [
  ['001', '0.01 Sklep', '1pp'], ['002', '0.02 Prádelna', '1pp'],
  ['101', '1.01 Zádveří', '1np'], ['102', '1.02 Kuchyně s jídelnou', '1np'], ['103', '1.03 Obývací pokoj', '1np'], ['104', '1.04 Koupelna u vstupu', '1np'],
  ['201', '2.01 Ložnice', '2np'], ['202', '2.02 Dětský pokoj', '2np'], ['203', '2.03 Koupelna', '2np'], ['204', '2.04 Šatna', '2np'],
  ['301', '3.01 Pracovna', '3np'], ['302', '3.02 Koupelna pro hosty', '3np'],
].map(([id, n, p]) => ({ id, n, p }));
/* Skupiny záložky Projekt v pořadí dnešního programu. */
const SKUPINY = [
  { id: 'podlazi', n: 'Podlaží', i: 'storeys' }, { id: 'rezy', n: 'Řezy', i: 'section' }, { id: 'pohledy', n: 'Pohledy', i: 'elevation' },
  { id: 'kusy', n: 'Výkresy kusů', i: 'cabinet' }, { id: 'obklady', n: 'Výkresy obkladu', i: 'tile-joints' }, { id: '3d', n: '3D', i: 'cube' },
  { id: 'vykazy', n: 'Výkazy', i: 'table' }, { id: 'skupiny', n: 'Skupiny prvků', i: 'copy' },
];
const KUSY0 = [
  ['N01', 'Kuchyňská linka', '102'], ['N02', 'Ostrůvek s výklopným stolem', '102'], ['N03', 'Jídelní lavice', '102'],
  ['N04', 'Botník se sedákem', '101'], ['N05', 'Vestavěná šatní skříň', '101'], ['N06', 'Knihovna s krbem', '103'], ['N07', 'Televizní stěna', '103'],
  ['N08', 'Skříňka pod umyvadlo', '104'], ['N09', 'Skříň nad pračkou', '002'], ['N10', 'Postel s čalouněným čelem', '201'],
  ['N11', 'Vestavěná skříň pod šikminou', '204'], ['N12', 'Psací stůl s policemi', '202'], ['N13', 'Skříňka pod dvě umyvadla', '203'], ['N14', 'Pracovní stůl s kontejnerem', '301'],
];
const POHLEDY_KUSU = [['pudorys', 'půdorys', 'kt'], ['celo', 'čelo', 'kc'], ['bok', 'bok zleva', 'kb'], ['rez', 'řez A', 'kr'], ['3d', '3D', 'k3']];
const KOPIE = [['N01', 'pudorys2', 'půdorys (2)', 'kt'], ['N01', 'bok2', 'bok zleva (2)', 'kb'], ['N06', 'celo2', 'čelo (2)', 'kc'], ['N11', 'rez2', 'řez A – detail napojení na šikminu a parapet okna (2)', 'kr']];

let KUSY, P, V, LISTY, SLOZKY;
const slozVykr = [['C', 'Situační výkresy'], ['D.1.1', 'Architektonicko-stavební řešení'], ['D.1.4', 'Elektro'], ['INT', 'Interiér, nábytek a obklady']];
function novaData() {
  KUSY = KUSY0.map(([id, n, m]) => ({ id, n, m, p: MISTNOSTI.find((r) => r.id === m).p }));
  const kus = (id) => KUSY.find((k) => k.id === id);
  P = [
    ...PODLAZI.map(([id, n, v]) => ({ id: 'p-' + id, g: 'podlazi', n, k: 'plan', p: id, vyska: v })),
    ...[['a', 'Řez A – schodištěm'], ['b', 'Řez B – obývacím pokojem a krbem'], ['c', 'Řez C – přístavbou a terasou'], ['d', 'Řez D – koupelnami nad sebou'], ['e', 'Řez E – detail napojení střechy'], ['a2', 'Řez A – schodištěm (2)']]
      .map(([id, n]) => ({ id: 'r-' + id, g: 'rezy', n, k: 'rez' })),
    ...[['j', 'Jižní', '1'], ['v', 'Východní', '2'], ['s', 'Severní', '3'], ['z', 'Západní', '4'], ['d', 'Do dvora', '5'], ['t', 'Přístavba od terasy', '6'], ['j2', 'Jižní – bez zeleně', ''], ['s2', 'Severní – původní stav', '']]
      .map(([id, n, zn]) => ({ id: 'f-' + id, g: 'pohledy', n, k: 'pohled', zn })),
    ...KUSY.flatMap((k) => [...POHLEDY_KUSU, ...KOPIE.filter((x) => x[0] === k.id).map((x) => x.slice(1))].map(([id, n, druh]) => ({ id: `${k.id}-${id}`, g: 'kusy', n, k: druh, kus: k.id, m: k.m, p: k.p }))),
    ...['002', '102', '104', '203', '302'].map((m) => ({ id: 'o-' + m, g: 'obklady', n: MISTNOSTI.find((r) => r.id === m).n.slice(5), k: 'obk', m, p: MISTNOSTI.find((r) => r.id === m).p })),
    { id: 'o-101', g: 'obklady', n: 'Zádveří', k: 'obk', m: '101', p: '1np' },
    ...[['1', 'Od ulice'], ['2', 'Ze zahrady'], ['3', 'Řez domem ve 3D'], ['4', 'Interiér 1.NP bez stropu']].map(([id, n]) => ({ id: '3-' + id, g: '3d', n, k: 'd3' })),
    ...['Místnosti', 'Okna', 'Dveře', 'Nábytek'].map((n, i) => ({ id: 'v-' + i, g: 'vykazy', n, k: 'vyk' })),
    ...['Sestava jídelního stolu', 'Zásuvky u postele'].map((n, i) => ({ id: 's-' + i, g: 'skupiny', n, k: 'sk' })),
  ];
  P.sort((a, b) => (a.g === b.g && a.g === 'obklady' ? a.m.localeCompare(b.m) : 0));
  const L = [['C', 'Situace širších vztahů'], ['C', 'Koordinační situace'],
    ['D.1.1', 'Půdorys 1.PP'], ['D.1.1', 'Půdorys 1.NP'], ['D.1.1', 'Půdorys 2.NP'], ['D.1.1', 'Půdorys 3.NP'], ['D.1.1', 'Půdorys střechy'], ['D.1.1', 'Řezy A a B'], ['D.1.1', 'Pohledy jižní a severní'], ['D.1.1', 'Bourací práce 1.NP'],
    ['D.1.4', 'Elektro 1.PP a 1.NP'], ['D.1.4', 'Elektro 2.NP'],
    ['INT', 'N01 Kuchyňská linka'], ['INT', 'N06 Knihovna s krbem'], ['INT', 'Obklad kuchyně']];
  LISTY = L.map(([f, n], i) => ({ id: 'l' + i, f, n }));
  SLOZKY = ['Situace', 'Půdorysy pro stavbu', 'Bourací práce', 'Řezy', 'Pohledy', 'Elektro', 'Nábytek', 'Obklady', 'Pro investora'];
  const n = (f, s, m, k, rows) => rows.map(([jm, l, o = {}]) => ({ f, s, m, k, n: jm, l: l === null ? null : 'l' + l, ...o }));
  V = [
    ...n('Situace', 'Projekt', 500, 'sit', [['Situace širších vztahů s ochrannými pásmy a příjezdem', 0], ['Koordinační situace – sítě, přípojky, zpevněné plochy a zeleň', 1, { m: 200 }]]),
    ...n('Půdorysy pro stavbu', 'Projekt', 50, 'plan', [
      ['Půdorys 1.PP – kóty, skladby a výpis místností pro provedení', 2, { p: '1pp' }], ['Půdorys 1.NP – kóty, skladby a výpis místností pro provedení', 3, { p: '1np' }],
      ['Půdorys 2.NP – kóty, skladby a výpis místností pro provedení', 4, { p: '2np' }], ['Půdorys 3.NP – kóty, skladby a výpis místností pro provedení', 5, { p: '3np' }],
      ['Půdorys 1.NP – podlahy, spáry a směr kladení dlažby a parket', null, { p: '1np' }], ['Půdorys 2.NP – podlahy, spáry a směr kladení dlažby a parket', null, { p: '2np' }],
      ['Půdorys střechy – spády, vpusti a prostupy komínů a větrání', 6, { p: '3np' }]]),
    ...n('Bourací práce', 'Bourací práce', 50, 'plan', [['Půdorys 1.NP – bourané příčky, otvory a nové překlady', 9, { p: '1np' }], ['Půdorys 2.NP – bourané příčky a odkrytí stropních trámů', null, { p: '2np' }], ['Řez A – bourané konstrukce schodiště a stropu nad 1.NP', null, { k: 'rez', ref: 'r-a2' }]]),
    ...n('Řezy', 'Projekt', 50, 'rez', [['Řez A – schodištěm, výšky a skladby podlah pro provedení', 7, { ref: 'r-a' }], ['Řez B – obývacím pokojem a krbem, výšky a skladby stěn', 7, { ref: 'r-b' }], ['Řez C – přístavbou a terasou, založení a odvodnění terasy', null, { ref: 'r-c' }], ['Řez E – detail napojení střechy přístavby na stávající zeď', null, { ref: 'r-e', m: 10 }]]),
    ...n('Pohledy', 'Projekt', 100, 'pohled', [['Jižní – materiály fasády, kóty výšek a odstíny omítky', 8, { ref: 'f-j' }], ['Severní – materiály fasády, kóty výšek a odstíny omítky', 8, { ref: 'f-s' }], ['Východní – materiály fasády, kóty výšek a odstíny omítky', null, { ref: 'f-v' }], ['Západní – materiály fasády, kóty výšek a odstíny omítky', null, { ref: 'f-z' }]]),
    ...n('Elektro', 'Elektro', 50, 'plan', [['Půdorys 1.PP – zásuvky, světla, rozvaděč a číslované okruhy', 10, { p: '1pp' }], ['Půdorys 1.NP – zásuvky, světla, vypínače a číslované okruhy', 10, { p: '1np' }], ['Půdorys 2.NP – zásuvky, světla, vypínače a číslované okruhy', 11, { p: '2np' }], ['Půdorys 3.NP – zásuvky, světla, vypínače a číslované okruhy', null, { p: '3np' }]]),
    ...[['N01-pudorys', 12], ['N01-celo', 12], ['N01-bok', 12], ['N01-3d', 12], ['N02-celo', null], ['N02-rez', null], ['N06-pudorys', 13], ['N06-celo', 13], ['N06-celo2', null], ['N11-rez2', null]].map(([ref, l]) => pohledZ(P.find((x) => x.id === ref), l === null ? null : 'l' + l)),
    ...n('Obklady', 'Projekt', 20, 'obk', [['Kuchyně – obklad za linkou, spárořez a poloha zásuvek', 14, { ref: 'o-102', m: 20, mist: '102' }], ['Koupelna 2.03 – spárořez všech stěn, niky a poloha baterií', null, { ref: 'o-203', mist: '203' }]]),
    ...n('Pro investora', 'Studie', 100, 'plan', [['Půdorys 1.NP – studie s nábytkem a zelení pro jednání', null, { p: '1np' }], ['Půdorys 2.NP – studie s nábytkem, dva dětské pokoje', null, { p: '2np' }], ['Půdorys 2.NP – studie s nábytkem, jedna velká ložnice', null, { p: '2np' }], ['3D od ulice – večerní pohled na dům s přístavbou a zelení', null, { k: 'd3', ref: '3-1', m: 0 }]]),
  ].map((v, i) => ({ ...v, id: 'u' + i }));
}
/** Uložený pohled ze záznamu v Projektu: celé jméno, aby bylo jasné i mimo kus. */
function pohledZ(x, l = null) {
  const kus = x.kus && KUSY.find((k) => k.id === x.kus);
  const f = { podlazi: 'Půdorysy pro stavbu', rezy: 'Řezy', pohledy: 'Pohledy', kusy: 'Nábytek', obklady: 'Obklady', '3d': 'Pro investora' }[x.g] ?? '';
  return { f, s: 'Projekt', m: { kusy: x.k === 'k3' ? 0 : 20, obklady: 20, pohledy: 100, '3d': 0 }[x.g] ?? 50, k: x.k, n: celeJmeno(x, kus), l, ref: x.g === 'podlazi' ? undefined : x.id, kus: x.kus, mist: x.g === 'obklady' ? x.m : undefined, p: x.p };
}
const celeJmeno = (x, kus = x.kus && KUSY.find((k) => k.id === x.kus)) => (kus ? `${kus.id} ${kus.n} – ${x.n}` : x.g === 'podlazi' ? `Půdorys ${x.n}` : x.g === 'obklady' ? `Obklad – ${x.n}` : x.n);
const cislo = (l) => { const s = LISTY.find((x) => x.id === l); return s ? `${s.f}.${String(LISTY.filter((x) => x.f === s.f).indexOf(s) + 1).padStart(2, '0')}` : ''; };
/** Kolikrát je místo z Projektu v Pohledech (podlaží jen podle jména, ostatní odkazem). */
const jeVPohledech = (x) => x.g !== 'podlazi' && V.some((v) => v.ref === x.id);
novaData();

const TEXTY = {
  projekt: {
    dnes: ['Dnes', 'Dnešní stav', 'Všechno pod sebou, nic nejde sbalit: tenhle projekt má přes 140 řádků.'],
    a: ['A Strom', 'Strom podle druhu', 'Pro každodenní práci: celý projekt na jednom místě jako v Revitu, skupiny i jednotlivé kusy se sbalí a zůstane počet.'],
    b: ['B Rozcestník', 'Rozcestník s náhledy', 'Pro toho, kdo hledá očima: nejdřív druh, potom kus a jeho pohledy jako obrázky. Seznam je vždy krátký, ale přechod jinam stojí víc kliknutí.'],
    c: ['C Podle míst', 'Podle podlaží a místností', 'Pro práci na jedné místnosti: půdorys, obklad i nábytek kuchyně jsou pohromadě. Věci celého domu (řezy, 3D) mají vlastní stránku.'],
  },
  pohledy: {
    dnes: ['Dnes', 'Dnešní stav', 'Čtyři řádky tlačítek, název se láme v půlce panelu a křížek stojí uprostřed.'],
    a: ['A Složky', 'Složky s čísly výkresů', 'Pro denní práci: název přes celou šířku, u něj měřítko a číslo výkresu. Jde rozdělit i podle druhu nebo kusu.'],
    b: ['B Karty', 'Karty s náhledem', 'Pro toho, kdo si pohledy nepamatuje podle jména: složka ukáže, kolik je hotovo, uvnitř jsou karty s obrázkem. Na obrazovku se jich vejde míň.'],
    c: ['C Soupiska', 'Soupiska podle výkresů', 'Pro dokončování dokumentace: nahoře je, co na výkresu ještě chybí, a rovnou se to umístí. Pro běžné přepínání mezi pohledy je méně přehledná.'],
  },
};
