// Editor skříně v pracovním okně (docs/navrh-editor-skrine.md, E1; schváleno 2026-12-11 „Velké čelo + malé“):
// uprostřed velký pohled (výchozí čelo), vpravo od něj malý svislý řez a půdorys – klik je prohodí s velkým;
// vpravo vlastnosti skříně a zvoleného dílce, dole seznam dílců. Editor je jen jiný pohled na tentýž model:
// změny jdou příkazy cabinet.* a jsou hned v půdorysu, 3D i seznamu. Výkres atypu až s výkresovými listy.
import type { Cabinet, Id } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { openAtyp, openLegend, show3d } from './head-actions.ts';
import { CabinetEditorHead } from './CabinetEditorHead.tsx';
import { CabinetPanel } from '../cabinet-panel/CabinetPanel.tsx';
import { openGroupOf } from '../cabinet-panel/open-group.ts';
import { flag } from '../../flags.ts';
import { prunePicks } from '../../session/cabinet-board.ts';
import { Icon } from '../icons/Icon.tsx';
import { Splitter } from '../layout/Splitter.tsx';
import { Toasts } from '../Overlays.tsx';
import { EditorCanvas, type EditorViewKind } from './EditorCanvas.tsx';
import { Editor3D } from './Editor3D.tsx';
import { EditorProps } from './EditorProps.tsx';
import { EditorStage } from './EditorStage.tsx';
import { EditorThumb } from './EditorThumb.tsx';
import { EditorToolbar } from './EditorToolbar.tsx';
import { PartsBar } from './PartsBar.tsx';
import { SaveTypeButton } from './SaveTypeButton.tsx';
import { CabinetIntro } from './CabinetIntro.tsx';
import { cabinetIntro } from '../../session/cabinet-intro.ts';
import '../../styles/cabinet-atyp.css';
import '../../styles/cabinet-window.css';

/** Pohledy editoru: tři výkresy a 3D (připomínka uživatele 6 – velké okno jde přepnout i na 3D). */
type Kind = EditorViewKind | '3d';
const LABEL: Record<Kind, string> = { front: 'Čelo', section: 'Řez', plan: 'Půdorys', '3d': '3D' };
const ALL: readonly Kind[] = ['front', 'section', 'plan', '3d'];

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

/** Panel vlastností: úvod nové skříně, s přepínačem rozhrani-editory panel var. A (vlevo), jinak dosavadní. */
function PropsAside({ s, c, r7 }: { s: Session; c: Cabinet; r7: boolean }) {
  const intro = cabinetIntro(s, c.id);
  return (
    <aside class={`cab-editor-props panel${r7 ? ' cab-r7-panel' : ''}`} data-testid="cab-editor-props">
      {intro ? (
        <CabinetIntro s={s} f={intro} />
      ) : r7 ? (
        <CabinetPanel s={s} c={c} />
      ) : (
        <EditorProps s={s} c={c} />
      )}
    </aside>
  );
}

/** Podle schválené makety okna (R7 A): velká kresba bez lišty a záložek, vpravo sloupec malých pohledů. */
function StageViews(p: { s: Session; index: number; c: Cabinet; main: Kind; set: (k: Kind) => void }) {
  const { s, c, main, set } = p;
  return (
    <main class="cab-stage-row" onMouseDown={() => activate(s, p.index)}>
      <div class="cab-stage" data-testid="cab-stage">
        {main === '3d' ? (
          <Editor3D s={s} c={c} main win={p.index} />
        ) : (
          <EditorStage s={s} c={c} kind={main} win={p.index} />
        )}
      </div>
      <div class="cab-thumbs">
        {ALL.filter((k) => k !== main).map((k) => (
          <EditorThumb key={k} s={s} c={c} kind={k} label={LABEL[k]} onSwap={() => set(k)} />
        ))}
      </div>
    </main>
  );
}

/** Velký pohled s lištou a záložkami, vpravo malé pohledy. */
function Views(p: {
  s: Session;
  index: number;
  c: Cabinet;
  suffix: string;
  main: Kind;
  set: (k: Kind) => void;
}) {
  const { s, index, c, suffix, main, set } = p;
  return (
    <main class="cab-editor-views" onMouseDown={() => activate(s, index)}>
      <div class="cab-editor-big">
        {!suffix && <EditorToolbar s={s} c={c} />}
        <ViewTabs main={main} set={set} />
        <div class="cab-editor-canvas">
          <span class="view-label">
            {LABEL[main]} · {c.mark}
            {main !== '3d' && ' · 1:20'}
          </span>
          {main === '3d' ? <Editor3D s={s} c={c} main /> : <EditorCanvas s={s} id={c.id} kind={main} main />}
        </div>
      </div>
      <EditorSide s={s} c={c} main={main} set={set} />
    </main>
  );
}

/** Editor podle schválené makety okna: panel vlevo, záhlaví, velká kresba a malé pohledy. */
function StageWindow(p: {
  s: Session;
  index: number;
  c: Cabinet;
  cls: string;
  suffix: string;
  main: Kind;
  set: (k: Kind) => void;
}) {
  const { s, index, c, suffix, main, set } = p;
  const [parts, setParts] = useState(false);
  const bare = main === 'front' && openGroupOf(c.id) === 'vnitrek';
  const view = `${LABEL[main]}${bare ? ' bez dvířek' : ''}`;
  return (
    <section class={`${p.cls} cab-r7`} data-testid={`window${suffix}`}>
      {!suffix && <PropsAside s={s} c={c} r7 />}
      {!suffix && <Splitter panel="cabinet" dir={1} />}
      <div class="cab-r7-main">
        <CabinetEditorHead
          s={s}
          index={index}
          c={c}
          suffix={suffix}
          view={suffix ? null : view}
          onParts={() => setParts(true)}
        />
        <StageViews s={s} index={index} c={c} main={main} set={set} />
        {!suffix && parts && <PartsBar s={s} c={c} onClose={() => setParts(false)} />}
        {!suffix && <Toasts s={s} />}
      </div>
    </section>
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
  if (flag('rozhrani-editory')) return <StageWindow {...p} c={c} suffix={suffix} main={main} set={setMain} />;
  const props = !suffix && <PropsAside s={s} c={c} r7={false} />;
  const views = <Views s={s} index={index} c={c} suffix={suffix} main={main} set={setMain} />;
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <EditorHead s={s} index={index} c={c} suffix={suffix} />
      <div class="cab-editor">
        {views}
        {props}
      </div>
      {!suffix && (
        <>
          <PartsBar s={s} c={c} />
          <Toasts s={s} />
        </>
      )}
    </section>
  );
}
