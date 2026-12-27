// Přihrádky skříně (navrh-editor-skrine 2.3, E2): strom dělení světlosti korpusu (mřížka polí, základ 18).
// Z přihrádek se generují dílce: sloupce oddělí příčka, řady pevná police (tloušťka korpusu), v přihrádce
// nastavitelné police a čelo (dvířka, pár dvířek, výplň) – „vnitřek podle čela“: posun dělení posune i desky.
// Vygenerovaný dílec nese klíč `gen`; ručně upravený (zámek) ani ruční dílec přestavba nepřepíše.
import { withoutGoneBoards } from './board-gone.ts';
import { withLedBays } from './led-bay.ts';
import { uncutBoard } from './plinth-cut.ts';
import { fillerBoards } from './fillers.ts';
import { followCorpus } from './follow.ts';
import { layoutGrid, type GridLayout } from '../panel-grid/layout.ts';
import { bars, twin } from './bars.ts';
import type { GridRect } from '../panel-grid/types.ts';
import { carcass, legsFace, plinth, plinthFace, type Ctx, type Thick } from './corpus.ts';
import { isKitGen, kitBoards, kitOf, rebuildKit, type KitSpec } from './kit.ts';
import { drawerBoxes, drawerBoxProblem, drawerCount, lowestDrawer } from './drawers.ts';
import { hasFront, type FrontNode } from './front-grid.ts';
import { faceFronts, faceInside } from './front-inside.ts';
import { roleThickness } from './roles.ts';
import { frontRect, fronts, innerRect } from './fronts.ts';
import { placedShelves, relaxed, settled } from './placed-shelves.ts';
import { pulloutProblem, shelves } from './shelves-gen.ts';
import { toAxis } from './grid-axis.ts';
import { slideMeasures } from './sliding-measures.ts';
import { behindSliding, slidingWings } from './sliding.ts';

export { innerRect };
import type {
  Board,
  BoardRole,
  Cabinet,
  CabinetSpace,
  CorpusParams,
  RoleSpec,
  SlidingDoors,
  SpaceNode,
} from './types.ts';

export type Gen = Omit<Board, 'id'>;
type Roles = Readonly<Record<BoardRole, RoleSpec>>;

/** Jedna přihrádka podle pomůcky korpus (počet polic, dvířka). */
export function spacesFromCorpus(p: CorpusParams): CabinetSpace {
  const front = p.doors === 2 ? 'doors' : p.doors === 1 ? 'door' : 'none';
  return { kind: 'panel', shelves: p.shelves, front, ...(p.doors === 1 && { hinge: p.hinge ?? 'left' }) };
}

/** Rozložení přihrádek ve světlosti korpusu (sloupek / příčka = tloušťka korpusu). */
export function layoutSpaces(p: CorpusParams, spaces: SpaceNode, t: Thick): GridLayout<CabinetSpace> {
  const rect = innerRect(p, t);
  const len = (r: GridRect, cols: boolean) => (cols ? r.x1 - r.x0 : r.z1 - r.z0);
  return layoutGrid(toAxis(spaces, len, rect, t('carcass')), rect, t('carcass'));
}

const key = (path: readonly number[]) => path.join('.') || 'r';

/** Vygenerované dílce (bez id): korpus, sokl, příčky a pevné police, nastavitelné police, čela. */
/** Je dělení na cestě zdvojené (uložená vlastnost, ne odvozená z tloušťky)? */
function doubled(n: SpaceNode, path: readonly number[]): boolean {
  let x: SpaceNode | undefined = n;
  for (const i of path) x = x?.kind === 'split' ? x.children[i] : undefined;
  return x?.kind === 'split' && x.double !== undefined;
}

/**
 * Vygenerované dílce. `noBack` = záda smazaná (korpus bez zad, E4a): dno, strop, police a zásuvky jdou
 * do plné hloubky, bez mezery po zádech. `sliding` = posuvné dveře (sliding.ts): vnitřek ustoupí za zónu
 * kolejí, přihrádky ztratí vlastní dvířka, nezávislá čela se nepoužijí.
 */
