// Čelní prkno a žlab v půdorysu (STAV-strechy P3, akceptační list 5): obrys profilu shora – vnitřní
// a vnější hrana po délce a čela (v rohu na pokos). Kreslí roof/draw.ts položkami hran střechy
// (roof.above / roof.below podle roviny řezu), vlastní položka grafiky není.
import type { Vec3 } from '../covering/frame.ts';
import type { EdgeProfileSolid } from './profiles.ts';

export interface ProfileOutline {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly role: string;
}

const ROLE = { fascia: 'čelní prkno', gutter: 'žlab' } as const;

/** Hrany obrysu profilu shora (ve výšce horního okraje průřezu). */
export function profileOutlines(solids: readonly EdgeProfileSolid[]): ProfileOutline[] {
  return solids.flatMap((s) => {
    const a = s.bottom[0] as Vec3;
    const b = s.top[0] as Vec3;
    // Vnější směr: kolmo k hraně ve vodorovné rovině, podle polohy vrcholů průřezu.
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    const off = s.bottom.map((p) => (p.x - a.x) * n.x + (p.y - a.y) * n.y);
    const lo = off.indexOf(Math.min(...off));
    const hi = off.indexOf(Math.max(...off));
    // Výška horního okraje průřezu nad hranou (u štítu hrana stoupá, okraj s ní).
    const zTop = Math.max(...s.bottom.map((p) => p.z)) - a.z;
    const up = (ring: readonly Vec3[], i: number): Vec3 => {
      const p = ring[i] as Vec3;
      return { x: p.x, y: p.y, z: (ring === s.bottom ? a : b).z + zTop };
    };
    const role = ROLE[s.profile];
    const [seamA, seamB] = s.seams ?? [false, false];
    return [
      { a: up(s.bottom, lo), b: up(s.top, lo), role },
      { a: up(s.bottom, hi), b: up(s.top, hi), role },
      ...(seamA ? [] : [{ a: up(s.bottom, lo), b: up(s.bottom, hi), role }]),
      ...(seamB ? [] : [{ a: up(s.top, lo), b: up(s.top, hi), role }]),
    ];
  });
}
