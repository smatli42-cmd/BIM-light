// Přichytávání jedním děleným tlačítkem spodní lišty (pokyn uživatele 2026-12-22: řada F3–F11 zabírala místo):
// klik zapne / vypne přichytávání (F3), ▾ otevře přepínače F7–F11, úchopy, mřížku a kroky. Nabídka zůstane
// otevřená, dokud se neklikne mimo nebo nestiskne Esc; pravý klik na tlačítko je jen zkratka navíc. Na tlačítku
// je vidět, co mění pohyb kurzoru (Ortho, kroky), ve stálé šířce, aby lišta neposkakovala.
import { useState } from 'preact/hooks';
import { FKEYS, snapExtras } from '../../session/fkeys.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { setScreen } from './groups.tsx';
import { GridItems } from './GridItems.tsx';
import { OsnapModes, useCloseOutside } from './OsnapMenu.tsx';

const STEPS = [0, 10, 50, 100, 250, 500];
const ROTATE_STEPS = [5, 15, 30, 45, 90];

/** Přepínače F7–F11 (F3 je hlavní tlačítko). */
function Toggles({ s }: { s: Session }) {
  return (
    <div class="bar-sec snap-toggles">
      {FKEYS.filter((d) => d.key !== 'F3').map((d) => (
        <button
          key={d.key}
          role="menuitemcheckbox"
          aria-checked={d.on(s)}
          data-testid={`bar-${d.key}`}
          class={d.on(s) ? 'on' : ''}
          onClick={() => (d.toggle(s), s.changed())}
        >
          <span class="check-mark">{d.on(s) ? '✓' : ''}</span>
          {d.label}
          <span class="muted snap-key">{d.key}</span>
        </button>
      ))}
    </div>
  );
}

interface StepsProps {
  title: string;
  testid: string;
  values: readonly number[];
  value: number;
  label: (v: number) => string;
  onPick: (v: number) => void;
}

/** Volba kroku v jednom řádku. */
function Steps(p: StepsProps) {
  return (
    <div class="snap-steps">
      <span class="snap-steps-title">{p.title}</span>
      {p.values.map((v) => (
        <button
          key={v}
          role="menuitemradio"
          aria-checked={p.value === v}
          data-testid={`${p.testid}-${v}`}
          class={p.value === v ? 'on' : ''}
          onClick={() => p.onPick(v)}
        >
          {p.label(v)}
        </button>
      ))}
    </div>
  );
}

function SnapPop({ s }: { s: Session }) {
  const sc = s.screen;
  return (
    <div class="bar-pop snap-pop" role="menu" data-testid="snap-menu-menu">
      <Toggles s={s} />
      <OsnapModes s={s} prefix="bar" />
      <GridItems s={s} />
      <div class="bar-sec">
        <Steps
          title="Krok kurzoru (mm)"
          testid="step"
          values={STEPS}
          value={sc.step}
          label={(v) => (v ? String(v) : 'vyp.')}
          onPick={(step) => setScreen(s, { step })}
        />
        {/* Krok úhlu otáčení (Otočit, radiální Pole; pokyn uživatele 2026-12-12, výchozí 45°). */}
        <Steps
          title="Krok úhlu otáčení"
          testid="rotate-step"
          values={ROTATE_STEPS}
          value={sc.rotateStep}
          label={(v) => `${v}°`}
          onPick={(rotateStep) => setScreen(s, { rotateStep })}
        />
      </div>
    </div>
  );
}

export function SnapMenu({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  const box = useCloseOutside(open, () => setOpen(false));
  const on = s.screen.snap;
  const extras = snapExtras(s);
  const label = extras || 'Přichytávání';
  const state = `Přichytávání ${on ? 'zapnuté' : 'vypnuté'} (F3)${extras ? ` · ${extras}` : ''}`;
  return (
    <div class="tool-group">
      <span class="bar-menu snap-split" ref={box}>
        <button
          class="bar-btn snap-main"
          data-testid="snap-toggle"
          aria-pressed={on}
          aria-label="Přichytávání"
          title={state}
          onClick={() => setScreen(s, { snap: !on })}
          onContextMenu={(e) => (e.preventDefault(), setOpen(true))}
        >
          <Icon name="snap" size={16} />
          <span class="snap-label">
            {/* Neviditelné slovo drží šířku tlačítka; popisek se do ní vejde, nebo se zkrátí „…“. */}
            <span class="snap-sizer" aria-hidden="true">
              Ortho · 500 mm
            </span>
            <span class="snap-text">{label}</span>
          </span>
        </button>
        <button
          class="bar-btn snap-arrow"
          data-testid="snap-menu"
          title="Nastavení přichytávání: rastr, ortho, úchopy, kroky"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Chevron />
        </button>
        {open && <SnapPop s={s} />}
      </span>
    </div>
  );
}
