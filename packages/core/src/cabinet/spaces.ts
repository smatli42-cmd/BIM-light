// Přihrádky skříně (navrh-editor-skrine 2.3, E2): strom dělení světlosti korpusu (mřížka polí, základ 18).
// Z přihrádek se generují dílce: sloupce oddělí příčka, řady pevná police (tloušťka korpusu), v přihrádce
// nastavitelné police a čelo (dvířka, pár dvířek, výplň) – „vnitřek podle čela“: posun dělení posune i desky.
// Vygenerovaný dílec nese klíč `gen`; ručně upravený (zámek) ani ruční dílec přestavba nepřepíše.
import { fillerBoards } from './fillers.ts';
import { followCorpus } from './follow.ts';
import { layoutGrid, type GridLayout } from '../panel-grid/layout.ts';
import { bars, twin } from './bars.ts';
import type { GridRect, GridSplit } from '../panel-grid/types.ts';
import { carcass, plinth, plinthFace, SHELF_SETBACK, type Ctx, type Thick } from './corpus.ts';
import { drawerBoxes, drawerBoxProblem, drawerCount } from './drawers.ts';
import { roleThickness } from './roles.ts';
import { frontRect, fronts, innerRect, overlayOf } from './fronts.ts';

export { innerRect };
import type { Board, BoardRole, Cabinet, CabinetSpace, CorpusParams, RoleSpec, SpaceNode } from './types.ts';

export type Gen = Omit<Board, 'id'>;
type Roles = Readonly<Record<BoardRole, RoleSpec>>;

/** Jedna přihrádka podle pomůcky korpus (počet polic, dvířka). */
export function spacesFromCorpus(p: CorpusParams): CabinetSpace {
  const front = p.doors === 2 ? 'doors' : p.doors === 1 ? 'door' : 'none';
  return { kind: 'panel', shelves: p.shelves, front, ...(p.doors === 1 && { hinge: p.hinge ?? 'left' }) };
}

/** Má některá přihrádka naložené čelo? (Korpus pak stojí za čely – čelo korpusu y0 = tloušťka dvířek.) */
const hasFront = (n: SpaceNode): boolean =>
  n.kind === 'panel' ? n.front !== 'none' && n.overlay !== 'inset' : n.children.some(hasFront);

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
  const b = sp.double !== undefined ? 2 * bar + sp.double : (sp.bar ?? bar);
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
  return { ...sp, bar: b, sizes, children };
}

/** Rozložení přihrádek ve světlosti korpusu (sloupek / příčka = tloušťka korpusu). */
export function layoutSpaces(p: CorpusParams, spaces: SpaceNode, t: Thick): GridLayout<CabinetSpace> {
  const rect = innerRect(p, t);
  const len = (r: GridRect, cols: boolean) => (cols ? r.x1 - r.x0 : r.z1 - r.z0);
  return layoutGrid(toAxis(spaces, len, rect, t('carcass')), rect, t('carcass'));
}

const key = (path: readonly number[]) => path.join('.') || 'r';

