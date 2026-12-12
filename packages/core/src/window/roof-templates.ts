// Šablony střešních oken (návrh střešních oken 3.1, 3.7): obecné druhy a běžné rozměry rámu 55–134 × 78–160 cm,
// vše vymyšlené, bez katalogů výrobců (repo je veřejné). Rozměr typu je stavební otvor = rám + 2 × spára.
// Kód výrobku si uživatel napíše do typu (roof.code, props.product).
import { panel } from '../panel-grid/types.ts';
import type { WindowTemplate } from './templates.ts';
import type { RoofWindowSpec } from './types.ts';

/** Spára mezi rámem střešního okna a stavebním otvorem (mm, montážní otvor o 40–60 mm větší než rám). */
export const ROOF_JOINT = 25;
/**
 * Rám střešního okna (Rozhodl Code 49, měřítko z technického listu kyvného okna): dřevo, profil 45 mm,
 * hloubka kolmo ke střeše 130 mm; křídlo 45 mm (průhled 78/118 ≈ 600 × 1000 mm).
 */
export const ROOF_FRAME = { width: 45, depth: 130, color: '#d9bf94', materialName: 'dřevo', sash: 45 };

const SPEC: RoofWindowSpec = {
  reveal: { top: 'horizontal', bottom: 'vertical' },
  flashing: 'profiled',
  slopeMin: 15,
  slopeMax: 90,
  control: 'top',
  code: '',
};

const roofTpl = (
  key: string,
  name: string,
  description: string,
  w: number,
  h: number,
  grid: WindowTemplate['grid'],
  spec: Partial<RoofWindowSpec> = {},
): WindowTemplate => {
  const code = `${w / 10}/${h / 10}`;
  const roof = { ...SPEC, ...spec, code };
  return {
    key: `${key}-${w / 10}x${h / 10}`,
    name: `${name} ${code}`,
    kind: 'window',
    description,
    width: w + 2 * ROOF_JOINT,
    height: h + 2 * ROOF_JOINT,
    sill: roof.control === 'top' ? 1000 : 1200,
    grid,
    frame: ROOF_FRAME,
    roof,
  };
};

const PIVOT: readonly [number, number][] = [
  [550, 780],
  [550, 980],
  [660, 1180],
  [780, 980],
  [780, 1180],
  [780, 1400],
  [940, 1180],
  [1140, 1180],
  [1140, 1400],
  [1340, 980],
];

export const ROOF_WINDOW_TEMPLATES: readonly WindowTemplate[] = [
  ...PIVOT.map(([w, h]) =>
    roofTpl('stresni-kyvne', 'Střešní okno kyvné', 'Kyvné křídlo, madlo nahoře.', w, h, panel('pivot')),
  ),
  ...(
    [
      [780, 1180],
      [940, 1400],
      [1140, 1180],
    ] as const
  ).map(([w, h]) =>
    roofTpl(
      'stresni-vyklopne',
      'Střešní okno výklopně-kyvné',
      'Vyklopí se ven, kyvné k mytí, klika dole.',
      w,
      h,
      panel('pivot-top-hung'),
      { control: 'bottom', slopeMax: 55 },
    ),
  ),
  ...(
    [
      [550, 780],
      [660, 1180],
    ] as const
  ).map(([w, h]) =>
    roofTpl(
      'stresni-vylez',
      'Střešní výlez',
      'Otvírá se do strany (výlez na střechu).',
      w,
      h,
      panel('turn', 'left'),
      {
        slopeMin: 20,
        slopeMax: 65,
        exit: true,
      },
    ),
  ),
];

export const roofTemplateByKey = (key: string): WindowTemplate | undefined =>
  ROOF_WINDOW_TEMPLATES.find((t) => t.key === key);
