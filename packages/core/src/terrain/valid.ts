// Kontrola pozemku a terénu: stejná pro příkaz (data z ČÚZK, od AI) i pro načtený soubor. Vrací česky první
// problém, null = v pořádku.
import { fromBase64 } from './base64.ts';
import { insideCz, OUTSIDE } from './cuzk/heights.ts';
import { limitsProblem } from '../site-plan/limits/valid.ts';
import { imageBytes } from './image-size.ts';
import { MAX_GRID_POINTS } from './grid.ts';
import { pointsProblem } from './survey/valid.ts';
import { NETWORK_LAYERS, SITE_IMAGE_KINDS, type GridSource, type JtskBox, type Site } from './types.ts';
import { breaklinesProblem } from './valid-breakline.ts';
import { utilityProblem } from './valid-utility.ts';
import { areasOk, cadastreProblem, namesProblem } from './valid-map.ts';
import { finite, isDay, isPoint, isRec, isRing } from './valid-shape.ts';

export { isPoint } from './valid-shape.ts';

/** Nejdelší snímek (znaků base64) – asi 6 MB. */
const MAX_IMAGE = 8_400_000;

export function gridProblem(g: GridSource): string | null {
  if (!finite(g.x0, g.y0, g.step, g.cols, g.rows, g.baseCm)) return 'síť výšek má chybná čísla';
  if (!Number.isInteger(g.cols) || !Number.isInteger(g.rows) || g.cols < 2 || g.rows < 2)
    return 'síť výšek musí mít aspoň 2 × 2 body';
  if (g.cols * g.rows > MAX_GRID_POINTS) return `síť výšek má víc než ${MAX_GRID_POINTS} bodů`;
  if (g.step < 0.5 || g.step > 50) return 'rozteč bodů sítě musí být 0,5 až 50 m';
  const end = [g.x0 + (g.cols - 1) * g.step, g.y0 + (g.rows - 1) * g.step] as const;
  if (!insideCz(g.x0, g.y0) || !insideCz(...end)) return OUTSIDE;
  if (g.baseCm < 5000 || g.baseCm > 170_000) return 'výšky musí být mezi 50 a 1700 m n. m.';
  if (!isDay(g.fetched)) return 'den stažení musí být RRRR-MM-DD';
  if (typeof g.heights !== 'string' || fromBase64(g.heights)?.length !== g.cols * g.rows * 2)
    return 'výšky nesedí na počet bodů sítě';
  return null;
}

export function imageProblem(i: {
  box: JtskBox;
  data: string;
  fetched: string;
  kind?: unknown;
  layer?: unknown;
}): string | null {
  const { box: b, data } = i;
  if (i.kind !== undefined && !(SITE_IMAGE_KINDS as readonly unknown[]).includes(i.kind))
    return 'neznámý druh obrázku';
  if ((i.kind === 'network') !== (NETWORK_LAYERS as readonly unknown[]).includes(i.layer))
    return 'u obrázku sítě chybí druh sítě';
  if (!isRec(b) || !finite(b.x0, b.y0, b.x1, b.y1) || b.x1 <= b.x0 || b.y1 <= b.y0)
    return 'snímek má chybný rozsah';
  if (!isDay(i.fetched)) return 'den stažení snímku musí být RRRR-MM-DD';
  if (typeof data !== 'string' || !/^data:image\/(jpeg|png);base64,/.test(data))
    return 'snímek musí být JPEG nebo PNG';
  if (data.length > MAX_IMAGE) return 'snímek je příliš velký';
  return imageBytes(data) ? null : 'snímek je poškozený';
}

export const ringsProblem = (rings: unknown): string | null =>
  Array.isArray(rings) && rings.length && (rings as unknown[]).every(isRing)
    ? null
    : 'parcela má chybný obrys';

/** Část `site` ze souboru: tvar, na který se kresba může spolehnout. */
export function siteProblem(v: unknown): string | null {
  if (!isRec(v) || !Array.isArray(v['parcels']) || !Array.isArray(v['images'])) return 'pozemek';
  const parcels = v['parcels'] as unknown[];
  if (parcels.some((p) => !isRec(p) || ringsProblem(p['rings']) || (p['labelAt'] && !isPoint(p['labelAt']))))
    return 'parcely';
  // Prázdný obsah snímku je v pořádku: v prohlížeči leží zvlášť a mohl se ztratit.
  const image = (i: unknown) =>
    isRec(i) && (i['data'] === '' || !imageProblem(i as unknown as Parameters<typeof imageProblem>[0]));
  if (!(v['images'] as unknown[]).every(image)) return 'snímek';
  const { cadastre, names } = v as unknown as Site;
  if (cadastre !== undefined && cadastreProblem(cadastre)) return 'katastrální mapa';
  if (names !== undefined && namesProblem(names)) return 'názvy ulic';
  const { utilities } = v;
  if (utilities !== undefined && !(Array.isArray(utilities) && !utilities.some(utilityProblem)))
    return 'přípojky';
  if (v['limits'] !== undefined && limitsProblem(v['limits'])) return 'ochrany a omezení';
  if (v['areas'] !== undefined && !areasOk(v['areas'])) return 'katastrální území';
  const t = v['terrain'];
  if (t === undefined) return null;
  if (!isRec(t) || !Array.isArray(t['sources']) || !t['sources'].length) return 'terén';
  const source = (g: unknown) =>
    isRec(g) &&
    (g['kind'] === 'points' ? !pointsProblem(g) : g['kind'] === 'grid' && !gridProblem(g as unknown as GridSource)); // prettier-ignore
  if (!(t['sources'] as unknown[]).every(source)) return 'zdroj terénu';
  const { surveyBoundary: ring, blend, maxEdge } = t;
  if (ring !== undefined && !isRing(ring)) return 'hranice zaměření';
  if (t['breaklines'] !== undefined && breaklinesProblem(t['breaklines'])) return 'terénní hrany';
  return [blend, maxEdge].every((v) => v === undefined || (finite(v) && (v as number) >= 0))
    ? null
    : 'napojení zaměření';
}
