// Pomocná kresba zón v okně výkresu obkladu (jen obrazovka, ne výkres): vybraná zóna obrysem výběru,
// hvězdička u stěny s vlastními zónami, při tažení hranice vodítko s výškou a důvodem přichycení.
import { elevationZones, type ElevationZone, type Model } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, SELECT } from '../../render/overlay.ts';
import type { Session } from '../../session/session.ts';
import type { ZoneInput } from './zone-input.ts';

const isSelected = (s: Session, z: ElevationZone) => {
  const f = s.selection.face;
  return !!f && f.zone === z.index && f.wallId === z.wallId && f.side === z.side && f.roomId === z.roomId;
};

function marks(ctx: CanvasRenderingContext2D, v: Viewport, zones: readonly ElevationZone[]) {
  const seen = new Set<string>();
  ctx.fillStyle = AUX;
  ctx.font = 'bold 14px sans-serif';
  for (const z of zones) {
    if (!z.own || seen.has(z.panel.key)) continue;
    seen.add(z.panel.key);
    const top = Math.max(...zones.filter((x) => x.panel.key === z.panel.key).map((x) => x.y1));
    const p = v.toScreen({ x: z.x0, y: top });
    ctx.fillText('*', p.x + 4, p.y + 14);
  }
}

function guide(ctx: CanvasRenderingContext2D, v: Viewport, z: ElevationZone, input: ZoneInput) {
  const a = v.toScreen({ x: z.x0, y: input.v });
  const b = v.toScreen({ x: z.x1, y: input.v });
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(a.x - 20, a.y);
  ctx.lineTo(b.x + 20, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = AUX;
  ctx.font = '12px sans-serif';
  const label = `${Math.round(input.v)} mm${input.snap ? ` · ${input.snap.label}` : ''}`;
  ctx.fillText(label, b.x + 24, b.y + 4);
}

/** Překreslí pomocnou kresbu zón nad výkresem. */
export function drawZoneOverlay(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  model: Model,
  id: string,
  input: ZoneInput,
) {
  const zones = elevationZones(model, id);
  marks(ctx, v, zones);
  for (const z of zones.filter((x) => isSelected(s, x))) {
    const a = v.toScreen({ x: z.x0, y: z.y1 });
    const b = v.toScreen({ x: z.x1, y: z.y0 });
    ctx.strokeStyle = SELECT;
    ctx.lineWidth = 2;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  const d = input.dragged;
  if (d) guide(ctx, v, d, input);
}
