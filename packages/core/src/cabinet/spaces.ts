// Přihrádky skříně (navrh-editor-skrine 2.3, E2): strom dělení světlosti korpusu (mřížka polí, základ 18).
// Z přihrádek se generují dílce: sloupce oddělí příčka, řady pevná police (tloušťka korpusu), v přihrádce
// nastavitelné police a čelo (dvířka, pár dvířek, výplň) – „vnitřek podle čela“: posun dělení posune i desky.
// Vygenerovaný dílec nese klíč `gen`; ručně upravený (zámek) ani ruční dílec přestavba nepřepíše.
import { layoutGrid, type GridLayout, type LaidBar } from '../panel-grid/layout.ts';
import type { GridRect, GridSplit } from '../panel-grid/types.ts';
import { carcass, DOOR_GAP, plinth, SHELF_SETBACK, type Ctx, type Thick } from './corpus.ts';
import type { Board, BoardRole, Cabinet, CabinetSpace, CorpusParams, RoleSpec, SpaceNode } from './types.ts';

type Gen = Omit<Board, 'id'>;
type Roles = Readonly<Record<BoardRole, RoleSpec>>;

const EPS = 0.5;

/** Jedna přihrádka podle pomůcky korpus (počet polic, dvířka). */
export function spacesFromCorpus(p: CorpusParams): CabinetSpace {
  const front = p.doors === 2 ? 'doors' : p.doors === 1 ? 'door' : 'none';
  return { kind: 'panel', shelves: p.shelves, front, ...(p.doors === 1 && { hinge: p.hinge ?? 'left' }) };
}

/** Má některá přihrádka čelo? (Korpus pak stojí za čely – čelo korpusu y0 = tloušťka dvířek.) */
const hasFront = (n: SpaceNode): boolean =>
  n.kind === 'panel' ? n.front !== 'none' : n.children.some(hasFront);

/** Světlost korpusu v rovině čela: x po šířce, z od spodku skříně. */
export function innerRect(p: CorpusParams, t: Thick): GridRect {
  const s = t('carcass');
  return { x0: s, x1: p.width - s, z0: p.plinth + s, z1: p.height - s };
}

/**
 * Velikosti dílů ve skříni jsou světlosti (truhlář měří mezi deskami): rovnoměrné díly mají stejnou
 * světlost. Mřížka polí měří osa k ose – strom se před rozložením převede na osové velikosti.
 */
function toAxis(
  n: SpaceNode,
  len: (r: GridRect, cols: boolean) => number,
  r: GridRect,
  bar: number,
): SpaceNode {
  if (n.kind === 'panel') return n;
  const sp = n as GridSplit<CabinetSpace>;
  const b = sp.bar ?? bar;
  const cols = sp.dir === 'cols';
  const count = sp.children.length;
  const free = Math.max(0, len(r, cols) - (count - 1) * b);
  const fixed = sp.sizes.reduce<number>((a, v) => a + (v ?? 0), 0);
  const flex = sp.sizes.filter((v) => v == null).length;
  const scale = fixed > free || (!flex && fixed > 0) ? free / fixed : 1;
  const rest = flex ? Math.max(0, free - fixed * scale) / flex : 0;
  const clear = sp.sizes.map((v) => (v == null ? rest : v * scale));
  let at = cols ? r.x0 : r.z1;
  const children = sp.children.map((c, i) => {
    const w = clear[i] as number;
    const cr = cols ? { ...r, x0: at, x1: at + w } : { ...r, z0: at - w, z1: at };
    at = cols ? at + w + b : at - w - b;
    return toAxis(c, len, cr, bar);
  });
  const sizes = clear.map((w, i) => w + ((i > 0 ? 1 : 0) + (i < count - 1 ? 1 : 0)) * (b / 2));
  return { ...sp, sizes, children };
}

/** Rozložení přihrádek ve světlosti korpusu (sloupek / příčka = tloušťka korpusu). */
export function layoutSpaces(p: CorpusParams, spaces: SpaceNode, t: Thick): GridLayout<CabinetSpace> {
  const rect = innerRect(p, t);
  const len = (r: GridRect, cols: boolean) => (cols ? r.x1 - r.x0 : r.z1 - r.z0);
  return layoutGrid(toAxis(spaces, len, rect, t('carcass')), rect, t('carcass'));
}

const key = (path: readonly number[]) => path.join('.') || 'r';

