// Jak se spodní skříňka přizpůsobí spotřebiči (navrh-linka-spotrebice 3): trouba (a ostatní s vlastním čelem) dostane
// nahoře niku podle svého návodu a pod ní zásuvku, bez zad a se vzduchem vzadu; myčka udělá ze skříňky místo v lince.
// Skříňka, která spotřebiči už sedí, se nepřestavuje. Vysoké, horní a už obsazené skříňky zůstávají na výběru přihrádky.
import { BAY_CLEARANCE } from '../cabinet/bay.ts';
import { kitOf } from '../cabinet/kit.ts';
import { MIN_DRAWER, MIN_SPACE, spacesOf, spacesProblem } from '../cabinet/spaces.ts';
import type { Cabinet, CabinetSpace, CorpusParams, SpaceNode } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import { faceOf, slotOf } from '../item/mount-types.ts';
import type { ItemType } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { freeSpaces } from './fit.ts';
import { hostSlot } from './host.ts';
import { widthFix, widthFor, type ApplianceProblem } from './problems.ts';
import type { ApplianceNiche, NicheRange } from './types.ts';

/** Mezera za dnem a policemi pod troubou (mm; výrobci chtějí aspoň 20). */
export const OVEN_BACK_GAP = 50;
/** Spodní skříňka: do této výšky se přestavuje sama (vysoké skříně až potom). */
const LOW = 1200;

export interface Arrangement {
  /** `bay` = místo pro myčku, `niche` = nová nika a zásuvka, `open` = jen bez zad (vnitřek zůstane). */
  readonly kind: 'bay' | 'niche' | 'open';
  readonly corpus: CorpusParams;
  readonly spaces: SpaceNode;
  /** Přihrádka pro spotřebič. */
  readonly path: readonly number[];
}

const within = (v: number, r: NicheRange) => v >= r.min - 0.5 && v <= r.max + 0.5;

/** Spotřebič, který stojí v lince místo skříňky: nízký, s čelem z nábytku (myčka). */
export const isBayAppliance = (t: Pick<ItemType, 'appliance'>): boolean =>
  t.appliance?.front === 'integrated' && (t.appliance.niche?.height.max ?? Infinity) <= LOW;

/** Je nad skříňkou v desce dřez, nebo je to skříňka pod dřez (lišty a výřez pro sifon)? */
export function underSink(m: Model, c: Cabinet): boolean {
  if (c.corpus?.top === 'rails' && c.boards.some((b) => b.role === 'back' && b.cutouts?.length)) return true;
  return Object.values(m.items).some((it) => {
    const h = faceOf(it)?.host;
    return !!h && 'worktop' in h && h.cabinet === c.id && m.itemTypes[it.typeId]?.function === 'fixture';
  });
}

const isLow = (c: Cabinet) =>
  !!c.corpus && c.kind !== 'table' && !c.shared && !kitOf(c) && c.elevation < 1 && c.corpus.height <= LOW;

/** Volné přihrádky, kam spotřebič sedí šířkou i výškou; nejnižší první. */
function fitting(m: Model, c: Cabinet, n: ApplianceNiche, except?: Id) {
  if (c.corpus?.bay) return [];
  return freeSpaces(m, c.id, except)
    .filter((s) => within(s.rect.x1 - s.rect.x0, n.width) && within(s.rect.z1 - s.rect.z0, n.height))
    .sort((a, b) => a.rect.z0 - b.rect.z0);
}

/** Úchytka prvního čela skříňky – nové čelo ji převezme. */
export function handleOf(n: SpaceNode): Pick<CabinetSpace, 'handle' | 'styleId'> {
  if (n.kind === 'panel')
    return n.front !== 'none' && n.front !== 'filler'
      ? { ...(n.handle && { handle: n.handle }), ...(n.styleId && { styleId: n.styleId }) }
      : {};
  return n.children.map(handleOf).find((x) => Object.keys(x).length > 0) ?? {};
}

/** Proč myčka do skříňky nejde (nic se nepřestaví), s tlačítkem na správnou šířku; null = jde. */
export function bayRefusal(
  m: Model,
  t: Pick<ItemType, 'appliance' | 'name'>,
  cabinetId: Id,
): ApplianceProblem | null {
  const c = m.cabinets[cabinetId];
  const n = t.appliance?.niche;
  if (!c?.corpus || !n || !isBayAppliance(t) || !isLow(c) || c.corpus.bay) return null;
  // Skříňka, do které myčka sedí (starší 636 bez soklu), se nechá být.
  if (fitting(m, c, n).length) return null;
  if (underSink(m, c)) return { message: 'Skříňka je pod dřezem – myčku dejte do sousední skříňky' };
  if (within(c.corpus.width, n.width)) return null;
  const width = widthFor(c, n, true);
  return {
    message: `Myčka potřebuje šířku ${width}, skříňka má ${Math.round(c.corpus.width)}`,
    fix: widthFix(m, c, width),
  };
}

