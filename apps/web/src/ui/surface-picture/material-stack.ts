// Kde se materiál používá: skladby a typy se jménem (seznam v sekci Kde se používá) a první skladba do náhledu
// (docs/maketa-editor-typu-ostatni.md 2.10). Držitele materiálu dává jádro (material/holders.ts).
import { materialHolders, type Id, type Model, type WallLayer } from '@bim-light/core';

export interface MaterialStack {
  readonly name: string;
  readonly layers: readonly WallLayer[];
  /** Svislá skladba (stěna), nebo ležatá (deska, střecha). */
  readonly dir: 'v' | 'h';
}

export interface MaterialUse {
  readonly id: Id;
  readonly name: string;
  readonly kind: string;
  /** Typ jde otevřít v Editoru typů. */
  readonly opens: boolean;
}

const KIND: Readonly<Record<string, string>> = {
  wallTypes: 'stěna',
  roofTypes: 'střecha',
  beamTypes: 'trám',
  coveringTypes: 'úprava povrchu',
  stairTypes: 'schodiště',
  railingTypes: 'zábradlí',
  windowTypes: 'okno, dveře',
  footingTypes: 'základ',
  cabinets: 'nábytek',
  cabinetTypes: 'typ nábytku',
  frontStyles: 'styl čela',
  itemTypes: 'předmět',
  worktops: 'pracovní deska',
  elements: 'prvek',
};

const typed = (t: { name: string; mark?: string }) => [t.mark, t.name].filter(Boolean).join(' ');

/** Typy desek a střech držící skladbu. */
const byComposition = (m: Model, compositionId: Id): MaterialUse[] => [
  ...Object.values(m.slabTypes)
    .filter((t) => t.compositionId === compositionId)
    .map((t) => ({ id: t.id, name: typed(t), kind: 'deska', opens: true })),
  ...Object.values(m.roofTypes)
    .filter((t) => t.compositionId === compositionId)
    .map((t) => ({ id: t.id, name: typed(t), kind: 'střecha', opens: true })),
];

/** Skladby a typy s materiálem; skladba, kterou drží typ, se jmenuje podle něj. */
export function materialUses(m: Model, materialId: Id): MaterialUse[] {
  const out = new Map<Id, MaterialUse>();
  const holders = materialHolders(m, materialId);
  const walls = new Set(holders.filter((h) => h.part === 'wallTypes').map((h) => h.id));
  for (const h of holders) {
    if (h.part !== 'compositions') {
      const rec = m[h.part][h.id] as { name?: string; mark?: string } | undefined;
      const opens = ![
        'cabinets',
        'cabinetTypes',
        'frontStyles',
        'itemTypes',
        'worktops',
        'elements',
        'footingTypes',
      ].includes(h.part);
      const name = rec?.name ? typed({ ...rec, name: rec.name }) : (rec?.mark ?? KIND[h.part] ?? '');
      out.set(h.id, { id: h.id, name, kind: KIND[h.part] ?? '', opens });
      continue;
    }
    const types = byComposition(m, h.id);
    for (const t of types) out.set(t.id, t);
    // Vrstvy pásu stěny jsou kopie skladby: stěna už v seznamu je.
    const inWall = Object.values(m.wallTypes).some(
      (t) => walls.has(t.id) && t.bands.some((b) => b.compositionId === h.id),
    );
    const own = m.compositions[h.id];
    if (!types.length && !inWall && own)
      out.set(h.id, { id: h.id, name: own.name, kind: 'skladba', opens: false });
  }
  return [...out.values()];
}

/** Skladba do náhledu: nejdřív stěna, pak deska nebo střecha. */
export function materialStack(m: Model, materialId: Id): MaterialStack | null {
  const has = (ls: readonly WallLayer[]) => ls.some((l) => l.materialId === materialId);
  for (const t of Object.values(m.wallTypes)) {
    const band = t.bands.find((b) => has(b.layers));
    if (band) return { name: `stěna ${typed(t)}`, layers: band.layers, dir: 'v' };
  }
  for (const [kind, types] of [
    ['deska', m.slabTypes],
    ['střecha', m.roofTypes],
  ] as const)
    for (const t of Object.values(types)) {
      const layers = m.compositions[t.compositionId]?.layers ?? [];
      if (has(layers)) return { name: `${kind} ${typed(t)}`, layers, dir: 'h' };
    }
  const own = Object.values(m.compositions).find((c) => has(c.layers));
  return own ? { name: own.name, layers: own.layers, dir: 'h' } : null;
}
