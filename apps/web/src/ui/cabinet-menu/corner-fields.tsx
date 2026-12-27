// Zaoblení rohů desky číslem (průchod nábytkem 3, bod 6): všechny rohy najednou, nebo každý zvlášť; 0 = ostrý roh.
import { boardCorners } from '@bim-light/core';
import { Num } from '../cabinet-panel/fields.tsx';
import type { OnBoard } from './board-pages.tsx';
import { Section } from './parts.tsx';

export function CornerFields({ x: { s, c }, b }: OnBoard) {
  const list = boardCorners(b);
  if (!list.length) return null;
  const of = `${c.id}/${b.id}`;
  const round = (radius: number, corners?: number[]) =>
    s.run('cabinet.roundCorners', { cabinetId: c.id, boardId: b.id, radius, ...(corners && { corners }) });
  const first = list[0]?.radius ?? 0;
  return (
    <Section title="Zaoblení rohů (poloměr)">
      <Num
        label="Všechny rohy"
        testid="board-corner-all"
        of={of}
        value={first}
        mixed={list.some((k) => k.radius !== first)}
        on={(v) => round(v)}
      />
      <div class="cp-row2">
        {list.map((k) => (
          <Num
            key={k.index}
            label={k.name}
            testid={`board-corner-${k.index}`}
            of={of}
            value={k.radius}
            on={(v) => round(v, [k.index])}
          />
        ))}
      </div>
    </Section>
  );
}
