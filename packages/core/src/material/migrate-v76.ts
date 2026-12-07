// Migrace projektu 76 → 77: materiál dostal fyzikální vlastnosti λ, ρ, c, μ (rozhodnutí uživatele
// 2026-12-08). Materiál z knihovny dostane orientační hodnoty své knihovny (zmrazená tabulka – pozdější
// změny knihovny staré projekty nemění), ostatní null = neurčeno. Hodnota, která už je, zůstane. Barvy
// se srovnají na #rrggbb (#rgb rozepíše, neplatná barva → šedá, neplatná 2D barva → null = odvodit), aby
// úprava materiálu neselhala na kontrole barvy (kontrola kroku 2026-12-08).
type Obj = Record<string, unknown>;
type Phys = readonly [number | null, number | null, number | null, number | null];

const B = 'bim-light-basic';
const C = 'bim-light-coverings';
const PLASTER: Phys = [0.88, 2000, 840, 19];
const SDK: Phys = [0.22, 750, 1060, 9];
const WOOD: Phys = [0.18, 400, 2510, 157];
const CERAMIC: Phys = [1.01, 2000, 840, 200];

/** Zmrazené hodnoty knihoven ve verzi 77: „libraryId:itemId“ → [λ, ρ, c, μ]. */
const FROZEN: Readonly<Record<string, Phys>> = {
  [`${B}:masonry-ceramic`]: [0.45, 1400, 960, 8],
  [`${B}:brick-solid`]: [0.86, 1800, 900, 8.5],
  [`${B}:masonry-existing`]: [0.86, 1800, 900, 8.5],
  [`${B}:reinforced-concrete`]: [1.58, 2400, 1020, 29],
  [`${B}:concrete`]: [1.3, 2200, 1020, 23],
  [`${B}:anhydrite`]: [1.2, 2100, 1000, 20],
  [`${B}:mineral-wool`]: [0.039, 50, 800, 1],
  [`${B}:insulation-eps`]: [0.039, 20, 1270, 40],
  [`${B}:wood`]: WOOD,
  [`${B}:plaster`]: PLASTER,
  [`${B}:plasterboard`]: SDK,
  [`${B}:steel`]: [50, 7850, 440, null],
  [`${B}:gravel`]: [0.65, 1650, 800, 1],
  [`${B}:soil`]: [1.5, 1800, 1670, 50],
  [`${B}:glass`]: [1, 2500, 750, null],
  [`${C}:mat-cov-plaster`]: PLASTER,
  [`${C}:mat-cov-tile-white`]: CERAMIC,
  [`${C}:mat-cov-tile-grey`]: CERAMIC,
  [`${C}:mat-cov-plasterboard`]: SDK,
  [`${C}:mat-cov-skim-grey`]: PLASTER,
  'bim-light-roofs:mat-roof-wood': WOOD,
  'bim-light-roofs:mat-roof-plasterboard': SDK,
  'bim-light-beams:mat-timber-c24': [0.18, 420, 2510, 157],
  'bim-light-beams:mat-steel-s235': [50, 7850, 440, null],
};

const KEYS = ['lambda', 'density', 'heatCapacity', 'mu'] as const;

const HEX6 = /^#[0-9a-fA-F]{6}$/;
const HEX3 = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/;

/** Barva #rrggbb, nebo `fallback`, když z hodnoty nejde udělat. */
function hex(v: unknown, fallback: string | null): string | null {
  if (typeof v !== 'string') return fallback;
  const c = v.trim();
  if (HEX6.test(c)) return c;
  const s = HEX3.exec(c);
  return s ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : fallback;
}

function migrateMaterial(m: Obj): Obj {
  const src = (m['source'] ?? {}) as Obj;
  const lib = FROZEN[`${String(src['libraryId'])}:${String(src['itemId'])}`];
  const out: Obj = {
    ...m,
    color: hex(m['color'], '#c8c8c8'),
    lineColor: hex(m['lineColor'], null),
    fillColor: hex(m['fillColor'], null),
  };
  KEYS.forEach((k, i) => {
    const v = m[k];
    out[k] = typeof v === 'number' && Number.isFinite(v) ? v : (lib?.[i] ?? null);
  });
  return out;
}

/**
 * Obal starého kroku migrace: kroky před 76 doplňují materiály z dnešních knihoven, které už λ, ρ, c, μ
 * mají; tehdejší výsledek je bez nich (otisky revize 03-3). Hodnoty pak doplní krok 76 → 77.
 */
export function beforePhysics(step: (d: Obj) => Obj): (d: Obj) => Obj {
  return (d) => {
    const out = step(d);
    const materials = out['materials'];
    if (typeof materials !== 'object' || materials === null) return out;
    const strip = ([id, m]: [string, unknown]) => {
      if (typeof m !== 'object' || m === null) return [id, m];
      const { lambda: _l, density: _d, heatCapacity: _c, mu: _m, ...rest } = m as Obj;
      return [id, rest];
    };
    return { ...out, materials: Object.fromEntries(Object.entries(materials).map(strip)) };
  };
}

export function projectV76toV77(data: Obj): Obj {
  const materials = (data['materials'] ?? {}) as Record<string, Obj>;
  return {
    ...data,
    materials: Object.fromEntries(Object.entries(materials).map(([id, m]) => [id, migrateMaterial(m)])),
  };
}
