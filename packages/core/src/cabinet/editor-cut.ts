// Řez v editoru skříně (připomínka uživatele 2026-12-11 / 3): svislý řez napříč skříní, který jde v půdorysu
// editoru posunout tahem. Poloha = vzdálenost od levého boku, uložená na skříni (příkaz cabinet.setEditorCut).
// Tah se přichytí ke středu skříně a ke středům sloupců přihrádek.
import { cabinetBox } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { SectionDirection } from '../section/types.ts';
import type { Cabinet } from './types.ts';

/** Poloha řezu editoru od levého boku (výchozí střed šířky), vždy uvnitř skříně. */
export function editorCutOf(c: Cabinet): number {
  const k = cabinetBox(c);
  const at = c.editorCut ?? k.dx / 2;
  return Math.min(Math.max(at, 1), Math.max(1, k.dx - 1));
}

/** Kam se řez editoru dívá při pohledu na čelo; stejně i od směru čáry `editorCutLine`. */
export const editorCutLook = (c: Cabinet): SectionDirection => c.editorLook ?? 'left';

/** Znaménko hloubky v řezu: 1 = za rovinou jsou větší x (pohled doprava), −1 = menší (doleva). */
export const cutSign = (c: Cabinet): 1 | -1 => (editorCutLook(c) === 'right' ? 1 : -1);

/** Hloubka roviny řezu od pozorovatele; menší hloubku má jen to, co řez odřízl. */
export const cutDepth = (c: Cabinet): number => cutSign(c) * (cabinetBox(c).x + editorCutOf(c));

/**
 * Podíl šířky přihrádky, kterým řez jde bez posunutí: mimo střed, kde je spára mezi křídly dvířek, a za ním ve směru
 * pohledu – řez tak ukáže i tyč, háček nebo polici uprostřed přihrádky.
 */
const AHEAD = 0.6;

/** Výchozí poloha řezu v přihrádce `leaf` (od levého boku); undefined = kus přihrádky nemá. */
export function editorPlane(c: Cabinet, leaf = 0): number | undefined {
  const r = laidSpaces(c).spaces[leaf]?.rect;
  const part = cutSign(c) > 0 ? 1 - AHEAD : AHEAD;
  return r && Math.round(r.x0 + (r.x1 - r.x0) * part - cabinetBox(c).x);
}

/** Body přichycení řezu: střed skříně a středy přihrádek (po šířce), seřazené a bez opakování. */
export function editorCutSnaps(c: Cabinet): number[] {
  const k = cabinetBox(c);
  const xs = [k.x + k.dx / 2, ...laidSpaces(c).spaces.map((x) => (x.rect.x0 + x.rect.x1) / 2)];
  const out: number[] = [];
  for (const x of xs.map((v) => v - k.x).sort((a, b) => a - b))
    if (!out.some((y) => Math.abs(y - x) < 0.5)) out.push(x);
  return out;
}

/** Přichycení polohy řezu k nejbližšímu bodu do vzdálenosti tol (mm); jinak celý milimetr. */
export function snapEditorCut(c: Cabinet, at: number, tol: number): number {
  const near = editorCutSnaps(c).reduce<number | null>(
    (best, x) =>
      Math.abs(x - at) <= tol && (best === null || Math.abs(x - at) < Math.abs(best - at)) ? x : best,
    null,
  );
  return near ?? Math.round(at);
}
