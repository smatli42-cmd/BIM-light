// Ruční spojení bodu s jeho textem ve výkresu (navrh-teren 3.2): ukázaný text je výška bodu. Komu text patřil dřív,
// zůstane bez výšky a čeká; text, který čekal jako bod sám pro sebe, zmizí mezi vynechané.
import type { SurveyPoint } from '../survey-types.ts';
import { excluded } from './decide.ts';
import type { DrawingContent } from './dxf-content.ts';
import { valueOf } from './coords.ts';
import type { SurveyResult } from './read.ts';

/** Body po spojení; text bez čísla nebo bod mimo zaměření = null. */
export function joined(r: SurveyResult, c: DrawingContent, mark: number, text: number): SurveyPoint[] | null {
  const at = r.ofMark.get(mark) ?? -1;
  const t = c.texts[text];
  const height = t && valueOf(t.text);
  if (at < 0 || !t || !height) return null;
  const own = r.ofText.get(text) ?? -1;
  const link = r.pairing?.links.find((l) => l.text === text || l.other === text);
  const from = link ? (r.ofMark.get(link.mark) ?? -1) : -1;
  const z = Math.round((height + r.add(height, r.points[at]?.e ?? 0, r.points[at]?.n ?? 0)) * 1000) / 1000;
  return r.points.map((p, i): SurveyPoint => {
    const { issue: _i, state: _s, other: _o, ...plain } = p;
    if (i === at)
      return {
        ...plain,
        z,
        from: t.attribute ? 'attribute' : 'text',
        text: t.text,
        textAt: [t.x, t.y],
        checked: true,
      };
    if (i === own) return excluded(p);
    if (i !== from || p.checked) return p;
    // Ze dvou textů u bodu zbude ten druhý.
    if (p.other && link?.text === text) return { ...plain, z: p.other.z, text: p.other.text };
    if (p.other) return plain;
    const { text: _t, checked: _c, ...bare } = plain;
    return { ...bare, z: null, issue: 'missing', state: 'waiting' };
  });
}

const near = (a: SurveyPoint, b: SurveyPoint) =>
  Math.hypot(a.e - b.e, a.n - b.n) < (a.no && a.no === b.no ? 1 : 0.05);

/** Ruční spojení z dřívějška znovu v nově přečteném výkresu; text, který geodet změnil nebo posunul, se nespojí. */
export function rejoined(r: SurveyResult, c: DrawingContent, old: readonly SurveyPoint[]): readonly SurveyPoint[] {
  let { points } = r;
  for (const p of old) {
    const { textAt: q } = p;
    if (!q || p.from === 'manual' || p.state === 'excluded') continue;
    const text = c.texts.findIndex((t) => t.text === p.text && Math.hypot(t.x - q[0], t.y - q[1]) < 0.05);
    const at = points.findIndex((x) => near(x, p));
    const mark = [...r.ofMark].find(([, i]) => i === at)?.[0];
    if (text >= 0 && at >= 0 && mark !== undefined) points = joined({ ...r, points }, c, mark, text) ?? points;
  }
  return points;
} // prettier-ignore
