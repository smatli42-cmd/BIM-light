// Pravý panel editoru okna (Ardit „Okno – členění“): rám a křídlo, vybrané pole (otevírání, závěsy,
// výplň, dělení, velikosti dílů), otvor a tvar, Zrušit členění, Převzít členění. Vše příkazy windowType.*.
import { HANDLE_NAMES, HANDLES, hardwareText, type WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { WindowEditorState } from '../../session/window-state.ts';
import { PanelProps } from './PanelProps.tsx';

function num(
  s: Session,
  t: WindowType,
  label: string,
  value: number,
  patch: (v: number) => object,
  testid: string,
) {
  return (
    <label>
      {label}
      <input
        type="number"
        data-testid={testid}
        value={value}
        onChange={(e) =>
          s.run('windowType.update', { typeId: t.id, ...patch(Number(e.currentTarget.value)) })
        }
      />
    </label>
  );
}

function FrameSection({ s, t }: { s: Session; t: WindowType }) {
  return (
    <>
      <h3>Rám a křídlo</h3>
      {num(s, t, 'Rám – šířka', t.frame.width, (v) => ({ frame: { width: v } }), 'we-frame-width')}
      {num(s, t, 'Rám – hloubka', t.frame.depth, (v) => ({ frame: { depth: v } }), 'we-frame-depth')}
      {num(s, t, 'Křídlo – šířka', t.frame.sash, (v) => ({ frame: { sash: v } }), 'we-sash')}
      <label>
        Barva rámu
        <input
          type="color"
          value={t.frame.color}
          onChange={(e) =>
            s.run('windowType.update', { typeId: t.id, frame: { color: e.currentTarget.value } })
          }
        />
      </label>
    </>
  );
}

function OpeningSection({ s, t, st }: { s: Session; t: WindowType; st: WindowEditorState }) {
  return (
    <>
      <h3>Otvor</h3>
      {num(s, t, 'Šířka otvoru', t.width, (v) => ({ width: v }), 'we-width')}
      {num(s, t, 'Výška otvoru', t.height, (v) => ({ height: v }), 'we-height')}
      <label>
        Horní hrana
        <select
          data-testid="we-shape"
          value={t.shape.kind}
          onChange={(e) =>
            s.run('windowType.update', { typeId: t.id, shape: { kind: e.currentTarget.value } })
          }
        >
          <option value="rect">rovná</option>
          <option value="arch">půlkruh</option>
          <option value="segment">segment</option>
          <option value="slope">šikmá</option>
          <option value="round">kruh</option>
        </select>
      </label>
      <button
        data-testid="we-reset"
        onClick={() => ((st.path = null), s.run('windowType.resetGrid', { typeId: t.id }))}
      >
        Zrušit členění
      </button>
    </>
  );
}

function HardwareSection({ s, t }: { s: Session; t: WindowType }) {
  const set = (k: string, v: unknown) => s.run('windowType.update', { typeId: t.id, hardware: { [k]: v } });
  return (
    <>
      <h3>Kování</h3>
      <label>
        Klika / madlo
        <select
          data-testid="we-handle"
          value={t.hardware.handle}
          onChange={(e) => set('handle', e.currentTarget.value)}
        >
          {HANDLES.map((h) => (
            <option key={h} value={h}>
              {HANDLE_NAMES[h]}
            </option>
          ))}
        </select>
      </label>
      {num(
        s,
        t,
        'Výška kliky (0 = střed)',
        t.hardware.handleHeight,
        (v) => ({ hardware: { handleHeight: v } }),
        'we-handle-height',
      )}
      <p class="hint">
        {hardwareText(t.hardware) || 'bez kování'} – další volby v info boxu (Typ › Kování). Klika je vždy
        proti závěsům.
      </p>
    </>
  );
}

function CopyGrid({ s, t }: { s: Session; t: WindowType }) {
  const others = Object.values(s.model.windowTypes).filter((x) => x.id !== t.id);
  return (
    <>
      <h3>Převzít členění</h3>
      <select
        data-testid="we-copy-grid"
        value=""
        onChange={(e) =>
          e.currentTarget.value &&
          s.run('windowType.copyGrid', { typeId: t.id, fromTypeId: e.currentTarget.value })
        }
      >
        <option value="">– vyber typ –</option>
        {others.map((x) => (
          <option key={x.id} value={x.id}>
            {x.mark} – {x.name}
          </option>
        ))}
      </select>
      <p class="hint">Převezme členění, otevírání, rám a tvar horní hrany; rozměr otvoru zůstane.</p>
    </>
  );
}

export function EditorPanel({ s, t, st }: { s: Session; t: WindowType; st: WindowEditorState }) {
  return (
    <aside class="we-panel-side" data-testid="window-editor-panel">
      <h2>{t.kind === 'door' ? 'Dveře' : 'Okno'} – členění</h2>
      <p class="hint">
        Typ „{t.name}“ ({t.mark}) · {t.width} × {t.height} mm
      </p>
      <FrameSection s={s} t={t} />
      <h3>Vybrané pole</h3>
      {st.path ? (
        <PanelProps s={s} t={t} path={st.path} />
      ) : (
        <p class="hint">Výběr: klik na pole. Sloupek / Příčka: klik do pole ho v tom místě rozdělí.</p>
      )}
      <HardwareSection s={s} t={t} />
      <OpeningSection s={s} t={t} st={st} />
      <CopyGrid s={s} t={t} />
    </aside>
  );
}
