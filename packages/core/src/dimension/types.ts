// Trvalá kóta (pravidla-interakce: kóty; katalog kreslení, část 4).
// Kóta je samostatný objekt modelu: patří podlaží, má skupinu anotací (základ 28)
// a odkazuje se na líce konkrétních stěn, ne na souřadnice (základ 4).
import type { Id } from '../ids/index.ts';
import type { WallEdge } from '../wall/edges.ts';

/**
 * Odkaz na líc stěny nebo na čelo jejího volného konce ('start' / 'end'). S `openingId` je to hrana
 * otvoru v této stěně (plán stěn Z4): 'start' = počátek, 'end' = konec otvoru, 'axis' = osa okna, dveří nebo
 * otvoru; `wallId` = hostitel. `layer` = hranice vrstev uvnitř stěny s pořadím `boundary`.
 */
export interface FaceRef {
  readonly wallId: Id;
  readonly face: WallEdge | 'layer';
  readonly openingId?: Id;
  /** Pořadí hranice vrstev od referenčního líce (1 = mezi první a druhou vrstvou); jen `face: 'layer'`. */
  readonly boundary?: number;
}

/**
 * Hrana nebo roh obrysu desky či otvoru v desce (desky D4; Revit kótuje hrany desky, Archicad i body).
 * Hrana `edge` = úsečka bod i → bod i + 1. Roh `vertex` se kótuje přímkou jím vedenou ve směru `dir`
 * (radiány) – rovnoběžnou s druhým kótovaným lícem, takže měří kolmou vzdálenost.
 */
export interface OutlineRef {
  /** `beam` = trám (K3): hrany 0–3 boky a čela, 4 osa; body 0–3 rohy, 4–5 konce osy (beam/dim-points.ts). */
  /** `draft` = 2D kresba: hrany = úseky tvaru (i oblouk), body = úchyty (drafting/dim-points.ts). */
  /** `stair` = schodiště (K5): hrany podle stair/dim-edges.ts (zóna × 32 + hrana v zóně), body ne. */
  /** `cabinet` = dílec skříně (ownerId = skříň, boardId): hrany 0–3 obrys, 4–5 osy; body 0–3 rohy. */
  /** `footing` = základ: hrany 0 vlevo, 1 vpravo, 2–3 čela, 4 osa, 5–6 boky bednění (footing/dim-edges.ts); body ne. */
  /** `ceiling` = podhled v pohledu na strop: `boardId` = část (room, base, id úrovně), hrany 0–3 vlevo, vpravo, dole, nahoře. */
  /** `item` = předmět: hrany 0–1 boky, 2 záda, 3 čelo, 4 osa, 5 osa baterie na boku sprchy (fixture/dim-edges.ts). */
  /** `roofWindow` = rám střešního okna (ownerId = otvor): hrany 0–3, 4–5 osy; body 0–3 (roof-window/dim-edges.ts). */
  readonly outline:
    | 'slab'
    | 'slabOpening'
    | 'roofWindow'
    | 'beam'
    | 'draft'
    | 'stair'
    | 'cabinet'
    | 'footing'
    | 'ceiling'
    | 'item';
  readonly ownerId: Id;
  /** Dílec skříně (`outline: 'cabinet'`), nebo část podhledu (`ceiling`, ceiling/dim-edges.ts). */
  readonly boardId?: Id;
  readonly edge?: number;
  readonly vertex?: number;
  readonly dir?: number;
}

/** Odkaz vzdálenostní kóty: líc stěny (hrana otvoru ve stěně), nebo hrana / roh obrysu desky. */
export type DimRef = FaceRef | OutlineRef;
export const isOutlineRef = (r: DimRef): r is OutlineRef => 'outline' in r;
/** Odkaz na stěnu (líc, čelo, hrana otvoru ve stěně), nebo null u hrany desky. */
export const wallRefOf = (r: DimRef): FaceRef | null => (isOutlineRef(r) ? null : r);
/** Prvek, který odkaz kóty hýbe: otvor, stěna, nebo deska / otvor v desce. */
export const refOwnerId = (r: DimRef): Id => (isOutlineRef(r) ? r.ownerId : (r.openingId ?? r.wallId));

