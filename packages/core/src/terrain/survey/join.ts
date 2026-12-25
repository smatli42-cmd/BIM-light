// Ruční spojení bodu s jeho textem ve výkresu (navrh-teren 3.2): ukázaný text je výška bodu. Komu text patřil dřív,
// zůstane bez výšky a čeká; text, který čekal jako bod sám pro sebe, zmizí mezi vynechané.
import type { SurveyPoint } from '../survey-types.ts';
import { excluded } from './decide.ts';
import type { DrawingContent } from './dxf-content.ts';
import { valueOf, type SurveyResult } from './read.ts';

/** Body po spojení; text bez čísla nebo bod mimo zaměření = null. */
export function joined(r: SurveyResult, c: DrawingContent, mark: number, text: number): SurveyPoint[] | null {
  const at = r.ofMark.get(mark) ?? -1;
  const t = c.texts[text];
  const height = t && valueOf(t.text);
  if (at < 0 || !t || !height) return null;
  const own = r.ofText.get(text) ?? -1;
  const link = r.pairing?.links.find((l) => l.text === text || l.other === text);
  const from = link ? (r.ofMark.get(link.mark) ?? -1) : -1;
  const z = Math.round((height + r.facts.base) * 1000) / 1000;
  return r.points.map((p, i): SurveyPoint => {
    const { issue: _i, state: _s, other: _o, ...plain } = p;
    if (i === at)
      return { ...plain, z, from: t.attribute ? 'attribute' : 'text', text: t.text, checked: true };
    if (i === own) return excluded(p);
    if (i !== from || p.checked) return p;
    // Ze dvou textů u bodu zbude ten druhý.
    if (p.other && link?.text === text) return { ...plain, z: p.other.z, text: p.other.text };
    if (p.other) return plain;
    const { text: _t, checked: _c, ...bare } = plain;
    return { ...bare, z: null, issue: 'missing', state: 'waiting' };
  });
}
