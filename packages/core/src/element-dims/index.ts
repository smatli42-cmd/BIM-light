// Dočasné kóty prvků v půdorysu – jedna cesta pro obrazovku, příkaz i dotaz AI (základy 6, 15, 20). Druh prvku =
// řádek tabulky: jak ho najít, změřit a posunout. Nábytek má vlastní cestu (furniture-dims).
import { findBeam } from '../beam/queries.ts';
import type { CommandContext } from '../commands/types.ts';
import { dormerElements, dormerHoles, dormerOf } from '../dormer/generate.ts';
import type { DraftOwner } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { gapShift } from '../temp-dims/gaps.ts';
import type { PieceGap } from '../temp-dims/types.ts';
import { moveSelection } from '../transform/registry.ts';
import type { SelectionKey } from '../transform/types.ts';
import { findRoof } from '../roof/queries.ts';
import { beamGaps } from './beam.ts';
import { drainGaps } from './drain.ts';
import { draftGaps, isDimmedDraft, symbolGaps } from './draft.ts';
import { beamMoveEffects } from './effects.ts';
import { electroGaps } from './electro.ts';
import { fixtureGaps, onStraightWall } from './fixture.ts';
import { isFreeRailing, railingGaps } from './railing.ts';
import { dormerGaps, roofWindowGaps, roofWindowShift } from './roof-plane.ts';
import { roofGaps } from './roof.ts';
import { stairGaps } from './stair.ts';

export type DimElementKind =
  | 'beam'
  | 'stair'
  | 'drain'
  | 'electro'
  | 'roofWindow'
  | 'dormer'
  | 'railing'
  | 'roof'
  | 'draft'
  | 'symbol'
  | 'fixture';

interface DimRule {
  /** Id prvku, který se měří a posouvá (u dílu vikýře vikýř); null = není to tento druh. */
  owner(m: Model, id: Id): Id | null;
  storey(m: Model, id: Id): Id | null;
  /** `around` = model okolí (při tažení se hýbe jen prvek, sousedé stojí). */
  gaps(m: Model, id: Id, around: Model): PieceGap[];
  /** Od osy by 0 dala osy na sebe nebo osu do líce; obrys jde s 0 přirazit. */
  readonly zero: boolean;
  /** Klíč výběru, kterým se prvek posouvá; vikýř má vlastní příkaz. */
  readonly key: SelectionKey | null;
  effects?(m: Model, id: Id): string[];
}

const some = <T>(x: T | undefined | null, f: (x: T) => PieceGap[]): PieceGap[] => (x ? f(x) : []);

/** Podlaží, na kterém kresba nebo značka leží; null = řez, výkres, razítko. */
const ownerStorey = (o: DraftOwner | undefined): Id | null => (o?.kind === 'storey' ? o.storeyId : null);

/** Vikýř podle svého id nebo podle dílu, který ještě řídí generátor (zamčený díl je samostatný prvek). */
function dormerIdOf(m: Model, id: Id): Id | null {
  if (m.dormers?.[id]) return id;
  const part = m.elements[id] ?? m.slabOpenings[id];
  return part?.generator && !part.generator.locked ? (dormerOf(m, id)?.id ?? null) : null;
}

function dormerEffects(m: Model, id: Id): string[] {
  const locked = [...dormerElements(m, id), ...dormerHoles(m, id)].some((p) => p.generator?.locked);
  return locked ? ['Ručně upravené (zamčené) díly vikýře zůstanou na místě'] : [];
}

