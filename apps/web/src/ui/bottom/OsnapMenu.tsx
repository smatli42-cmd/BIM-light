// Nabídka úchopů F3 (AutoCAD OSNAP; standard ručního kreslení 2.19): šipka ▾ vedle F3 ji otevře
// levým klikem (pravý klik na F3 je jen zkratka navíc). Zaškrtávací seznam druhů s ikonou značky, Vybrat vše /
// Zrušit vše; nabídka zůstane otevřená, dokud se neklikne mimo. Platí pro celý program, pamatuje se v nastavení.
import { useEffect, useRef } from 'preact/hooks';
import { OSNAP_MODES } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setOsnap } from '../../session/osnap.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { GridItems } from './GridItems.tsx';

function change(s: Session, c: Parameters<typeof setOsnap>[1]) {
  const err = setOsnap(s, c);
  if (err) s.toast(err, 'bad');
  s.changed();
}

/** Nabídka ▾ u F3 v okně Editoru 2D. */
export function OsnapList({ s, prefix }: { s: Session; prefix: string }) {
  return (
    <div class="bar-pop osnap-pop" role="menu" data-testid={`${prefix}-osnap-menu`}>
      <OsnapModes s={s} prefix={prefix} />
      <GridItems s={s} />
    </div>
  );
}

/** Druhy úchopu s Vybrat vše / Zrušit vše. */
export function OsnapModes({ s, prefix }: { s: Session; prefix: string }) {
  const on = new Set(s.osnap.modes);
  return (
    <>
      <div class="bar-sec osnap-modes">
        <div class="bar-sec-title">Úchop objektů (F3)</div>
        {OSNAP_MODES.map((d) => (
          <button
            key={d.mode}
            role="menuitemcheckbox"
            aria-checked={on.has(d.mode)}
            data-testid={`${prefix}-osnap-${d.mode}`}
            class={on.has(d.mode) ? 'on' : ''}
            title={`${d.label} – jen pro jeden bod napiš ${d.alias[0]} v příkazovém řádku`}
            onClick={() => change(s, on.has(d.mode) ? { remove: [d.mode] } : { add: [d.mode] })}
          >
            <span class="check-mark">{on.has(d.mode) ? '✓' : ''}</span>
            <Icon name={`osnap-${d.mode}` as IconName} size={16} />
            {d.label}
            <span class="muted osnap-alias">{d.alias[0]}</span>
          </button>
        ))}
      </div>
      <div class="bar-sec osnap-presets">
        <button data-testid={`${prefix}-osnap-all`} onClick={() => change(s, { preset: 'all' })}>
          <span class="check-mark" />
          Vybrat vše
        </button>
        <button data-testid={`${prefix}-osnap-none`} onClick={() => change(s, { preset: 'none' })}>
          <span class="check-mark" />
          Zrušit vše
        </button>
      </div>
    </>
  );
}

/** Nabídka zavřená klikem mimo `box` nebo Esc. */
export function useCloseOutside(open: boolean, close: () => void) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !box.current?.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => (window.removeEventListener('mousedown', down), window.removeEventListener('keydown', key));
  }, [open]);
  return box;
}
