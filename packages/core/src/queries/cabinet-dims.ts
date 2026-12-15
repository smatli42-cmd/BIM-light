// Dotaz na vlastní kóty skříně (navrh-atyp-nabytek-2 3.4, A1a): úseky s délkou, odkazy konců na hrany dílců
// a zámkem – z toho AI ví, kterou kótu přepsat (cabinet.setDimValue) a který dílec se posune.
import { dimSegments } from '../cabinet/dim-anchors.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';

export const cabinetDimsQuery = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.dims',
  label: 'Kóty skříně',
  description:
    'Vlastní kóty skříně cabinetId: id, view (front / section / plan), offset a segments (úseky zleva / ' +
    'zdola: index, value = délka mm, locked = zámek, from / to = odkaz konce {board, edge, cutout?} (cutout = hrana otvoru) nebo null = volný ' +
    'bod). Kóta k smazanému dílci tu není. Přepsání úseku: cabinet.setDimValue {dimId, segment, value, move}.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run: (m, p) => {
    const c = m.cabinets?.[p.cabinetId] ?? fail('not-found', `Skříň ${p.cabinetId} neexistuje`);
    return {
      dims: (c.dims ?? []).flatMap((d) => {
        const segs = dimSegments(c, d);
        if (!segs) return [];
        const end = (i: number) => d.anchors?.[i] ?? null;
        const segments = segs.map((s) => ({
          index: s.index,
          value: s.value,
          locked: s.locked,
          from: end(s.from),
          to: end(s.to),
        }));
        return [{ id: d.id, view: d.view, offset: d.offset, segments }];
      }),
    };
  },
});
