// Služba přichytávání (základ 20; katalog kreslení, část 2). Jedna pro kreslení, úpravy i příkazy.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { SnapKind } from '../rules/cross-rules.ts';
import type { WallFace } from '../wall/types.ts';
import type { SnapOutline } from './outline-snap.ts';
import type { SnapTrace } from './trace-snap.ts';
import type { SnapFurniture } from './furniture-snap.ts';
import type { SnapDraft } from './draft-snap.ts';
import type { OsnapMode } from './osnap.ts';

/**
 * Druh kandidáta; „kolmo“ je líc, na který se z výchozího bodu dopadá kolmo, „tečna“ je bod oblouku,
 * kde se ho dotkne přímka z výchozího bodu (Z5).
 */
export type SnapCandidateKind = SnapKind | 'perpendicular' | 'tangent' | 'extension';

export interface SnapCandidate {
  readonly point: Vec2;
  readonly kind: SnapCandidateKind;
  /** Popisek u kurzoru (česky). */
  readonly label: string;
  /** Pořadí priority (0 = nejvyšší), z tabulky průřezových pravidel (základ 7). */
  readonly priority: number;
  readonly wallId?: Id | undefined;
  readonly face?: WallFace | undefined;
  /** Deska nebo otvor v desce, z jejíhož obrysu kandidát je. */
  readonly ownerId?: Id | undefined;
  /** Bod z odkazu trasování (jiné podlaží): jen poloha, prvek nejde vybrat ani se k němu napojit. */
  readonly traced?: boolean;
  /** Druh úchopu F3, když se liší od `kind` (bod vložení, uzel – osnap.ts). */
  readonly mode?: OsnapMode | undefined;
  /** Pomocná čára ke kandidátovi (prodloužení: od konce čáry k bodu). */
  readonly guide?: readonly [Vec2, Vec2];
}

export interface SnapOptions {
  /** Dosah přichycení v mm modelu (px / zvětšení). */
  readonly tolerance: number;
  /** Předchozí bod (řetěz stěn, základní bod příkazu). */
  readonly from?: Vec2 | null;
  /** Směr předchozí stěny v radiánech; úhlové kroky se berou vůči němu. */
  readonly prevDir?: number | null;
  /** Shift: drží jen 0° / 90°. */
  readonly orthoOnly?: boolean;
  /** Alt: přichytávání dočasně vypnuté. */
  readonly disabled?: boolean;
  /** Kolikátý kandidát (klávesa C střídá). */
  readonly cycle?: number;
  /** Rozteč mřížky v mm (katalog kreslení 2.6: zapíná se v nastavení); null / chybí = bez mřížky. */
  readonly grid?: number | null;
  /** Krok rastru (F9, ED2): bod mimo body prvků jde vždy do uzlu mřížky, ne jen v toleranci. */
  readonly gridLock?: boolean;
  /** Úchop objektů vypnutý (F3, ED2): bez bodů prvků a úhlů, krok rastru F9 ale platí dál. */
  readonly noObjects?: boolean;
  /** Zapnuté druhy úchopu F3 (osnap.ts); chybí = všechny dosavadní (bez prodloužení). */
  readonly osnap?: readonly OsnapMode[];
  /** Stěny, ke kterým se nepřichytává (právě se hýbou). */
  readonly exclude?: ReadonlySet<Id>;
  /** Obrysy desek a otvorů v deskách, ke kterým se přichytává (hrany, rohy, průsečíky). */
  readonly outlines?: readonly SnapOutline[];
  /** Nábytek viditelný v pohledu (furniture-snap.ts): rohy, středy, hrany; bez pomocných čar z rohů. */
  readonly furniture?: readonly SnapFurniture[];
  /** Úhlový krok polárního sledování ve stupních (výchozí 45°; přesun a kopie 15°). */
  readonly angleStep?: number;
  /**
   * Nejdál (mm) smí být kurzor od přitažené přímky, aby směr držel krok (snap/direction.ts); chybí = jen úhel do 4°.
   * Shift (`orthoOnly`) drží směr vždy.
   */
  readonly directionReach?: number | undefined;
  /** Další konce tažených hran (tažený roh obrysu: druhý soused vedle `from`); platí pro ně stejný dosah směru. */
  readonly ends?: readonly Vec2[];
  /** Polární úhly vypnuté (F10, ED2): bez kroků úhlu, jen ortho (Shift / F8). Chybí = zapnuté. */
  readonly polar?: boolean;
  /** Směry hran jiných prvků (radiány): přichytí se i rovnoběžně a kolmo k nim (přesun a kopie). */
  readonly edgeDirs?: readonly number[];
  /** Další body přichycení (úchyty vybraných prvků – otvory, elektro…), popisek „úchyt“ nebo vlastní. */
  readonly points?: readonly (Vec2 & { readonly label?: string })[];
  /** Další body, ze kterých vedou pomocné čáry (např. už položené body rozpracovaného obrysu). */
  readonly guidePoints?: readonly Vec2[];
  /** Odkaz trasování: prvky jiného podlaží, ke kterým se přichytává (trace-snap.ts); chybí = bez odkazu. */
  readonly trace?: SnapTrace | null;
  /** 2D kresba (základ 22): čáry, oblouky a šrafy, ke kterým se přichytává. */
  readonly drafts?: readonly SnapDraft[];
  /** Krok zaokrouhlení volné délky a bodu v mm (výchozí ROUND_STEP; papír razítka a výkresu 0,5 mm). */
  readonly roundStep?: number;
  /** Vodorovné řádky zarovnání (účaří, střed a horní hrana textů – text-rows.ts). */
  readonly rows?: readonly SnapRow[];
  /** Text v půdorysu: řádek má přednost před čárou pod vložným bodem a před úhlovým krokem (bez Shiftu). */
  readonly rowsFirst?: boolean;
}

/** Řádek zarovnání: bod kurzoru se srovná na `y`; vodítko vede ve výšce `line` od bodu `from`. */
export interface SnapRow {
  readonly y: number;
  readonly line: number;
  readonly from: Vec2;
  readonly label: string;
}

export interface SnapInfo {
  readonly kind: SnapCandidateKind | 'angle' | 'guide' | 'grid';
  readonly label: string;
  /** Pořadí kandidáta a počet kandidátů (např. „konec 2/4“). */
  readonly index: number;
  readonly count: number;
  readonly wallId?: Id | undefined;
  readonly face?: WallFace | undefined;
  readonly ownerId?: Id | undefined;
  /** Přichyceno k odkazu trasování (jiné podlaží). */
  readonly traced?: boolean;
}

export interface SnapResult {
  readonly point: Vec2;
  readonly snap: SnapInfo | null;
  /** Pomocné čáry (tečkované, světle modré). */
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

/** Délka bez přichycení se zaokrouhluje na 10 mm [R, katalog kreslení 2]. */
export const ROUND_STEP = 10;

/** Úhel, do kterého se směr přitáhne k úhlovému kroku (stupně). */
export const ANGLE_SNAP_DEG = 4;
