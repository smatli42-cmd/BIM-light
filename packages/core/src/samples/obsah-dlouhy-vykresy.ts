// Pohledy a výkresy scény „obsah-dlouhy“ (maketa docs/navrh-obsah/data.js): 40 pohledů ve složkách, 16 výkresů ve
// čtyřech složkách (jeden prázdný), část pohledů bez výkresu.
import { vec } from '../geometry/index.ts';
import { pieceViewIds, pieceViews3d } from '../piece-drawing/names.ts';
import type { LongHouse } from './scenes-obsah-dlouhy.ts';
import type { SampleContext } from './types.ts';

type Source = { readonly kind: string; readonly id: string };
/** Na který výkres pohled patří; pohled bez výkresu tu není. */
type Placed = [sheet: string, source: Source][];

/** Uložené půdorysy: složka, sada, podlaží, název, měřítko, výkres. */
const PLANS: readonly (readonly [string, string, string, string, number, string?])[] = [
  ...(['1.PP', '1.NP', '2.NP', '3.NP'] as const).map(
    (p) =>
      [
        ...(['Půdorysy pro stavbu', 'Projekt', p] as const),
        ...([`Půdorys ${p} – kóty, skladby a výpis místností pro provedení`, 50, `Půdorys ${p}`] as const),
      ] as const,
  ),
  ...(['1.NP', '2.NP'] as const).map(
    (p) =>
      [
        ...(['Půdorysy pro stavbu', 'Projekt', p] as const),
        ...([`Půdorys ${p} – podlahy, spáry a směr kladení dlažby a parket`, 50] as const),
      ] as const,
  ),
  [
    ...(['Půdorysy pro stavbu', 'Projekt', '3.NP'] as const),
    ...(['Půdorys střechy – spády, vpusti a prostupy komínů a větrání', 50, 'Půdorys střechy'] as const),
  ],
  [
    ...(['Bourací práce', 'Projekt', '1.NP'] as const),
    ...(['Půdorys 1.NP – bourané příčky, otvory a nové překlady', 50, 'Bourací práce 1.NP'] as const),
  ],
  [
    ...(['Bourací práce', 'Projekt', '2.NP'] as const),
    ...(['Půdorys 2.NP – bourané příčky a odkrytí stropních trámů', 50] as const),
  ],
  ['Elektro', 'Elektro', '1.PP', 'Půdorys 1.PP – zásuvky, světla a rozvaděč', 50, 'Elektro 1.PP a 1.NP'],
  ['Elektro', 'Elektro', '1.NP', 'Půdorys 1.NP – zásuvky, světla a vypínače', 50, 'Elektro 1.PP a 1.NP'],
  ['Elektro', 'Elektro', '2.NP', 'Půdorys 2.NP – zásuvky, světla a vypínače', 50, 'Elektro 2.NP'],
  ['Elektro', 'Elektro', '3.NP', 'Půdorys 3.NP – zásuvky, světla a vypínače', 50],
  ['Pro investora', 'Studie', '1.NP', 'Půdorys 1.NP – studie s nábytkem a zelení pro jednání', 100],
  ['Pro investora', 'Studie', '2.NP', 'Půdorys 2.NP – studie s nábytkem, dva dětské pokoje', 100],
  ['Pro investora', 'Studie', '2.NP', 'Půdorys 2.NP – studie s nábytkem, jedna velká ložnice', 100],
];

/** Složky v pořadí z makety; poslední je prázdná, připravená na další práci. */
const FOLDERS = [
  ...['Situace', 'Půdorysy pro stavbu', 'Bourací práce', 'Řezy', 'Pohledy', 'Elektro', 'Nábytek', 'Obklady'],
  ...['Pro investora', 'Pro stavební úřad'],
];

function plans(c: SampleContext, h: LongHouse, placed: Placed) {
  const styles = Object.values(c.model.display.styles);
  for (const [folder, style, storey, name, scale, sheet] of PLANS) {
    const styleId = styles.find((s) => s.name === style)?.id;
    const [id] = c.run('view.create', { storeyId: h.storeys[storey], styleId, scale, name });
    c.run('view.setFolder', { viewIds: [id], folder });
    if (sheet) placed.push([sheet, { kind: 'view', id: id as string }]);
  }
  const site = (name: string, scale: number, sheet: string) => {
    const [id] = c.run('situace.create', { name, scale });
    c.run('view.setFolder', { viewIds: [id], folder: 'Situace' });
    placed.push([sheet, { kind: 'view', id: id as string }]);
  };
  site('Situace širších vztahů s ochrannými pásmy a příjezdem', 500, 'Situace širších vztahů');
  site('Koordinační situace – sítě, přípojky a zpevněné plochy', 200, 'Koordinační situace');
}

/** Řezy a pohledy domu: do Pohledů, část na výkres. */
function houseSections(c: SampleContext, placed: Placed) {
  const byName = (start: string) => Object.values(c.model.sections).find((x) => x.name.startsWith(start))?.id;
  const add = (start: string, sheet?: string) => {
    const source = { kind: 'section', id: byName(start) as string };
    c.run('organizer.addView', { source });
    if (sheet) placed.push([sheet, source]);
  };
  add('Řez A', 'Řezy A a B');
  add('Řez B', 'Řezy A a B');
  add('Řez C');
  add('Řez E');
  c.run('section.update', { sectionId: byName('Řez E'), scale: 10 });
  add('Jižní', 'Pohledy jižní a severní');
  add('Severní', 'Pohledy jižní a severní');
  add('Východní');
  add('Západní');
  for (const name of ['Do dvora', 'Přístavba od terasy'])
    c.run('section.create', { name, kind: 'elevation', start: vec(14000, 0), end: vec(14000, 9000) });
}

