// Údaje zařizovacího předmětu do výpisu a legendy (docs/navrh-zarizovaci-predmety.md kap. 6, Z6): popis složený z druhu
// a měr, rozměry, výška a připojení. Vlastní popis typu má přednost. Dimenze odpadů jsou obvyklé hodnoty, výrobek je
// může mít jiné – pak se napíšou do popisu.
import { formatLength, groupThousands } from '../dimension/format.ts';
import { itemFrame, itemShape, itemTemplateOf } from '../item/frame.ts';
import { productOf } from '../item/product.ts';
import { STACKED_DRYER } from '../item/stacked.ts';
import { builtinOf } from '../item/template-for.ts';
import { fullParams } from '../item/templates/index.ts';
import { LID_TOP } from '../item/templates/toilets.ts';
import type { Item, ItemParams, ItemShape, ItemType } from '../item/types.ts';
import type { Model } from '../model/types.ts';

export interface ListFacts {
  readonly description: string;
  readonly dims: string;
  readonly top: string;
  readonly connections: string;
}

/** Údaj, který předmět nemá. */
const NONE = '–';
const mm = (v: number) => groupThousands(formatLength(Math.round(v)));
const by = (...v: number[]) => v.map(mm).join(' × ');

interface Piece {
  readonly p: ItemParams;
  readonly s: ItemShape;
  readonly type: ItemType;
  /** Spodek kusu nad podlahou. */
  readonly lift: number;
}

const n = (p: ItemParams, k: string): number => (typeof p[k] === 'number' ? (p[k] as number) : 0);
const on = (p: ItemParams, k: string) => n(p, k) !== 0;

interface Spec {
  /** Druh slovy; bez něj název šablony. */
  readonly name?: string | ((x: Piece) => string);
  readonly more?: (x: Piece) => readonly string[];
  readonly dims?: (x: Piece) => string;
  /** Výška nad podlahou; chybí = předmět ji nemá a rozměry jsou tři. */
  readonly top?: (x: Piece) => number | null;
  readonly pipes?: string | ((x: Piece) => string);
}

const flat = ({ s }: Piece) => by(s.width, s.depth);
const front = ({ s }: Piece) => by(s.width, s.height);
const rim = ({ p, lift }: Piece) => n(p, 'rim') + lift;
const upper = ({ s, lift }: Piece) => s.height + lift;
const seat = ({ p, lift }: Piece) => n(p, 'seat') + lift;
/** Závěsné WC má jako výšku hranu mísy, ne sedátko nad ní. */
const bowl = (x: Piece) => seat(x) - LID_TOP;
const deckTap = ({ p }: Piece) => (on(p, 'tap') ? ['baterie stojánková'] : []);
const basinPipes = 'S, T, K DN 40';

const BASIN: Spec = { more: deckTap, dims: flat, top: rim, pipes: basinPipes };
const inTop = (over: string, flush: string, under: string) => (x: Piece) =>
  x.s.seat?.kind === 'under' ? under : x.s.seat?.kind === 'recessed' ? flush : over;
const TOP: Spec = { dims: flat, top: upper, pipes: basinPipes };
const BATH: Spec = { dims: flat, top: upper, pipes: 'K DN 50' };

const glass = ({ p, s }: Piece): string[] => {
  if (p['pane'] === 'Bez') return [];
  const door = p['pane'] === 'S dveřmi' ? ` s dveřmi ${mm(n(p, 'door'))}` : '';
  return [`zástěna${door} ${by(s.depth, n(p, 'height'))}`];
};
const SHOWER: Spec = {
  more: (x) => [...glass(x), ...(x.p['tap'] === 'Bez' ? [] : ['baterie nástěnná'])],
  dims: flat,
  top: ({ p, lift }) => (p['tap'] === 'Bez' ? null : n(p, 'axis') + lift),
  pipes: ({ p }) => (p['tap'] === 'Bez' ? 'K DN 50' : 'S, T, K DN 50'),
};
const TAP: Spec = {
  more: ({ p }) => [
    ...(on(p, 'shower') ? ['hlavová sprcha'] : []),
    ...(on(p, 'hand') ? ['ruční sprcha'] : []),
  ],
  dims: () => NONE,
  top: ({ p, lift }) => n(p, 'axis') + lift,
  pipes: 'S, T',
};

/** Připojení pračky a sušičky podle přípojek typu. */
const PIPE = { water: 'S', drain: 'K DN 40', '230V': '230 V', '400V': '400 V' } as const;
const pipesOf = (has: readonly string[]) =>
  (['water', 'drain', '230V', '400V'] as const)
    .filter((k) => has.includes(k))
    .map((k) => PIPE[k])
    .join(', ');
const machine = ({ type }: Piece) => pipesOf(type.appliance?.connections ?? []);

