// Texty motoru úprav 2D kresby (ED1): nápověda ve spodní liště a pole trackeru u kurzoru. V trackeru je
// napsané číslo, jinak živá hodnota podle kurzoru (poloměr, vzdálenost, poměr…), jinak zapamatovaná.
import type { Session } from '../../../session/session.ts';
import type { TrackerField } from '../../types.ts';
import { MEMORY, type DraftEditEngine } from './engine.ts';
import type { EditCmd } from './op-types.ts';

const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');

export function editTracker(e: DraftEditEngine): TrackerField[] | null {
  const labels = e.fieldLabels();
  if (!labels) return null;
  const next = e.next;
  const live = next ? (e.op.live?.(e.view(), next) ?? []) : [];
  return labels.map((label, i) => {
    const typed = e.typedText(i);
    const mem = e.op.remember ? MEMORY.get(e.kind)?.[i] : null;
    const shown = live[i] ?? mem;
    const value = typed !== '' ? `${typed}▏` : shown !== null && shown !== undefined ? num(shown) : '–';
    return { label, value: value.replace('.', ','), active: (i === 0) === (e.s.typed.field === 'len') };
  });
}

export function editHint(e: DraftEditEngine): string {
  const v = e.view();
  const opts = Object.entries(e.op.options ?? {})
    .map(([k, name]) => `${k} = ${name}${e.opt.has(k) ? ' (zapnuto)' : ''}`)
    .join(', ');
  const tail = opts ? ` [${opts}]` : '';
  if (e.op.idleHint) return e.op.idleHint(v) + tail;
  if (e.selecting) {
    const win = e.pick.win
      ? 'druhý roh okna (zleva celé, zprava i protnuté)'
      : 'klik přidá / ubere, do prázdna okno';
    return `Vyber 2D kresbu (vybráno ${v.sel.length}): ${win}; Enter nebo pravé tlačítko pokračuje${tail}`;
  }
  const base = e.step?.hint ?? '';
  const q = e.next && e.op.query?.(v, e.next);
  return (q ? `${base} – ${measureText(e.s, q)}` : base) + tail;
}

/** Výsledek dotazu Měřit jako věta. */
function measureText(s: Session, q: EditCmd): string {
  const r = s.editor.query(q.name, q.params);
  if (!r.ok) return '';
  const d = r.data as {
    distance?: number;
    angleDeg?: number;
    area?: number | null;
    perimeter?: number;
    length?: number;
  };
  const parts: string[] = [];
  if (d.distance !== undefined) parts.push(`vzdálenost ${num(d.distance)} mm, úhel ${num(d.angleDeg ?? 0)}°`);
  if (d.length !== undefined) parts.push(`délka ${num(d.length)} mm`);
  if (d.area) parts.push(`plocha ${num(Math.round(d.area / 1e4) / 100)} m²`);
  if (d.perimeter !== undefined) parts.push(`obvod ${num(d.perimeter)} mm`);
  return parts.join(', ');
}
