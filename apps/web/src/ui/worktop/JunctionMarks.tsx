// Značky spojů pracovní desky ve výkresu (maketa menu skupiny A, DeskaSpoj; ?flags=menu-skupiny): u vybrané
// desky kroužek s číslem v každém rohu / T, klik otevře nabídku druhu spoje. Volba = jeden příkaz
// worktop.setJunction (jeden krok Zpět); „končí druhá řada“ = na tupo na druhém konci rohu.
import { worktopJunctionMarks, type JunctionMark, type Worktop } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { kindLabel, markTitle } from './worktop-summary.ts';

interface Choice {
  label: string;
  kind: 'none' | 'miter' | 'butt';
  other?: boolean;
  on: (m: JunctionMark) => boolean;
}

const CHOICES: readonly Choice[] = [
  { label: 'Bez spoje – jeden kus', kind: 'none', on: (m) => m.kind === 'none' },
  { label: 'Na pokos', kind: 'miter', on: (m) => m.kind === 'miter' },
  { label: 'Na tupo – končí tahle řada', kind: 'butt', on: (m) => m.kind === 'butt' },
  { label: 'Na tupo – končí druhá řada', kind: 'butt', other: true, on: (m) => m.kind === 'through' },
];

const cabinetMark = (s: Session, id: string) => s.model.cabinets[id]?.mark ?? '';

function MarkMenu({ s, w, m, close }: { s: Session; w: Worktop; m: JunctionMark; close: () => void }) {
  const at = s.viewport.toScreen(m.point);
  // U pravého okraje výřezu se nabídka otevře doleva, ať ji nezakryje panel.
  const left = at.x + 280 > s.viewport.width;
  const set = (c: Choice) => {
    const end = c.other && m.other ? m.other : { cabinetId: m.cabinetId, end: m.end };
    s.run('worktop.setJunction', { worktopId: w.id, ...end, kind: c.kind });
    close();
  };
  // Pokos a „druhá řada“ mají smysl jen v rohu (T má jen jednu řadu, která končí).
  const list = CHOICES.filter((c) => m.shape === 'L' || (c.kind !== 'miter' && !c.other));
  return (
    <div
      class="mk-menu"
      data-testid="junction-menu"
      style={
        left
          ? { right: `${s.viewport.width - at.x + 18}px`, top: `${at.y - 12}px` }
          : { left: `${at.x + 18}px`, top: `${at.y - 12}px` }
      }
    >
      <p>
        {markTitle(m.shape)} u skříňky {cabinetMark(s, m.cabinetId)}
      </p>
      {list.map((c) => (
        <button key={c.label} type="button" aria-pressed={c.on(m)} onClick={() => set(c)}>
          {c.label}
        </button>
      ))}
      <small>Totéž nabízí info box › Spoje.</small>
    </div>
  );
}

export function JunctionMarks({ s }: { s: Session }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!flag('menu-skupiny')) return null;
  const ws = (s.selection.byKind().worktopIds ?? []).flatMap((id) =>
    s.model.worktops[id] ? [s.model.worktops[id]] : [],
  );
  return (
    <>
      {ws.flatMap((w) =>
        worktopJunctionMarks(s.model, w).map((m) => {
          const key = `${w.id}:${m.index}`;
          const at = s.viewport.toScreen(m.point);
          return (
            <span
              key={key}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                class="mk"
                data-testid="junction-mark"
                aria-expanded={open === key}
                title={`${markTitle(m.shape)}: ${kindLabel(m.kind)} · klikni pro změnu`}
                style={{ left: `${at.x}px`, top: `${at.y}px` }}
                onClick={() => setOpen(open === key ? null : key)}
              >
                {m.index}
              </button>
              {open === key && <MarkMenu s={s} w={w} m={m} close={() => setOpen(null)} />}
            </span>
          );
        }),
      )}
    </>
  );
}
