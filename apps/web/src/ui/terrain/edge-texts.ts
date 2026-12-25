// Popisy terénních hran (maketa DX3): stejné v průvodci i v info boxu terénu.
import type { BreaklineKind, EdgeVertex, ResolvedEdge } from '@bim-light/core';
import { cz } from './parts.tsx';
import { bodu, count } from './survey-answers.ts';

export const KIND_NAMES: Readonly<Record<BreaklineKind, string>> = {
  slope: 'hrana svahu',
  wall: 'zídka',
  kerb: 'obrubník',
  none: 'jen podklad',
};

/** Hrana, o které se má ještě rozhodnout. */
export const isOpen = (r: ResolvedEdge) => r.state === 'open' || r.state === 'low';
export const openCount = (list: readonly ResolvedEdge[]) => list.filter(isOpen).length;

export const edgeDetail = (r: ResolvedEdge) =>
  `${count(r.line.vertices.length, 'vrchol', 'vrcholy', 'vrcholů')}, ${bodu(r.points)}`;

/** 2. pád jmen, která program zná z makety; jiné jméno v uvozovkách. */
const OF: Readonly<Record<string, string>> = {
  'Pata svahu': 'paty svahu',
  'Horní hrana svahu': 'horní hrany svahu',
};
export const endTitle = (r: ResolvedEdge, side: 'start' | 'end') =>
  `${side === 'end' ? 'Konec' : 'Začátek'} ${OF[r.line.name] ?? `hrany „${r.line.name}“`}`;

/** Popis výšky vrcholu; u zídky hlava a pata. */
export const vertexText = (v: EdgeVertex) =>
  v.z === null ? 'bez výšky' : `${cz(v.z, 2)}${v.low === null ? '' : ` / ${cz(v.low, 2)}`}`;

/** Proč je hrana v pořádku, nebo proč v terénu není. */
export function edgeVerdict(r: ResolvedEdge): readonly [title: string, text: string] {
  if (r.state === 'off') return ['Jen podklad', 'Do terénu ji nedávám, trojúhelníky přes ni přejdou.'];
  if (r.state === 'few')
    return ['Zatím jen podklad', 'Na čáře leží méně než dvě výšky. Dopiš výšky bodů, nebo zvětši odchylku.'];
  const n = r.vertices.filter((v) => v.from === 'between').length;
  const guess = r.vertices.some((v) => v.from === 'around') ? ' Výška z okolí je odhad.' : '';
  if (!n) return ['V pořádku', `Všechny výšky hrany jsou známé.${guess}`];
  if (n === 1) return ['V pořádku', `Jeden vrchol nebyl zaměřený, výška je z jeho dvou sousedů.${guess}`];
  return ['V pořádku', `${count(n, 'vrchol', 'vrcholy', 'vrcholů')} bez zaměření, výšky jsou z jejich sousedů.${guess}`];
} // prettier-ignore

/** Konce, o kterých jde rozhodnout: bez výšky, nebo už rozhodnuté. */
export const endsOf = (r: ResolvedEdge): ('start' | 'end')[] =>
  r.state === 'off' || r.state === 'few'
    ? []
    : (['start', 'end'] as const).filter((side) => {
        const v = side === 'start' ? r.vertices[0] : r.vertices.at(-1);
        return v?.z === null || v?.from === 'manual' || v?.from === 'around';
      });

export type EndChoice = 'cut' | 'around' | 'write';
export function endChoice(r: ResolvedEdge, side: 'start' | 'end'): EndChoice | null {
  const v = side === 'start' ? r.vertices[0] : r.vertices.at(-1);
  return v?.from === 'manual' ? 'write' : (r.line[side] ?? null);
}

/** Výška nejbližšího známého vrcholu od konce: nabídne se k přepsání. */
export function nearHeight(r: ResolvedEdge, side: 'start' | 'end'): number | undefined {
  const list = side === 'start' ? r.vertices : [...r.vertices].reverse();
  return list.find((v) => v.z !== null)?.z ?? undefined;
}