export function generateBoards(
  p: CorpusParams,
  spaces: SpaceNode,
  roles: Roles,
  noBack = false,
  faces?: FrontNode,
  sliding?: SlidingDoors,
): Gen[] {
  const t: Thick = (r) => (noBack && r === 'back' ? 0 : roleThickness(roles, r));
  const sl = sliding;
  const slide = sl && slideMeasures(sl, t('door'));
  const y0 = slide ? slide.body : hasFront(faces ?? spaces) ? t('door') : 0;
  const base: Ctx = { p, t, y0, D: p.depth, ...(slide && { topY: slide.topFace }) };
  const inner: Ctx = slide ? { ...base, y0: slide.inner } : base;
  const own = sl ? behindSliding(spaces) : spaces;
  const { lay, fr } = spaceFronts(inner, own);
  const face = !sl && faces ? faceFronts(base, faces) : undefined;
  const inside = face
    ? faceInside(base, lay.panels, face.cells)
    : lay.panels.flatMap((x) =>
        x.panel.front === 'drawers'
          ? drawerBoxes(inner, key(x.path), x.panel, x.rect, fr(x))
          : shelves(inner, x.path, x.rect, x.panel),
      );
  const wings = sl && slide ? slidingWings(base, sl, slide) : [];
  const front = face ? face.boards : lay.panels.flatMap((x) => fronts(inner, x.path, x.panel, fr(x)));
  // Předsazený sokl: líc podle čel nad soklem (STAV-nabytek 83); boky pak případně stojí na soklu.
  // Na nožkách: lišta za lícem čel o zapuštění (navrh-nozky S2), líc čel = plinthFace; stejně ustoupený sokl se zadaným
  // odsazením (maketa-menu-nabytku, Sokl a nohy › Ustoupení).
  const ctx: Ctx =
    p.plinthStyle === 'flush'
      ? { ...base, plinthY: plinthFace(base, front) }
      : p.plinthStyle === 'legs' || p.legs?.setback !== undefined
        ? { ...base, plinthY: Math.max(legsFace(base, front, wings), slide?.plinthFace ?? 0) }
        : slide
          ? { ...base, plinthY: slide.plinthFace }
          : base;
  return [
    ...carcass(ctx),
    ...plinth(ctx),
    ...fillerBoards(ctx),
    ...bars(inner, lay.bars, (path) => doubled(spaces, path)),
    ...inside,
    ...front,
    ...wings,
  ];
}

/** Rozložení přihrádek a obrys čela každé přihrádky (čela končí na své desce, u zdvojené na té své). */
export function spaceFronts(base: Ctx, spaces: SpaceNode) {
  const lay = layoutSpaces(base.p, spaces, base.t);
  const own = lay.bars.flatMap((b) => twin(base, b, doubled(spaces, b.path)));
  const fr = (x: (typeof lay.panels)[number]) => frontRect(base, x.panel, x.rect, own, lay.panels);
  return { lay, fr };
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
    (x) => x.panel.front === 'drawers' && lowestDrawer(x.panel, x.rect.z0, x.rect.z1) < MIN_DRAWER,
  );
  const ctx: Ctx = { p, t, y0: hasFront(spaces) ? t('door') : 0, D: p.depth };
  const noBox = layoutSpaces(p, spaces, t).panels.find(
    (x) => x.panel.front === 'drawers' && drawerBoxProblem(ctx, x.rect, x.panel),
  );
  const pulls = layoutSpaces(p, spaces, t).panels.find((x) => pulloutProblem(ctx, x.rect, x.panel));
  if (pulls && !small)
    return `Přihrádka ${pulls.path.map((i) => i + 1).join('.') || '1'}: ${pulloutProblem(ctx, pulls.rect, pulls.panel)}`;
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
  kit: KitSpec | null = kitOf(c),
): Cabinet {
  // Bok zkrácený nebo vyříznutý pro společný sokl se staví celý; úpravu dopočítá side-cuts.ts po příkazu.
  const whole = c.boards.filter((b) => !isKitGen(b.gen)).map(uncutBoard);
  const was = c.spaces ? whole : whole.filter((b) => b.gen);
  // Zamčené dílce se při změně rozměrů nebo tloušťky korpusu posunou a natáhnou s ním (follow.ts).
  const noBack = (c.removed ?? []).includes('back');
  const gen = {
    from: (p: CorpusParams, s: SpaceNode) => generateBoards(p, s, fromRoles, noBack, c.fronts, c.sliding),
    to: (p: CorpusParams, s: SpaceNode) => generateBoards(p, s, c.roles, noBack, c.fronts, c.sliding),
    rolesChanged: fromRoles !== c.roles,
  };
  const old = c.spaces ? followCorpus(was, c.corpus, corpus, spaces, gen) : was;
  // Police posazené do výšky drží jen výšku, zbytek jim určí přihrádka (placed-shelves.ts).
  const before = () => (c.corpus && c.spaces ? gen.from(c.corpus, c.spaces) : []);
  const placed = placedShelves(was, before);
  const free = relaxed(old, placed);
  const gone = new Set(c.removed ?? []);
  const kept = kit ? c.boards : [];
  const built = buildBoards(corpus, spaces, c.roles, free, gone, c.fronts, c.sliding, kept);
  const lay = layoutSpaces(corpus, spaces, (r) => roleThickness(c.roles, r)).panels;
  const boards = settled(built, old, placed, (k) => lay.find((x) => key(x.path) === k)?.rect);
  const extra = kit
    ? rebuildKit(kitFollowed(c, corpus, spaces, fromRoles, kit), corpus, kit, lay, boards, nextBoardId)
    : [];
  return withLedBays(c, withoutGoneBoards(c, { ...c, corpus, spaces, boards: [...boards, ...extra] }));
}

