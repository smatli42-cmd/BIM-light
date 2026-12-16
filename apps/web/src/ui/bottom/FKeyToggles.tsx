// Přepínače F-kláves ve stavové liště (ED2, pokyn uživatele 2026-12-15): na první pohled je vidět, co je
// zapnuté – úchop objektů F3, zobrazení rastru F7, ortho F8, krok rastru F9, polární úhly F10, vodítka F11.
// Jeden seznam (session/fkeys.ts) pro spodní lištu programu i okno Editoru 2D. S přepínačem osnap má F3
// šipku ▾ s nabídkou druhů úchopu (levý klik; pravý klik na F3 je zkratka navíc – OsnapMenu.tsx).
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { FKEYS, type FKeyDef } from '../../session/fkeys.ts';
import type { Session } from '../../session/session.ts';
import { OsnapList, useCloseOutside } from './OsnapMenu.tsx';

interface Props {
  s: Session;
  prefix: string;
  compact?: boolean;
}

function FKeyButton({ s, prefix, compact, d, onMenu }: Props & { d: FKeyDef; onMenu?: () => void }) {
  return (
    <button
      class={`fkey${d.on(s) ? ' on' : ''}`}
      aria-pressed={d.on(s)}
      data-testid={`${prefix}-${d.key}`}
      title={`${d.label} (${d.key})${onMenu ? ' – druhy úchopu v nabídce ▾ (i pravým klikem)' : ''}`}
      onClick={() => (d.toggle(s), s.changed())}
      onContextMenu={onMenu && ((e) => (e.preventDefault(), onMenu()))}
    >
      {compact ? d.key : d.label} {!compact && <span class="muted">{d.key}</span>}
    </button>
  );
}

/** F3 s nabídkou úchopů (přepínač osnap). */
function OsnapKey(p: Props & { d: FKeyDef }) {
  const [open, setOpen] = useState(false);
  const box = useCloseOutside(open, () => setOpen(false));
  return (
    <span class="bar-menu fkey-split" ref={box}>
      <FKeyButton {...p} onMenu={() => setOpen(true)} />
      <button
        class="fkey fkey-arrow"
        data-testid={`${p.prefix}-osnap`}
        title="Nastavení úchopů objektů (F3)"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        ▾
      </button>
      {open && <OsnapList s={p.s} prefix={p.prefix} />}
    </span>
  );
}

export function FKeyToggles(p: Props) {
  return (
    <>
      {FKEYS.map((d) =>
        d.key === 'F3' && flag('osnap') ? (
          <OsnapKey key={d.key} {...p} d={d} />
        ) : (
          <FKeyButton key={d.key} {...p} d={d} />
        ),
      )}
    </>
  );
}