interface DimensionBase {
  readonly id: Id;
  readonly storeyId: Id;
  /** Skupina anotací = anotační vrstva (viditelnost podle stylu). */
  readonly annotationLayerId: Id;
  /** Zámek je omezení modelu; platí i ve skryté skupině. Mění se jen výslovně. */
  readonly locked: boolean;
  /** Zamčená hodnota (mm nebo stupně); u odemčené kóty se nepoužívá. */
  readonly value: number;
  /** Přepsaný text kóty; null = skutečná hodnota. */
  readonly textOverride: string | null;
  /** Skupina zarovnání (kóty se hýbou spolu); není to skupina anotací. */
  readonly alignGroupId: Id | null;
  /**
   * Posun čísla po kótovací čáře od středu (mm modelu, + ve směru čáry); chybí = uprostřed. Číslo mimo
   * kótu (krátké kóty) – kótovací čára se pod ně prodlouží (pokyn uživatele 2026-11-27).
   */
  readonly textShift?: number;
  /**
   * Generátor (základ 16, K5): id prvku, jehož příkaz kótu vytvořil (stair.dimension). Opakované volání
   * nahradí jen odemčené kóty se stejným generátorem; ruční kóty a zamčené zůstanou. Chybí = ruční kóta.
   */
  readonly generatorId?: Id;
}

/** Vzdálenost mezi dvěma rovnoběžnými líci (příčná kóta). */
export interface LinearDimension extends DimensionBase {
  readonly kind: 'linear';
  readonly refs: readonly [DimRef, DimRef];
  /** Index odkazu, jehož stěna se hýbe, když není nic vybráno (ta, z níž kóta vznikla). */
  readonly ownerRef: 0 | 1;
  /**
   * Poloha kótovací čáry: vzdálenost od středu (nebo konce `anchor`) prvního líce podél líce (mm). U kóty po oblouku
   * (`arc`) vzdálenost kótovací čáry od měřeného líce (+ = od středu oblouku).
   */
  readonly offset: number;
  /**
   * Konec prvního líce, od kterého se `offset` měří (ten bližší kótovací čáře při usazení). Kóta tak drží
   * polohu vůči stěně u toho konce (stěna, ke které patří) a neujede, když se líc prodlouží (oprava
   * 2026-12-18). Chybí = od středu líce (kóty z dřívějška, roh obrysu, kóta bez usazení).
   */
  readonly anchor?: 'start' | 'end';
  /**
   * Kóta po oblouku (Z5): hrany přes obloukovou stěnu (čelo, hrana otvoru, líc napojené stěny) se měří
   * délkou oblouku na líci `face` stěny `wallId`.
   */
  readonly arc?: ArcMeasure;
}

export interface ArcMeasure {
  readonly wallId: Id;
  readonly face: 'ref' | 'opp';
}

/**
 * Co délková kóta měří (Z5): délku líce (u oblouku délku oblouku), tětivu oblouku, nebo poloměr líce.
 */
export type LengthMeasure = 'arc' | 'chord' | 'radius' | 'diameter';

/** Poloměr a průměr: kóta přes střed oblouku, odsazení = poloha po oblouku od středu líce (mm). */
export const isRadial = (m: LengthMeasure | undefined): boolean => m === 'radius' || m === 'diameter';

/** Délka líce stěny nebo úseku 2D kresby (podélná kóta); u oblouku i tětiva nebo poloměr. */
export interface LengthDimension extends DimensionBase {
  readonly kind: 'length';
  /** Líc stěny, nebo hrana 2D kresby (`outline: 'draft'`, `edge`). */
  readonly ref: FaceRef | OutlineRef;
  /** Chybí = 'arc' (délka líce). */
  readonly measure?: LengthMeasure;
  /** Odsazení kótovací čáry od líce (mm, kladné = vlevo od směru stěny). */
  readonly offset: number;
}

/** Úhel mezi dvěma stěnami (stupně). */
export interface AngularDimension extends DimensionBase {
  readonly kind: 'angular';
  readonly wallIds: readonly [Id, Id];
  readonly ownerRef: 0 | 1;
  /** Poloměr oblouku kóty (mm). */
  readonly radius: number;
}

export type Dimension = LinearDimension | LengthDimension | AngularDimension;

/** Tolerance zámků: 0,5 mm a 0,05° (prototyp, pravidla-interakce 9). */
export const LOCK_TOLERANCE = { length: 0.5, angle: 0.05 } as const;

/** Kóta na hranách základu – patří jen do půdorysu základů (návrh základů 3.10). */
export const isFootingDimension = (d: Dimension): boolean => refersTo(d, 'footing');

/** Kóta podhledu – patří jen do pohledu na strop (podhledy P6). */
export const isCeilingDimension = (d: Dimension): boolean => refersTo(d, 'ceiling');

const refersTo = (d: Dimension, outline: OutlineRef['outline']): boolean =>
  (d.kind === 'linear' ? d.refs : d.kind === 'length' ? [d.ref] : []).some(
    (r) => isOutlineRef(r) && r.outline === outline,
  );
