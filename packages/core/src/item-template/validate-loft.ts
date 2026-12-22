// Kontrola obrysu a přechodu bez čísel (navrh-3d-tvary T3, T4): druh obrysu, počet hodnot obrysové funkce, odsazení,
// počet a tvar obrysů přechodu. Hodnoty (zaoblení, výšky) zkontroluje výpočet.
import { CONTOUR_FUNCTIONS, contourFunctionArgs, contourFunctionKind } from './contour-functions.ts';
import {
  isEdgeMark,
  SHELL_SIDES,
  type ContourFunction,
  type ContourSrc,
  type LoftHollow,
  type LoftSection,
  type LoftShell,
  type LoftShape,
} from './custom-types.ts';
import { didYouMean } from './formula/names.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { ROUND_SEGMENTS_RANGE } from '../mesh/index.ts';

type Out = FormulaIssue[];

export const EDGE_HELP = 'vyznačená hrana je true, false (nekreslit) nebo "always" (i ve 3D vždy)';

export const isFormula = (v: unknown): boolean =>
  typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));

/** Nejvíc obrysů přechodu a nejmíň bodů obrysu. */
export const MAX_SECTIONS = 8;
export const LOFT_SEGMENTS_RANGE = [16, ROUND_SEGMENTS_RANGE[1]] as const;
/** Nejvíc vnořených odsazení. */
const MAX_OFFSET_DEPTH = 4;

const KINDS = `{ profileId }, { points: [[u, v], …] }, ${Object.keys(CONTOUR_FUNCTIONS)
  .map((k) => `{ ${k}: […] }`)
  .join(', ')} nebo { offset, by }`;

function pointsIssues(
  c: { readonly points?: unknown; readonly bulges?: unknown },
  path: string,
  out: Out,
): void {
  const pts: readonly unknown[] = Array.isArray(c.points) ? c.points : [];
  if (pts.length < 3) out.push({ path: `${path}.points`, message: 'obrys potřebuje aspoň 3 body [u, v]' });
  pts.forEach((q, i) => {
    if (!Array.isArray(q) || q.length !== 2 || !isFormula(q[0]) || !isFormula(q[1]))
      out.push({ path: `${path}.points[${i}]`, message: 'bod je [vzorec, vzorec]' });
  });
  const b = c.bulges;
  if (
    b !== undefined &&
    (!Array.isArray(b) || b.length !== pts.length || b.some((x) => typeof x !== 'number'))
  )
    out.push({ path: `${path}.bulges`, message: 'vyboulení = číslo ke každému bodu' });
}

export function contourIssues(c: ContourSrc | undefined, path: string, out: Out, depth = 0): void {
  if (!c || typeof c !== 'object') {
    out.push({ path, message: `obrys je ${KINDS}` });
    return;
  }
  const kind = contourFunctionKind(c);
  if ('profileId' in c) {
    if (typeof c.profileId !== 'string' || !c.profileId)
      out.push({ path: `${path}.profileId`, message: 'chybí id profilu' });
  } else if ('offset' in c) {
    if (!isFormula(c.by)) out.push({ path: `${path}.by`, message: 'chybí odsazení by (+ dovnitř, − ven)' });
    if (depth >= MAX_OFFSET_DEPTH) out.push({ path, message: 'příliš mnoho odsazení v sobě' });
    else contourIssues(c.offset, `${path}.offset`, out, depth + 1);
  } else if (kind) {
    const { args, min } = CONTOUR_FUNCTIONS[kind];
    const v: unknown = contourFunctionArgs(c as ContourFunction);
    if (!Array.isArray(v) || v.length < min || v.length > args.length || !v.every(isFormula))
      out.push({
        path: `${path}.${kind}`,
        message: `${kind} je [${args.slice(0, min).join(', ')}${args[min] ? ` (, ${args[min]})` : ''}] ve vzorcích`,
      });
  } else if ('points' in c) pointsIssues(c, path, out);
  else {
    const given = Object.keys(c)[0] ?? '';
    const near = didYouMean(given, [...Object.keys(CONTOUR_FUNCTIONS), 'points', 'profileId', 'offset']);
    out.push({ path, message: `neznámý obrys „${given}“${near} – obrys je ${KINDS}` });
  }
}

/** Sklon místo obrysu: jeden, nebo čtyři vzorce; první obrys musí být zadaný. */
function slopeIssues(s: Partial<LoftSection>, i: number, at: string, out: Out): void {
  const v: unknown = s.slope;
  const four = Array.isArray(v) && v.length === 4 && v.every(isFormula);
  if (!isFormula(v) && !four)
    out.push({
      path: `${at}.slope`,
      message: 'sklon je vzorec ve stupních, nebo [vlevo, vpravo, vzadu, vpředu]',
    });
  if (s.contour !== undefined)
    out.push({ path: `${at}.slope`, message: 'zadej buď contour, nebo slope (obrys se ze sklonu dopočítá)' });
  if (!i)
    out.push({ path: `${at}.slope`, message: 'první obrys potřebuje contour – sklon se počítá od něj' });
}

