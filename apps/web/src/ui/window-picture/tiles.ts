// Dlaždice voleb (docs/maketa-editor-typu.md, část 3): výřezy stejných kreseb jako velký náhled, na pevném
// ukázkovém typu – dlaždice tak ukazuje jen svou volbu, ne rozdíly upravovaného typu.
import {
  panel,
  split,
  STRAIGHT,
  templateByKey,
  typeFromTemplate,
  type Hinge,
  type Operation,
  type PlacementRef,
  type Reveal,
  type RoofRevealPlane,
  type RoofWindowSpec,
  type WindowShape,
  type WindowShapeKind,
  type WindowType,
} from '@bim-light/core';
import { miniature } from './elev.ts';
import { planTile } from './plan.ts';
import { roofTile } from './roof-section.ts';
import { sectionTile } from './section.ts';

/** Typ ze šablony jen pro obrázek (není v modelu). */
export function sampleType(key: string, patch: Partial<WindowType> = {}): WindowType {
  const t = templateByKey(key);
  if (!t) throw new Error(`Šablona ${key} chybí`);
  return { ...typeFromTemplate(t), id: `picture-${key}`, mark: '', ...patch };
}

/** Obrázek se kreslí jednou; klíč = druh dlaždice a volba. */
const memo = new Map<string, string>();
function keep(key: string, draw: () => string): string {
  const known = memo.get(key);
  if (known) return known;
  const svg = draw();
  memo.set(key, svg);
  return svg;
}

const window2 = (patch: Partial<WindowType> = {}) =>
  sampleType('okno-2k', { placement: { ref: 'core', offset: 0 }, ...patch });
const door = () =>
  sampleType('dvere-vchodove', {
    joint: 10,
    placement: { ref: 'core', offset: 0 },
    frame: { width: 80, depth: 90, sash: 0, color: '', materialName: '' },
  });

export const templateTile = (key: string): string =>
  keep(`tpl ${key}`, () => miniature(sampleType(key), 64, 56, { pad: 4 }));

export function operationTile(op: Operation, hinge: Hinge): string {
  return keep(`op ${op} ${hinge}`, () => {
    const isDoor = op === 'door' || op === 'door-slide';
    const base = sampleType(isDoor ? 'dvere-1k' : 'okno-1k');
    const size = isDoor ? { width: 800, height: 1500 } : { width: 800, height: 1000 };
    const grid = panel(op, hinge, isDoor ? 'solid' : 'glass');
    const hardware = { ...base.hardware, handleHeight: isDoor ? 750 : 0 };
    return miniature({ ...base, ...size, grid, hardware }, 46, 52, { lvl: 1, pad: 4 });
  });
}

const SHAPES: Readonly<Record<WindowShapeKind, WindowShape>> = {
  rect: { kind: 'rect' },
  arch: { kind: 'arch' },
  segment: { kind: 'segment', rise: 220 },
  slope: { kind: 'slope', rise: 380, high: 'left' },
  round: { kind: 'round' },
};
export const shapeTile = (kind: WindowShapeKind): string =>
  keep(`shape ${kind}`, () => {
    const size = kind === 'round' ? { width: 1000, height: 1000 } : { width: 900, height: 1250 };
    const t = sampleType('okno-1k', { ...size, grid: panel('fixed'), shape: SHAPES[kind] });
    return miniature(t, 46, 52, { lvl: 1, pad: 4 });
  });

/** Dělení pole: sloupek, štulp, příčka. */
export const joinTile = (kind: 'bar' | 'stulp' | 'row'): string =>
  keep(`join ${kind}`, () => {
    const grid =
      kind === 'row'
        ? split('rows', [panel('fixed'), panel('fixed')], [380, null])
        : split(
            'cols',
            [panel('turn', 'left'), panel('turn', 'right')],
            [null, null],
            kind === 'stulp' ? 0 : null,
          );
    return miniature(sampleType('okno-1k', { width: 1000, height: 1100, grid }), 46, 52, { lvl: 1, pad: 4 });
  });

export const placeTile = (ref: PlacementRef): string =>
  keep(`place ${ref}`, () => {
    const placement = { ref, offset: ref === 'exterior' ? 40 : 0 };
    return planTile(window2({ placement, insulationOverlap: ref === 'core' ? 30 : 0 }), 78, 68);
  });

export const revealTile = (side: 'exterior' | 'interior', kind: Reveal['kind']): string =>
  keep(`reveal ${side} ${kind}`, () => {
    const depth = kind === 'rebate' ? (side === 'exterior' ? 100 : 120) : 0;
    const r: Reveal = { ...STRAIGHT, kind, width: kind === 'splay' ? 110 : 60, depth };
    const reveals = { exterior: STRAIGHT, interior: STRAIGHT, [side]: r };
    const placement = { ref: 'center', offset: 0 } as const;
    return planTile(window2({ placement, insulationOverlap: 0, reveals }), 104, 76);
  });

export const lintelTile = (on: boolean): string =>
  keep(`lintel ${on}`, () => {
    const t = window2();
    return sectionTile(t.lintel ? { ...t, lintel: { ...t.lintel, on } } : t, 'head', 84, 60);
  });

export const thresholdTile = (threshold: number): string =>
  keep(`threshold ${threshold}`, () =>
    sectionTile({ ...door(), door: { leaf: 70, threshold } }, 'floor', 84, 52),
  );

const roofWindow = (patch: Partial<RoofWindowSpec>): WindowType => {
  const t = sampleType('stresni-kyvne-78x118');
  return t.roof ? { ...t, roof: { ...t.roof, ...patch } } : t;
};
export const mountTile = (mount: 'standard' | 'recessed'): string =>
  keep(`mount ${mount}`, () => roofTile(roofWindow({ mount }), [44, 118], 84, 62));
export const flashingTile = (flashing: RoofWindowSpec['flashing']): string =>
  keep(`flash ${flashing}`, () => roofTile(roofWindow({ flashing }), [44, 118], 84, 62));
export const controlTile = (control: RoofWindowSpec['control']): string =>
  keep(`control ${control}`, () =>
    roofTile(roofWindow({ control }), control === 'top' ? [172, 40] : [60, 110], 84, 62),
  );
export const roofRevealTile = (at: 'top' | 'bottom', plane: RoofRevealPlane): string =>
  keep(`roof-reveal ${at} ${plane}`, () => {
    const reveal = { top: 'horizontal', bottom: 'vertical', [at]: plane } as RoofWindowSpec['reveal'];
    return roofTile(roofWindow({ reveal }), at === 'top' ? [172, 34] : [40, 124], 84, 62);
  });
