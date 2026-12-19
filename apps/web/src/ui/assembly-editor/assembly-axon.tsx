// Malý pohled 3D editoru sestavy podle schválené makety A5d (draw.js axon): šikmý pohled zepředu zleva
// z obálek kusů a společných dílů; vybraný kus / díl modře. Velké 3D je prohlížeč (AssemblyEditor3D).
import type { AssemblyPiece, AssemblyView } from '@bim-light/core';

const EX = 0.42;
const EZ = 0.26;

export function AxonPic(p: { v: AssemblyView; w: number; h: number; sel: string | null }) {
  const b = p.v.box;
  if (!b) return null;
  const dy = b.y1 - b.y0;
  const bw = b.x1 - b.x0 + dy * EX;
  const bh = b.z1 - b.z0 + dy * EZ;
  const k = Math.min((p.w - 16) / bw, (p.h - 20) / bh);
  const x0 = (p.w - bw * k) / 2;
  const y0 = p.h - 10;
  const pt = (x: number, y: number, z: number) =>
    `${(x0 + (x - b.x0 + (y - b.y0) * EX) * k).toFixed(1)} ${(y0 - (z - b.z0 + (y - b.y0) * EZ) * k).toFixed(1)}`;
  const quad = (a: string, c: string, d: string, e: string, cls: string, key: string) => (
    <path key={key} d={`M${a}L${c}L${d}L${e}Z`} class={cls} />
  );
  const block = (q: AssemblyPiece) => {
    const { x0: xa, x1: xb, y0: fa, y1: fb, z0: za, z1: zb } = q.box;
    const cls = q.id === p.sel ? 'd-hl' : q.shared ? 'd-bd' : 'd-out';
    return [
      quad(pt(xa, fa, zb), pt(xa, fb, zb), pt(xb, fb, zb), pt(xb, fa, zb), 'd-top', `${q.id}t`),
      quad(pt(xb, fa, za), pt(xb, fb, za), pt(xb, fb, zb), pt(xb, fa, zb), 'd-side', `${q.id}s`),
      quad(pt(xa, fa, za), pt(xb, fa, za), pt(xb, fa, zb), pt(xa, fa, zb), cls, `${q.id}f`),
    ];
  };
  const order = [...p.v.pieces].sort((a, c) => c.box.y0 - a.box.y0 || a.box.x0 - c.box.x0);
  return (
    <>
      <line x1={0} x2={p.w} y1={y0} y2={y0} class="d-flr" />
      {order.flatMap(block)}
    </>
  );
}
