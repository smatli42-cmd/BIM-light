// Kaslík jde za trámem sám (počítá se z něj). Když trámy zmizí, zůstane na svém místě s vlastní osou, ať obložení
// nezmizí potichu s konstrukcí.
import type { Model } from '../model/types.ts';
import { withCeilingLayer } from '../style/presets/ceiling-layer.ts';
import { atBox } from './hull.ts';
import { carriedWidths } from './part-widths.ts';
import { solveBox, solvedBox, type BoxSolved } from './solve.ts';
import type { BeamBox } from './types.ts';

const round = (v: number) => Math.round(v * 100) / 100;

/** Kaslík s vlastní osou na místě, kde teď je; dno, které by z hloubky pod podhledem nevyšlo, si zapíše. */
export function detachedBox(m: Model, b: BoxSolved): BeamBox {
  const own = onAxis(b);
  const again = solveBox(m, own);
  if (again && Math.abs(again.bottom - b.bottom) < 0.5) return own;
  return { ...own, bottom: round(b.bottom - (m.storeys[own.storeyId]?.elevation ?? 0)) };
}

function onAxis(b: BoxSolved): BeamBox {
  const { ends: _ends, width: _width, partWidths: _parts, ...rest } = b.box;
  const [first, last] = [b.spans[0], b.spans.at(-1)];
  // Osa má jednu šířku: kaslík s různou šířkou si nechá celý rozsah.
  const wide = b.widths.length > 1 ? b.spans : b.spans.slice(0, 1);
  const [x0, x1] = [Math.min(...wide.map((p) => p.left.x)), Math.max(...wide.map((p) => p.right.x))];
  const x = first ? (x0 + x1) / 2 : 0;
  const at = (s: number) => {
    const p = atBox(b.hull.frame, s, x);
    return { x: round(p.x), y: round(p.y) };
  };
  const top = b.spans.flatMap((p) => [p.left, p.right].flatMap((e) => (e.face && e.surface ? [e.top] : [])));
  const depth = round((top.length ? Math.max(...top) : b.bottom + b.thickness) - b.bottom);
  return {
    ...rest,
    host: {
      ...{ kind: 'axis', width: round(first ? x1 - x0 : b.width), depth },
      ...{ start: at(first?.s0 ?? b.hull.s0), end: at(last?.s1 ?? b.hull.s1) },
    },
  };
}

export function followBeamBoxes(before: Model, after: Model, notes?: string[]): Model {
  return withBoxLayer(followHosts(before, after, notes));
}

/** Kaslík patří do vrstvy Podhledy: přijde s ním, i když projekt žádný podhled nemá (starší soubor při první úpravě). */
function withBoxLayer(m: Model): Model {
  if (!Object.keys(m.beamBoxes).length) return m;
  const display = withCeilingLayer(m.display);
  return display === m.display ? m : { ...m, display };
}

function followHosts(before: Model, after: Model, notes?: string[]): Model {
  if (after.beamBoxes === before.beamBoxes && after.elements === before.elements) return after;
  const next = Object.values(after.beamBoxes).flatMap((b): BeamBox[] => {
    if (b.host.kind !== 'beams') return [];
    const beamIds = b.host.beamIds.filter((id) => after.elements[id]?.category === 'beam');
    if (beamIds.length === b.host.beamIds.length) return [];
    const was = solvedBox(before, b.id);
    if (beamIds.length) return [carriedWidths(was, after, { ...b, host: { kind: 'beams', beamIds } })];
    if (!was) return [];
    notes?.push('Trám pod kaslíkem zmizel: kaslík zůstal na svém místě s vlastní osou.');
    return [detachedBox(before, was)];
  });
  if (!next.length) return after;
  return { ...after, beamBoxes: { ...after.beamBoxes, ...Object.fromEntries(next.map((b) => [b.id, b])) } };
}