function bars(ctx: Ctx, list: readonly LaidBar[]): Gen[] {
  const { t, y0, D } = ctx;
  const deep = D - t('back') - y0;
  return list.map((b) => {
    const r = b.rect;
    const gen = `bar:${key(b.path)}:${b.index}`;
    if (b.dir === 'cols')
      return {
        role: 'carcass',
        name: 'příčka',
        gen,
        orientation: 'side',
        ...{ x: r.x0, y: y0, z: r.z0, length: deep, width: r.z1 - r.z0, thickness: r.x1 - r.x0 },
      };
    return {
      role: 'shelfFixed',
      name: 'police pevná',
      gen,
      orientation: 'flat',
      ...{ x: r.x0, y: y0, z: r.z0, length: r.x1 - r.x0, width: deep, thickness: r.z1 - r.z0 },
    };
  });
}

function shelves(ctx: Ctx, path: readonly number[], r: GridRect, n: number): Gen[] {
  const { t, y0, D } = ctx;
  const st = t('shelfAdjustable');
  const gap = (r.z1 - r.z0 - n * st) / (n + 1);
  if (n <= 0 || gap <= 0) return [];
  return Array.from({ length: n }, (_, i) => ({
    role: 'shelfAdjustable' as const,
    name: `police ${i + 1}`,
    gen: `shelf:${key(path)}:${i}`,
    orientation: 'flat' as const,
    x: r.x0,
    y: y0 + SHELF_SETBACK,
    z: r.z0 + gap * (i + 1) + st * i,
    length: r.x1 - r.x0,
    width: D - t('back') - y0 - SHELF_SETBACK,
    thickness: st,
  }));
}

/** Obrys čela přihrádky: na kraji korpusu přes boky / dno / strop, uvnitř k ose dělení minus půl spáry. */
function frontRect(ctx: Ctx, r: GridRect, all: readonly LaidBar[]): GridRect {
  const { p, t } = ctx;
  const inner = innerRect(p, t);
  const g = DOOR_GAP / 2;
  const across = (lo: number, hi: number, a: number, b: number) => lo < b - EPS && hi > a + EPS;
  const axis = (dir: 'cols' | 'rows', at: number, side: 1 | -1) => {
    const bar = all.find((b) =>
      dir === 'cols'
        ? Math.abs((side < 0 ? b.rect.x1 : b.rect.x0) - at) < EPS && across(r.z0, r.z1, b.rect.z0, b.rect.z1)
        : Math.abs((side < 0 ? b.rect.z1 : b.rect.z0) - at) < EPS && across(r.x0, r.x1, b.rect.x0, b.rect.x1),
    );
    if (!bar) return at - side * g;
    const mid = dir === 'cols' ? (bar.rect.x0 + bar.rect.x1) / 2 : (bar.rect.z0 + bar.rect.z1) / 2;
    return mid - side * g;
  };
  return {
    x0: r.x0 <= inner.x0 + EPS ? 0 : axis('cols', r.x0, -1),
    x1: r.x1 >= inner.x1 - EPS ? p.width : axis('cols', r.x1, 1),
    z0: r.z0 <= inner.z0 + EPS ? p.plinth : axis('rows', r.z0, -1),
    z1: r.z1 >= inner.z1 - EPS ? p.height : axis('rows', r.z1, 1),
  };
}

function fronts(ctx: Ctx, path: readonly number[], sp: CabinetSpace, fr: GridRect): Gen[] {
  const { t } = ctx;
  const base = { orientation: 'front' as const, y: 0, z: fr.z0, width: fr.z1 - fr.z0 };
  const gen = (i: number) => `front:${key(path)}:${i}`;
  const w = fr.x1 - fr.x0;
  if (sp.front === 'filler')
    return [
      { ...base, role: 'filler', name: 'výplň', gen: gen(0), x: fr.x0, length: w, thickness: t('filler') },
    ];
  const leaf = (name: string, i: number, x: number, len: number, hinge: 'left' | 'right'): Gen => ({
    ...base,
    role: 'door',
    name,
    gen: gen(i),
    x,
    length: len,
    thickness: t('door'),
    hinge,
  });
  if (sp.front === 'door') return [leaf('dvířka', 0, fr.x0, w, sp.hinge ?? 'left')];
  if (sp.front !== 'doors') return [];
  const half = (w - DOOR_GAP) / 2;
  return [
    leaf('dvířka levá', 0, fr.x0, half, 'left'),
    leaf('dvířka pravá', 1, fr.x0 + half + DOOR_GAP, half, 'right'),
  ];
}

/** Vygenerované dílce (bez id): korpus, sokl, příčky a pevné police, nastavitelné police, čela. */
export function generateBoards(p: CorpusParams, spaces: SpaceNode, roles: Roles): Gen[] {
  const t: Thick = (r) => roles[r].thickness;
  const ctx: Ctx = { p, t, y0: hasFront(spaces) ? t('door') : 0, D: p.depth };
  const lay = layoutSpaces(p, spaces, t);
  const inside = lay.panels.flatMap((x) => shelves(ctx, x.path, x.rect, x.panel.shelves));
  const front = lay.panels.flatMap((x) => fronts(ctx, x.path, x.panel, frontRect(ctx, x.rect, lay.bars)));
  return [...carcass(ctx), ...plinth(ctx), ...bars(ctx, lay.bars), ...inside, ...front];
}

