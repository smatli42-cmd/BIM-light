// Bod přečtený ze seznamu nebo z výkresu, ještě bez umístění v S-JTSK (navrh-teren 3.2).
import type { SurveyPoint, SurveyReading } from '../survey-types.ts';
import { isSkipped } from './codes.ts';
import { known, numberOf, valueOf } from './coords.ts';
import type { DrawingContent } from './dxf-content.ts';
import { ENOUGH, pointFor, type Pairing } from './pair.ts';
import type { SurveyTable } from './table.ts';

/** Bod před umístěním: dvojice souřadnic ze souboru a výška, jak je napsaná. */
export interface Draft extends Pick<SurveyPoint, 'no' | 'code' | 'from' | 'text' | 'issue' | 'state'> {
  readonly pair: readonly [number, number];
  readonly z: number | null;
  readonly otherZ?: { readonly z: number; readonly text: string };
  readonly mark?: number;
  readonly label?: number;
}

export function fromTable(t: SurveyTable, reading: SurveyReading): Draft[] {
  const at = (role: string) => reading.columns?.indexOf(role as never) ?? -1;
  const [no, y, x, z, code] = [at('no'), at('y'), at('x'), at('z'), at('code')];
  const [first, second] = y < x ? [y, x] : [x, y];
  return t.rows.flatMap((r, mark): Draft[] => {
    const [a, b] = [numberOf(r[first] ?? ''), numberOf(r[second] ?? '')];
    if (a === null || b === null) return [];
    const text = z < 0 ? '' : (r[z] ?? '');
    const height = known(numberOf(text));
    const tag = code < 0 ? '' : r.slice(code).join(' ').trim();
    const skip = !!tag && isSkipped(tag, reading);
    return [{
      mark, pair: [a, b], no: no < 0 ? '' : (r[no] ?? ''), z: height, from: 'column',
      ...(text && { text }), ...(tag && { code: tag }),
      ...(height === null && { issue: 'missing' as const, state: 'waiting' as const }),
      ...(skip && { state: 'excluded' as const }),
    }]; // prettier-ignore
  });
}

export function fromDrawing(c: DrawingContent, p: Pairing, reading: SurveyReading): Draft[] {
  // Skutečné Z platí, když ho má většina bodů a výšky v textech nejsou.
  const marks = p.links.map((l) => c.marks[l.mark]);
  const real =
    !p.offset &&
    p.score < ENOUGH &&
    marks.filter((m) => m && Math.abs(m.z) > 0.5).length > marks.length * ENOUGH;
  const out = p.links.map((l): Draft => {
    const m = c.marks[l.mark] as DrawingContent['marks'][number];
    const base = { pair: [m.x, m.y] as const, no: l.no === undefined ? '' : (c.texts[l.no]?.text ?? ''), mark: l.mark }; // prettier-ignore
    if (real) {
      const z = known(m.z);
      return { ...base, z, from: 'z', ...(z === null && { issue: 'missing', state: 'waiting' }) };
    }
    const t = l.text === null ? undefined : c.texts[l.text];
    if (!t) return { ...base, z: null, from: 'text', issue: 'missing', state: 'waiting' };
    const z = valueOf(t.text);
    const from = t.attribute ? ('attribute' as const) : ('text' as const);
    const other = l.other === undefined ? undefined : c.texts[l.other];
    const second = other && valueOf(other.text);
    const issue = z === null ? 'missing' : second ? 'two' : l.how === 'near' ? 'moved' : undefined;
    return {
      ...base, z, from, text: t.text, ...(issue && { issue, state: 'waiting' as const }),
      ...(other && second && { otherZ: { z: second, text: other.text } }),
    }; // prettier-ignore
  });
  const { offset } = p;
  const coded = out.map((d, i): Draft => {
    const at = p.links[i]?.code;
    const code = at === undefined ? '' : (c.texts[at]?.text ?? '');
    return code ? { ...d, code, ...(isSkipped(code, reading) && { state: 'excluded' as const }) } : d;
  });
  if (!offset || real) return coded;
  return [
    ...coded,
    ...p.orphans.flatMap((i): Draft[] => {
      const t = c.texts[i] as DrawingContent['texts'][number];
      const [at, z] = [pointFor(t, offset), valueOf(t.text)];
      return z === null ? [] : [{ pair: [at.x, at.y], no: '', z, from: 'text', text: t.text, issue: 'orphan', state: 'waiting', label: i }]; // prettier-ignore
    }),
  ];
}
