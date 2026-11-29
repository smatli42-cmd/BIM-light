// Pravý panel editoru okna (Ardit „Okno – členění“): rám a křídlo, vybrané pole (otevírání, závěsy,
// výplň, dělení, velikosti dílů), otvor a tvar, Zrušit členění, Převzít členění. Vše příkazy windowType.*.
import type { WindowType } from '@bim-light/core';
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
      <OpeningSection s={s} t={t} st={st} />
      <CopyGrid s={s} t={t} />
    </aside>
  );
}
