// Viditelné čáry: z každé úsečky zbydou části, které nic nezakrývá, a podle toho, co je vidět po jejích stranách, se
// určí druh čáry (obrys, zlom, kraj řezu) nebo se čára vynechá (spára mezi díly téhož materiálu v jedné ploše).
import { bodyCandidates, partOf, type Candidate } from './candidates.ts';
import { crossingCandidates } from './crossings.ts';
import type { Span } from './envelope.ts';
import { buildGrid } from './grid.ts';
import { claimOf, type Claim } from './owner.ts';
import { weakLines } from './rounded-gaps.ts';
import { buildSoup, type Soup } from './soup.ts';
import { depthAt, gaps, hiddenSpans, steep, topSpans, type Field, type Seg } from './spans.ts';
import { GROW, SLACK } from './tolerance.ts';
import type { LineClass, LineScene, VisibleLine } from './types.ts';

/** O kolik vedle čáry se zkouší, co je po stranách (mm papíru). */
const ASIDE = 0.01;
/** Kratší úsek (mm papíru) převezme druh sousedního úseku. */
const CRUMB = 0.05;
/** Dvě plochy téhož kusu do tohoto lomu (kosinus 8°) navazují plynule. */
const SMOOTH = Math.cos((8 * Math.PI) / 180);

export interface LineField extends Field {
  /** Průhledná tělesa (sklo): pozadí viděné skrz ně není obrys. */
  readonly glass: Field;
  readonly scene: LineScene;
}

export function lineField(scene: LineScene): LineField {
  const soup = buildSoup(scene);
  const n = scene.bodies.length;
  const slack = (d: number) => scene.projector.slack(SLACK, d);
  const field = (kind: number): Field => ({
    soup,
    grid: buildGrid(soup, scene.projector.frame, (d) => 2 * slack(d), kind),
    grow: GROW * scene.unit,
    slack,
    tie: (body, d) => (slack(d) * 0.1 * body) / n,
  });
  return { ...field(0), glass: field(1), scene };
}

/** Leží úsečka v ploše trojúhelníku (je to jeho hrana)? */
function touches(f: LineField, t: number, x: number, y: number, d: number): boolean {
  return Math.abs(depthAt(f.soup, t, x, y) - d) < f.slack(d) * 1.5 + steep(f.soup, t) * f.grow * 4;
}

/** Úhel mezi rovinami dvou trojúhelníků (kosinus) a jestli leží v téže rovině. */
function relation(s: Soup, a: number, b: number): { cos: number; flat: boolean } {
  const [i, j] = [4 * a, 4 * b];
  let cos = 0;
  for (let k = 0; k < 3; k++) cos += (s.plane[i + k] as number) * (s.plane[j + k] as number);
  const off = Math.abs((s.plane[i + 3] as number) - Math.sign(cos) * (s.plane[j + 3] as number));
  return { cos: Math.abs(cos), flat: Math.abs(cos) > 1 - 1e-6 && off < 1 };
}

const groupOf = (f: LineField, t: number) => f.scene.bodies[f.soup.body[t] as number]?.group;
const keeps = (f: LineField, t: number) => !!f.scene.bodies[f.soup.body[t] as number]?.keepEdges;

/** Pozadí vedle čáry je vidět jen skrz sklo (okno na druhé straně domu)? */
function throughGlass(f: LineField, x: number, y: number): boolean {
  const e = f.grow;
  return topSpans(f.glass, { ax: x - e, ay: y - e, ad: 0, bx: x + e, by: y + e, bd: 0 }).some(
    (s) => s.tri >= 0,
  );
}

/** Je aspoň na jedné straně čáry prázdné pozadí (ne sklo)? */
function openSky(f: LineField, c: Candidate, u: number, l: number, r: number): boolean {
  const k = (ASIDE * f.scene.unit) / Math.hypot(c.bx - c.ax, c.by - c.ay);
  const [x, y] = [c.ax + (c.bx - c.ax) * u, c.ay + (c.by - c.ay) * u];
  const [nx, ny] = [-(c.by - c.ay) * k, (c.bx - c.ax) * k];
  return (l < 0 && !throughGlass(f, x + nx, y + ny)) || (r < 0 && !throughGlass(f, x - nx, y - ny));
}

