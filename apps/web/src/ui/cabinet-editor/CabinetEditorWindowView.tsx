// Editor skříně v pracovním okně (docs/navrh-editor-skrine.md, E1; schváleno 2026-12-11 „Velké čelo + malé“):
// uprostřed velký pohled (výchozí čelo), vpravo od něj malý svislý řez a půdorys – klik je prohodí s velkým;
// vpravo vlastnosti skříně a zvoleného dílce, dole seznam dílců. Editor je jen jiný pohled na tentýž model:
// změny jdou příkazy cabinet.* a jsou hned v půdorysu, 3D i seznamu. Výkres atypu až s výkresovými listy.
import { cabinetLegendDef, type Cabinet, type Id } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { open3DView, view3d } from '../../view3d/state.ts';
import { openSchedule, openSection } from '../../session/section-windows.ts';
import { flag } from '../../flags.ts';
import { prunePicks } from '../../session/cabinet-board.ts';
import { Icon } from '../icons/Icon.tsx';
import { Toasts } from '../Overlays.tsx';
import { PlanWindowTabs } from '../layout/WindowTabs.tsx';
import { EditorCanvas, type EditorViewKind } from './EditorCanvas.tsx';
import { Editor3D } from './Editor3D.tsx';
import { EditorProps } from './EditorProps.tsx';
import { EditorToolbar } from './EditorToolbar.tsx';
import { PartsBar } from './PartsBar.tsx';
import { SaveTypeButton } from './SaveTypeButton.tsx';
import { SaveLibraryButton } from './SaveLibraryButton.tsx';
import { CabinetIntro } from './CabinetIntro.tsx';
import { cabinetIntro } from '../../session/cabinet-intro.ts';

/** Pohledy editoru: tři výkresy a 3D (připomínka uživatele 6 – velké okno jde přepnout i na 3D). */
type Kind = EditorViewKind | '3d';
const LABEL: Record<Kind, string> = { front: 'Čelo', section: 'Řez', plan: 'Půdorys', '3d': '3D' };
const ALL: readonly Kind[] = ['front', 'section', 'plan', '3d'];

/** 3D pohled projektu; open = skříně s otevřenými dvířky (návrat tlačítkem 3D). */
function show3d(s: Session, open: boolean) {
  const v = Object.keys(s.model.views3d)[0];
  view3d(s).openCabinets = open;
  if (v) open3DView(s, v);
  s.changed();
}

/** Legenda dílců je jedna na projekt: existující se otevře, jinak se založí (schedule.create, jako AI). */
function openLegend(s: Session) {
  const def = cabinetLegendDef();
  const old = Object.values(s.model.schedules).find((x) => x.source === def.source && x.name === def.name);
  const r = old ? null : s.run('schedule.create', def);
  const id = old?.id ?? (r?.ok ? r.created[0] : undefined);
  if (id) openSchedule(s, id);
}

/**
 * Záložky velkého okna (připomínka uživatele 2026-12-11 – 6): kterýkoli pohled (čelo, řez, půdorys, 3D) jde
 * dát do velkého okna na první pohled; klik na malý pohled ho prohodí také.
 */
function ViewTabs({ main, set }: { main: Kind; set: (k: Kind) => void }) {
  return (
    <div class="cab-view-tabs" role="tablist" aria-label="Pohled ve velkém okně">
      {ALL.map((k) => (
        <button
          key={k}
          role="tab"
          aria-selected={k === main}
          data-testid={`cab-editor-tab-${k}`}
          title={`${LABEL[k]} do velkého okna`}
          onClick={() => set(k)}
        >
          {LABEL[k]}
        </button>
      ))}
    </div>
  );
}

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
        title="Otevře 3D pohled celého projektu"
        onClick={() => show3d(s, false)}
      >
        3D projektu
      </button>
      <button
        data-testid="cab-editor-3d-open"
        title="3D pohled se skříněmi s otevřenými dvířky a povysunutými zásuvkami (jen zobrazení)"
        onClick={() => show3d(s, true)}
      >
        3D projektu otevřená
      </button>
      <button
        data-testid="cab-editor-legend"
        title="Legenda dílců nábytku – výkaz po skupinách dílců (materiál, dekor, hrana, kování); jde položit na výkres"
        onClick={() => openLegend(s)}
      >
        Legenda dílců
      </button>
      <SaveTypeButton s={s} c={c} />
      {flag('knihovna-skrini') && <SaveLibraryButton s={s} c={c} />}
      <button
        data-testid="cab-editor-atyp"
        disabled={!flag('nabytek-atyp')}
        title="Výkres atypu: půdorys s výřezem, pohled A na čelo a řez B (1 : 25, složka Atypy), legenda a silueta – list přijde s výkresovými listy"
        onClick={() => openAtyp(s, c)}
      >
        Výkres atypu
      </button>
    </div>
  );
}

