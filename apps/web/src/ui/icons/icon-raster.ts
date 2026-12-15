// Hrubý rastr ikony (8 × 8 polí mřížky 24) pro test, že se ikony lišt nepletou (připomínka uživatele
// 2026-12-15: Měřit vypadal jako Kóta). Oblouky a křivky se berou jako úsečka ke koncovému bodu.
type P = { x: number; y: number };

const CELL = 3;
const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, a: 7, q: 4, c: 6, s: 4, t: 2, z: 0 };

function segmentsOf(d: string): [P, P][] {
  if (d.startsWith('c:')) {
    const [cx = 0, cy = 0, r = 0] = d.slice(2).split(',').map(Number);
    const pts = Array.from({ length: 17 }, (_, i) => {
      const t = (i / 16) * 2 * Math.PI;
      return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
    });
    return pts.slice(1).map((p, i) => [pts[i] as P, p]);
  }
  if (d.startsWith('r:')) {
    const [x = 0, y = 0, w = 0, h = 0] = d.slice(2).split(',').map(Number);
    const c = [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
      { x, y },
    ];
    return c.slice(1).map((p, i) => [c[i] as P, p]);
  }
  const out: [P, P][] = [];
  let cur: P = { x: 0, y: 0 };
  let start = cur;
  for (const m of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const cmd = m[1] ?? 'M';
    const nums = (m[2] ?? '').match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.map(Number) ?? [];
    const k = cmd.toLowerCase();
    const n = ARGS[k] ?? 2;
    if (k === 'z') {
      out.push([cur, start]);
      cur = start;
      continue;
    }
    for (let i = 0; i + n <= nums.length; i += n) {
      const a = nums.slice(i, i + n);
      const rel = cmd === k;
      let next: P;
      if (k === 'h') next = { x: (rel ? cur.x : 0) + (a[0] ?? 0), y: cur.y };
      else if (k === 'v') next = { x: cur.x, y: (rel ? cur.y : 0) + (a[0] ?? 0) };
      else {
        const x = a[n - 2] ?? 0;
        const y = a[n - 1] ?? 0;
        next = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
      }
      if (k === 'm' && i === 0) start = next;
      else out.push([cur, next]);
      cur = next;
    }
  }
  return out;
}

/** Pole rastru, kterými ikona prochází. */
export function iconCells(shapes: readonly string[]): Set<string> {
  const cells = new Set<string>();
  for (const [a, b] of shapes.flatMap(segmentsOf)) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5));
    for (let i = 0; i <= steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps;
      cells.add(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`);
    }
  }
  return cells;
}

/** Podobnost dvou ikon 0–1 (průnik / sjednocení polí rastru). */
export function iconSimilarity(a: readonly string[], b: readonly string[]): number {
  const ca = iconCells(a);
  const cb = iconCells(b);
  const both = [...ca].filter((c) => cb.has(c)).length;
  return both / (ca.size + cb.size - both);
}
