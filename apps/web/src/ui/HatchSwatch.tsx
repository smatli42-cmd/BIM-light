// Náhled šrafy ve čtverečku (knihovna šraf, seznam materiálů): výplň + šrafa z dat (základ 34). Modelová šrafa
// (mm skutečnosti, navrh-povrchove-srafy 4.1) se kreslí z úseček jádra na vzorku několika dílců.
import { patternPitch, patternSegments, type Hatch } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { paintHatch } from '../render/hatch-paint.ts';
import { PX_PER_PAPER_MM } from '../render/primitives.ts';

/** Strana vzorku modelové šrafy (mm skutečnosti): asi pět roztečí, aspoň 0,6 m. */
export const modelSampleMm = (h: Hatch): number => {
  const pitch = patternPitch(h);
  const m = h.module;
  const big = m ? Math.max(m.width, m.height) + m.joint : pitch;
  return Math.min(Math.max(600, pitch * 5), Math.max(600, big * 1.5), 4000);
};

function paintModel(ctx: CanvasRenderingContext2D, h: Hatch, size: number, angle: number) {
  const mm = modelSampleMm(h);
  const k = size / mm;
  const outer = [
    { x: 0, y: 0 },
    { x: mm, y: 0 },
    { x: mm, y: mm },
    { x: 0, y: mm },
  ];
  const square = [{ outer, holes: [] }];
  ctx.beginPath();
  for (const s of patternSegments(square, h, { origin: { x: 0, y: 0 }, angle })) {
    ctx.moveTo(s.a.x * k, size - s.a.y * k);
    ctx.lineTo(s.b.x * k, size - s.b.y * k);
  }
  ctx.stroke();
}

export function HatchSwatch(props: {
  hatch: Hatch | undefined;
  lines: string;
  fill: string;
  size?: number;
  /** Natočení modelové šrafy (°) – povrchová šrafa materiálu. */
  angle?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = props.size ?? 48;
  const angle = props.angle ?? 0;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = props.fill;
    ctx.fillRect(0, 0, size, size);
    if (props.hatch) {
      ctx.save();
      ctx.strokeStyle = props.lines;
      ctx.lineWidth = 0.7;
      if (props.hatch.units === 'model') paintModel(ctx, props.hatch, size, angle);
      else
        paintHatch(ctx, props.hatch, {
          x0: 0,
          y0: 0,
          x1: size,
          y1: size,
          origin: { x: 0, y: 0 },
          pxPerMm: PX_PER_PAPER_MM * 1.5,
        });
      ctx.restore();
    }
    ctx.strokeStyle = '#9aa4ae';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  }, [props.hatch, props.lines, props.fill, size, angle]);
  return <canvas ref={ref} width={size} height={size} class="swatch" />;
}
