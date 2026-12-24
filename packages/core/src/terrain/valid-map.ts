// Kontrola katastrální mapy, názvů a území: stejná pro příkaz i načtený soubor. Vrací česky první problém, null = v pořádku.
import { MAX_MAP_POINTS } from './cuzk/dxf-map.ts';
import type { CadastreMap, SiteNames } from './types.ts';
import { finite, isDay, isPoint, isRec, isRing } from './valid-shape.ts';

const list = (v: unknown): v is unknown[] => Array.isArray(v);
const isLine = (v: unknown) => list(v) && v.length > 1 && v.every(isPoint);
const boxOk = (v: unknown) =>
  isRec(v) && finite(v['x0'], v['y0'], v['x1'], v['y1']) && (v['x1'] as number) > (v['x0'] as number);
const known = (v: unknown) => isRec(v) && isDay(v['fetched']) && boxOk(v['box']);

export function cadastreProblem(m: CadastreMap | Omit<CadastreMap, 'origin'>): string | null {
  if (!known(m) || (m.dated !== undefined && !isDay(m.dated)))
    return 'katastrální mapa má chybný výřez nebo den';
  if (!list(m.lines) || !m.lines.every(isLine)) return 'katastrální mapa má chybné čáry';
  if (m.lines.reduce((s, l) => s + l.length, 0) > MAX_MAP_POINTS)
    return 'katastrální mapa má příliš mnoho čar';
  if (!list(m.buildings) || !m.buildings.every((b) => list(b) && b.length > 0 && b.every(isRing)))
    return 'katastrální mapa má chybný obrys budovy';
  const symbols: unknown = m.symbols;
  if (!isRec(symbols) || !Object.values(symbols).every((s) => list(s) && s.every(isLine)))
    return 'katastrální mapa má chybnou značku';
  const mark = (x: unknown) => isRec(x) && typeof x['symbol'] === 'string' && isPoint(x['at']);
  return list(m.marks) && m.marks.every(mark) ? null : 'katastrální mapa má chybné místo značky';
}

export function namesProblem(n: SiteNames | Omit<SiteNames, 'origin'>): string | null {
  if (!known(n)) return 'názvy ulic mají chybný výřez nebo den';
  const street = (s: unknown) => isRec(s) && typeof s['name'] === 'string' && isLine(s['line']);
  const address = (a: unknown) => isRec(a) && typeof a['text'] === 'string' && isPoint(a['at']);
  if (!list(n.streets) || !n.streets.every(street)) return 'ulice má chybný název nebo osu';
  return list(n.addresses) && n.addresses.every(address) ? null : 'adresa má chybný text nebo místo';
}

export const areasOk = (v: unknown): boolean =>
  list(v) &&
  v.every(
    (a) =>
      isRec(a) && finite(a['code']) && typeof a['name'] === 'string' && typeof a['digital'] === 'boolean',
  );
