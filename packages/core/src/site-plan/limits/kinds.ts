// Druhy ochran a omezení: název řádku, zdroj a jak je údaj spolehlivý (navrh-situace kap. 5). Licence se píše jen tam, kde
// ji zdroj uvádí; NPÚ ji neuvádí.
import type { LimitKind, LimitRow, LimitState } from './types.ts';

export interface LimitSource {
  /** Zkratka do sloupce Zdroj. */
  readonly name: string;
  /** Celé uvedení zdroje na výkres. */
  readonly credit: string;
}
const NPU = { name: 'NPÚ', credit: 'Národní památkový ústav (NPÚ)' };
const CGS = { name: 'ČGS', credit: 'Česká geologická služba (ČGS), CC BY 4.0' };
const RUIAN = { name: 'RÚIAN', credit: 'ČÚZK (RÚIAN), CC BY 4.0' };
const VUV = { name: 'VÚV', credit: 'VÚV T. G. Masaryka (VÚV), CC BY 4.0' };
const AOPK = { name: 'AOPK', credit: 'AOPK ČR (AOPK), CC BY 4.0' };
const NGUP = { name: 'NGÚP', credit: 'Národní geoportál územního plánování (NGÚP)' };

export interface LimitDef {
  readonly label: string;
  readonly source: LimitSource;
  readonly reliability: 'nezávazné' | 'orientační';
}
const def = (label: string, source: LimitSource, reliability: LimitDef['reliability']): LimitDef => ({ label, source, reliability }); // prettier-ignore

export const LIMIT_DEFS: Readonly<Record<LimitKind, LimitDef>> = {
  zone: def('Památková zóna nebo rezervace', NPU, 'nezávazné'),
  protection: def('Památkové ochranné pásmo', NPU, 'nezávazné'),
  monument: def('Kulturní památky do 150 m', NPU, 'nezávazné'),
  archaeology: def('Archeologie', NPU, 'orientační'),
  radon: def('Radonový index', CGS, 'orientační'),
  boreholes: def('Vrty do 300 m', CGS, 'orientační'),
  tree: def('Památný strom do 200 m', RUIAN, 'nezávazné'),
  flood: def('Záplavové území Q100 a aktivní zóna', { ...VUV, name: 'VÚV, MŽP' }, 'nezávazné'),
  water: def('Ochranné pásmo vodního zdroje', VUV, 'nezávazné'),
  nature: def('Chráněné území přírody', AOPK, 'nezávazné'),
  ground: def('Poddolované území a sesuv', CGS, 'orientační'),
  soil: def('Bonita půdy (BPEJ)', RUIAN, 'nezávazné'),
  plan: def('Územní plán', NGUP, 'nezávazné'),
};

export const UNKNOWN = 'nezjištěno';
export const LIMIT_STATE_NAMES: Readonly<Record<LimitState, string>> = {
  yes: 'ano',
  no: 'ne',
  info: 'informace',
  unknown: UNKNOWN,
};

/** Věta, která jde se seznamem všude, i na výkres. */
export const LIMITS_WARNING =
  'Orientační přehled pro začátek projektu. Nenahrazuje vyjádření úřadů, závazné je vyjádření příslušného úřadu. ' +
  '„Nezjištěno“ neznamená, že omezení není.';

export const sourceName = (r: Pick<LimitRow, 'kind' | 'origin' | 'source'>): string =>
  r.origin === 'service' ? LIMIT_DEFS[r.kind].source.name : (r.source ?? 'ruční zápis');
export const reliabilityOf = (r: Pick<LimitRow, 'kind' | 'origin' | 'state'>): string =>
  r.state === 'unknown'
    ? ''
    : r.origin === 'service'
      ? LIMIT_DEFS[r.kind].reliability
      : 'neověřeno programem';