/** Druh čáry podle nejbližších ploch vlevo a vpravo; null = nekreslí se. */
function classify(f: LineField, c: Candidate, u: number, l: number, r: number): LineClass | null {
  if (l < 0 || r < 0) return openSky(f, c, u, l, r) ? 'outline' : 'inner';
  const s = f.soup;
  const [x, y, d] = [c.ax + (c.bx - c.ax) * u, c.ay + (c.by - c.ay) * u, c.ad + (c.bd - c.ad) * u];
  const [onL, onR] = [touches(f, l, x, y, d), touches(f, r, x, y, d)];
  const [cutL, cutR] = [onL && s.cut[l] === 1, onR && s.cut[r] === 1];
  if (!onL || !onR) return cutL || cutR ? 'cut' : 'inner';
  if (cutL !== cutR) return 'cut';
  // Hrana skla opřená o stěnu: po obou stranách je vidět tatáž stěna, přesto je to hrana.
  if (f.scene.bodies[c.body]?.clear) return 'inner';
  const same = groupOf(f, l) === groupOf(f, r);
  const curated = keeps(f, l) || keeps(f, r);
  if (cutL) return s.body[l] === s.body[r] || (same && !curated) ? null : curated ? 'cut' : 'layer';
  if (curated && (c.own || s.body[l] !== s.body[r])) return 'inner';
  if (!same) return 'inner';
  const { cos, flat } = relation(s, l, r);
  if (flat) return null;
  return cos > SMOOTH && !c.own ? null : 'inner';
}

interface Bit extends Claim {
  from: number;
  to: number;
  cls: LineClass | null;
}

const NOBODY: Claim = { body: -1, lead: 0 };
const alike = (a: Bit, b: Omit<Bit, 'from' | 'to'>) =>
  a.cls === b.cls && a.body === b.body && a.lead === b.lead;

/** Druh a vlastník čáry v místě `u` podle nejbližších ploch vlevo a vpravo. */
function lineAt(f: LineField, c: Candidate, u: number, l: number, r: number) {
  const cls = classify(f, c, u, l, r);
  if (!cls) return { cls, ...NOBODY };
  const [dx, dy, long] = [c.bx - c.ax, c.by - c.ay, Math.hypot(c.bx - c.ax, c.by - c.ay)];
  const [x, y, d] = [c.ax + dx * u, c.ay + dy * u, c.ad + (c.bd - c.ad) * u];
  const on = (t: number) => (t >= 0 && touches(f, t, x, y, d) ? t : -1);
  return { cls, ...claimOf(f, c, { x, y, nx: -dy / long, ny: dx / long }, on(l), on(r)) };
}

/** Úseky druhů čáry podél viditelné části. */
function bits(f: LineField, c: Candidate, left: readonly Span[], right: readonly Span[]): Bit[] {
  const out: Bit[] = [];
  let [i, j, at] = [0, 0, 0];
  while (i < left.length && j < right.length) {
    const [l, r] = [left[i] as Span, right[j] as Span];
    const to = Math.min(l.to, r.to);
    if (to > at) {
      const line = lineAt(f, c, (at + to) / 2, l.tri, r.tri);
      const last = out[out.length - 1];
      if (last && alike(last, line)) last.to = to;
      else out.push({ from: at, to, ...line });
      at = to;
    }
    if (l.to <= to) i++;
    if (r.to <= to) j++;
  }
  return out;
}

/** Drobné úseky převezmou druh delšího souseda. */
function smooth(list: Bit[], min: number): Bit[] {
  const out: Bit[] = [];
  list.forEach((b, k) => {
    const last = out[out.length - 1];
    const next = list[k + 1];
    const tiny = b.to - b.from < min && list.length > 1;
    if (last && (alike(last, b) || tiny)) last.to = b.to;
    else if (!last && tiny && next) next.from = b.from;
    else out.push({ ...b });
  });
  return out;
}

/** Kreslené části jedné úsečky. */
export function visibleParts(f: LineField, c: Candidate, push: (v: VisibleLine) => void) {
  const long = Math.hypot(c.bx - c.ax, c.by - c.ay);
  const unit = f.scene.unit;
  const [nx, ny] = [(-(c.by - c.ay) / long) * ASIDE * unit, ((c.bx - c.ax) / long) * ASIDE * unit];
  const beside = (s: Seg, k: number): Seg => ({
    ...s,
    ax: s.ax + k * nx,
    ay: s.ay + k * ny,
    bx: s.bx + k * nx,
    by: s.by + k * ny,
  });
  for (const [u, v] of gaps(hiddenSpans(f, c))) {
    const len = (v - u) * long;
    if (len < GROW * 10 * unit) continue;
    const part: Candidate = { ...c, ...partOf(c, u, v) };
    const list = bits(f, part, topSpans(f, beside(part, 1)), topSpans(f, beside(part, -1)));
    for (const b of smooth(list, (CRUMB * unit) / len)) {
      if (!b.cls) continue;
      const s = partOf(part, b.from, b.to);
      push({ body: b.body, lead: b.lead, cls: b.cls, ax: s.ax, ay: s.ay, bx: s.bx, by: s.by });
    }
  }
}

/** Všechny viditelné čáry (ještě nesloučené). */
export function visibleLines(f: LineField): VisibleLine[] {
  const out: VisibleLine[] = [];
  const weak: Candidate[] = [];
  const take = (c: Candidate) => void (c.weak ? weak.push(c) : visibleParts(f, c, (v) => out.push(v)));
  f.scene.bodies.forEach((_, i) => bodyCandidates(f.scene, i, take));
  crossingCandidates(f.scene, take);
  const extra = weakLines(out, weak, f);
  return [...out, ...extra];
}
