// Body průřezu hrany podhledu (P4): oblouk, délka čáry a deska za viditelnou lomenou čarou.
export interface XZ {
  readonly x: number;
  readonly z: number;
}
export type EdgePartRole = 'board' | 'led' | 'metal' | 'moulding';
export type EdgePart = { readonly role: EdgePartRole } & (
  | { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }
  /** Obecný průřez proti směru hodin. */
  | { readonly points: readonly XZ[] }
);

export const arc = (cx: number, cz: number, r: number, from: number, to: number, n = 15): XZ[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return { x: cx + r * Math.cos(a), z: cz + r * Math.sin(a) };
  });

export const length = (p: readonly XZ[]): number =>
  p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - (p[i] as XZ).x, q.z - (p[i] as XZ).z), 0);

/** Deska tloušťky `t` za viditelnou lomenou čarou; konce navazují na vodorovné desky obou stran. */
export function thick(path: readonly XZ[], t: number, low: number): XZ[] {
  const p = path.filter((q, i) => i === 0 || length([path[i - 1] as XZ, q]) > 1e-6);
  const dirs = [
    { x: 1, z: 0 },
    ...p.slice(1).map((q, i) => {
      const [dx, dz] = [q.x - (p[i] as XZ).x, q.z - (p[i] as XZ).z];
      const l = Math.hypot(dx, dz);
      return { x: dx / l, z: dz / l };
    }),
    { x: 1, z: 0 },
  ];
  const back = p.map((q, i) => {
    const [d, e] = [dirs[i], dirs[i + 1]] as [XZ, XZ];
    const k = t / Math.max(0.2, 1 + d.x * e.x + d.z * e.z);
    return { x: q.x - (d.z + e.z) * k, z: q.z + (d.x + e.x) * k };
  });
  const last = p[p.length - 1] as XZ;
  const upright = Math.abs((p[1] as XZ).x) < 1e-6;
  // Svislý začátek čela za nižší deskou není vidět, začíná se až nad ní.
  const start = upright ? { x: 0, z: Math.min(low, (p[1] as XZ).z) } : (p[0] as XZ);
  return [
    start,
    ...p.slice(1),
    ...(last.z - (p[p.length - 2] as XZ).z > 1e-6 ? [{ x: last.x, z: last.z + t }] : []),
    ...back.reverse(),
    ...(start.z < low - 1e-6 ? [{ x: 0, z: low }] : []),
  ].filter((q, i, l) => length([q, l[(i + 1) % l.length] as XZ]) > 1e-6);
}