/** Název a vlastní materiál dílce se přestavbou nemění (nezamykají ho), dokud má dílec tutéž roli. */
function kept(was: Board | undefined, g: Gen): Partial<Board> {
  if (!was || was.role !== g.role) return {};
  return { name: was.name, ...(was.materialId !== undefined && { materialId: was.materialId }) };
}

/** Úpravy dílce, které ho zamknou (tvar a poloha, role); název a materiál ne. */
export const LOCKING_FIELDS = [
  'role',
  'orientation',
  'x',
  'y',
  'z',
  'length',
  'width',
  'thickness',
  'hinge',
] as const;

/** Nejmenší světlost přihrádky (mm); menší = přihrádky se do skříně nevejdou. */
export const MIN_SPACE = 50;

/** Chyba přihrádek (nevejdou se do skříně); null = v pořádku. */
export function spacesProblem(p: CorpusParams, spaces: SpaceNode, roles: Roles): string | null {
  const t: Thick = (r) => roles[r].thickness;
  const small = layoutSpaces(p, spaces, t).panels.find(
    (x) => x.rect.x1 - x.rect.x0 < MIN_SPACE || x.rect.z1 - x.rect.z0 < MIN_SPACE,
  );
  return small
    ? `Přihrádka ${small.path.map((i) => i + 1).join('.') || '1'} by měla světlost pod ${MIN_SPACE} mm – přihrádky se do skříně nevejdou`
    : null;
}

/**
 * Skříň s novým korpusem a přihrádkami a přestavěnými dílci. Stará skříň bez přihrádek (dílce bez klíče
 * `gen`) se přestaví celá – jinak by se dílce zdvojily; dílce smazané uživatelem (`removed`) nevzniknou.
 */
export function rebuildCabinet(c: Cabinet, corpus: CorpusParams, spaces: SpaceNode): Cabinet {
  const old = c.spaces ? c.boards : c.boards.filter((b) => b.gen);
  const boards = buildBoards(corpus, spaces, c.roles, old, new Set(c.removed ?? []));
  return { ...c, corpus, spaces, boards };
}

/** Klíč přihrádky v klíčích dílců (police `shelf:<klíč>:i`, čela `front:<klíč>:i`). */
export const spaceKey = (path: readonly number[]) => key(path);

/** Další volné id dílce (d1, d2…). */
export const nextBoardId = (boards: readonly Pick<Board, 'id'>[]) =>
  `d${Math.max(0, ...boards.map((b) => Number(b.id.replace(/^d/, '')) || 0)) + 1}`;

/**
 * Dílce po přestavbě: vygenerované dostanou id dílce se stejným klíčem (jinak nové), zamčené a ruční
 * dílce zůstanou, jak jsou; nezamčený dílec, který už z přihrádek nevznikne, zmizí.
 */
export function buildBoards(
  p: CorpusParams,
  spaces: SpaceNode,
  roles: Roles,
  old: readonly Board[],
  removed: ReadonlySet<string> = new Set(),
): Board[] {
  const byGen = new Map(old.filter((b) => b.gen).map((b) => [b.gen as string, b]));
  const out: Board[] = [];
  const fresh = generateBoards(p, spaces, roles).filter((g) => !removed.has(g.gen as string));
  const taken = [...old];
  for (const g of fresh) {
    const was = byGen.get(g.gen as string);
    if (was?.locked) out.push(was);
    else {
      const id = was?.id ?? nextBoardId(taken);
      if (!was) taken.push({ id } as Board);
      out.push({ id, ...g, ...kept(was, g) });
    }
  }
  const made = new Set(fresh.map((g) => g.gen));
  for (const b of old) if (!b.gen || (b.locked && !made.has(b.gen))) out.push(b);
  return out;
}

/** Přihrádky skříně (chybí = jedna podle korpusu). */
export const spacesOf = (c: Cabinet): SpaceNode =>
  c.spaces ?? (c.corpus ? spacesFromCorpus(c.corpus) : { kind: 'panel', shelves: 0, front: 'none' });

/** Přihrádky skříně s polohou (pro dotaz cabinet.spaces a editor). */
export function laidSpaces(c: Cabinet) {
  if (!c.corpus) return { spaces: [], splits: [] };
  const t = (r: keyof Cabinet['roles']) => c.roles[r].thickness;
  const lay = layoutSpaces(c.corpus, spacesOf(c), t);
  return { spaces: lay.panels, splits: lay.splits };
}
