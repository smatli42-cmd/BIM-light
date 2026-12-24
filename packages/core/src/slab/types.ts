// Deska (strop a podlaha, rozhodnutí sekce 5: dvě samostatné desky – nosný strop + skladba podlahy).
// Obrys je uzavřený mnohoúhelník v půdorysu (mm); referenční rovina je HORNÍ líc desky (jako Revit
// „Floor“ a výchozí Archicad), tloušťka jde dolů. IFC: IfcSlab (strop) / IfcCovering FLOORING (podlaha);
// strop podkroví (ceiling) = IfcSlab FLOOR, napojení na šikmou střechu v `slab-roof/`.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementBase, LibraryRef } from '../model/types.ts';
import type { EdgeStrip, SlabDrainage } from '../flat-roof/types.ts';

/**
 * Funkce desky: nosná deska (strop), skladba podlahy, strop podkroví (napojí se na střechu), plochá střecha
 * (IfcSlab ROOF, plocha-strecha P1 – spád, vpusti), základová deska (IfcSlab BASESLAB, návrh základů 3.7) –
 * chová se jako nosná.
 */
export type SlabFunction = 'structure' | 'floor' | 'ceiling' | 'roof' | 'base';
export const SLAB_FUNCTIONS: readonly SlabFunction[] = ['structure', 'floor', 'ceiling', 'roof', 'base'];

/** Nosná deska: strop nebo základová deska (stejné výšky, spoje a priority; liší se jen název a IFC). */
export const isStructural = (s: { readonly slabFunction: SlabFunction }): boolean =>
  s.slabFunction === 'structure' || s.slabFunction === 'base';

/**
 * Napojení stropu na šikmou střechu (pokyn uživatele 2026-12-01, vzor Archicad, základ 24): uložený vztah,
 * ne shoda souřadnic. Strop se prodlouží / ořízne ke střeše, společné vrstvy (odspodu) přejdou plynule
 * ze stropu do střechy a nad stropem pokračují ve střeše jen zbylé vrstvy (krytina a podklad).
 */
export interface SlabRoofJoin {
  readonly roofId: Id;
  /** Roviny střechy (index hrany obrysu), ke kterým se strop napojí. */
  readonly planes: readonly number[];
}

/**
 * Vazba celé desky na místnost (základy 14, 16, 24): obrys = obrys místnosti od líce k líci i s ostrovy
 * a proužky pod dveřmi; platí pro každou funkci desky (návrh deska-sleduje-stěny 3.1).
 */
export interface SlabLink {
  readonly kind: 'room';
  readonly roomId: Id;
}

/**
 * Čára stěny, ke které je hrana desky navázaná (návrh deska-sleduje-stěny 3.1), vždy vůči straně desky:
 * vnitřní líc / hranice jádra jsou blíž k desce, vnější dál; osa = střed tloušťky.
 */
export type SlabEdgeReference = 'face' | 'core' | 'axis' | 'outerCore' | 'outerFace';
export const SLAB_EDGE_REFERENCES: readonly SlabEdgeReference[] = [
  'face',
  'core',
  'axis',
  'outerCore',
  'outerFace',
];

/** Uložený vztah hrany ke stěně (základ 24: dotyk ho jen založí, pak rozhoduje vztah). */
export interface SlabEdgeLink {
  /** Stěny, po kterých hrana vede (víc = stěny za sebou na jedné přímce); tvar dává první živá. */
  readonly wallIds: readonly Id[];
  readonly reference: SlabEdgeReference;
  /** Odsazení od čáry `reference` v mm, kladně směrem do desky. */
  readonly offset: number;
  /** Na které straně stěny (vůči směru její referenční čáry) leží deska: 1 = vlevo, −1 = vpravo. */
  readonly side: 1 | -1;
}

/**
 * Hrana obrysu desky. Hrany jdou po obrysu za sebou; hrana navázaná na obloukovou stěnu je oblouk
 * rozložený na `segments` úseček obrysu, ostatní hrany mají jednu úsečku. Bez `link` je hrana volná
 * (pevné body); `detached` = uživatel ji odpojil (zámek, základ 16) – dotyk ji znovu nenaváže.
 */
export interface SlabEdge {
  readonly segments?: number;
  readonly link?: SlabEdgeLink;
  readonly detached?: boolean;
}

/** Instance desky. */
export interface Slab extends ElementBase {
  readonly category: 'slab';
  readonly slabFunction: SlabFunction;
  /** Obrys: body mnohoúhelníku proti směru hodinových ručiček, bez opakování prvního bodu. */
  readonly outline: readonly Vec2[];
  /** Ostrovy uvnitř obrysu (sloup, komín v místnosti) – deska v nich není; jen u vazby na místnost. */
  readonly holes?: readonly (readonly Vec2[])[];
  /** Vazba celé desky na místnost (obrys se počítá z místnosti, `edges` se nepoužijí). */
  readonly link?: SlabLink;
  /**
   * Hrany obrysu a jejich vazby na stěny (návrh deska-sleduje-stěny); chybí jen u desky ze starší verze
   * (naváže se dotykem při načtení) a u desky vázané na místnost.
   */
  readonly edges?: readonly SlabEdge[];
  /** Horní líc desky nad úrovní podlaží (mm, záporně = pod). Úroveň podlaží = čistá podlaha. */
  readonly topOffset: number;
  /** Napojení na šikmou střechu (strop podkroví); slab-roof/. */
  readonly roofJoin?: SlabRoofJoin;
  /** Spád ploché střechy (funkce `roof`, plocha-strecha P1); tvar spádové vrstvy v `flat-roof/`. */
  readonly drainage?: SlabDrainage;
  /** Kačírkový pás u okraje zelené střechy (plocha-strecha P4, Rozhodl Code P4 4). */
  readonly edgeStrip?: EdgeStrip;
}

/** Typ desky: skladba (sdílená se stěnami a střechami, koncepce rozhraní 11a) + značka. */
export interface SlabType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu, např. „D1“ (strop) nebo „P1“ (podlaha). */
  readonly mark: string;
  /** Výchozí funkce nové desky tohoto typu. */
  readonly slabFunction: SlabFunction;
  /** Skladba; vrstvy od SPODNÍ strany nahoru. */
  readonly compositionId: Id;
  readonly loadBearing: boolean;
  /**
   * Plochá střecha (STAV-plocha-strecha P2): vytažení hydroizolace po líci atiky nad povrch střechy (mm);
   * chybí = 150 (DEFAULT_UPTURN).
   */
  readonly upturn?: number;
  /** Pochozí střecha (terasa): kontrola chce atiku nebo zábradlí aspoň 1000 mm nad povrchem. */
  readonly walkable?: boolean;
  readonly source?: LibraryRef;
}

/** Nejmenší plocha desky (mm²) – menší obrys je chyba (např. tři body v řadě). */
export const MIN_SLAB_AREA = 1000;

/** Výchozí tloušťka skladby podlahy nad nosnou deskou (mm): horní líc nové nosné desky = −150. */
export const DEFAULT_FLOOR_BUILDUP = 150;

/**
 * Výchozí horní líc nové desky: podlaha 0 (= úroveň podlaží), nosná deska −150 (pod skladbou podlahy),
 * strop podkroví = výška podlaží (horní líc v úrovni podlaží nad ním, Revit Ceiling: odsazení od podlaží).
 */
export function defaultTopOffset(f: SlabFunction, storeyHeight = 0): number {
  if (f === 'ceiling') return storeyHeight;
  return f === 'floor' ? 0 : -DEFAULT_FLOOR_BUILDUP;
}
