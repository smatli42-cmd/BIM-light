// Editor skříně v pracovním okně (docs/navrh-editor-skrine.md, E1; schváleno 2026-12-11 „Velké čelo + malé“):
// uprostřed velký pohled (výchozí čelo), vpravo od něj malý svislý řez a půdorys – klik je prohodí s velkým;
// vpravo vlastnosti skříně a zvoleného dílce, dole seznam dílců. Editor je jen jiný pohled na tentýž model:
// změny jdou příkazy cabinet.* a jsou hned v půdorysu, 3D i seznamu. Výkres atypu až s výkresovými listy.
import type { Cabinet, Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { open3DView } from '../../view3d/state.ts';
import { CabinetParts } from '../cabinet/CabinetParts.tsx';
import { OneCabinet } from '../cabinet/CabinetInfo.tsx';
import { Icon } from '../icons/Icon.tsx';
import { PlanWindowTabs } from '../layout/WindowTabs.tsx';
import { EditorCanvas, type EditorViewKind } from './EditorCanvas.tsx';
import { SpaceProps } from './SpaceProps.tsx';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';

const LABEL: Record<EditorViewKind, string> = { front: 'Čelo', section: 'Řez', plan: 'Půdorys' };
const ALL: readonly EditorViewKind[] = ['front', 'section', 'plan'];

function EditorHead(p: { s: Session; index: number; c: Cabinet; suffix: string }) {
  const { s, index, c, suffix } = p;
  return (
    <div class="window-head" onMouseDown={() => activate(s, index)}>
      <PlanWindowTabs s={s} index={index} />
      <span class="window-tab">
        <Icon name="cabinet" size={16} />
        <span data-testid={`cab-editor-title${suffix}`}>
          Editor skříně · {c.mark} {c.name}
        </span>
      </span>
      <span class="spacer" />
      <button
        data-testid="cab-editor-3d"
        title="Otevře 3D pohled projektu"
        onClick={() => {
          const v = Object.keys(s.model.views3d)[0];
          if (v) open3DView(s, v);
        }}
      >
        3D
      </button>
      <button disabled title="Výkres atypu přijde s výkresovými listy (N2)">
        Výkres atypu
      </button>
    </div>
  );
}

export function CabinetEditorWindowView(p: { s: Session; index: number; id: Id; cls: string }) {
  const { s, index, id } = p;
  const [main, setMain] = useState<EditorViewKind>('front');
  const c = s.model.cabinets?.[id];
  const picked = pickedSpacesOf(id);
  const suffix = index === s.active ? '' : '-passive';
  if (!c) return null;
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <EditorHead s={s} index={index} c={c} suffix={suffix} />
      <div class="cab-editor">
        <main class="cab-editor-views" onMouseDown={() => activate(s, index)}>
          <div class="cab-editor-big">
            <span class="view-label">
              {LABEL[main]} · {c.mark} · 1:20
            </span>
            <EditorCanvas s={s} id={id} kind={main} main />
          </div>
          <div class="cab-editor-side">
            {ALL.filter((k) => k !== main).map((k) => (
              <div key={k} class="cab-editor-thumb">
                <span class="view-label">{LABEL[k]}</span>
                <EditorCanvas s={s} id={id} kind={k} main={false} onSwap={() => setMain(k)} />
              </div>
            ))}
          </div>
        </main>
        {!suffix && (
          <aside class="cab-editor-props" data-testid="cab-editor-props">
            {picked.length ? (
              <SpaceProps s={s} c={c} paths={picked} />
            ) : (
              <OneCabinet s={s} c={c} parts={false} />
            )}
          </aside>
        )}
      </div>
      {!suffix && (
        <div class="cab-editor-parts">
          <CabinetParts s={s} c={c} />
        </div>
      )}
    </section>
  );
}
