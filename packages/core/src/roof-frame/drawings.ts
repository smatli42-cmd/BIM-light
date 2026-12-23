// Podklady výkresů krovu (S4d; česká praxe – výkres krovu = půdorys krovu s pozicemi prvků a příčná vazba
// s kótami a popisy, u něj výpis řeziva): kde vede řez plnou vazbou a které prvky se v ní kótují. Čistý
// výpočet z modelu; pohled a řez vytvoří příkaz roofFrame.drawings složením příkazů registru.
import type { Beam } from '../beam/types.ts';
import { beamSolid } from '../beam/geometry.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { frameBeams, frameOfRoof } from './generate.ts';
import { frameTrusses } from './truss-list.ts';

export interface TrussCut {
  /** Čára řezu v půdorysu (kolmo k hřebeni, přes celou střechu s přesahem). */
  readonly start: Vec2;
  readonly end: Vec2;
  /** Trámy plné vazby (prázdné = řez středem hřebene bez plné vazby). */
  readonly truss: readonly Beam[];
  /** Pozednice a vaznice rovnoběžné s hřebenem (kóty rozpětí a výšek). */
  readonly plates: readonly Beam[];
  /** Nejvyšší bod krovu nad podlažím střechy (mm). */
  readonly top: number;
}

const unit = (v: Vec2): Vec2 => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};

/** Řez první plnou vazbou krovu střechy (nebo středem prvního hřebene). */
export function trussCut(m: Model, roof: Roof): TrussCut | null {
  const g = roofGeometry(m, roof);
  const ridge = g.lines.find((l) => l.kind === 'ridge');
  const f = frameOfRoof(m, roof.id);
  const beams = f ? frameBeams(m, f.id) : [];
  const t = f ? frameTrusses(m, f)[0] : undefined;
  const truss = t ? beams.filter((b) => t.beamIds.includes(b.id)) : [];
  const d = ridge ? unit({ x: ridge.b.x - ridge.a.x, y: ridge.b.y - ridge.a.y }) : { x: 1, y: 0 };
  const post = truss.find((b) => b.role === 'post');
  const at: Vec2 | null = post
    ? { x: post.start.x, y: post.start.y }
    : ridge
      ? { x: (ridge.a.x + ridge.b.x) / 2, y: (ridge.a.y + ridge.b.y) / 2 }
      : null;
  if (!at) return null;
  const n = { x: -d.y, y: d.x };
  const across = (p: Vec2) => p.x * n.x + p.y * n.y - (at.x * n.x + at.y * n.y);
  const pts = roof.outline.map(across);
  // Velký přesah: čára řezu vede až za okap.
  const eaves = g.planes.flatMap((p) => p.polygon.map(across));
  const lo = Math.min(Math.min(...pts) - 1500, Math.min(...eaves) - 500);
  const hi = Math.max(Math.max(...pts) + 1500, Math.max(...eaves) + 500);
  const plates = beams.filter((b) => {
    if (b.role !== 'wallplate' && b.role !== 'purlin') return false;
    const v = unit({ x: b.end.x - b.start.x, y: b.end.y - b.start.y });
    return Math.abs(v.x * d.x + v.y * d.y) > 0.99;
  });
  const e0 = m.storeys[roof.storeyId]?.elevation ?? 0;
  const zs = beams.flatMap((b) =>
    beamSolid(m, b)
      .faces.flat()
      .map((p) => p.z - e0),
  );
  return {
    start: { x: at.x + n.x * lo, y: at.y + n.y * lo },
    end: { x: at.x + n.x * hi, y: at.y + n.y * hi },
    truss,
    plates,
    top: zs.length ? Math.max(...zs) : 0,
  };
}
