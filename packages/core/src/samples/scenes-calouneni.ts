// Scéna čalounění (docs/STAV-calouneni.md 10, uživatel 2026-12-22): všech šest vzorů na dílcích nábytku – lavice se
// sedákem a opěrákem, čelo postele, stěnový panel, čalouněná dvířka, taburet a společný sedák sestavy – a křeslo
// s opěrákem z vlastního tvaru. Data vymyšlená.
import { cabinetTemplate } from '../cabinet/templates.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { WINGED_BACK } from '../item-template/example-upholstery-shape.ts';
import type { Sample, SampleContext } from './types.ts';

interface Piece {
  readonly mark: string;
  readonly name: string;
  readonly point: Vec2;
  readonly size: { readonly width: number; readonly height: number; readonly depth: number };
  readonly elevation?: number;
}

/** Kus z volných dílců: `boards` v soustavě kusu (x zleva, y od čela dozadu, z nahoru); vrátí id dílců podle názvu. */
function loose(c: SampleContext, p: Piece, boards: readonly Record<string, unknown>[]) {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: p.point,
    mark: p.mark,
    ...p.size,
    // Hloubka šablony: jiná by kus u stěny posunula (záda drží u stěny), desky níž mají míry od čela.
    depth: cabinetTemplate('shelf-wall')?.depth ?? p.size.depth,
  });
  c.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
  const first = c.model.cabinets[id as Id]?.boards.map((b) => b.id) ?? [];
  for (const b of boards) c.run('cabinet.addBoard', { cabinetId: id, role: 'carcass', ...b });
  c.run('cabinet.deleteBoards', { cabinetId: id, boardIds: first });
  c.run('cabinet.update', { cabinetId: id, name: p.name, elevation: p.elevation ?? 0 });
  const host = (name: string) => c.model.cabinets[id as Id]?.boards.find((b) => b.name === name)?.id;
  return { id: id as Id, host };
}

const upholster = (c: SampleContext, cabinetId: Id, host: string | undefined, p: object) =>
  c.run('cabinet.addFitting', { cabinetId, kind: 'upholstery', host, ...p });
const pattern = (template: string, params?: object) => ({ part: { template }, ...(params && { params }) });

/** Lavice: sedák prošitý do čtverců, opěrák se svislými kanály. */
function bench(c: SampleContext) {
  const side = { orientation: 'side', y: 0, z: 0, length: 450, width: 400 };
  const { id, host } = loose(
    c,
    {
      ...{ mark: 'L1', name: 'Lavice', point: vec(400, 4350) },
      size: { width: 1600, height: 900, depth: 450 },
    },
    [
      { name: 'levý bok', ...side, x: 0 },
      { name: 'pravý bok', ...side, x: 1582 },
      { name: 'deska sedáku', orientation: 'flat', x: 0, y: 0, z: 400, length: 1600, width: 450 },
      { name: 'deska opěráku', orientation: 'front', x: 0, y: 432, z: 418, length: 1600, width: 500 },
    ],
  );
  upholster(c, id, host('deska sedáku'), {
    ...pattern('upholstery-squares'),
    ...{ thickness: 60, inset: { top: 18 }, cols: 2 },
  });
  upholster(c, id, host('deska opěráku'), { ...pattern('upholstery-channels-v'), inset: { bottom: 60 } });
}

/** Křeslo: hladký sedák a opěrák s křídly z vlastního tvaru modeláře. */
function wingChair(c: SampleContext) {
  const side = { orientation: 'side', y: 0, z: 0, length: 600, width: 330 };
  const { id, host } = loose(
    c,
    {
      ...{ mark: 'U1', name: 'Křeslo s křídly', point: vec(2650, 1500) },
      size: { width: 700, height: 1060, depth: 600 },
    },
    [
      { name: 'levý bok', ...side, x: 0 },
      { name: 'pravý bok', ...side, x: 682 },
      { name: 'deska sedáku', orientation: 'flat', x: 0, y: 0, z: 330, length: 700, width: 600 },
      { name: 'deska opěráku', orientation: 'front', x: 0, y: 582, z: 348, length: 700, width: 580 },
    ],
  );
  upholster(c, id, host('deska sedáku'), {
    ...pattern('upholstery-plain'),
    thickness: 80,
    inset: { top: 18 },
  });
  const [template] = c.run('itemTemplate.create', { definition: WINGED_BACK });
  upholster(c, id, host('deska opěráku'), { part: { template }, inset: { bottom: 80 } });
}

