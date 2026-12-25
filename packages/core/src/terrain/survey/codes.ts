// Význam kódu bodu (navrh-teren 3.2): co leží na stavbě a do terénu nepatří a co je hrana. Rozhodují jen zřejmá slova,
// bez diakritiky a bez ohledu na velikost písmen; ostatní kódy jsou terén.
import type { BreaklineKind } from '../breakline-types.ts';
import type { SurveyReading } from '../survey-types.ts';

export const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const BUILDING =
  /strech|stresn|atik|hreben|okap|rims|komin|strop|balkon|lodzi|markyz|vikyr|pozednic|uzlabi|anten/;
/** Okapový chodník, pata komína nebo hřeben svahu na zemi leží. */
const GROUND = /teren|chodni|svah|\bpat[ay]\b|dlazb/;

/** Bod je zjevně na stavbě, ne na zemi. */
export const isBuildingCode = (code: string): boolean => {
  const t = plain(code).replace(/_/g, ' ');
  return BUILDING.test(t) && !GROUND.test(t);
};

/** Nepatří bod s tímto kódem do terénu? Vypnul ho uživatel, nebo je na stavbě a uživatel ho nevrátil. */
export const isSkipped = (code: string, r: Pick<SurveyReading, 'skipCodes' | 'keepCodes'>): boolean =>
  !!r.skipCodes?.includes(code) || (isBuildingCode(code) && !r.keepCodes?.includes(code));

export interface CodeMeaning {
  readonly kind: BreaklineKind;
  readonly label: string;
}

const LOW = /teren|\bpat[ay]\b|dole|doln|spod/;
const SLOPES: readonly (readonly [RegExp, string])[] = [
  [/^hh\b|\bhorni hran/, 'horní hrana svahu'],
  [/^dh\b|\b(dolni|spodni) hran|\bpat[ay]\b/, 'dolní hrana svahu'],
  [/\bhran[ay]\b|\bzlom/, 'terénní hrana'],
];

/** Kód, který znamená terénní hranu; null = obyčejný bod. Pata zídky je čára terénu, ne další zídka. */
export function codeMeaning(code: string): CodeMeaning | null {
  const t = plain(code).replace(/_/g, ' ');
  if (isBuildingCode(code)) return null;
  if (/\bzidk|\bzed\b|\bzdi\b|\boperna/.test(t))
    return LOW.test(t) ? { kind: 'slope', label: 'pata zídky' } : { kind: 'wall', label: 'hlava zídky' };
  if (/\bobrub/.test(t))
    return LOW.test(t) ? { kind: 'slope', label: 'pata obrubníku' } : { kind: 'kerb', label: 'obrubník' };
  const hit = SLOPES.find(([re]) => re.test(t));
  return hit ? { kind: 'slope', label: hit[1] } : null;
}

const CADASTRE = /(^|[^a-z])(kn|kmd|dkm)([^a-z]|$)|katastr|parcel|hranic/;
/** Hranice něčeho jiného než pozemku zlom terénu být může. */
const NOT_PLOT = /svah|teren|zpevn|ploch|cest|komunik|vozov|chodn|trav|zelen/;
/** Hladina s hranicemi pozemků: čáry jsou jen podklad. */
export const isCadastreLayer = (layer: string): boolean =>
  CADASTRE.test(plain(layer)) && !NOT_PLOT.test(plain(layer));
