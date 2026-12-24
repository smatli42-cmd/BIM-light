// Styl čela (atyp A3c): šablony knihovny a styl platný pro dílec čela. Pole čela s `styleId` vezme styl
// z `model.frontStyles`; prosklená dvířka E4c (`glazing`) jsou totéž co rámový styl s výplní sklo (spoj na
// tupo bez čepu), takže tělesa, kresba i výpis jdou jednou cestou (front-style-pieces.ts).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { frontCellOf } from './front-grid.ts';
import type { FrontStyle, FrontStyleSpec } from './front-style-types.ts';
import type { CabinetGlazing } from './glazing.ts';
import { isFront } from './roles.ts';
import type { Board, Cabinet } from './types.ts';

export const FRONT_STYLE_LIBRARY = 'bim-light-styly-cel';

export interface FrontStyleTemplate {
  readonly key: string;
  readonly name: string;
  /** Klíč materiálu čela a vlysů v knihovně materiálů; chybí = materiál role čela. */
  readonly material?: string;
  /** Klíč materiálu výplně (deska, lamely); chybí = materiál vlysů. Sklo bere materiál podle druhu skla. */
  readonly infillMaterial?: string;
  readonly spec: FrontStyleSpec;
}

const frame = (stile: number, joint: 'miter' | 'butt', tenon: number) =>
  ({ kind: 'frame', stile, rail: stile, joint, tenon }) as const;

/** Vestavěné šablony stylů čel (vymyšlené obecné druhy). */
export const FRONT_STYLE_TEMPLATES: readonly FrontStyleTemplate[] = [
  { key: 'hladke', name: 'Hladké', spec: { kind: 'solid' } },
  {
    key: 'ramove-dub',
    name: 'Rámová – dub',
    material: 'oak-solid',
    infillMaterial: 'mdf-oak',
    spec: { ...frame(60, 'miter', 0), infill: { kind: 'panel', thickness: 6 } },
  },
  {
    key: 'ramove-cep',
    name: 'Rámová na čep',
    spec: { ...frame(70, 'butt', 10), infill: { kind: 'panel', thickness: 6 } },
  },
  {
    key: 'ramove-sklo',
    name: 'Rámová se sklem',
    spec: { ...frame(60, 'butt', 0), infill: { kind: 'glass', glass: 'clear', thickness: 4 } },
  },
  {
    key: 'ramove-lamely',
    name: 'Rámová s lamelami',
    material: 'oak-solid',
    spec: { ...frame(60, 'miter', 0), infill: { kind: 'slats', width: 30, gap: 10, thickness: 10 } },
  },
  { key: 'celosklenene', name: 'Celoskleněné', spec: { kind: 'glass', glass: 'clear', thickness: 6 } },
];

export const frontStyleTemplate = (key: string) => FRONT_STYLE_TEMPLATES.find((t) => t.key === key);

/** Styl čela platný pro dílec: přiřazený styl, nebo prosklení dvířek E4c převedené na styl. */
export type ResolvedFrontStyle = FrontStyleSpec & { readonly materialId?: Id | null };

/** Prosklení dvířek E4c jako styl: rámová = vlysy na tupo + výplň sklo, celoskleněná = styl sklo. */
export function glazingStyle(g: CabinetGlazing): ResolvedFrontStyle {
  const mat = g.materialId !== undefined ? { materialId: g.materialId } : {};
  if (g.kind === 'frameless') return { kind: 'glass', glass: g.glass, thickness: g.thickness, ...mat };
  return {
    kind: 'frame',
    stile: g.stile,
    rail: g.rail,
    joint: 'butt',
    tenon: 0,
    infill: { kind: 'glass', glass: g.glass, thickness: g.glassThickness, ...mat },
  };
}

/**
 * Styl čela dílce (dvířka a čela zásuvek); null = obyčejné plné čelo. Hladký styl bez vlastního materiálu
 * je totéž co žádný styl. Bez modelu jen prosklení E4c.
 */
export function frontStyleOf(
  model: Model | undefined,
  c: Pick<Cabinet, 'fronts' | 'spaces'>,
  b: Board,
): ResolvedFrontStyle | null {
  if (!isFront(b)) return null;
  const cell = frontCellOf(c, b);
  if (!cell) return null;
  const s: FrontStyle | undefined = cell.styleId ? model?.frontStyles[cell.styleId] : undefined;
  if (s) return s.kind === 'solid' && !s.materialId ? null : s;
  return b.role === 'door' && cell.glazing ? glazingStyle(cell.glazing) : null;
}

/** Čelo složené z kusů (rám, sklo); hladký styl mění jen materiál, dílec zůstává s výřezy i tvarem. */
export const isBuiltFront = (s: ResolvedFrontStyle | null) => !!s && s.kind !== 'solid';

/** Materiály čel se stylem a prosklených dvířek skříně (funkce grafiky, výkaz materiálů). */
export function frontStyleMaterialIds(model: Model | undefined, c: Cabinet): Id[] {
  return c.boards.flatMap((b) => {
    const s = frontStyleOf(model, c, b);
    const ids = [s?.materialId, s?.kind === 'frame' ? s.infill.materialId : null];
    return ids.filter((x): x is Id => !!x);
  });
}

/** Počet polí čel skříně (přihrádky i nezávislá čela), která styl používají. */
export function frontStyleFieldCount(c: Pick<Cabinet, 'spaces' | 'fronts'>, styleId: Id): number {
  const count = (n: unknown): number => {
    const x = n as { kind?: string; styleId?: Id; children?: readonly unknown[] };
    if (x.kind === 'panel') return x.styleId === styleId ? 1 : 0;
    return (x.children ?? []).reduce<number>((a, ch) => a + count(ch), 0);
  };
  return (c.spaces ? count(c.spaces) : 0) + (c.fronts ? count(c.fronts) : 0);
}