function shelves(ctx: Ctx, path: readonly number[], r: GridRect, sp: CabinetSpace): Gen[] {
  const { t, D } = ctx;
  const n = sp.shelves;
  // Za vloženým čelem police ustoupí o tloušťku čela (čelo stojí v otvoru korpusu).
  const y0 =
    ctx.y0 +
    (sp.front !== 'none' && overlayOf(sp) === 'inset' ? t(sp.front === 'filler' ? 'filler' : 'door') : 0);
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

/** Vygenerované dílce (bez id): korpus, sokl, příčky a pevné police, nastavitelné police, čela. */
/** Je dělení na cestě zdvojené (uložená vlastnost, ne odvozená z tloušťky)? */
function doubled(n: SpaceNode, path: readonly number[]): boolean {
  let x: SpaceNode | undefined = n;
  for (const i of path) x = x?.kind === 'split' ? x.children[i] : undefined;
  return x?.kind === 'split' && x.double !== undefined;
}

/**
 * Vygenerované dílce. `noBack` = záda smazaná (korpus bez zad, E4a): dno, strop, police a zásuvky jdou
 * do plné hloubky, bez mezery po zádech.
 */
export function generateBoards(p: CorpusParams, spaces: SpaceNode, roles: Roles, noBack = false): Gen[] {
  const t: Thick = (r) => (noBack && r === 'back' ? 0 : roleThickness(roles, r));
  const base: Ctx = { p, t, y0: hasFront(spaces) ? t('door') : 0, D: p.depth };
  const lay = layoutSpaces(p, spaces, t);
  // Čela končí na své desce (u zdvojené na té své – připomínka uživatele 2026-12-11 / 8).
  const own = lay.bars.flatMap((b) => twin(base, b, doubled(spaces, b.path)));
  const fr = (x: (typeof lay.panels)[number]) => frontRect(base, x.panel, x.rect, own, lay.panels);
  const inside = lay.panels.flatMap((x) =>
    x.panel.front === 'drawers'
      ? drawerBoxes(base, key(x.path), x.panel, x.rect, fr(x))
      : shelves(base, x.path, x.rect, x.panel),
  );
  const front = lay.panels.flatMap((x) => fronts(base, x.path, x.panel, fr(x)));
  // Předsazený sokl: líc podle čel nad soklem (STAV-nabytek 83); boky pak případně stojí na soklu.
  const ctx: Ctx = p.plinthStyle === 'flush' ? { ...base, plinthY: plinthFace(base, front) } : base;
  return [
    ...carcass(ctx),
    ...plinth(ctx),
    ...fillerBoards(ctx),
    ...bars(ctx, lay.bars, (path) => doubled(spaces, path)),
    ...inside,
    ...front,
  ];
}

/** Název a vlastní materiál dílce se přestavbou nemění (nezamykají ho), dokud má dílec tutéž roli. */
function kept(was: Board | undefined, g: Gen): Partial<Board> {
  if (!was || was.role !== g.role) return {};
  return {
    name: was.name,
    ...(was.materialId !== undefined && { materialId: was.materialId }),
    ...(was.cutouts?.length && { cutouts: was.cutouts }),
  };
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
/** Nejnižší zásuvka (výška části přihrádky na jednu zásuvku, mm). */
export const MIN_DRAWER = 80;

/** Chyba přihrádek (nevejdou se do skříně); null = v pořádku. */
export function spacesProblem(p: CorpusParams, spaces: SpaceNode, roles: Roles): string | null {
  const t: Thick = (r) => roleThickness(roles, r);
  const small = layoutSpaces(p, spaces, t).panels.find(
    (x) => x.rect.x1 - x.rect.x0 < MIN_SPACE || x.rect.z1 - x.rect.z0 < MIN_SPACE,
  );
  const drawers = layoutSpaces(p, spaces, t).panels.find(
    (x) => x.panel.front === 'drawers' && (x.rect.z1 - x.rect.z0) / drawerCount(x.panel) < MIN_DRAWER,
  );
  const ctx: Ctx = { p, t, y0: hasFront(spaces) ? t('door') : 0, D: p.depth };
  const noBox = layoutSpaces(p, spaces, t).panels.find(
    (x) => x.panel.front === 'drawers' && drawerBoxProblem(ctx, x.rect, x.panel),
  );
  if (noBox && !small)
    return `Přihrádka ${noBox.path.map((i) => i + 1).join('.') || '1'}: ${drawerBoxProblem(ctx, noBox.rect, noBox.panel)}`;
  if (drawers && !small)
    return `Přihrádka ${drawers.path.map((i) => i + 1).join('.') || '1'}: ${drawerCount(drawers.panel)} zásuvek se do výšky nevejde (zásuvka aspoň ${MIN_DRAWER} mm)`;
  return small
    ? `Přihrádka ${small.path.map((i) => i + 1).join('.') || '1'} by měla světlost pod ${MIN_SPACE} mm – přihrádky se do skříně nevejdou`
    : null;
}

/**
 * Skříň s novým korpusem a přihrádkami a přestavěnými dílci. Stará skříň bez přihrádek (dílce bez klíče
 * `gen`) se přestaví celá – jinak by se dílce zdvojily; dílce smazané uživatelem (`removed`) nevzniknou.
 */
export function rebuildCabinet(
  c: Cabinet,
  corpus: CorpusParams,
  spaces: SpaceNode,
  fromRoles: Cabinet['roles'] = c.roles,
): Cabinet {
  const was = c.spaces ? c.boards : c.boards.filter((b) => b.gen);
  // Zamčené dílce se při změně rozměrů nebo tloušťky korpusu posunou a natáhnou s ním (follow.ts).
  const noBack = (c.removed ?? []).includes('back');
  const gen = {
    from: (p: CorpusParams, s: SpaceNode) => generateBoards(p, s, fromRoles, noBack),
    to: (p: CorpusParams, s: SpaceNode) => generateBoards(p, s, c.roles, noBack),
    rolesChanged: fromRoles !== c.roles,
  };
  const old = c.spaces ? followCorpus(was, c.corpus, corpus, spaces, gen) : was;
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
  const fresh = generateBoards(p, spaces, roles, removed.has('back')).filter(
    (g) => !removed.has(g.gen as string),
  );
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
  if (!c.corpus) return { spaces: [], splits: [], bars: [] };
  const t: Thick = (r) => roleThickness(c.roles, r);
  const lay = layoutSpaces(c.corpus, spacesOf(c), t);
  return { spaces: lay.panels, splits: lay.splits, bars: lay.bars };
}
