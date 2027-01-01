// Všechna místa v modelu, kde typ nebo skladba odkazuje na materiál (revize 13-1). Jedna tabulka pro „kde se
// materiál používá“ i pro náhradu při mazání – nový typ s materiálem = nový řádek tady (a v kontrole celistvosti).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CabinetBody } from '../cabinet/types.ts';
import type { FrontCell } from '../cabinet/front-grid.ts';
import type { GridNode } from '../panel-grid/types.ts';
import type { Wall } from '../wall/types.ts';
import type { WallLayer } from '../wall-type/types.ts';

/** Přepis odkazu na materiál: vrátí id, které má na místě být. */
export type MaterialSwap = (id: Id) => Id;

const one = <T extends { readonly materialId?: Id | null }>(x: T, f: MaterialSwap): T => {
  if (!x.materialId) return x;
  const to = f(x.materialId);
  return to === x.materialId ? x : { ...x, materialId: to };
};

/** Vrstvy skladby; vrstva krokví může mít v přesahu střechy vlastní materiál. */
const layers = (xs: readonly WallLayer[], f: MaterialSwap): readonly WallLayer[] => {
  const out = xs.map((x) => {
    const o = x.overhangMaterialId;
    return o ? keep(one(x, f), { overhangMaterialId: f(o) }) : one(x, f);
  });
  return out.some((x, i) => x !== xs[i]) ? out : xs;
};

/** Záznam s vyměněnými poli; stejný objekt, když se žádné nezměnilo (podle toho se pozná použití). */
const keep = <T extends object>(t: T, next: Partial<T>): T =>
  (Object.keys(next) as (keyof T)[]).every((k) => next[k] === t[k]) ? t : { ...t, ...next };

type Part =
  | 'compositions'
  | 'wallTypes'
  | 'roofTypes'
  | 'beamTypes'
  | 'coveringTypes'
  | 'stairTypes'
  | 'railingTypes'
  | 'windowTypes'
  | 'openings'
  | 'cabinets'
  | 'cabinetTypes'
  | 'frontStyles'
  | 'itemTypes'
  | 'worktops'
  | 'footingTypes'
  | 'ceilingTypes'
  | 'beamBoxes'
  | 'dormers'
  | 'elements';
type Rec<K extends Part> = Model[K][Id];
type Holders = { readonly [K in Part]: (rec: Rec<K>, f: MaterialSwap) => Rec<K> };

