// 3D pohled editoru šablony: tentýž prohlížeč jako editor skříně – otáčení myší, klik vybere díl. V dlaždici je
// malé 3D bez myši (Mini3D). Kamera zepředu zprava a shora (maketa A1, A8).
import type { CustomTemplate } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { pickPart, templateEvaluation, templateUi, trialOf } from '../../session/template-editor.ts';
import { RenderMode } from '../../view3d/Toolbar3D.tsx';
import type { Viewer } from '../../view3d/viewer.ts';
import { dolly, useEditorViewer, useLook } from '../cabinet-editor/Editor3D.tsx';
import { setMainView } from '../cabinet-editor/main-view.ts';
import { frontAlong, Mini3D } from '../cabinet-editor/Mini3D.tsx';
import { badPart } from './TemplateStage.tsx';
import { editorCounter } from './counter.ts';
import { counterSolids, templateSolids3d } from './template-solids.ts';

const UP = 0.6;
const [EX, EY] = [
  { x: -1, y: 0 },
  { x: 0, y: 1 },
];
const picked = (t: CustomTemplate) => {
  const { part } = templateUi(t.id);
  return part ? [part] : [];
};

export function TemplateMini3D({ s, t }: { s: Session; t: CustomTemplate }) {
  const counter = editorCounter(s, t);
  return (
    <Mini3D
      s={s}
      solids={() => [
        ...templateSolids3d(s, t, templateEvaluation(s, t), badPart(s, t)),
        ...counterSolids(counter),
      ]}
      id={`${t.id} ${JSON.stringify(trialOf(t))} ${badPart(s, t) ?? ''} ${counter?.kind ?? ''}`}
      ex={EX}
      ey={EY}
      up={UP}
      sel={picked(t).filter((id) => id !== badPart(s, t))}
      testid="tpl-mini-3d"
    />
  );
}

/** Krátký klik (do 4 px, jinak otáčení) vybere díl pod kurzorem. */
function usePick(s: Session, t: CustomTemplate, viewer: Viewer | null) {
  const at = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) =>
      void (at.current = e.button === 0 ? { x: e.clientX, y: e.clientY } : null),
    onPointerUp: (e: PointerEvent) => {
      const p = at.current;
      at.current = null;
      if (!p || !viewer || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 4) return;
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const ids = new Set(t.parts.map((x) => x.id));
      const hit = viewer.pickAll(e.clientX - r.left, e.clientY - r.top).find((id) => ids.has(id));
      pickPart(s, t.id, hit ?? null);
    },
  };
}

export function Template3D({ s, t, win }: { s: Session; t: CustomTemplate; win: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { viewer, error } = useEditorViewer(ref);
  const e = templateEvaluation(s, t);
  const bad = badPart(s, t);
  // Červený díl se nezvýrazní modře, jinak by nález nebyl vidět.
  const sel = picked(t).filter((id) => id !== bad);
  const pick = usePick(s, t, viewer);
  useLook(s, viewer);
  const counter = editorCounter(s, t);
  const wide = useRef(!!counter);
  useEffect(
    () => void viewer?.setSolids([...templateSolids3d(s, t, e, bad), ...counterSolids(counter)]),
    [viewer, s.model, e, bad, counter],
  );
  useEffect(() => void viewer?.setSelection(sel), [viewer, e, counter, sel.join()]);
  useEffect(() => {
    if (!viewer) return;
    // S deskou je kresba širší než předmět, přiblížení by ji uřízlo.
    const fit = () => (frontAlong(viewer, EX, EY, UP), dolly(viewer, wide.current ? 1 : 1.3));
    fit();
    const off = setMainView(win, { zoom: (k) => dolly(viewer, k), fit, percent: () => null });
    s.changed('cursor');
    return off;
  }, [viewer, win]);
  // Zapnutá deska se do záběru vejde oddálením, vypnutá přiblíží předmět; úhel pohledu zůstane.
  useEffect(() => {
    if (wide.current === !!counter) return;
    wide.current = !!counter;
    if (viewer) dolly(viewer, counter ? 1 / 1.3 : 1.3);
  }, [viewer, !!counter]);
  if (error) return <p class="hint">{error}</p>;
  return (
    <>
      <canvas
        ref={ref}
        class="cab-editor-main"
        data-testid="tpl-stage-3d"
        {...pick}
        onContextMenu={(ev) => ev.preventDefault()}
      />
      {Object.keys(s.model.views3d).length > 0 && (
        <div class="cab-editor-open">
          <RenderMode s={s} />
        </div>
      )}
    </>
  );
}
