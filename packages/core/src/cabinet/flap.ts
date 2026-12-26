// Výklop nahoru a sklopná dvířka (menu nábytku E7): závěs na horní nebo dolní hraně čela. Otevření kolem zadní hrany
// čela o 90°, křídlo přitom sjede o svou tloušťku dovnitř výšky čela (výklopné kování ho drží před korpusem, ne nad
// ním), takže se nedotkne skříňky nad ním. Značky: pohled = čáry z rohů u závěsů k úchytce, půdorys = obrys
// otevřeného křídla, řez vedený dvířky = dráha otevření.
import type { Vec3 } from '../covering/frame.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import { swingMark } from '../geometry/swing.ts';
import { flapOf } from './door-types.ts';
import { boardBox, boxOutline, toPlan, type CabinetFrame } from './frame.ts';
import type { Board } from './types.ts';

/** Pohyb křídla: `part` = jak moc je otevřené (0–1). */
export function flapMove(f: CabinetFrame, b: Board, part: number): (p: Vec3) => Vec3 {
  const k = boardBox(b);
  const up = flapOf(b) === 'top' ? 1 : -1;
  const a = (Math.PI / 2) * part;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const axis = toPlan(f, k.x, k.y + k.dy);
  const z0 = f.z0 + (up > 0 ? k.z + k.dz : k.z);
  return (p) => {
    const y = dot({ x: p.x - axis.x, y: p.y - axis.y }, f.ey);
    const z = p.z - z0;
    const move = y * cos + up * z * sin - y;
    return {
      x: p.x + f.ey.x * move,
      y: p.y + f.ey.y * move,
      z: z0 + z * cos - up * (y + k.dy) * sin,
    };
  };
}

/** Půdorys: obrys otevřeného křídla před skříní. */
export function flapPlanRing(f: CabinetFrame, b: Board): Vec2[] {
  const k = boardBox(b);
  return boxOutline(f, { ...k, y: k.y - k.dz, dy: k.dz });
}

/** Dráha otevření při pohledu z boku; `flat` = bod čela (y, z) na list. */
export function flapSwing(b: Board, flat: (y: number, z: number) => Vec2): Vec2[] {
  const k = boardBox(b);
  const top = flapOf(b) === 'top';
  const y = k.y;
  const ring = swingMark(
    { x: y, y: top ? k.z + k.dz : k.z },
    { x: 0, y: top ? -1 : 1 },
    { x: -1, y: 0 },
    k.dz,
    Math.PI / 2,
  );
  return ring.map((q) => flat(q.x, q.y));
}