const SPECS: Readonly<Record<string, Spec>> = {
  washbasin: { ...BASIN, name: 'Umyvadlo závěsné' },
  washbasinDouble: {
    ...BASIN,
    more: ({ p }) => (on(p, 'tap') ? ['2 baterie stojánkové'] : []),
    pipes: `2× (${basinPipes})`,
  },
  washbasinTop: {
    ...TOP,
    name: inTop('Umyvadlová mísa na desku', 'Umyvadlová mísa zapuštěná', 'Umyvadlo pod desku'),
  },
  washbasinInset: { ...TOP, name: inTop('Umyvadlo na desku', 'Umyvadlo zapuštěné', 'Umyvadlo pod desku') },
  sink: { ...TOP, name: inTop('Dřez na desku', 'Dřez do desky', 'Dřez pod desku'), pipes: 'S, T, K DN 50' },
  kitchenSink: {
    ...{ ...TOP, more: deckTap, pipes: 'S, T, K DN 50' },
    name: ({ p }) => `Dřez s odkapem ${p['drainer'] === 'Vlevo' ? 'vlevo' : 'vpravo'}`,
  },
  wc: { dims: flat, top: seat, pipes: 'S, K DN 110' },
  wcWall: {
    name: ({ p }) => (on(p, 'flush') ? 'WC závěsné s předstěnovou nádržkou' : 'WC závěsné'),
    ...{ dims: flat, top: bowl, pipes: 'S, K DN 90' },
  },
  bidetWall: BASIN,
  bidet: BASIN,
  bathtub: { ...BATH, name: 'Vana vestavěná' },
  bathtubFree: { ...BATH, name: 'Vana volně stojící' },
  bathtubCorner: BATH,
  shower: { ...SHOWER, name: ({ p }) => `Sprcha se žlabem ${mm(n(p, 'channel'))}` },
  showerTray: SHOWER,
  showerScreen: {
    name: ({ p }) =>
      p['pane'] === 'S dveřmi' ? `Sprchová zástěna s dveřmi ${mm(n(p, 'door'))}` : 'Sprchová zástěna pevná',
    dims: ({ s, p }) => by(s.depth, n(p, 'height')),
  },
  tapWall: { ...TAP, name: 'Baterie nástěnná' },
  tapConcealed: { ...TAP, name: 'Baterie podomítková' },
  // Připojuje se na ventily umyvadla, ty má umyvadlo.
  tapDeck: { dims: () => NONE },
  slopSink: { name: 'Výlevka s mřížkou', dims: flat, top: rim, pipes: 'K DN 110' },
  washer: {
    name: ({ p }) => (on(p, 'stack') ? 'Pračka, na ní sušička' : 'Pračka volně stojící'),
    dims: ({ s, p }) => by(s.width, s.depth, n(p, 'height')),
    pipes: machine,
  },
  dryer: { name: 'Sušička volně stojící', pipes: machine },
  towelRadiator: { name: 'Otopný žebřík', dims: front, pipes: 'topení' },
  radiator: { dims: front, pipes: 'topení' },
};

function describe(x: Piece, spec: Spec, template: string): string {
  // Přejmenovaný typ si svůj název nechá, míry se k němu připíšou.
  const name = typeof spec.name === 'function' ? spec.name(x) : (spec.name ?? template);
  const parts = [x.type.name === template ? name : x.type.name, ...(spec.more?.(x) ?? [])];
  // Míra „1 200 × 2 000“ se v úzkém sloupci nerozlomí.
  return parts.join(', ').replace(/(?<=\d) (?=[\d×])|(?<=×) /g, '\u00a0');
}

function pieceOf(m: Model, it: Item) {
  const [t, type, s] = [itemTemplateOf(m, it), m.itemTypes?.[it.typeId], itemShape(m, it)];
  if (!t || !type || !s) return null;
  const spec = SPECS[builtinOf(type.source) ?? ''] ?? {};
  const floor = m.storeys[it.storeyId]?.elevation ?? 0;
  const x: Piece = { p: fullParams(t, it.params), s, type, lift: itemFrame(m, it, s.width).z0 - floor };
  return { x, spec, template: t.name };
}

/** Popis složený z druhu a měr, i když má typ vlastní (panel ukazuje, co se použije bez něj). */
export function composedDescription(m: Model, it: Item): string {
  const o = pieceOf(m, it);
  return o ? describe(o.x, o.spec, o.template) : '';
}

/** Údaje sušičky na pračce: je stejně velká, má vlastní řádek výpisu. */
export function dryerFacts(m: Model, it: Item): ListFacts | null {
  const o = pieceOf(m, it);
  if (!o) return null;
  const { s, p } = o.x;
  return {
    description: 'Sušička na pračce',
    dims: by(s.width, s.depth, n(p, 'height')),
    top: NONE,
    connections: pipesOf(STACKED_DRYER.connections),
  };
}

/** Údaje do výpisu; null = kus nemá platný typ nebo tvar. */
export function listFacts(m: Model, it: Item): ListFacts | null {
  const o = pieceOf(m, it);
  if (!o) return null;
  const { x, spec } = o;
  const top = spec.top?.(x) ?? null;
  const pipes = typeof spec.pipes === 'function' ? spec.pipes(x) : spec.pipes;
  return {
    description: productOf(x.type).description || describe(x, spec, o.template),
    dims: spec.dims?.(x) ?? by(x.s.width, x.s.depth, x.s.height),
    top: top === null ? NONE : mm(top),
    connections: pipes || NONE,
  };
}