/** Druh záznamu → záznam s materiály přepsanými funkcí. Typ desky a střechy drží materiál přes skladbu. */
const HOLDERS: Holders = {
  compositions: (c, f) => keep(c, { layers: layers(c.layers, f) }),
  wallTypes: (t, f) => {
    const bands = t.bands.map((b) => keep(b, { layers: layers(b.layers, f) }));
    return bands.some((b, i) => b !== t.bands[i]) ? { ...t, bands } : t;
  },
  roofTypes: (t, f) => {
    const o = t.overhang;
    const e = t.edgeProfiles;
    const a = o
      ? keep(t, { overhang: keep(o, { eave: o.eave && one(o.eave, f), gable: o.gable && one(o.gable, f) }) })
      : t;
    // Čelní prkno a žlab (STAV-strechy P3).
    return e
      ? keep(a, {
          edgeProfiles: keep(e, {
            fascia: e.fascia && one(e.fascia, f),
            gutter: e.gutter && one(e.gutter, f),
          }),
        })
      : a;
  },
  beamTypes: one,
  coveringTypes: one,
  stairTypes: (t, f) => {
    const base = keep(one(t, f), { treads: one(t.treads, f), stringers: one(t.stringers, f) });
    const a = t.assembly;
    const parts = a?.parts.map((p) => one(p, f)) ?? [];
    return a && parts.some((p, i) => p !== a.parts[i]) ? { ...base, assembly: { ...a, parts } } : base;
  },
  railingTypes: (t, f) =>
    keep(t, { topRail: one(t.topRail, f), posts: one(t.posts, f), infill: one(t.infill, f) }),
  // Překlad okna / dveří (window/lintel.ts) a obložení ostění střešního okna (roof-window/lining.ts).
  windowTypes: (t, f) => {
    const l = t.lintel ? keep(t, { lintel: one(t.lintel, f) }) : t;
    // Izolace za kastlíkem stínění (window/shading).
    const a = l.shading ? keep(l, { shading: one(l.shading, f) }) : l;
    const lining = a.roof?.lining;
    return a.roof && lining ? keep(a, { roof: keep(a.roof, { lining: one(lining, f) }) }) : a;
  },
  // Stínění jen u jednoho kusu okna.
  openings: (o, f) => {
    const s = o.fill?.shading;
    return o.fill && s ? keep(o, { fill: keep(o.fill, { shading: one(s, f) }) }) : o;
  },
  // Skříň a typ skříně drží materiál samy (role a dílce, nábytek N1).
  cabinets: (c, f) => cabinetMaterials(c, f),
  cabinetTypes: (t, f) => keep(t, { body: cabinetMaterials(t.body, f) }),
  // Styl čela (atyp A3c): materiál vlysů / čela a výplně.
  frontStyles: (s, f) => (s.kind === 'frame' ? keep(one(s, f), { infill: one(s.infill, f) }) : one(s, f)),
  // Typ předmětu drží materiály rolí šablony (volný nábytek P1); null = role bez materiálu.
  itemTypes: (t, f) => {
    const entries = Object.entries(t.materials).map(([k, id]) => [k, id && (f(id) || null)] as const);
    return entries.some(([k, id]) => id !== t.materials[k])
      ? { ...t, materials: Object.fromEntries(entries) }
      : t;
  },
  // Pracovní deska kuchyně nemá typ, materiál drží sama.
  worktops: one,
  // Části základu (ztracené bednění, pas).
  footingTypes: (t, f) => {
    const parts = t.parts.map((p) => one(p, f));
    const cover = t.cover?.map((l) => one(l, f));
    const same = parts.every((p, i) => p === t.parts[i]) && !cover?.some((l, i) => l !== t.cover?.[i]);
    return same ? t : { ...t, parts, ...(cover && { cover }) };
  },
  ceilingTypes: (t, f) => {
    const list = t.layers.map((l) => one(l, f));
    return list.every((l, i) => l === t.layers[i]) ? t : { ...t, layers: list };
  },
  // Kaslík na trám s vlastní parozábranou.
  beamBoxes: (b, f) => (b.vapour ? keep(b, { vapour: one(b.vapour, f) }) : b),
  // Prkna dutého bedněného okapu vikýře; střecha vikýře má tentýž odkaz u sebe.
  dormers: (d, f) => {
    const id = d.settings.eaveMaterialId;
    return id ? keep(d, { settings: keep(d.settings, { eaveMaterialId: f(id) }) }) : d;
  },
  // Oplechování koruny stěny (atika, STAV-plocha-strecha P2) a kačírkový pás desky (P4); ostatní prvky
  // drží materiál přes typ.
  elements: (e, f) =>
    e.category === 'wall'
      ? wallMaterials(e, f)
      : e.category === 'slab' && e.edgeStrip
        ? keep(e, { edgeStrip: one(e.edgeStrip, f) })
        : e.category === 'roof' && e.hollowEave
          ? keep(e, { hollowEave: one(e.hollowEave, f) })
          : e,
};

/** Oplechování koruny a věnec zdi. */
function wallMaterials(w: Wall, f: MaterialSwap): Wall {
  const { coping, ringBeam } = w;
  const plated = coping ? keep(w, { coping: one(coping, f) }) : w;
  const { materialId } = ringBeam ?? {};
  return ringBeam && materialId ? keep(plated, { ringBeam: one({ ...ringBeam, materialId }, f) }) : plated;
}

