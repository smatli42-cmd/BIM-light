// Nesedící nika spotřebiče v pohledu a řezu (připomínka uživatele 2026-12-14, STAV-nabytek-spotrebice E4):
// přihrádka se spotřebičem, který hlásí niku, dostane rámeček – obálku prostoru niky (šířka × výška ×
// hloubka od líce korpusu) na výkrese. Pero, barva a čára z položky kresby `cabinet.viewNiche` (základ 11);
// výchozí vypnutá, editor skříně ji zapíná.
import { hostPath, hostSlot, nicheProblem } from '../appliance/host.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { toFrame } from '../section/frame.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import type { Cabinet } from './types.ts';
import { slotOf } from '../item/mount-types.ts';

export function nicheFrames(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const hosted = Object.values(model.items ?? {}).filter((it) => slotOf(it)?.cabinetId === c.id);
  const cf = cabinetFrame(model, c);
  return hosted.flatMap((it) => {
    const host = slotOf(it);
    const path = host && hostPath(model, host);
    const slot = path && hostSlot(model, { cabinetId: c.id, path });
    if (!slot || !nicheProblem(model, it)) return [];
    const { rect: r, y0, depth } = slot;
    const corners = [r.x0, r.x1].flatMap((x) =>
      [y0, y0 + depth].flatMap((y) =>
        [r.z0, r.z1].map((z) => ({ ...toFrame(f, toPlan(cf, x, y)), z: cf.z0 + z })),
      ),
    );
    // Nika celá před rovinou řezu (za zády pozorovatele) není vidět – rámeček ne (jako skryté dílce).
    if (Math.max(...corners.map((p) => p.d)) < -0.5) return [];
    const us = corners.map((p) => p.u);
    const zs = corners.map((p) => p.z);
    const [u0, u1, z0, z1] = [Math.min(...us), Math.max(...us), Math.min(...zs), Math.max(...zs)];
    if (u1 - u0 < 1) return [];
    const points = [
      { x: u0, y: z0 },
      { x: u1, y: z0 },
      { x: u1, y: z1 },
      { x: u0, y: z1 },
    ];
    return [
      { kind: 'line', points, closed: true, stroke, source: { elementId: it.id, role: 'nika spotřebiče' } },
    ];
  });
}