function pieceViews(c: SampleContext, h: LongHouse, placed: Placed) {
  const add = (mark: string, sides: readonly ('top' | 'front' | 'left' | 'section')[], sheet?: string) => {
    const d = c.model.pieceDrawings[h.pieces[mark] as string];
    const ids = pieceViewIds(c.model, d?.targetId ?? '');
    for (const side of sides) {
      const source = { kind: 'section', id: ids[side] as string };
      c.run('organizer.addView', { source });
      if (sheet) placed.push([sheet, source]);
    }
  };
  add('N01', ['top', 'front', 'left'], 'N01 Kuchyňská linka');
  const cube = pieceViews3d(c.model, h.pieces['N01'] as string)[0];
  if (cube) {
    c.run('organizer.addView', { source: { kind: 'view3d', id: cube.id } });
    placed.push(['N01 Kuchyňská linka', { kind: 'view3d', id: cube.id }]);
  }
  add('N02', ['front', 'section']);
  add('N06', ['top', 'front'], 'N06 Knihovna s krbem');
}

/** Kopie pohledů kusů: jedna jen v Projektu, ostatní i mezi Pohledy, jedna s dlouhým názvem. */
function pieceCopies(c: SampleContext, h: LongHouse) {
  const copy = (mark: string, side: 'top' | 'left' | 'front' | 'section') => {
    const target = c.model.pieceDrawings[h.pieces[mark] as string]?.targetId ?? '';
    return c.run('section.duplicate', { sectionId: pieceViewIds(c.model, target)[side] })[0] as string;
  };
  copy('N01', 'left');
  c.run('organizer.removeView', { source: { kind: 'section', id: copy('N01', 'top') } });
  const detail = copy('N11', 'section');
  const name = 'N11 Vestavěná skříň pod šikminou – řez A, detail napojení na šikminu a parapet okna';
  c.run('section.rename', { sectionId: detail, name });
  for (const id of [copy('N06', 'front'), detail])
    c.run('organizer.addView', { source: { kind: 'section', id } });
}

function tiles(c: SampleContext, h: LongHouse, placed: Placed) {
  const add = (room: string, name: string, listed: boolean) => {
    const [id] = c.run('roomElevation.create', { roomId: h.rooms[room], name, scale: 20 });
    if (listed) c.run('organizer.addView', { source: { kind: 'roomElevation', id } });
    return { kind: 'roomElevation', id: id as string };
  };
  const kitchen = add('1.02', 'Kuchyně – obklad za linkou, spárořez a poloha zásuvek', true);
  placed.push(['Obklad kuchyně', kitchen]);
  add('2.03', 'Koupelna 2.03 – spárořez všech stěn, niky a poloha baterií', true);
  for (const [room, name] of [
    ['0.02', 'Prádelna'],
    ['1.01', 'Zádveří'],
    ['1.04', 'Koupelna u vstupu'],
    ['3.02', 'Koupelna pro hosty'],
  ] as const)
    add(room, name, false);
}

function views3d(c: SampleContext) {
  const [street] = c.run('view3d.create', { name: '3D od ulice – večerní pohled na dům s přístavbou' });
  const investor = Object.values(c.model.viewFolders).find((f) => f.name === 'Pro investora');
  c.run('viewFolder.place', { viewFolderId: investor?.id, views: [{ kind: 'view3d', id: street }] });
  for (const name of ['Ze zahrady', 'Řez domem ve 3D', 'Interiér 1.NP bez stropu'])
    c.run('view3d.create', { name });
}

const SHEETS: readonly (readonly [prefix: string, name: string, sheets: readonly string[]])[] = [
  ['C', 'Situační výkresy', ['Situace širších vztahů', 'Koordinační situace']],
  [
    ...(['D.1.1', 'Architektonicko-stavební řešení'] as const),
    [
      ...['Půdorys 1.PP', 'Půdorys 1.NP', 'Půdorys 2.NP', 'Půdorys 3.NP', 'Půdorys střechy'],
      ...['Řezy A a B', 'Pohledy jižní a severní', 'Bourací práce 1.NP'],
    ],
  ],
  ['D.1.4', 'Elektro', ['Elektro 1.PP a 1.NP', 'Elektro 2.NP']],
  [
    ...(['INT', 'Interiér, nábytek a obklady'] as const),
    ['N01 Kuchyňská linka', 'N06 Knihovna s krbem', 'Obklad kuchyně'],
  ],
];

/** Prázdný výkres připravený na pohledy (OB6). */
function emptySheet(c: SampleContext) {
  const folder = Object.values(c.model.sheetFolders).find((f) => f.prefix === 'D.1.1');
  c.run('sheet.create', { folderId: folder?.id, name: 'Detaily a schodiště' });
}

export function obsahSheets(c: SampleContext, h: LongHouse) {
  const placed: Placed = [];
  for (const name of FOLDERS) c.run('viewFolder.create', { name });
  plans(c, h, placed);
  houseSections(c, placed);
  pieceViews(c, h, placed);
  pieceCopies(c, h);
  tiles(c, h, placed);
  views3d(c);
  for (const [prefix, name, sheets] of SHEETS) {
    const [folderId] = c.run('sheetFolder.create', { name, prefix });
    for (const title of sheets) {
      const [sheetId] = c.run('sheet.create', { folderId, name: title });
      for (const [to, source] of placed) if (to === title) c.run('sheet.place', { sheetId, source });
    }
  }
  emptySheet(c);
}