/** Výkres atypu (N2a): založí pohledy (jednou) a otevře pohled A; chybějící doplní. */
function openAtyp(s: Session, c: Cabinet) {
  const r = s.run('cabinet.createDrawingViews', { cabinetId: c.id });
  const id = s.model.cabinets[c.id]?.drawing?.frontId;
  if (r.ok && id) {
    s.toast(`Výkres atypu ${c.mark}: půdorys, pohled A, řez B a legenda jsou ve složce Atypy`);
    openSection(s, id);
  }
}

/** Malé pohledy vpravo od velkého – klik je dá do velkého okna. */
function EditorSide(p: { s: Session; c: Cabinet; main: Kind; set: (k: Kind) => void }) {
  return (
    <div class="cab-editor-side">
      {ALL.filter((k) => k !== p.main).map((k) => (
        <div key={k} class="cab-editor-thumb">
          <span class="view-label">{LABEL[k]}</span>
          {k === '3d' ? (
            <Editor3D s={p.s} c={p.c} main={false} onSwap={() => p.set(k)} />
          ) : (
            <EditorCanvas s={p.s} id={p.c.id} kind={k} main={false} onSwap={() => p.set(k)} />
          )}
        </div>
      ))}
    </div>
  );
}

export function CabinetEditorWindowView(p: { s: Session; index: number; id: Id; cls: string }) {
  const { s, index, id } = p;
  const [main, setMain] = useState<Kind>('front');
  // Přidat výřez u dílce: velký pohled na rovinu dílce (připomínka uživatele 2026-12-13, 2. kolo).
  const placing = boardCutoutPlacing(id);
  const c = s.model.cabinets?.[id];
  useEffect(() => void (placing && setMain(placing.view)), [placing]);
  // Umisťování výřezu skončí se zavřením editoru i se smazáním skříně (kontrola rozdílu).
  useEffect(() => void (!c && placing && startBoardCutoutPlacing(s, null)), [c, placing]);
  useEffect(() => () => void (boardCutoutPlacing(id) && startBoardCutoutPlacing(s, null)), [id]);
  const suffix = index === s.active ? '' : '-passive';
  if (!c) return null;
  prunePicks(c);
  const intro = cabinetIntro(s, id);
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <EditorHead s={s} index={index} c={c} suffix={suffix} />
      <div class="cab-editor">
        <main class="cab-editor-views" onMouseDown={() => activate(s, index)}>
          <div class="cab-editor-big">
            {!suffix && <EditorToolbar s={s} c={c} />}
            <ViewTabs main={main} set={setMain} />
            <div class="cab-editor-canvas">
              <span class="view-label">
                {LABEL[main]} · {c.mark}
                {main !== '3d' && ' · 1:20'}
              </span>
              {main === '3d' ? (
                <Editor3D s={s} c={c} main />
              ) : (
                <EditorCanvas s={s} id={id} kind={main} main />
              )}
            </div>
          </div>
          <EditorSide s={s} c={c} main={main} set={setMain} />
        </main>
        {!suffix && (
          <aside class="cab-editor-props" data-testid="cab-editor-props">
            {intro ? <CabinetIntro s={s} f={intro} /> : <EditorProps s={s} c={c} />}
          </aside>
        )}
      </div>
      {!suffix && <PartsBar s={s} c={c} />}
      {!suffix && <Toasts s={s} />}
    </section>
  );
}