/** Sklo dvířek v přihrádkách a polích čel (cabinet.setGlazing, RD-69). */
function glassMaterials(n: GridNode<FrontCell>, f: MaterialSwap): GridNode<FrontCell> {
  if (n.kind === 'panel') {
    const cell = n as FrontCell;
    return cell.glazing ? (keep(cell, { glazing: one(cell.glazing, f) }) as typeof n) : n;
  }
  const children = n.children.map((x) => glassMaterials(x, f));
  return children.some((x, i) => x !== n.children[i]) ? { ...n, children } : n;
}

/** Materiály rolí a dílců skříně i těla typu skříně (knihovna skříní). */
function cabinetMaterials<T extends CabinetBody>(c: T, f: MaterialSwap): T {
  const entries = Object.entries(c.roles).map(([k, r]) => [k, one(r, f)] as const);
  const roles = entries.some(([k, r]) => r !== c.roles[k as keyof typeof c.roles])
    ? (Object.fromEntries(entries) as typeof c.roles)
    : c.roles;
  const boards = c.boards.map((b) => one(b, f));
  // Profilové dílce (atyp A3b) mají vlastní materiál jako dílce.
  const parts = c.profileParts?.map((p) => one(p, f));
  // Ohýbané desky (materiál a materiál ohybu) a lamely (materiál a podklad) – A3d.
  const bent = c.bentBoards?.map((b) => {
    const bend = one(b.bend, f);
    const x = one(b, f);
    return bend === b.bend ? x : { ...x, bend };
  });
  const slats = c.slatClads?.map((s) => {
    const backing = s.backing && one(s.backing, f);
    const x = one(s, f);
    return backing === s.backing ? x : { ...x, backing };
  });
  const changed = <X>(a: readonly X[] | undefined, b: readonly X[] | undefined) =>
    !!a && a.some((x, i) => x !== b?.[i]);
  return keep(c, {
    roles,
    ...(c.spaces && { spaces: glassMaterials(c.spaces, f) }),
    ...(c.fronts && { fronts: glassMaterials(c.fronts, f) }),
    boards: boards.some((b, i) => b !== c.boards[i]) ? boards : c.boards,
    ...(parts && parts.some((p, i) => p !== c.profileParts?.[i]) && { profileParts: parts }),
    ...(changed(bent, c.bentBoards) && { bentBoards: bent }),
    ...(changed(slats, c.slatClads) && { slatClads: slats }),
  } as unknown as Partial<T>);
}

const PARTS = Object.keys(HOLDERS) as Part[];

function mapPart<K extends Part>(model: Model, part: K, f: MaterialSwap, only?: ReadonlySet<Id>): Model[K] {
  const rec = model[part] as Readonly<Record<Id, Rec<K>>>;
  let changed = false;
  const out = Object.fromEntries(
    Object.entries(rec).map(([id, x]) => {
      const next = !only || only.has(id) ? HOLDERS[part](x, f) : x;
      if (next !== x) changed = true;
      return [id, next];
    }),
  );
  return (changed ? out : rec) as Model[K];
}

/** Model s odkazy na materiál přepsanými ve všech skladbách a typech, nebo jen v záznamech `only`. */
export function mapMaterials(model: Model, f: MaterialSwap, only?: ReadonlySet<Id>): Model {
  const next = Object.fromEntries(PARTS.map((part) => [part, mapPart(model, part, f, only)]));
  return PARTS.every((part) => next[part] === model[part]) ? model : { ...model, ...next };
}

/** Skladby a typy, které materiál drží přímo: druh záznamu a id. */
export function materialHolders(model: Model, materialId: Id): { part: Part; id: Id }[] {
  const mark: MaterialSwap = (id) => (id === materialId ? '' : id);
  return PARTS.flatMap((part) =>
    Object.values(model[part] as Readonly<Record<Id, Rec<typeof part>>>)
      .filter((x) => (HOLDERS[part] as (r: typeof x, f: MaterialSwap) => unknown)(x, mark) !== x)
      .map((x) => ({ part, id: x.id })),
  );
}
