// Náhled kresby značky na dlaždici (Z2): bílý papír, kresba vyplní plochu 4 : 3 s okrajem; kreslí se stejně
// jako výkres (drawDrawing), primitiva dává jádro (symbolPreview).
import { symbolPreview, type Model } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { drawDrawing } from '../../render/primitives.ts';

export function SymbolPreview({ model, blockId }: { model: Model; blockId: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const w = canvas.clientWidth || 160;
    const h = canvas.clientHeight || 120;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const { primitives, box } = symbolPreview(model, blockId);
    if (!box) return;
    const v = new Viewport();
    v.width = w;
    v.height = h;
    const m = Math.min(w, h) * 0.12;
    const bw = Math.max(1, box.max.x - box.min.x);
    const bh = Math.max(1, box.max.y - box.min.y);
    v.s = Math.min((w - 2 * m) / bw, (h - 2 * m) / bh);
    v.ox = w / 2 - ((box.min.x + box.max.x) / 2) * v.s;
    v.oy = h / 2 + ((box.min.y + box.max.y) / 2) * v.s;
    drawDrawing({ ctx, v, pens: model.display.penTable, scale: 1 }, { scale: 1, primitives });
  }, [model.drafts, model.blocks, blockId]);
  return <canvas ref={ref} class="lib-canvas" data-testid={`lib-prev-${blockId}`} />;
}
