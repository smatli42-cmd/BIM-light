// Zamčené trámy krovu v půdorysu (rozhodnutí 11 [R], základ 16): u každého ručně upraveného trámu
// z generátoru světle modrý zámeček uprostřed osy (pomocná značka rozhraní, koncepce 1 bod 5) –
// vidět je, co generátor při přepočtu nepřepíše. Klik na trám → info box → Vrátit generátoru.
import { allBeams, type Model } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { AUX, type Ctx } from './overlay.ts';

export function drawFrameLocks(ctx: Ctx, s: Session, model: Model) {
  const k = uiPx(1);
  ctx.save();
  ctx.strokeStyle = AUX;
  ctx.fillStyle = AUX;
  ctx.lineWidth = 1.5;
  for (const b of allBeams(model)) {
    if (!b.generator?.locked || b.storeyId !== s.storeyId) continue;
    const { x, y } = s.viewport.toScreen({ x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 });
    ctx.beginPath();
    ctx.rect(x - 5 * k, y - 1 * k, 10 * k, 7 * k);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 1 * k, 3.5 * k, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}