function bayOf(c: Cabinet, k: CorpusParams): Arrangement {
  const { top: _t, backGap: _g, fillers: _f, hinge: _h, ...rest } = k;
  const { handle, ...look } = handleOf(spacesOf(c));
  // Dveře myčky se sklápějí: úchytka vodorovně nahoře, i když ji měla dvířka svisle.
  const spaces: CabinetSpace = {
    ...{ kind: 'panel', shelves: 0, front: 'integrated', ...look },
    ...(handle && { handle: { ...handle, orient: 'horizontal', place: 'top' } }),
  };
  return {
    kind: 'bay',
    corpus: { ...rest, shelves: 0, doors: 0, bay: { clearance: BAY_CLEARANCE } },
    spaces,
    path: [],
  };
}

/** Úchytka pro zásuvku pod troubou; prázdné místo po myčce si drží její úchytku, jen bez polohy sklopných dveří. */
function drawerLook(c: Cabinet): Pick<CabinetSpace, 'handle' | 'styleId'> {
  const n = spacesOf(c);
  if (!c.corpus?.bay || n.kind !== 'panel') return handleOf(n);
  const { orient: _o, place: _p, ...handle } = n.handle ?? {};
  return { ...(n.handle && { handle }), ...(n.styleId && { styleId: n.styleId }) };
}

/** Korpus pro troubu: lišty místo stropu, dno a police kratší vzadu. */
const ovenCorpus = ({ bay: _b, ...k }: CorpusParams): CorpusParams => ({
  ...k,
  top: 'rails',
  backGap: k.backGap ?? OVEN_BACK_GAP,
});

/** Nika nahoře (střed povoleného rozsahu), pod ní zásuvka; nízký zbytek jen výplň, žádný = jediná přihrádka. */
function nicheOf(c: Cabinet, k: CorpusParams, n: ApplianceNiche): Arrangement | null {
  const s = c.roles.carcass.thickness;
  const clear = k.height - k.plinth - 2 * s;
  const niche: CabinetSpace = { kind: 'panel', shelves: 0, front: 'none' };
  const corpus = { ...ovenCorpus(k), shelves: 0, doors: 0 as const };
  if (within(clear, n.height)) return { kind: 'niche', corpus, spaces: niche, path: [] };
  const high = Math.round((n.height.min + n.height.max) / 2);
  const rest = clear - high - s;
  if (rest < MIN_SPACE) return null;
  const below: CabinetSpace =
    rest < MIN_DRAWER
      ? { kind: 'panel', shelves: 0, front: 'filler' }
      : {
          kind: 'panel',
          shelves: 0,
          front: 'drawers',
          drawers: rest > 400 ? 2 : 1,
          ...drawerLook(c),
        };
  const spaces: SpaceNode = {
    kind: 'split',
    dir: 'rows',
    sizes: [high, null],
    children: [niche, below],
    bar: null,
  };
  return spacesProblem(corpus, spaces, c.roles) ? null : { kind: 'niche', corpus, spaces, path: [0] };
}

/**
 * Jak skříňku `cabinetId` upravit pro spotřebič typu `t`; null = nechat být a vybrat přihrádku. `path` = přihrádka,
 * která má přednost, když se do ní spotřebič vejde.
 */
export function arrangeFor(
  m: Model,
  t: Pick<ItemType, 'appliance'>,
  cabinetId: Id,
  path?: readonly number[],
  except?: Id,
): Arrangement | null {
  const c = m.cabinets[cabinetId];
  const [n, k] = [t.appliance?.niche, c?.corpus];
  if (!c || !k || !n || !isLow(c)) return null;
  const others = Object.values(m.items).some((it) => it.id !== except && slotOf(it)?.cabinetId === c.id);
  if (others) return null;
  const fits = fitting(m, c, n, except);
  const own = fits.find((s) => path && s.path.join() === path.join()) ?? fits[0];
  if (isBayAppliance(t)) return k.bay || own ? null : bayOf(c, k);
  if (t.appliance?.front !== 'own') return null;
  // Pod dřezem a za posuvnými dveřmi zůstane skříňka, jak je.
  if (!own) return underSink(m, c) || c.sliding ? null : nicheOf(c, k, n);
  const slot = hostSlot(m, { cabinetId: c.id, path: own.path });
  if (!slot || slot.depth >= n.depth - 0.5 || c.sliding || c.removed?.includes('back')) return null;
  return { kind: 'open', corpus: ovenCorpus(k), spaces: spacesOf(c), path: own.path };
}

/** Má skříňka vnitřek, vlastní čela, posuvné dveře nebo ruční dílce, o které přestavba přijde? */
export function hasInside(c: Cabinet): boolean {
  const n = spacesOf(c);
  if (c.sliding || c.fronts || c.boards.some((b) => !b.gen)) return true;
  return (
    n.kind === 'split' || n.shelves > 0 || !!n.rails?.length || !['none', 'integrated'].includes(n.front)
  );
}
