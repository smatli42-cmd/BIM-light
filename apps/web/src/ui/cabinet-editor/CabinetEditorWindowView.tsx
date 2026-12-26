// Editor skříně v pracovním okně (docs/navrh-editor-skrine.md; podoba podle schválené makety, revize R7 A):
// vlevo panel skříně, uprostřed velký pohled (výchozí čelo), vpravo tři malé – klik je prohodí s velkým.
// Nástroje jsou v paletě (EditorPalette.tsx). Editor je jen jiný pohled na tentýž model: změny jdou příkazy
// cabinet.* a jsou hned v půdorysu, 3D i seznamu.
import type { Cabinet, Id } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { legToolOf } from '../../session/cabinet-leg-tool.ts';
import type { Session } from '../../session/session.ts';
import { flag } from '../../flags.ts';
import { activate } from '../../session/windows.ts';
import { CabinetEditorHead } from './CabinetEditorHead.tsx';
import { CabinetPanel } from '../cabinet-panel/CabinetPanel.tsx';
import { MenuPanel } from '../cabinet-menu/MenuPanel.tsx';
import { stageGroupOf } from '../cabinet-menu/stage.ts';
import { prunePicks } from '../../session/cabinet-board.ts';
import { Splitter } from '../layout/Splitter.tsx';
import { Toasts } from '../Overlays.tsx';
import type { EditorViewKind } from './EditorCanvas.tsx';
import { Editor3D } from './Editor3D.tsx';
import { EditorStage } from './EditorStage.tsx';
import { EditorThumb } from './EditorThumb.tsx';
import { PartsBar } from './PartsBar.tsx';
import { CabinetIntro } from './CabinetIntro.tsx';
import { cabinetIntro } from '../../session/cabinet-intro.ts';
import { FaceStage } from '../item-place/FaceStage.tsx';
import { faceTitle } from '../item-place/face-names.ts';
import { RowStage } from '../item-place/RowStage.tsx';
import { unfoldOf, type Unfold } from '../item-place/unfold.ts';
import '../../styles/cabinet-atyp.css';
import '../../styles/cabinet-window.css';

/** Pohledy editoru: tři výkresy a 3D (připomínka uživatele 6 – velké okno jde přepnout i na 3D). */
type Kind = EditorViewKind | '3d';
const LABEL: Record<Kind, string> = { front: 'Čelo', section: 'Řez', plan: 'Půdorys', '3d': '3D' };
const ALL: readonly Kind[] = ['front', 'section', 'plan', '3d'];

/**
 * Panel vlevo: úvod nové skříně, jinak skupiny s obrázky (var. A) nebo vlastnosti vybraného dílce;
 * s přepínačem nabytek-menu panel Přidat / Nastavit.
 */
function PropsAside({ s, c, onParts }: { s: Session; c: Cabinet; onParts: () => void }) {
  const intro = cabinetIntro(s, c.id);
  const Panel = flag('nabytek-menu') ? MenuPanel : CabinetPanel;
  return (
    <aside class="cab-editor-props panel cab-r7-panel" data-testid="cab-editor-props">
      {intro ? <CabinetIntro s={s} f={intro} /> : <Panel s={s} c={c} onParts={onParts} />}
    </aside>
  );
}

function Big(p: { s: Session; index: number; c: Cabinet; main: Kind; unfold: Unfold | null }) {
  const { s, c, main, unfold: u, index } = p;
  if (u?.kind === 'row') return <RowStage s={s} c={c} win={index} />;
  if (u) return <FaceStage key={faceTitle(s.model, c.id, u.face)} s={s} c={c} face={u.face} win={index} />;
  return main === '3d' ? (
    <Editor3D s={s} c={c} win={index} />
  ) : (
    <EditorStage s={s} c={c} kind={main} win={index} />
  );
}

/** Rozvinutá deska nebo řada skříní; klik na malý pohled ji schová, dokud se nezmění výběr nebo nástroj. */
function useUnfold(s: Session, c: Cabinet, main: Kind) {
  const [hidden, hide] = useState<string | null>(null);
  const bare = main === 'front' && stageGroupOf(c) === 'vnitrek';
  const u = flag('nabytek-menu') ? unfoldOf(s.model, c, main, bare) : null;
  useEffect(() => void (hidden && u?.key !== hidden && hide(null)), [u?.key]);
  return { unfold: u && u.key !== hidden ? u : null, hide: () => hide(u?.key ?? null) };
}

/** Velká kresba, vpravo sloupec malých pohledů. */
function StageViews(p: {
  s: Session;
  index: number;
  c: Cabinet;
  main: Kind;
  set: (k: Kind) => void;
  unfold: Unfold | null;
}) {
  const { s, c, main, set, unfold } = p;
  return (
    <main class="cab-stage-row" onMouseDown={() => activate(s, p.index)}>
      <div class="cab-stage" data-testid="cab-stage">
        <Big s={s} index={p.index} c={c} main={main} unfold={unfold} />
      </div>
      <div class="cab-thumbs">
        {ALL.filter((k) => k !== main || unfold).map((k) => (
          <EditorThumb key={k} s={s} c={c} kind={k} label={LABEL[k]} onSwap={() => set(k)} />
        ))}
      </div>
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
  const bare = main === 'front' && stageGroupOf(c) === 'vnitrek';
  const { unfold, hide } = useUnfold(s, c, main);
  const view = !unfold
    ? `${LABEL[main]}${bare ? ' bez dvířek' : ''}`
    : unfold.kind === 'row'
      ? 'Řada skříní'
      : faceTitle(s.model, c.id, unfold.face);
  const swap = (k: Kind) => (hide(), set(k));
  return (
    <section class={`${p.cls} cab-r7`} data-testid={`window${suffix}`}>
      {!suffix && <PropsAside s={s} c={c} onParts={() => setParts(true)} />}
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
        <StageViews s={s} index={index} c={c} main={main} set={swap} unfold={unfold} />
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
  // Do vnitřku se vkládá v čele: zapnutý nástroj ho ukáže.
  const inside = !!insideToolOf(id);
  useEffect(() => void (inside && setMain('front')), [inside]);
  // Noha a lub stolu se přidávají v půdorysu desky.
  const legs = !!legToolOf(id);
  useEffect(() => void (legs && setMain('plan')), [legs]);
  // Umisťování výřezu skončí se zavřením editoru i se smazáním skříně (kontrola rozdílu).
  useEffect(() => void (!c && placing && startBoardCutoutPlacing(s, null)), [c, placing]);
  useEffect(() => () => void (boardCutoutPlacing(id) && startBoardCutoutPlacing(s, null)), [id]);
  const suffix = index === s.active ? '' : '-passive';
  if (!c) return null;
  prunePicks(s.model, c);
  return <StageWindow {...p} c={c} suffix={suffix} main={main} set={setMain} />;
}
