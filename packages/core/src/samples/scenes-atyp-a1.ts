// Testovací scéna atypu A1 (navrh-atyp-nabytek-2 kap. 5, STAV-nabytek-atyp.md): šatní skříň s příčkou, dvě
// police přidané nástrojem Na plochu (cabinet.addBoardAt) k levé bočnici, řídicí řetězová kóta od dna přes
// obě police se zamčeným horním úsekem, druhá kóta od boku k příčce a otvor v zádech. Jen příkazy z registru.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Board } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const side = (c: SampleContext, id: Id, gen: (b: Board) => boolean) =>
  (c.model.cabinets?.[id]?.boards ?? [])
    .filter((b) => b.orientation === 'side' && gen(b))
    .sort((a, b) => a.x - b.x);

export function atypA1Cabinet(c: SampleContext): Id {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(3600, 0), vec(3600, 3000), vec(0, 3000)],
    closed: true,
  });
  const wall = wallNear(c.model, c.storeyId, vec(1200, 2600), 1000);
  const [id] = c.run('cabinet.create', {
    ...(wall ? { wallId: wall.id } : { storeyId: c.storeyId }),
    point: vec(1200, 2600),
    ...{ width: 1200, height: 2100, depth: 600, plinth: 100 },
    mark: 'A20',
    name: 'Šatní skříň – atyp',
  });
  const cid = id as Id;
  c.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  atypA1Boards(c, cid);
  return cid;
}

/** Police přidané k boku, řídicí kóty (jedna se zámkem) a výřez v zádech. */
function atypA1Boards(c: SampleContext, cid: Id): void {
  const [bok] = side(c, cid, (b) => !b.gen?.startsWith('bar:'));
  const [bar] = side(c, cid, (b) => !!b.gen?.startsWith('bar:'));
  if (!bok || !bar) return;
  const inner = bok.x + bok.thickness;
  const add = (z: number) =>
    c.run('cabinet.addBoardAt', {
      cabinetId: cid,
      boardId: bok.id,
      point: { x: inner, y: 200, z },
    })[0] as string;
  const [s1, s2] = [add(900), add(1400)];
  const bottom = (c.model.cabinets?.[cid]?.boards ?? []).find(
    (b) => b.orientation === 'flat' && b.gen === 'bottom',
  );
  const z0 = bottom ? bottom.z + bottom.thickness : 118;
  const shelf = (s: string) => c.model.cabinets?.[cid]?.boards.find((b) => b.id === s);
  const [k1] = c.run('cabinet.addDim', {
    cabinetId: cid,
    view: 'front',
    points: [vec(300, z0), vec(300, shelf(s1)?.z ?? 891), vec(300, shelf(s2)?.z ?? 1391)],
    offset: -500,
    attach: true,
  });
  c.run('cabinet.lockDim', { cabinetId: cid, dimId: k1, segment: 1, locked: true });
  c.run('cabinet.addDim', {
    cabinetId: cid,
    view: 'front',
    points: [vec(inner, 1800), vec(bar.x, 1800)],
    offset: 450,
    attach: true,
  });
  atypA1Hole(c, cid, inner);
}

/** Otvor 100 × 60 v zádech a řídicí kóta k němu: od boku k levé hraně otvoru a šířka otvoru. */
function atypA1Hole(c: SampleContext, cid: Id, inner: number): void {
  const back = c.model.cabinets?.[cid]?.boards.find((b) => b.role === 'back');
  if (!back) return;
  c.run('cutout.add', {
    cabinetId: cid,
    boardId: back.id,
    ...{ x: 900, y: 300, width: 100, depth: 60, radius: 0 },
  });
  // Otvor v rovině zad: u po šířce skříně od levého okraje zad, v po výšce od spodku zad.
  const [x0, z] = [back.x + 850, back.z + 300];
  c.run('cabinet.addDim', {
    cabinetId: cid,
    view: 'front',
    points: [vec(inner, z), vec(x0, z), vec(x0 + 100, z)],
    offset: -z - 150,
    attach: true,
  });
}

export const ATYP_A1_SCENE: Sample = {
  key: 'atyp-a1',
  title: 'Atyp A1 – řídicí kóty se zámkem, tah hran dílce, nástroj Na plochu',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Šatní skříň A20 s příčkou; vlevo dvě police přidané k bočnici nástrojem Na plochu, řídicí kóta od dna ' +
    'přes obě police (horní úsek zamčený), kóta od boku k příčce a kóta k otvoru 100 × 60 v zádech (od boku ' +
    'k hraně otvoru a jeho šířka). Zkus (?flags=' +
    'atyp-a1): vyber skříň › Upravit v editoru. Klikni na spodní polici (vybere se, kóty k ní zmodrají) a pak ' +
    'na číslo kóty – přepiš ho, police se posune a horní jde s ní (zámek). Bez výběru nabídne číslo, který ' +
    'dílec posunout. Kóta bok–příčka změní šířku přihrádky. Táhni úchop hrany vybrané police – přichytí se na ' +
    'líc. Číslo šířky otvoru přepiš rovnou, číslo k otvoru nabídne bok nebo otvor. Kóta: značka přichycení ' +
    '(roh, střed hrany, hrana, i otvoru) a zvýrazněná hrana; klik na čáru kóty ji vybere, Delete smaže; ' +
    'Esc nebo ikona Vybrat vypne nástroj. Lišta › Na plochu: Rozdělit (klik na bok), Otvor (záda na čele), ' +
    'Přidat desku (klik na bok).',
  build(c) {
    atypA1Cabinet(c);
  },
};

/** Ukázkový dům: řídicí kóta šířky šatní skříně A1 na čele (od levého k pravému boku, odkazy na dílce). */
export function houseAtypDim(c: SampleContext) {
  const cab = Object.values(c.model.cabinets ?? {}).find((x) => x.mark === 'A1');
  if (!cab) return;
  c.run('cabinet.addDim', {
    cabinetId: cab.id,
    view: 'front',
    points: [vec(0, 1200), vec(1000, 1200)],
    offset: 1200,
    attach: true,
  });
}
