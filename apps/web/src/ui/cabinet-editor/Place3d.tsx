// Vrstva nad 3D editoru skříně pro ruční umístění: náhled kusu na ploše pod kurzorem s mírami přes průmět kamery.
// Otevřená dvířka se neberou jako plocha – stojí jinde, než kde je drží skříň.
import { cabinetFaces, isFront, type Cabinet } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { attachPlace3d, onScreen3d } from '../../interaction/place-3d.ts';
import { paintPlace } from '../../interaction/place-paint.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import type { Viewer } from '../../view3d/viewer.ts';

export function Place3d(p: {
  s: Session;
  /** Kus, u kterého nástroj drží stav. */
  c: Cabinet;
  viewer: Viewer | null;
  open: boolean;
  /** Kusy, na které jde položit; chybí = jen `c`. */
  pieces?: () => readonly Cabinet[];
}) {
  const { s, c, viewer } = p;
  const ref = useRef<HTMLCanvasElement>(null);
  const on = !!placeToolOf(c.id);
  const open = useRef(p.open);
  open.current = p.open;
  const pieces = useRef(p.pieces);
  pieces.current = p.pieces;
  useEffect(() => {
    const el = ref.current;
    if (!viewer || !el || !on) return undefined;
    const draw = () => {
      const [ratio, w, h] = [
        window.devicePixelRatio || 1,
        viewer.canvas.clientWidth,
        viewer.canvas.clientHeight,
      ];
      if (el.width !== Math.round(w * ratio)) el.width = Math.round(w * ratio);
      if (el.height !== Math.round(h * ratio)) el.height = Math.round(h * ratio);
      const ctx = el.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const plan = paintPlace(ctx, (q) => onScreen3d(viewer, q), s, c.id);
      el.dataset['place'] = plan ? JSON.stringify(plan.mount) : '';
    };
    const faces = () => {
      const now = pieces.current?.() ?? [s.model.cabinets[c.id] ?? c];
      return now.flatMap((k) => cabinetFaces(k, open.current ? isFront : undefined));
    };
    const offs = [s.subscribe(draw), attachPlace3d(s, c.id, viewer, faces)];
    draw();
    return () => offs.forEach((f) => f());
  }, [viewer, s, c.id, on]);
  return on ? <canvas ref={ref} class="cab-place-3d" data-testid="cab-place-3d" /> : null;
}