const RULES: Readonly<Record<DimElementKind, DimRule>> = {
  // Vikýř první: jeho stěna, střecha a otvor jsou zároveň obyčejné prvky.
  dormer: {
    owner: dormerIdOf,
    storey: (m, id) => m.elements[m.dormers[id]?.roofId ?? '']?.storeyId ?? null,
    gaps: (m, id, around) => some(m.dormers[id], (d) => dormerGaps(m, d, around)),
    zero: true,
    key: null,
    effects: dormerEffects,
  },
  beam: {
    owner: (m, id) => findBeam(m, id)?.id ?? null,
    storey: (m, id) => findBeam(m, id)?.storeyId ?? null,
    gaps: (m, id, around) => some(findBeam(m, id), (b) => beamGaps(m, b, around)),
    zero: false,
    key: 'beamIds',
    effects: (m, id) => {
      const b = findBeam(m, id);
      return b ? beamMoveEffects(m, b) : [];
    },
  },
  stair: {
    owner: (m, id) => m.stairs?.[id]?.id ?? null,
    storey: (m, id) => m.stairs[id]?.storeyId ?? null,
    gaps: (m, id, around) => some(m.stairs[id], (s) => stairGaps(m, s, around)),
    zero: true,
    key: 'stairIds',
  },
  drain: {
    owner: (m, id) => m.drains?.[id]?.id ?? null,
    storey: (m, id) => m.drains[id]?.storeyId ?? null,
    gaps: (m, id, around) => some(m.drains[id], (d) => drainGaps(m, d, around)),
    zero: false,
    key: 'drainIds',
  },
  electro: {
    owner: (m, id) => m.electroElements?.[id]?.id ?? null,
    storey: (m, id) => m.electroElements[id]?.storeyId ?? null,
    gaps: (m, id, around) => some(m.electroElements[id], (el) => electroGaps(m, el, around)),
    zero: false,
    key: 'electroIds',
  },
  roofWindow: {
    owner: (m, id) => (m.slabOpenings[id]?.roofPlace ? id : null),
    storey: (m, id) => m.slabOpenings[id]?.storeyId ?? null,
    gaps: (m, id, around) => some(m.slabOpenings[id], (o) => roofWindowGaps(m, o, around)),
    zero: true,
    key: 'slabOpeningIds',
  },
  railing: {
    owner: (m, id) => {
      const r = m.railings?.[id];
      return r && isFreeRailing(r) ? id : null;
    },
    storey: (m, id) => m.railings[id]?.storeyId ?? null,
    gaps: (m, id, around) => some(m.railings[id], (r) => railingGaps(m, r, around)),
    zero: false,
    key: 'railingIds',
  },
  roof: {
    owner: (m, id) => findRoof(m, id)?.id ?? null,
    storey: (m, id) => findRoof(m, id)?.storeyId ?? null,
    gaps: (m, id, around) => some(findRoof(m, id), (r) => roofGaps(r, around)),
    zero: true,
    key: 'roofIds',
  },
  draft: {
    owner: (m, id) => (isDimmedDraft(m.drafts?.[id]) ? id : null),
    storey: (m, id) => ownerStorey(m.drafts[id]?.owner),
    gaps: (m, id, around) => some(m.drafts[id], (d) => draftGaps(d, around)),
    zero: true,
    key: 'draftIds',
  },
  fixture: {
    owner: (m, id) => (onStraightWall(m, m.items?.[id]) ? id : null),
    storey: (m, id) => m.items[id]?.storeyId ?? null,
    gaps: (m, id, around) => some(m.items[id], (it) => fixtureGaps(m, it, around)),
    zero: false,
    key: 'itemIds',
  },
  symbol: {
    owner: (m, id) => (ownerStorey(m.symbols?.[id]?.owner) ? id : null),
    storey: (m, id) => ownerStorey(m.symbols[id]?.owner),
    gaps: (m, id, around) => some(m.symbols[id], (s) => symbolGaps(m, s, around)),
    zero: true,
    key: 'symbolIds',
  },
};

export interface DimElement {
  readonly kind: DimElementKind;
  /** Prvek, který se posouvá (u dílu vikýře vikýř). */
  readonly id: Id;
}

/** Prvek, který má tyto kóty; null = jiný prvek. */
export function dimElement(m: Model, id: Id): DimElement | null {
  for (const kind of Object.keys(RULES) as DimElementKind[]) {
    const owner = RULES[kind].owner(m, id);
    if (owner) return { kind, id: owner };
  }
  return null;
}

export function dimElementStorey(m: Model, id: Id): Id | null {
  const e = dimElement(m, id);
  return e && RULES[e.kind].storey(m, e.id);
}

/** Odstupy prvku na strany; `around` = model okolí (při tažení se hýbe jen prvek, sousedé stojí). */
export function elementGaps(m: Model, id: Id, around: Model = m): PieceGap[] {
  const e = dimElement(m, id);
  return e ? RULES[e.kind].gaps(m, e.id, around) : [];
}

/** Co se posunem prvku změní kromě polohy (věty pro hlášku a pro AI). */
export function elementMoveEffects(m: Model, id: Id): string[] {
  const e = dimElement(m, id);
  return (e && RULES[e.kind].effects?.(m, e.id)) || [];
}

export const gapAllowsZero = (kind: DimElementKind) => RULES[kind].zero;

/** Posune prvek tak, aby odstup `g` měl hodnotu `value` – stejně jako tažení; vikýř posouvá `dormer` (along). */
export function moveToGap(
  m: Model,
  e: DimElement,
  g: PieceGap,
  value: number,
  ctx: CommandContext,
  dormer: (id: Id, along: number) => Model,
): Model {
  const { key } = RULES[e.kind];
  const d = m.dormers[e.id];
  if (!key) return d ? dormer(e.id, d.along + (g.side === 'right' ? 1 : -1) * (g.value - value)) : m;
  const o = m.slabOpenings[e.id];
  const v = e.kind === 'roofWindow' && o ? roofWindowShift(m, o, g, value) : gapShift(g, value);
  return moveSelection(m, { [key]: [e.id] }, { ...v, z: 0 }, ctx);
}
