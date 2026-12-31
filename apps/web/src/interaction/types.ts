// Společné typy interakce aplikace (základ 20: přichytávání, tracker, kóty a výběr jsou jedna služba).
import type { Dimension, DimRef, FreeDimension, Id, Model, Vec2 } from '@bim-light/core';
import type { TypedField } from '../session/typed-check.ts';
import type { TempDimView } from './temp-layout.ts';

/** Událost myši: bod na obrazovce (px) i v modelu (mm) a modifikátory. */
export interface PointerInfo {
  readonly screen: Vec2;
  readonly world: Vec2;
  /** 0 levé, 1 prostřední, 2 pravé tlačítko. */
  readonly button: number;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly alt: boolean;
}

export interface KeyInfo {
  readonly key: string;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly alt: boolean;
}

export type ToolId =
  | 'select'
  | 'wall'
  | 'dimension'
  | 'angle'
  | 'move'
  | 'copy'
  | 'rotate'
  | 'mirror'
  | 'array'
  | 'distribute'
  | 'scale'
  | 'align'
  | 'trim'
  | 'extend'
  | 'trimElement'
  | 'split'
  | 'demolish'
  | 'rect'
  | 'zoomwin'
  | 'paste'
  | 'pickline'
  | 'wallOutline'
  | 'wallWand'
  | 'opening'
  | 'window'
  | 'door'
  | 'arc'
  | 'slab'
  | 'ceiling'
  | 'beamBox'
  | 'footing'
  | 'footingPad'
  | 'footingOpening'
  | 'roof'
  | 'dormer'
  | 'roofWindow'
  | 'drain'
  | 'symbol'
  | 'drainageLine'
  | 'scupper'
  | 'stair'
  | 'railing'
  | 'item'
  | 'electro'
  | 'beam'
  | 'join'
  | 'room'
  | 'section'
  | 'levelDim'
  | 'compositionTag'
  | 'draftLine'
  | 'draftPolyline'
  | 'draftArc'
  | 'draftCircle'
  | 'draftRect'
  | 'draftHatch'
  | 'draftText'
  | 'draftLabel'
  // Úpravy 2D kresby (ED1): motor interaction/tools/draft-edit/ na každé ploše s kresbou.
  | 'draftOffset'
  | 'draftFillet'
  | 'draftChamfer'
  | 'draftBreak'
  | 'draftJoin'
  | 'draftExplode'
  | 'draftScale'
  | 'draftRotate'
  | 'draftStretch'
  | 'draftPolar'
  | 'draftGrid'
  | 'draftMatch'
  | 'draftMeasure'
  | 'draftTrim'
  | 'draftExtend'
  // Kreslení a kóty 2D (ED3, ED4): stejný motor úprav.
  | 'draftArcTangent'
  | 'draftCircleTTR'
  | 'draftLineTT'
  | 'draftPolygon'
  | 'draftEllipse'
  | 'draftSpline'
  | 'draftHatchPick'
  | 'draftMove'
  | 'draftCopy'
  | 'draftMirror'
  | 'draftDimAligned'
  | 'draftDimRadius'
  | 'draftDimDiameter'
  | 'draftDimAngle'
  | 'draftDimArc'
  | 'draftDimValue'
  | 'tileOrigin'
  // Vytvořit blok z výběru 2D kresby (ED2).
  | 'blockFromSelection'
  | 'floorDivide'
  | 'atyp'
  // Nový kus nábytku z přehledu s obrázky (menu nábytku E4).
  | 'newFurniture'
  // Zařizovací předmět ke stěně s mírou na osu (navrh-zarizovaci-predmety Z1).
  | 'fixture'
  // Skrýt čáru jen v tomto výkresu (Linework, docs/STAV-skryt-caru.md).
  | 'hideLine';

