// Značky spojů vybrané pracovní desky v půdorysu editoru sestavy (S3, E4f): kroužek s číslem, klik nabídne druh
// spoje – stejné volby a týž příkaz worktop.setJunction jako značky v projektu (JunctionMarks.tsx).
import type { AssemblyWorktop, FurnitureAssembly, Id, Worktop } from '@bim-light/core';
import { editorWorktops } from './worktop-pics.tsx';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { cabinetMark, choicesFor, setChoice } from '../worktop/JunctionMarks.tsx';
import { kindLabel, markTitle } from '../worktop/worktop-summary.ts';

type Mark = AssemblyWorktop['marks'][number];

function Menu(p: { s: Session; w: Worktop; m: Mark; x: number; y: number; close: () => void }) {
  const { s, w, m } = p;
  return (
    <div
      class="mk-menu"
      data-testid="asm-junction-menu"
      style={{ left: `${p.x + 18}px`, top: `${p.y - 12}px` }}
    >
      <p>
        {markTitle(m.shape)} u skříňky {cabinetMark(s, m.cabinetId)}
      </p>
      {choicesFor(m).map((c) => (
        <button
          key={c.label}
          type="button"
          aria-pressed={c.on(m)}
          onClick={() => {
            setChoice(s, w, m, c);
            p.close();
          }}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

export function EditorJunctionMarks(p: {
  s: Session;
  a: FurnitureAssembly;
  sel: Id | null;
  at: Place;
  scale: number;
}) {
  const { s, at, scale } = p;
  const [open, setOpen] = useState<string | null>(null);
  const d = editorWorktops(s.model, p.a).find((x) => x.worktop.id === p.sel);
  if (!d) return null;
  const w = d.worktop;
  return (
    <>
      {d.marks.map((m) => {
        const key = `${w.id}:${m.index}`;
        const [x, y] = [(at.x + m.at.x * at.k) * scale, (at.y - m.at.y * at.k) * scale];
        return (
          <span key={key} onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              class="mk"
              data-testid="asm-junction-mark"
              aria-expanded={open === key}
              title={`${markTitle(m.shape)}: ${kindLabel(m.kind)} · klikni pro změnu`}
              style={{ left: `${x}px`, top: `${y}px` }}
              onClick={() => setOpen(open === key ? null : key)}
            >
              {m.index}
            </button>
            {open === key && <Menu s={s} w={w} m={m} x={x} y={y} close={() => setOpen(null)} />}
          </span>
        );
      })}
    </>
  );
}
