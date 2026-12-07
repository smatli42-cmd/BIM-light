// Tělesa schodiště ze skladby (K2): díly na rovných ramenech (body.ts, stringer.ts, cladding.ts) a na podestách.
// Rameno se zabíhavými stupni zatím kreslí dosavadní generátor z polí typu, která skladba udržuje
// (syncLegacy v sync.ts) – díly po zabíhavých stupních přijdou s oblouky (K4).
import type { StairGeometry } from '../geometry.ts';
import type { StairLanding } from '../layout.ts';
import { slabParts } from '../prism.ts';
import { winderAssembled, winderMonolith } from '../solids-winders.ts';
import type { StairSolid } from '../solids.ts';
import { bodyRun } from './body.ts';
import { riserRun, treadLanding, treadRun } from './cladding.ts';
import { runCtx, stringerLats } from './frame.ts';
import { stringerLanding, stringerRun } from './stringer.ts';
import { onFlight, partsOfKind, type StairAssembly, type StairPart } from './types.ts';

const matOf = (g: StairGeometry, p: StairPart) => p.materialId ?? g.type.materialId;

/** Pořadí prvního pásu každé schodnice ve skladbě (klíče těles a IFC STRINGER). */
function stringerFirst(parts: readonly StairPart[], width: number): Map<string, number> {
  const out = new Map<string, number>();
  let i = 1;
  for (const p of partsOfKind(parts, 'stringer')) {
    out.set(p.id, i);
    i += stringerLats(p, width).length;
  }
  return out;
}

function winderRun(
  g: StairGeometry,
  run: StairGeometry['layout']['runs'][number],
  parts: readonly StairPart[],
) {
  const on = parts.filter((p) => onFlight(p, run.index));
  const tread = partsOfKind(on, 'tread')[0];
  if (on.some((p) => p.kind === 'body')) return winderMonolith(g, run);
  const consts = {
    tread: tread?.thickness || 40,
    riser: partsOfKind(on, 'riser')[0]?.thickness || 20,
    above: 60,
    frame: 150,
  };
  return winderAssembled(g, run, run.width, consts);
}

function landingSolids(
  g: StairGeometry,
  l: StairLanding,
  i: number,
  parts: readonly StairPart[],
): StairSolid[] {
  const on = parts.filter((p) => p.landings);
  const tread = partsOfKind(on, 'tread')[0];
  const tl = tread?.thickness ?? 0;
  const out: StairSolid[] = tread ? treadLanding(l, i, tread, matOf(g, tread)) : [];
  for (const b of partsOfKind(on, 'body'))
    out.push(
      ...slabParts(`landing:${i + 1}`, l.outline, l.z - tl - b.thickness, l.z - tl).map((x) => ({
        ...x,
        materialId: matOf(g, b),
        partId: b.id,
      })),
    );
  for (const s of partsOfKind(on, 'stringer')) out.push(...stringerLanding(l, i, s, tl, matOf(g, s)));
  return out;
}

/** Všechna tělesa dílů skladby (bez podpor – ty přidá solids-all.ts). */
export function assemblySolids(g: StairGeometry, asm: StairAssembly): StairSolid[] {
  const parts = asm.parts;
  const out: StairSolid[] = [];
  for (const run of g.layout.runs) {
    if (run.winders) {
      out.push(...winderRun(g, run, parts));
      continue;
    }
    const c = runCtx(g, run, parts);
    const first = stringerFirst(parts, run.width);
    const tl = partsOfKind(parts, 'tread').find((t) => t.landings)?.thickness ?? 0;
    for (const p of parts.filter((x) => onFlight(x, run.index))) {
      const m = matOf(g, p);
      if (p.kind === 'body') out.push(...bodyRun(c, p, m));
      else if (p.kind === 'stringer') out.push(...stringerRun(c, p, m, first.get(p.id) ?? 1));
      else if (p.kind === 'tread') out.push(...treadRun(c, p, m));
      else out.push(...riserRun(c, p, m, tl));
    }
  }
  g.layout.landings.forEach((l, i) => out.push(...landingSolids(g, l, i, parts)));
  return out;
}
