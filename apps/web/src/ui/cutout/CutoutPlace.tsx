// Poloha výřezu v info boxu (připomínka uživatele 2026-12-13 / 2, vzor Revit / Archicad): místo středu odstup
// od přední a od levé hrany desky (dílce) – cutout.place; posun o rozměr šipkami ← ↑ ↓ → s polem „o kolik mm“
// (jako editor razítka) – cutout.move. „Nahoru“ = dozadu (od čela), „doprava“ = po čele doprava.
import { useState } from 'preact/hooks';
import { cutoutGaps, type Cutout } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num } from '../stair/StairFields.tsx';

type Host = { worktopId: string } | { cabinetId: string; boardId: string };

const ARROWS: [string, string, number, number][] = [
  ['←', 'Posunout doleva', -1, 0],
  ['↑', 'Posunout dozadu (od čela)', 0, 1],
  ['↓', 'Posunout dopředu (k čelu)', 0, -1],
  ['→', 'Posunout doprava', 1, 0],
];

export function CutoutPlace({ s, host, c }: { s: Session; host: Host; c: Cutout }) {
  const [step, setStep] = useState(10);
  const gaps = Object.fromEntries(cutoutGaps(s.model, host, c).map((g) => [g.side, g.value]));
  const place = (k: 'front' | 'left', v: number) =>
    s.run('cutout.place', { ...host, cutoutId: c.id, [k]: v });
  const move = (dx: number, dy: number) =>
    s.run('cutout.move', { ...host, cutoutId: c.id, right: dx * step, back: dy * step });
  return (
    <>
      {gaps.front !== undefined && (
        <Num
          label="Od přední hrany (mm)"
          testid={`cutout-front-${c.id}`}
          value={gaps.front}
          on={(v) => place('front', v)}
        />
      )}
      {gaps.left !== undefined && (
        <Num
          label="Od levé hrany (mm)"
          testid={`cutout-left-${c.id}`}
          value={gaps.left}
          on={(v) => place('left', v)}
        />
      )}
      <div class="cutout-nudge" data-testid={`cutout-nudge-${c.id}`}>
        {ARROWS.map(([t, title, dx, dy]) => (
          <button
            key={t}
            title={title}
            data-testid={`cutout-nudge-${t}-${c.id}`}
            onClick={() => move(dx, dy)}
          >
            {t}
          </button>
        ))}
        <Num label="o (mm)" testid={`cutout-step-${c.id}`} value={step} on={(v) => v > 0 && setStep(v)} />
      </div>
    </>
  );
}
