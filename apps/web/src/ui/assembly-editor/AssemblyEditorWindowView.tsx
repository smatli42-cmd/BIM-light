// Editor celé sestavy v pracovním okně (A5d) podle schválené makety: vlevo panel
// sestavy (kusy, společné díly, detail výběru), záhlaví s názvem velkého pohledu, výběrem kusu pro řez, Výkresem
// atypu sestavy a nabídkou Další, uprostřed velký pohled a vpravo tři malé (Čelo / Řez · kus / Půdorys / 3D) –
// klik je prohodí. Dílce všech kusů a společné díly jako desky; změny jdou příkazy jako jinde.
import type { FurnitureAssembly, Id } from '@bim-light/core';
import { assemblyView, memberMarks } from '@bim-light/core';
import { useRef } from 'preact/hooks';
import { useKeptView } from '../cabinet-editor/kept-view.ts';
import { assemblyPick, assemblyPicks, setAssemblyPick } from '../../session/assembly-editor.ts';
import { softPiece } from '../../session/assembly-soft.ts';
import { prunePicks } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { DEFAULT_SIDES } from '@bim-light/core';
import { makePieceDrawing } from '../../session/piece-drawing.ts';
import { openLegend, show3d } from '../cabinet-editor/head-actions.ts';
import { wallDrawing } from '../infobox/CoveringDrawing.tsx';
import { Button } from '../kit/Button.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Icon } from '../icons/Icon.tsx';
import { Splitter } from '../layout/Splitter.tsx';
import { Toasts } from '../Overlays.tsx';
import { memberLabels } from '../assembly/member-labels.ts';
import { AssemblyMenu } from '../cabinet-menu/assembly/AssemblyMenu.tsx';
import type { AssemblyViewKind } from './assembly-pics.tsx';
import { AssemblyEditor3D, AssemblySmall3D } from './AssemblyEditor3D.tsx';
import { useAssemblyKeys } from './assembly-keys.ts';
import { AssemblyStage, ViewPic, cutOf, fitPlace } from './AssemblyStage.tsx';
import { softShapes } from './soft-pics.tsx';
import { SoftStage, softTitle, useSoftUnfold } from './soft-stage.tsx';
import { usePicBox } from './use-pic-box.ts';
import '../../styles/cabinet-atyp.css';
import '../../styles/cabinet-window.css';
import '../../styles/assembly-editor.css';

type Kind = AssemblyViewKind | '3d';
const ALL: readonly Kind[] = ['front', 'section', 'plan', '3d'];
const LABEL: Record<Kind, string> = { front: 'Čelo', section: 'Řez', plan: 'Půdorys', '3d': '3D' };

/** Kus, kterým vede řez: vybraný kus, jinak první v řadě. */
function cutPiece(s: Session, a: FurnitureAssembly): Id | null {
  const sel = assemblyPick(a.id);
  const cab = sel ? s.model.cabinets?.[sel] : undefined;
  return cab && !cab.shared ? sel : (a.memberIds[0] ?? null);
}

function Thumb(p: { s: Session; a: FurnitureAssembly; kind: Kind; onSwap: () => void }) {
  const { s, a, kind } = p;
  const { ref, box } = usePicBox<HTMLSpanElement>();
  const down = useRef<{ x: number; y: number } | null>(null);
  const v = assemblyView(s.model, a);
  const sel = assemblyPick(a.id);
  const cut = kind === 'section' ? cutOf(v, sel) : null;
  const at =
    box && kind !== '3d' ? fitPlace(v, kind, cut, box.w, box.h, false, softShapes(s.model, a, v)) : null;
  const mark = memberMarks(s.model, a).get(cutPiece(s, a) ?? '');
  const click = (e: MouseEvent) => {
    const d = down.current;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 4) p.onSwap();
  };
  return (
    <button
      type="button"
      class="cab-thumb"
      data-testid={`asm-small-${kind}`}
      title={`${LABEL[kind]} do velkého okna`}
      onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
      onClick={click}
    >
      <span class="cab-thumb-name">
        {LABEL[kind]}
        {kind === 'section' && mark && (
          <>
            {' · '}
            <b>{mark}</b>
          </>
        )}
      </span>
      <span class="cab-thumb-pic" ref={ref}>
        {kind === '3d' ? (
          <AssemblySmall3D s={s} a={a} />
        ) : (
          box &&
          at && (
            <svg class="cp-dr" viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
              <ViewPic
                s={s}
                a={a}
                v={v}
                kind={kind}
                at={at}
                sel={assemblyPicks(a.id)}
                main={false}
                cut={cut}
              />
            </svg>
          )
        )}
      </span>
    </button>
  );
}