/** Zamčené dílce lavice a pultu jdou se změnou korpusu stejně jako dílce skříně (připomínka 2026-12-11 / 7). */
function kitFollowed(
  c: Cabinet,
  corpus: CorpusParams,
  spaces: SpaceNode,
  fromRoles: Cabinet['roles'],
  kit: KitSpec,
): Cabinet {
  const was = kitOf(c);
  if (!was) return c;
  const open = !!c.removed?.includes('bottom');
  const make = (roles: Roles, k: KitSpec) => (p: CorpusParams, s: SpaceNode) =>
    kitBoards(p, roles, k, layoutSpaces(p, s, (r) => roleThickness(roles, r)).panels, open);
  const rolesChanged = fromRoles !== c.roles || JSON.stringify(was) !== JSON.stringify(kit);
  const gen = { from: make(fromRoles, was), to: make(c.roles, kit), rolesChanged };
  const own = c.boards.filter((b) => isKitGen(b.gen));
  const moved = new Map(followCorpus(own, c.corpus, corpus, spaces, gen).map((b) => [b.id, b]));
  return { ...c, boards: c.boards.map((b) => moved.get(b.id) ?? b) };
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
  faces?: FrontNode,
  sliding?: SlidingDoors,
  reserved: readonly Board[] = [],
): Board[] {
  const byGen = new Map(old.filter((b) => b.gen).map((b) => [b.gen as string, b]));
  const out: Board[] = [];
  const fresh = generateBoards(p, spaces, roles, removed.has('back'), faces, sliding).filter(
    (g) => !removed.has(g.gen as string),
  );
  // Id dílců lavice a pultu (kit.ts) nesmí dostat nový dílec korpusu.
  const taken = [...old, ...reserved];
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

/** Police posazené do výšky (id dílců) podle dnešních přihrádek. */
export const placedOf = (c: Cabinet) => placedShelves(c.boards.map(uncutBoard), () => ownBoards(c));

/** Dílce, které by z dnešního korpusu a přihrádek vznikly bez ručních úprav. */
export const ownBoards = (c: Cabinet) =>
  c.corpus && c.spaces
    ? generateBoards(c.corpus, c.spaces, c.roles, !!c.removed?.includes('back'), c.fronts, c.sliding)
    : [];

/** Posazené police `ids` zpět do výšek, které měly v `was`. */
export function withPlaced(c: Cabinet, was: readonly Board[], ids: ReadonlySet<string>): Cabinet {
  const lay = laidSpaces(c).spaces;
  return { ...c, boards: settled(c.boards, was, ids, (k) => lay.find((x) => key(x.path) === k)?.rect) };
}

/** Přihrádky skříně s polohou (pro dotaz cabinet.spaces a editor). */
export function laidSpaces(c: Cabinet) {
  if (!c.corpus) return { spaces: [], splits: [], bars: [] };
  const t: Thick = (r) => roleThickness(c.roles, r);
  const lay = layoutSpaces(c.corpus, spacesOf(c), t);
  return { spaces: lay.panels, splits: lay.splits, bars: lay.bars };
}