/** Zaoblení má jen vnitřní obrys rovných stěn. */
function filletIssues(s: Partial<LoftSection>, end: boolean, smooth: boolean, path: string, out: Out): void {
  if (s?.fillet === undefined) return;
  if (!isFormula(s.fillet)) out.push({ path, message: 'není vzorec ani číslo' });
  else if (end)
    out.push({
      path,
      message: 'krajní obrys zaoblí rimFillet, baseFillet nebo bottomFillet, fillet je pro obrysy mezi nimi',
    });
  else if (smooth)
    out.push({ path, message: 'hladký přechod (smooth) je plynulý sám – vynech smooth, nebo fillet' });
}

/** Seznam obrysů přechodu nebo prohlubně. */
export function sectionListIssues(list: unknown, path: string, min: number, out: Out, smooth = false): void {
  const all: readonly Partial<LoftSection>[] = Array.isArray(list) ? list : [];
  if (all.length < min || all.length > MAX_SECTIONS)
    out.push({
      path,
      message: `obrysů { at, contour } je ${all.length} – potřeba ${min} až ${MAX_SECTIONS}`,
    });
  all.forEach((s, i) => {
    const at = `${path}[${i}]`;
    if (!isFormula(s?.at)) out.push({ path: `${at}.at`, message: 'chybí výška obrysu at' });
    if (s?.slope === undefined) contourIssues(s?.contour, `${at}.contour`, out);
    else slopeIssues(s, i, at, out);
    filletIssues(s, i === 0 || i === all.length - 1, smooth, `${at}.fillet`, out);
    const d: unknown = s?.shift;
    if (d !== undefined && !(Array.isArray(d) && d.length === 2 && d.every(isFormula)))
      out.push({ path: `${at}.shift`, message: 'posun obrysu je [vzorec, vzorec]' });
    if (s?.edge !== undefined && !isEdgeMark(s.edge)) out.push({ path: `${at}.edge`, message: EDGE_HELP });
  });
}

function hollowIssues(h: LoftHollow, path: string, out: Out): void {
  if (!h || typeof h !== 'object') {
    out.push({ path, message: 'prohlubeň je { sections [{ at, contour }…], bottomFillet, … }' });
    return;
  }
  sectionListIssues(h.sections, `${path}.sections`, 2, out, h.smooth === true);
  for (const k of ['smooth', 'through'] as const)
    if (h[k] !== undefined && typeof h[k] !== 'boolean')
      out.push({ path: `${path}.${k}`, message: 'je true / false' });
  for (const k of ['rimFillet', 'bottomFillet', 'wall'] as const)
    if (h[k] !== undefined && !isFormula(h[k]))
      out.push({ path: `${path}.${k}`, message: 'není vzorec ani číslo' });
  if (h.through && h.bottomFillet !== undefined)
    out.push({
      path: `${path}.bottomFillet`,
      message: 'průchozí otvor nemá dno – zaoblení spodku je baseFillet',
    });
}

function shellIssues(v: LoftShell, axis: string, path: string, out: Out): void {
  if (!v || typeof v !== 'object') {
    out.push({ path, message: 'skořepina je { wall, open }' });
    return;
  }
  if (!isFormula(v.wall)) out.push({ path: `${path}.wall`, message: 'chybí tloušťka stěny wall' });
  if (!SHELL_SIDES.includes(v.open))
    out.push({
      path: `${path}.open`,
      message: `otevřená strana je ${SHELL_SIDES.join(' (první obrys) / ')} (záda)`,
    });
  else if (v.open === 'back' && axis !== 'z')
    out.push({
      path: `${path}.open`,
      message: 'záda jdou otevřít jen u osy z – u osy y začni přechod u zad a otevři první obrys (base)',
    });
}

export function loftIssues(s: LoftShape, path: string, out: Out): void {
  sectionListIssues(s.sections, `${path}.sections`, 2, out, s.smooth === true);
  if (s.shell !== undefined) shellIssues(s.shell, s.axis, `${path}.shell`, out);
  if (s.hollow !== undefined) hollowIssues(s.hollow, `${path}.hollow`, out);
  if (s.smooth !== undefined && typeof s.smooth !== 'boolean')
    out.push({ path: `${path}.smooth`, message: 'hladký přechod je true / false' });
  for (const k of ['rimFillet', 'baseFillet'] as const)
    if (s[k] !== undefined && !isFormula(s[k]))
      out.push({ path: `${path}.${k}`, message: 'není vzorec ani číslo' });
}
