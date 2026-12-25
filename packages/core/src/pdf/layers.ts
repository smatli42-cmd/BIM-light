// Vrstva PDF pro každé primitivum: hlavní vrstvy stromu vrstev programu (Stěny a sloupy, Okna, Dveře…), u anotací
// druhá úroveň (Kóty, Popisky, Texty…). Víc jmen = vidět, jen když jsou zapnuté všechna: šrafa stěny patří ke stěnám
// i ke šrafám, popiska okna k oknům i k popiskám. Jména jsou společná pro celý soubor a neopakují se.
import { COVER_ROLE, type Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { SITE_ROLE } from '../site-plan/corner.ts';
import { NETWORK_ROLE } from '../site-plan/draw-map.ts';
import { UTILITY_ROLE } from '../site-plan/draw-utilities.ts';
import type { SheetSourceKind } from '../sheet/types.ts';
import { layerPath } from '../style/layer-tree.ts';
import type { Layer } from '../style/types.ts';
import { treeLayerIdOf } from '../view/item-layer.ts';

/** Vrstvy bez vlastní vrstvy ve stromu programu. */
export const PDF_LAYER = {
  fills: 'Šrafy a výplně',
  frame: 'Rámeček a razítko',
  schedules: 'Výkazy',
  drafting: '2D kresba',
  parcels: 'Parcely',
  photo: 'Letecký snímek',
  networks: 'Inženýrské sítě',
  survey: 'Polohopis',
  utilities: 'Přípojky',
  other: 'Ostatní',
} as const;

/** Kde primitivum leží: druh pohledu na výkrese, nebo papír výkresu. */
export type LayerPlace = SheetSourceKind | 'paper';

const ANNOTATIONS = 'ann';
const DRAFTING = 'ann.drafting';

/** Pevné role bez prvku i s prvkem: klíč vrstvy stromu, kam patří. */
const ROLE_LAYER: readonly (readonly [RegExp, string])[] = [
  [/^(výšková kóta|úroveň vrcholu)$/, 'ann.levels'],
  [/^(šipka|značka|čára|odkaz značky) řezu$/, 'ann.sectionMarks'],
  [/^(nadpis pohledu|písmeno stěny|orientační půdorys|drawingTitle|symbols|legenda)$/, 'ann.tags'],
  [/^(vrstva skladby|číslo konstrukce|kolečko popisu|čárka řádku)$/, 'ann.tags'],
];
/** Barva a vzorek úpravy stěny kreslí místnost, patří ale ke stěně, kterou zakrývá. */
const WALL_FINISH = /^(barva úpravy|povrch|vzorek úpravy)$/;
/** Podklady situace (site-plan/draw.ts). */
const PARCEL = /^(hranice parcely|lem hranice|číslo parcely|odkazová čára čísla)$/;
const UTILITY_ROLES: ReadonlySet<string> = new Set(Object.values(UTILITY_ROLE));
const TILE_JOINTS = /^spárořez$/;
/** Vzor na ploše kreslený čarami (taška, dlažba) je šrafa. */
const PATTERN = /^povrchová šrafa$/;
const DRAFT_DIM = /kót/;
/** Popisy, které kreslí sám prvek, i s podkladem a obrysem značky. */
const ELEMENT_LABEL =
  /^(popiska|popis|značka|popisek|zkratka|(výplň|maska|kroužek) značky|(výplň|čára|tečka|šipka) popisky|odkaz)/;

export class PdfLayers {
  private readonly byKey = new Map<string, Layer>();
  private readonly memo = new Map<string, readonly string[]>();

  constructor(private readonly m: Model) {
    for (const l of Object.values(m.display.layers)) if (l.key) this.byKey.set(l.key, l);
  }

  /** Vrstvy primitiva, vnější první. */
  of(p: Primitive, place: LayerPlace): readonly string[] {
    const { elementId, dimensionId, role } = p.source;
    const key = `${place}|${p.kind}|${elementId ?? ''}|${dimensionId ?? ''}|${role}`;
    const hit = this.memo.get(key);
    if (hit) return hit;
    const names = this.find(p, place);
    this.memo.set(key, names);
    return names;
  }

  /** Všechna jména v pořadí stromu programu; pevná na konci. */
  order(): string[] {
    const roots = Object.values(this.m.display.layers).filter((l) => l.kind === 'category' && !l.parentId);
    const names = roots.flatMap((r) =>
      r.key === ANNOTATIONS
        ? Object.values(this.m.display.layers)
            .filter((l) => l.parentId === r.id)
            .map((l) => this.shown(l))
        : [this.shown(r)],
    );
    const fixed = [
      PDF_LAYER.drafting,
      PDF_LAYER.fills,
      PDF_LAYER.schedules,
      PDF_LAYER.frame,
      PDF_LAYER.parcels,
      PDF_LAYER.utilities,
      PDF_LAYER.networks,
      PDF_LAYER.survey,
      PDF_LAYER.photo,
      PDF_LAYER.other,
    ];
    return [...new Set([...names.filter((n) => !(fixed as string[]).includes(n)), ...fixed])];
  }

  private shown(l: Layer): string {
    return l.key === DRAFTING ? PDF_LAYER.drafting : l.name;
  }

  private name(key: string, fallback: string = PDF_LAYER.other): string {
    const l = this.byKey.get(key);
    return l ? this.shown(l) : fallback;
  }

  /** Hlavní vrstva prvku; anotace pod Anotacemi. */
  private home(id: Id): { name: string; annotation: boolean; key: string } | null {
    const own = treeLayerIdOf(this.m, id);
    const path = own ? layerPath(this.m.display, own) : [];
    const root = path[path.length - 1];
    if (!root) return null;
    const annotation = root.key === ANNOTATIONS;
    const l = annotation ? (path[path.length - 2] ?? root) : root;
    return { name: this.shown(l), annotation, key: l.key ?? '' };
  }

  private find(p: Primitive, place: LayerPlace): readonly string[] {
    const { elementId, dimensionId, role } = p.source;
    // Uvedení zdroje nemá vrstvu, takže ho v PDF nejde vypnout (navrh-situace 6.7).
    if (role === SITE_ROLE.credit || elementId === SITE_ROLE.creditPad) return [];
    if (place === 'schedule') return [PDF_LAYER.schedules];
    const fixed = ROLE_LAYER.find(([re]) => re.test(role));
    if (fixed) return [this.name(fixed[1])];
    if (WALL_FINISH.test(role)) return [PDF_LAYER.fills, this.name('walls')];
    if (p.kind === 'image')
      return [
        role === NETWORK_ROLE
          ? PDF_LAYER.networks
          : role === 'polohopis'
            ? PDF_LAYER.survey
            : PDF_LAYER.photo,
      ];
    if (UTILITY_ROLES.has(role)) return [PDF_LAYER.utilities];
    if (PARCEL.test(role) || (elementId && role === COVER_ROLE)) return [PDF_LAYER.parcels];
    if (TILE_JOINTS.test(role)) return [this.name('finishes')];
    const id = elementId ?? dimensionId;
    const home = id ? this.home(id) : null;
    if (home) return home.annotation ? this.annotation(p, home) : this.element(p, home.name);
    if (dimensionId) return [this.name('ann.dimensions')];
    return [place === 'paper' ? PDF_LAYER.frame : PDF_LAYER.other];
  }

  private annotation(p: Primitive, home: { name: string; key: string }): readonly string[] {
    if (home.key === DRAFTING && DRAFT_DIM.test(p.source.role)) return [this.name('ann.dimensions')];
    return p.kind === 'hatch' ? [PDF_LAYER.fills, home.name] : [home.name];
  }

  private element(p: Primitive, name: string): readonly string[] {
    const role = p.source.role;
    if (name === this.name('rooms', '') && p.kind === 'text') return [name];
    if (p.kind === 'text' || ELEMENT_LABEL.test(role)) return [this.name('ann.tags'), name];
    if (p.kind !== 'line' || PATTERN.test(role)) return [PDF_LAYER.fills, name];
    return [name];
  }
}
