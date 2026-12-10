// Editor typů – záložka Okna a dveře (katalog okna-dveře 24): seznam typů (Okna / Dveře), náhled pohledu
// se značkami otvírání, náhled půdorysné značky, Nový ze šablony, parametry typu (stejná pole jako info box)
// a Upravit graficky (editor okna se vrátí sem).
import { WINDOW_TEMPLATES, windowElevation, type WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { switchWindowEditor } from '../../session/window-state.ts';
import { WindowTypeFields } from '../infobox/WindowTypeFields.tsx';
import { PlanPreview } from '../window-editor/PlanPreview.tsx';

/** Hodnota s.typeEditor pro záložku bez vybraného typu (projekt ještě žádný typ okna nemá). */
export const WINDOWS_TAB = '#okna';

function List({ s, current }: { s: Session; current: string | null }) {
  const types = Object.values(s.model.windowTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const group = (kind: 'window' | 'door', title: string) => (
    <>
      <h3>{title}</h3>
      {types
        .filter((t) => t.kind === kind)
        .map((t) => (
          <button
            key={t.id}
            data-testid={`window-type-${t.mark}`}
            class={t.id === current ? 'active' : ''}
            onClick={() => ((s.typeEditor = t.id), s.changed())}
          >
            <strong>{t.mark}</strong> {t.name}
          </button>
        ))}
    </>
  );
  return (
    <div class="te-list">
      <select
        data-testid="window-type-new"
        value=""
        onChange={(e) => {
          const r = s.run('windowType.create', { template: e.currentTarget.value });
          if (!r.ok || !r.created[0]) return;
          s.typeEditor = r.created[0];
          s.changed();
        }}
      >
        <option value="">+ Nový ze šablony…</option>
        {WINDOW_TEMPLATES.map((t) => (
          <option key={t.key} value={t.key}>
            {t.name}
          </option>
        ))}
      </select>
      {group('window', 'Okna')}
      {group('door', 'Dveře')}
    </div>
  );
}

/** Malý pohled na typ (zevnitř). */
export function WindowTypePreview({ t }: { t: WindowType }) {
  const el = windowElevation(t);
  const pad = 200;
  return (
    <svg
      class="we-elevation"
      viewBox={`${-pad} ${-el.height - pad} ${el.width + 2 * pad} ${el.height + 2 * pad}`}
    >
      {el.lines.map((l, i) => {
        const pts = l.points.map((q) => `${q.x},${-q.y}`).join(' ');
        const cls = `we-line we-${l.role === 'otvírání' ? 'symbol' : l.role === 'otvor' ? 'opening' : 'body'}`;
        return l.closed ? (
          <polygon key={i} class={cls} points={pts} />
        ) : (
          <polyline key={i} class={cls} points={pts} />
        );
      })}
    </svg>
  );
}

export function WindowTypesBody({ s }: { s: Session }) {
  const t = s.typeEditor ? s.model.windowTypes[s.typeEditor] : undefined;
  return (
    <div class="te-body">
      <List s={s} current={t?.id ?? null} />
      <div class="te-preview">
        {t ? (
          <WindowTypePreview t={t} />
        ) : (
          <p class="hint">Projekt zatím nemá okna ani dveře – vytvoř typ ze šablony.</p>
        )}
        {t?.kind === 'window' && <PlanPreview s={s} t={t} />}
        {t && (
          <button
            data-testid="window-type-open-editor"
            title="Přepnout do grafického editoru téhož typu (členění, křídla); Hotovo vrátí sem"
            onClick={() => switchWindowEditor(s, 'graphic', t.id)}
          >
            ⇄ Grafický editor
          </button>
        )}
      </div>
      <div class="te-props">{t && <WindowTypeFields key={t.id} s={s} t={t} />}</div>
    </div>
  );
}
