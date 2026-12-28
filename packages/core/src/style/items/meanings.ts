// Významy čar (návrh nastavení zobrazení 2.1): tabulka „co čára znamená → pero a typ čáry“. Nahrazuje
// konstanty LINE_USE a ABOVE_PEN: tovární hodnoty jsou tady, účinné v projektu (`display.lineMeanings`)
// a styl je může přepsat (`style.lineMeanings`). Typy čar: ČSN 01 3420, ISO 128 (`docs/katalog-typu-car.md`).
import type { Reason } from '../reason.ts';
import type { DisplaySettings, Style } from '../types.ts';
import { LINE_MEANING_KEYS, type LineMeaning, type LineMeaningKey, type LineMeanings } from './types.ts';

export interface LineMeaningDef {
  readonly key: LineMeaningKey;
  readonly label: string;
  /** Kdo význam používá (okno, AI, nápověda). */
  readonly description: string;
  /** Tovární hodnota = kresba před zavedením významů čar. */
  readonly factory: LineMeaning;
  /**
   * Vlastní číslo pera místo „pero pohledu prvku“ (fronta R1209-1): pero pohledu nastavené na vyšším patře než
   * význam (styl, pravidlo, úprava pohledu, přepis prvku) ho přebije jako u ostatních čar prvku (základ 11).
   */
  readonly ownPen?: true;
}

export const LINE_MEANING_DEFS: readonly LineMeaningDef[] = [
  {
    key: 'cut',
    label: 'Obrys řezu',
    description: 'Řezané konstrukce, rám okna, křídlo dveří: pero řezu prvku.',
    factory: { pen: 'cut', lineType: 'element' },
  },
  {
    key: 'projection',
    label: 'Viditelná hrana',
    description: 'Hrany pod rovinou řezu a v pohledu, sklo, parapet, stupně: pero pohledu prvku.',
    factory: { pen: 'projection', lineType: 'element' },
  },
  {
    key: 'layer',
    label: 'Hranice vrstvy (tenká)',
    description: 'Vrstvy skladeb a odkazové čáry: pero vrstev prvku.',
    factory: { pen: 'layer', lineType: 'element' },
  },
  {
    key: 'above',
    label: 'Nad rovinou řezu',
    description:
      'Stěna, deska, střecha, trám, otvor a střešní okno nad rovinou řezu: čerchovaná se dvěma tečkami ' +
      '(ISO 128-2 typ 05, rozhodnutí U1), drobná (STAV-okna-dvere RC 50).',
    factory: { pen: 5, lineType: 'dash-double-dot-fine' },
  },
  {
    key: 'hidden',
    label: 'Zakrytá hrana',
    description:
      'Hrany pod jiným prvkem, otvor pod rovinou řezu, otevírání od pozorovatele, úrovně podlaží v řezu.',
    factory: { pen: 'projection', lineType: 'dashed' },
  },
  {
    key: 'axis',
    label: 'Osa',
    description: 'Osa trámu, značka referenční čáry stěny.',
    factory: { pen: 'layer', lineType: 'dash-dot' },
  },
  {
    key: 'sectionPlane',
    label: 'Stopa řezu',
    description: 'Tenká čára značky řezu mezi tlustými konci.',
    factory: { pen: 'projection', lineType: 'dash-dot' },
  },
  {
    key: 'boundary',
    label: 'Hranice',
    description: 'Čára světlé výšky 1,30 m v podkroví, hranice pozemku.',
    factory: { pen: 'layer', lineType: 'dashed' },
  },
  {
    key: 'stairs',
    label: 'Schodiště a zábradlí',
    description: 'Půdorys: čáry schodiště a zábradlí pod rovinou řezu a v podlaží nad – tenké.',
    factory: { pen: 1, lineType: 'element' },
    ownPen: true,
  },
  {
    key: 'stairsAbove',
    label: 'Schodiště a zábradlí nad rovinou řezu',
    description:
      'Půdorys: část schodiště a zábradlí nad rovinou řezu – tenká čerchovaná se dvěma tečkami (drobná).',
    factory: { pen: 1, lineType: 'dash-double-dot-fine' },
    ownPen: true,
  },
  {
    key: 'stairsHidden',
    label: 'Schodiště a zábradlí zakryté',
    description: 'Půdorys: zakrytá konstrukce schodiště, sloupky a patky pod ním – tenká čárkovaná.',
    factory: { pen: 1, lineType: 'dashed' },
    ownPen: true,
  },
];

const byKey = new Map(LINE_MEANING_DEFS.map((d) => [d.key, d]));
export const lineMeaningDef = (key: LineMeaningKey): LineMeaningDef => byKey.get(key) as LineMeaningDef;
export const isLineMeaningKey = (k: string): k is LineMeaningKey =>
  (LINE_MEANING_KEYS as readonly string[]).includes(k);

/** Tovární tabulka významů čar (nový projekt, migrace starších projektů a balíčků). */
export const defaultLineMeanings = (): LineMeanings =>
  Object.fromEntries(LINE_MEANING_DEFS.map((d) => [d.key, d.factory])) as LineMeanings;

/** Pero nebo typ čáry významu s důvodem: projekt (patro 1), nebo přepis ve stylu (patro 2). */
export interface MeaningPart<T> {
  readonly value: T;
  readonly why: Reason;
}
export interface ResolvedMeaning {
  readonly pen: MeaningPart<LineMeaning['pen']>;
  readonly lineType: MeaningPart<LineMeaning['lineType']>;
}

/** Účinný význam čáry ve stylu: tabulka projektu, přes ni přepis stylu. */
export function resolveMeaning(
  display: DisplaySettings,
  style: Style | undefined,
  key: LineMeaningKey,
): ResolvedMeaning {
  const def = lineMeaningDef(key);
  const base = display.lineMeanings?.[key] ?? def.factory;
  const own = style?.lineMeanings?.[key];
  const project: Reason = {
    level: 1,
    levelName: 'významy čar projektu',
    source: `význam čáry ${def.label}`,
  };
  const styled: Reason = {
    level: 2,
    levelName: 'styl',
    source: `styl ${style?.name ?? '?'} · význam čáry ${def.label}`,
  };
  return {
    pen: own?.pen !== undefined ? { value: own.pen, why: styled } : { value: base.pen, why: project },
    lineType:
      own?.lineType !== undefined
        ? { value: own.lineType, why: styled }
        : { value: base.lineType, why: project },
  };
}
