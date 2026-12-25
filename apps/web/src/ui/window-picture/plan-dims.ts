// Kóty půdorysu ostění: šířka otvoru je vidět pořád, ostatní míry až při najetí na své pole (opt).
import type { PlacementRef, Reveal } from '@bim-light/core';
import { dim, f1, hotLine, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { isSolid, picParts, sillSide } from './parts.ts';
import { leafLength, type PlanFrame } from './plan.ts';
import { insulationOver, insulationPull, revealDepth, revealsAt } from './wall-edge.ts';

const REF_NAME: Readonly<Record<PlacementRef, string>> = {
  core: 'líc jádra',
  exterior: 'vnější líc',
  center: 'střed stěny',
  interior: 'vnitřní líc',
};

/** Rám: šířka, hloubka, spára a zateplení přes rám. */
function frameDims({ t, d, s, left: m }: PlanFrame): string {
  const edge = t.joint + t.frame.width;
  const x = m(edge, 0)[0] + 13;
  let out = dim([x, m(0, d.front)[1]], [x, m(0, d.back)[1]], mm(t.frame.depth), {
    k: 'fd',
    opt: true,
    side: 9,
  });
  const y = d.back + 26 / s;
  out += dim(m(t.joint, y), m(edge, y), mm(t.frame.width), { k: 'fw', opt: true, side: 9 });
  const over = insulationOver(t, d, 'left');
  if (over) {
    const mid = d.c0 * 0.45;
    const at: P2 = [m(t.joint + over, 0)[0] + 18, m(0, mid)[1]];
    out += dim(m(t.joint, mid), m(t.joint + over, mid), mm(over), { k: 'overlap', opt: true, at });
  }
  // Rám hlouběji než zateplení: tloušťka pruhu v ostění od hrany otvoru.
  const pull = insulationPull(t, d, 'left');
  if (pull && d.front > d.c0 + 1) {
    const v = (d.c0 + d.front) / 2;
    const at: P2 = [m(pull, 0)[0] + 18, m(0, v)[1]];
    out += dim(m(0, v), m(pull, v), mm(pull), { k: 'insreveal', opt: true, at });
  }
  if (t.joint <= 0) return out;
  const v = d.front - 8 / s;
  out += hotLine('joint', m(t.joint / 2, d.front), m(t.joint / 2, d.back));
  const at: P2 = [m(t.joint, 0)[0] + 16, m(0, d.front)[1] - 12];
  return out + dim(m(0, v), m(t.joint, v), mm(t.joint), { k: 'joint', opt: true, at });
}

/** Osazení: vztažný líc čárkovaně a odsazení od něj. */
function placeDims({ t, d, beside, left: m }: PlanFrame): string {
  const { ref, offset } = t.placement;
  const y = m(0, d.ref)[1];
  const x1 = m(t.joint + t.frame.width + 60, 0)[0];
  const ty = f1(y + (ref === 'interior' ? -9 : 9));
  let out = hotLine('place off', [m(-beside, 0)[0], y], [x1, y], 'hx');
  out +=
    `<text class="opt lbh" data-d="place off" x="${f1(x1 + 5)}" y="${ty}" text-anchor="start" ` +
    `dominant-baseline="central">${REF_NAME[ref]}</text>`;
  if (!offset) return out;
  const to = ref === 'center' ? (d.front + d.back) / 2 : ref === 'interior' ? d.back : d.front;
  const x = m(-beside * 0.5, 0)[0];
  return out + dim([x, y], [x, m(0, to)[1]], mm(Math.abs(offset)), { k: 'off', opt: true, side: -9 });
}

/** Ostění: rozšíření na stranu a hloubka od líce (u pravé strany otvoru, když tam ostění je). */
function revealDims({ t, d, left, right }: PlanFrame): string {
  if (t.frameless) return '';
  const one = (key: 'ex' | 'in', face: number, dir: 1 | -1, zone: number) => {
    const at = (s: 'left' | 'right'): Reveal => revealsAt(t, s)[key === 'ex' ? 'exterior' : 'interior'];
    const side = at('right').kind !== 'straight' ? 'right' : 'left';
    const r = at(side);
    if (r.kind === 'straight') return '';
    const [m, x0, out] = side === 'right' ? [right, t.width, 1] : [left, 0, -1];
    const [a, b] = [m(x0, 0)[0], m(x0 + out * r.width, 0)[0]];
    const y = m(0, face)[1] - dir * 6;
    const depth = revealDepth(r, zone);
    const x = b + out * 12;
    const ends: [P2, P2] =
      out > 0
        ? [
            [a, y],
            [b, y],
          ]
        : [
            [b, y],
            [a, y],
          ];
    return (
      dim(...ends, mm(r.width), { k: `rev${key} rev${key}w`, opt: true, side: -dir * 8 }) +
      dim([x, m(0, face)[1]], [x, m(0, face + dir * depth)[1]], mm(depth), {
        k: `rev${key} rev${key}d`,
        opt: true,
        side: out * dir * 9,
      })
    );
  };
  return one('ex', 0, 1, d.front) + one('in', d.total, -1, d.total - d.back);
}

/** Parapety: přesah přes líc a do stran. */
function sillDims({ t, d, s, right: m }: PlanFrame): string {
  const x = m(t.width - t.joint - t.frame.width - 40, 0)[0];
  const one = (side: 'inner' | 'outer', k: string, face: number, dir: 1 | -1) => {
    const sill = t.sills[side];
    if (!sill.on) return '';
    const e = sillSide(t, side);
    const [y0, y1] = [m(0, face)[1], m(0, face + dir * sill.overhang)[1]];
    const y = face + dir * (sill.overhang + 13 / s);
    const at: P2 = [m(t.width + e, 0)[0] + 16, y1 + dir * 13];
    const [a, b] = dir > 0 ? [y0, y1] : [y1, y0];
    return (
      dim([x, a], [x, b], mm(sill.overhang), { k: `${k}over`, opt: true, side: -9 }) +
      dim(m(t.width, y), m(t.width + e, y), mm(e), { k: `${k}side`, opt: true, at })
    );
  };
  return one('inner', 'sin', d.total, 1) + (d.exterior ? one('outer', 'sout', 0, -1) : '');
}

function leafDim({ t, d, left: m }: PlanFrame): string {
  const q = picParts(t).panels.find(isSolid);
  if (!q) return '';
  const left = q.panel.hinge === 'left';
  const [hinge, dir] = [left ? q.rect.x0 : q.rect.x1, left ? 1 : -1];
  const y = m(0, d.back + leafLength(t) * 0.6)[1];
  const [a, b] = [m(hinge, 0)[0], m(hinge + dir * t.door.leaf, 0)[0]];
  const at: P2 = [m(hinge + dir * (t.door.leaf + 70), 0)[0], y];
  return dim([a, y], [b, y], mm(t.door.leaf), { k: 'leaf', opt: true, at });
}

export function planDims(f: PlanFrame): string {
  const { t, d, left, right } = f;
  const y = left(0, -f.above)[1] - 12;
  const [x0, x1] = [left(0, 0)[0], right(t.width, 0)[0]];
  const width = dim([x0, y], [x1, y], mm(t.width), {
    k: 'w',
    side: -8,
    ext: [
      [left(0, d.c0), [x0, y]],
      [right(t.width, d.c0), [x1, y]],
    ],
  });
  return width + frameDims(f) + placeDims(f) + revealDims(f) + sillDims(f) + leafDim(f);
}