/** Výběr kusu, kterým vede řez („Řez kusem: A05.1 ▾“), kusy v pořadí řady jako v kresbě. */
export function CutPick({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const marks = memberMarks(s.model, a);
  const cur = cutPiece(s, a);
  return (
    <label class="asm-cutpick" title="Kus, kterým vede řez">
      Řez kusem:
      <select
        data-testid="asm-cut-piece"
        value={cur ?? ''}
        onChange={(e) => setAssemblyPick(s, a.id, e.currentTarget.value || null)}
      >
        {memberLabels(marks).map(([id, mark]) => (
          <option key={id} value={id}>
            {mark}
          </option>
        ))}
      </select>
    </label>
  );
}

function More({ s, a, close }: { s: Session; a: FurnitureAssembly; close: () => void }) {
  const go = (f: () => void) => () => {
    close();
    f();
  };
  const wall = wallDrawing(s, a);
  return (
    <>
      <MenuItem
        icon="assembly"
        label="Rozpustit nábytkovou sestavu"
        testid="asm-dissolve"
        onClick={go(() => s.run('assembly.dissolve', { assemblyId: a.id }))}
      />
      {wall && (
        <MenuItem
          icon="sheet"
          label="Výkres obkladu stěny za sestavou"
          testid="asm-editor-wall"
          onClick={go(wall)}
        />
      )}
      <MenuItem icon="table" label="Legenda dílců" testid="asm-legend" onClick={go(() => openLegend(s))} />
      <MenuItem
        icon="cube"
        label="Ukázat ve 3D projektu"
        testid="asm-3d"
        onClick={go(() => show3d(s, false))}
      />
    </>
  );
}

function Head(p: {
  s: Session;
  a: FurnitureAssembly;
  index: number;
  main: Kind;
  suffix: string;
  title: string;
}) {
  const { s, a, main } = p;
  return (
    <EditorHead
      title={p.title}
      titleTestid={`asm-editor-title${p.suffix}`}
      onMouseDown={() => activate(s, p.index)}
      actions={
        <>
          {main !== '3d' && <CutPick s={s} a={a} />}
          <Button
            small
            testid="asm-editor-atyp"
            title="Výkres kusu: samostatné pohledy jen na tuto sestavu, bez okolí (v Obsahu pod jejím názvem)"
            onClick={() => makePieceDrawing(s, a.id, { sides: DEFAULT_SIDES, view3d: false })}
          >
            <Icon name="sheet" size={16} />
            <span class="edh-label">Výkres kusu</span>
          </Button>
        </>
      }
      moreTestid="asm-editor-more"
      more={(close) => <More s={s} a={a} close={close} />}
    />
  );
}

export function AssemblyEditorWindowView(p: { s: Session; index: number; id: Id; cls: string }) {
  const { s, index, id } = p;
  const [main, setMain] = useKeptView<Kind>(s, index, id, 'front');
  useAssemblyKeys(s, index, id);
  const a = s.model.furnitureAssemblies?.[id];
  const { unfold, hide } = useSoftUnfold(s, a, main);
  if (!a) return null;
  const suffix = index === s.active ? '' : '-passive';
  const ref = softPiece(s, a);
  if (ref) prunePicks(s.model, ref);
  return (
    <section class={`${p.cls} cab-r7 asm-editor`} data-testid={`window${suffix}`}>
      {!suffix && (
        <aside class="cab-editor-props panel cab-r7-panel" data-testid="asm-editor-props">
          <AssemblyMenu s={s} a={a} />
        </aside>
      )}
      {!suffix && <Splitter panel="cabinet" dir={1} />}
      <div class="cab-r7-main">
        <Head {...{ s, a, index, main, suffix }} title={unfold ? softTitle(s, unfold) : LABEL[main]} />
        <main class="cab-stage-row" onMouseDown={() => activate(s, index)}>
          <div class="cab-stage" data-testid="asm-stage">
            {unfold ? (
              <SoftStage s={s} u={unfold} index={index} />
            ) : main === '3d' ? (
              <AssemblyEditor3D s={s} a={a} win={index} />
            ) : (
              <AssemblyStage s={s} a={a} kind={main} />
            )}
          </div>
          <div class="cab-thumbs">
            {ALL.filter((k) => k !== main || unfold).map((k) => (
              <Thumb key={k} s={s} a={a} kind={k} onSwap={() => (hide(), setMain(k))} />
            ))}
          </div>
        </main>
        {!suffix && <Toasts s={s} />}
      </div>
    </section>
  );
}
