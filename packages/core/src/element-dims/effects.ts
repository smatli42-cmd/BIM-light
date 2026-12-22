// Co se s posunem trámu změní (stejná pravidla jako tažení myší, STAV-krov „Kóty řídí polohu trámů“): vazba na
// zeď, střechu nebo jiné trámy se posunem ruší, zakončení k prvku zůstane, navázané trámy se přizpůsobí
// a trám z generátoru se zamkne (základ 16). Věty platí před posunem (dotaz) i po něm (hláška).
import { allBeams } from '../beam/queries.ts';
import { BEAM_ROLE_NAMES, type Beam, type BeamEndCut, type BeamPlace } from '../beam/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const HELD: Readonly<Record<BeamPlace['kind'], string>> = {
  wall: 'na zeď',
  underRoof: 'na střechu (výška zůstane)',
  brace: 'na sloupek a vaznici',
  collar: 'na krokve',
  trimmer: 'na krokve (výška zůstane)',
};

const nameOf = (m: Model, id: Id) => {
  const e = m.elements[id];
  return e?.category === 'beam' ? BEAM_ROLE_NAMES[e.role] : e?.category === 'slab' ? 'Deska' : 'prvek';
};

const cutTarget = (c?: BeamEndCut) => (c?.kind === 'element' || c?.kind === 'miter' ? c.elementId : null);

function hostsOf(p?: BeamPlace): readonly Id[] {
  if (p?.kind === 'brace') return [p.postId, p.purlinId];
  return p?.kind === 'collar' || p?.kind === 'trimmer' ? p.rafterIds : [];
}

/** „pásek 2×, sloupek“ */
function counted(names: readonly string[]): string {
  const n = new Map<string, number>();
  for (const x of names) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].map(([x, k]) => x.toLowerCase() + (k > 1 ? ` ${k}×` : '')).join(', ');
}

export function beamMoveEffects(m: Model, b: Beam): string[] {
  const out: string[] = [];
  if (b.place) out.push(`Posunem se ruší vazba trámu ${HELD[b.place.kind]}`);
  const cuts = [cutTarget(b.startCut), cutTarget(b.endCut)].flatMap((id) => (id ? [nameOf(m, id)] : []));
  if (cuts.length) out.push(`Konec trámu zůstává oříznutý k: ${counted(cuts)}`);
  const bound = allBeams(m).filter(
    (x) =>
      x.id !== b.id &&
      (hostsOf(x.place).includes(b.id) || cutTarget(x.startCut) === b.id || cutTarget(x.endCut) === b.id),
  );
  if (bound.length) out.push(`Posunem se přizpůsobí: ${counted(bound.map((x) => BEAM_ROLE_NAMES[x.role]))}`);
  if (b.generator && !b.generator.locked) out.push('Trám krovu se posunem zamyká, generátor ho nepřepíše');
  return out;
}