/** Čelo postele a stěnový panel: svislá deska s čalouněním. */
function panel(c: SampleContext, p: Piece, p2: object) {
  const { width, height } = p.size;
  const board = { name: 'deska', orientation: 'front', x: 0, y: 0, z: 0, length: width, width: height };
  const { id, host } = loose(c, p, [board]);
  upholster(c, id, host('deska'), p2);
}

/** Skříňka s čalouněnými dvířky a taburet. */
function cabinets(c: SampleContext) {
  const at = { storeyId: c.storeyId };
  const [k1] = c.run('cabinet.create', {
    ...{ ...at, point: vec(400, 1500), mark: 'K1', name: 'Komoda s čalouněnými dvířky' },
    ...{ width: 1000, height: 750, depth: 420, doors: 2 },
  });
  for (const b of c.model.cabinets[k1 as Id]?.boards.filter((x) => x.role === 'door') ?? [])
    upholster(c, k1 as Id, b.id, { ...pattern('upholstery-piped'), thickness: 20 });
  const [t1] = c.run('cabinet.create', {
    ...{ ...at, point: vec(1900, 1500), mark: 'T1', name: 'Taburet' },
    ...{ width: 500, height: 380, depth: 500 },
  });
  const top = c.model.cabinets[t1 as Id]?.boards.filter((b) => b.orientation === 'flat') ?? [];
  const lid = [...top].sort((a, b) => b.z - a.z)[0]?.id;
  upholster(c, t1 as Id, lid, { ...pattern('upholstery-plain'), thickness: 80 });
}

/** Tři skříňky se společným sedákem sestavy. */
function sharedSeat(c: SampleContext) {
  const memberIds = [0, 600, 1200].map(
    (x) =>
      c.run('cabinet.create', {
        ...{ storeyId: c.storeyId, point: vec(3600 + x, 1500), name: 'Úložná lavice' },
        ...{ width: 600, height: 380, depth: 450, doors: 1 },
      })[0] as Id,
  );
  const [assemblyId] = c.run('assembly.create', { memberIds });
  const upholstery = { template: 'upholstery-channels-v', cols: 3 };
  c.run('assembly.addSharedPart', { assemblyId, kind: 'seat', upholstery });
}

export const UPHOLSTERY_SCENE: Sample = {
  key: 'calouneni',
  title: 'Čalounění na desce nábytku – šest vzorů a vlastní tvar na sedáku, opěráku, čele postele a dvířkách',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Lavice L1 (sedák prošité čtverce, opěrák svislé kanály), čelo postele P1 s kosočtverci a knoflíky, stěnový ' +
    'panel S1 s vodorovnými kanály ve třech polích, komoda K1 s čalouněnými dvířky s lemem, hladký taburet T1, tři ' +
    'skříňky se společným sedákem a křeslo U1, jehož opěrák s křídly je vlastní tvar z editoru šablon. Zkus: vyber L1 › Upravit v editoru › klikni na desku opěráku – u čalounění zvol ' +
    'jiný vzor, tloušťku, odsazení nebo počet polí; prodluž desku a kanály se přepočtou. Na dvířka K1 přidej ' +
    'úchytku a kontrola ji ohlásí. Ve 3D zapni otevřená dvířka, čalounění jede s nimi.',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 0), vec(0, 4800), vec(7600, 4800)],
    });
    bench(c);
    panel(
      c,
      {
        ...{ mark: 'P1', name: 'Čelo postele', point: vec(2400, 4782) },
        size: { width: 1800, height: 1100, depth: 18 },
      },
      // Spodek čela je za matrací, čalouní se až nad ní.
      { ...pattern('upholstery-diamonds'), inset: { bottom: 350 } },
    );
    panel(
      c,
      {
        ...{ mark: 'S1', name: 'Stěnový panel', point: vec(4700, 4782), elevation: 400 },
        size: { width: 2400, height: 1200, depth: 18 },
      },
      { ...pattern('upholstery-channels-h'), cols: 3, thickness: 25 },
    );
    cabinets(c);
    sharedSeat(c);
    wingChair(c);
    // Studie kreslí jen obrysy; švy a vrstvy čalounění ukáže Projekt, v půdorysu jemná podrobnost.
    const styleId = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt')?.id;
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    const view = { direction: 'left', scale: 25, styleId };
    c.run('section.create', { ...view, start: vec(300, 3700), end: vec(7300, 3700), kind: 'elevation' });
    c.run('section.create', { ...view, start: vec(300, 700), end: vec(5600, 700), kind: 'elevation' });
    for (const x of [900, 3300, 5100])
      c.run('section.create', {
        start: vec(x, 1000),
        end: vec(x, 5300),
        direction: 'right',
        scale: 10,
        styleId,
      });
  },
};