/** Co nástroj kreslí přes výkres (světle modré pomocné značky, katalog kreslení 2). */
export interface Overlay {
  /** Tečkované pomocné čáry (mm). */
  readonly guides?: readonly (readonly [Vec2, Vec2])[];
  /** Značka přichycení s popiskem. */
  readonly snap?: { readonly point: Vec2; readonly label: string } | null;
  /** Vybraná část prvku tlustou čarou (hrana podhledu, mm). */
  readonly strong?: readonly (readonly Vec2[])[];
  /** Náhled stěn (obrysy v mm). */
  readonly ghosts?: readonly (readonly Vec2[])[];
  /** Čárkované obrysy (náhled základů pod stěnami, mm). */
  readonly dashed?: readonly (readonly Vec2[])[];
  /** Šedý náhled toho, co ještě zbývá nakreslit (zbylé stupně schodiště, doplněk E1). */
  readonly pending?: readonly (readonly Vec2[])[];
  /** Pomocné úsečky (osa zrcadlení, směr otočení…). */
  readonly lines?: readonly (readonly [Vec2, Vec2])[];
  /** Tenké čáry značky vkládaného předmětu (mm). */
  readonly symbols?: readonly (readonly Vec2[])[];
  /** Čerchované osy. */
  readonly axes?: readonly (readonly [Vec2, Vec2])[];
  /** Popisky v náhledu (volno vpředu). */
  readonly notes?: readonly { readonly at: Vec2; readonly text: string }[];
  /** Základní body příkazů. */
  readonly markers?: readonly Vec2[];
  /** Kóty nesené na myši (ještě nejsou v modelu). */
  readonly draftDims?: readonly Dimension[];
  /** Živá kóta od prvního kliku ke kurzoru (druhý cíl ještě není). */
  readonly freeDim?: FreeDimension | null;
  /** Místa platných kliků (plná tečka barvou výběru, mm). */
  readonly picks?: readonly Vec2[];
  /** Co je pod kurzorem, ale další klik to nevezme (čárkovaně barvou varování, mm). */
  readonly barred?: readonly (readonly Vec2[])[];
  /** Kóty, které se právě táhnou (kreslí se jen jejich náhled). */
  readonly hiddenDims?: readonly Id[];
  /** Zvýrazněný líc (nástroj Kóta, Zarovnat), i hrana desky (D4). */
  readonly faces?: readonly DimRef[];
  /** Stěny zvýrazněné pod kurzorem. */
  readonly hover?: readonly Id[];
  /** Prvky vybrané nástrojem (např. stěny obrysu desky), kreslí se barvou výběru. */
  readonly selected?: readonly Id[];
  /** Model po rozpracované změně (tažení uzlu): kreslí se místo skutečného, nic se neukládá. */
  readonly previewModel?: Model | null;
  /** Dočasné kóty nástroje (rozpracovaný obrys desky / otvoru v desce). */
  readonly tempDims?: readonly TempDimView[];
  /** Rámeček výběru v px. */
  readonly box?: { readonly a: Vec2; readonly b: Vec2; readonly crossing: boolean } | null;
}

export interface TrackerField {
  readonly label: string;
  readonly value: string;
  readonly active: boolean;
}

/** Nástroj = jeden modul interakce (kreslení, kóty, příkazy…). */
export interface Tool {
  readonly id: ToolId;
  hint(): string;
  down(p: PointerInfo): void;
  move(p: PointerInfo): void;
  up(p: PointerInfo): void;
  dblclick?(p: PointerInfo): void;
  /** Vrací true, když klávesu zpracoval. */
  key(k: KeyInfo): boolean;
  /**
   * Čísla, která nástroj v tomto kroku bere; null = teď se nepíšou. Klik i Enter s jiným číslem služba odmítne, řekne
   * proč a k nástroji je nepustí (controller.ts, keyboard.ts; katalog-kresleni 2.5).
   */
  typedFields?(): readonly TypedField[] | null;
  /** Esc: true = nástroj zůstává (zrušil krok), false = návrat k výběru. */
  escape(): boolean;
  overlay(): Overlay;
  tracker(): readonly TrackerField[] | null;
  /** Bublina u kurzoru místo řádků trackeru: tučný název a věta (nástroj Základy). */
  bubble?(): { readonly title: string; readonly text: string } | null;
  /**
   * Zpět / Znovu při rozdělané operaci (revize 50-2): true = nástroj krok vyřídil sám a obecné Zpět se
   * neprovede (řetěz stěn: krok zpět v řetězu). Bez metody nebo při false jde krok do historie editoru.
   */
  history?(dir: 'undo' | 'redo'): boolean;
  /**
   * Je rozkreslený tvar, který ještě není v projektu? Zpět z něj pak ubírá body přes Backspace, a když ho nástroj
   * nebere, přes Esc (session/stroke.ts, standard ručního kreslení 2.12).
   */
  drawing?(): boolean;
  /**
   * Model se změnil mimo nástroj (Zpět / Znovu): nástroj zruší rozdělanou operaci. Bez metody se nástroj
   * vytvoří znovu (výchozí chování – nic rozdělaného nezůstane).
   */
  modelChanged?(): void;
  /** Prvek pod kurzorem pro kartu prvku (koncepce rozhraní 2 I); nástroj bez karty ho nemá. */
  hoverId?(): string | null;
  /** Kandidát Tabu pro kartu prvku (hned, s pořadím); bez Tabu null (pick-cycle.ts). */
  hoverTab?(): { readonly id: string; readonly order: string } | null;
}

export const EMPTY_OVERLAY: Overlay = {};
