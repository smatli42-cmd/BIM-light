// Malý pohled editoru skříně podle schválené makety okna (R7 A): název a obrázek
// bez kót, klik ho prohodí s velkým. Kreslí se stejnými tvary jako velká kresba.
import { cabinetFrame, editorItems, type Cabinet } from '@bim-light/core';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Floor } from '../cabinet-panel/draw.tsx';
import type { Rect } from '../cabinet-panel/elevation.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { EditorViewKind } from './editor-drawing.ts';
import { EditorCanvas } from './EditorCanvas.tsx';
import { Mini3D } from './Mini3D.tsx';
import { cabinetSolids3d } from '../../view3d/cabinet-solids.ts';
import { itemSolids3d } from '../../view3d/item-solids.ts';
import { CutShape, FrontShape } from './EditorStage.tsx';
import { drawnByCore } from './view-shapes.ts';
import { ptPx } from './local-viewport.ts';
import { boxOf } from './view-shapes.ts';

/** Okraje obrázku v bodech: nahoře, vpravo, dole, vlevo. */
const PAD = [6, 8, 8, 8] as const;

function place(b: Rect, w: number, h: number): Place {
  const [t, r, d, l] = PAD;
  const [bw, bh] = [Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0)];
  const [aw, ah] = [Math.max(1, w - l - r), Math.max(1, h - t - d)];
  const k = Math.min(aw / bw, ah / bh);
  return { k, x: l + (aw - bw * k) / 2 - b.x0 * k, y: h - d - (ah - bh * k) / 2 + b.z0 * k };
}

/** Malé 3D jako plné: tělesa skříně a spotřebičů v ní s materiály (připomínka uživatele 2026-12-19). */
function Small3D({ s, c }: { s: Session; c: Cabinet }) {
  const f = cabinetFrame(s.model, c);
  const solids = () => [
    ...cabinetSolids3d(s.model, c),
    ...editorItems(s.model, c.id).flatMap((it) => itemSolids3d(s.model, it)),
  ];
  return <Mini3D s={s} solids={solids} id={c.id} ex={f.ex} ey={f.ey} sel={[]} testid="cab-mini-3d" />;
}

function Shape(p: { s: Session; c: Cabinet; kind: EditorViewKind; w: number; h: number }) {
  const { s, c, kind, w, h } = p;
  const at = place(boxOf(c, kind), w, h);
  if (kind === 'plan') return <CutShape m={s.model} c={c} at={at} kind="plan" />;
  return (
    <>
      <Floor w={w} y={at.y} />
      {kind === 'front' ? (
        <FrontShape s={s} c={c} at={at} main={false} />
      ) : (
        <CutShape m={s.model} c={c} at={at} kind={kind} />
      )}
    </>
  );
}

/** Velikost místa na obrázek v bodech. */
function useBox() {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth / ptPx(), h: el.clientHeight / ptPx() }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, box };
}

export function EditorThumb(p: {
  s: Session;
  c: Cabinet;
  kind: EditorViewKind | '3d';
  label: string;
  onSwap: () => void;
}) {
  const { s, c, kind, label } = p;
  const { ref, box } = useBox();
  const core = kind !== '3d' && drawnByCore(c, kind);
  // Připomínka uživatele 2026-12-11 / 4: tažení po malém pohledu okna neprohodí, jen krátký klik.
  const down = useRef<{ x: number; y: number } | null>(null);
  const click = (e: MouseEvent) => {
    const d = down.current;
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
    p.onSwap();
  };
  return (
    <button
      type="button"
      class="cab-thumb"
      data-testid={core ? undefined : `cab-editor-small-${kind}`}
      title={`${label} do velkého okna`}
      onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
      onClick={click}
    >
      <span class="cab-thumb-name">{label}</span>
      <span class="cab-thumb-pic" ref={ref}>
        {kind === '3d' ? (
          <Small3D s={s} c={c} />
        ) : core ? (
          <EditorCanvas s={s} id={c.id} kind={kind} main={false} />
        ) : (
          box && (
            <svg class="cp-dr" viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
              <Shape s={s} c={c} kind={kind} w={box.w} h={box.h} />
            </svg>
          )
        )}
      </span>
    </button>
  );
}
