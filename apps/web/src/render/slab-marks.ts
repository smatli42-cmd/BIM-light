// Znak vazby u hrany vybrané desky (interaction/slab-edge-marks.ts): kolečko s dvěma články řetízku ve směru
// hrany; odpojená hrana je šedá a přeškrtnutá. Značky rozhraní, ne kresba modelu.
import type { Vec2 } from '@bim-light/core';
import { AUX, type Ctx } from './overlay.ts';

const DETACHED = '#8a8a8a';

export function drawSlabMarks(
  ctx: Ctx,
  marks: readonly { readonly at: Vec2; readonly dir: Vec2; readonly detached: boolean }[],
) {
  ctx.save();
  for (const m of marks) {
    ctx.save();
    ctx.translate(m.at.x, m.at.y);
    ctx.rotate(Math.atan2(m.dir.y, m.dir.x));
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = m.detached ? DETACHED : AUX;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Dva články řetízku; u odpojené hrany rozestoupené a přeškrtnuté.
    const gap = m.detached ? 3 : 1.5;
    for (const x of [-gap, gap]) {
      ctx.beginPath();
      ctx.ellipse(x, 0, 3.5, 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (m.detached) {
      ctx.beginPath();
      ctx.moveTo(-4.5, 5.5);
      ctx.lineTo(4.5, -5.5);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
