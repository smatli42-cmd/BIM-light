// Hrany a tvar dílců skříně (atyp A3b): pro AI k příkazům cabinet.setEdgeProfile, cabinet.setBoardOutline
// a cabinet.addProfilePart – hrany obrysu (index, název, délka, oblouk, profil), obrys a profilové dílce.
import { boardOutlineEdges } from '../cabinet/board-edges.ts';
import { boardCorners } from '../cabinet/board-corners.ts';
import { boardOutline } from '../cabinet/board-outline.ts';
import { partSegments } from '../cabinet/profile-part-solids.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

function boardRow(m: Model, b: Board) {
  return {
    id: b.id,
    name: b.name,
    orientation: b.orientation,
    size: { length: b.length, width: b.width, thickness: b.thickness },
    shaped: !!b.outline,
    ...(b.outline && { outline: boardOutline(b) }),
    ...(b.outlineBlockId && { outlineBlockId: b.outlineBlockId }),
    corners: boardCorners(b).map(({ index, name, radius, max }) => ({ index, name, radius, max })),
    edges: boardOutlineEdges(b).map((e) => {
      const id = b.edgeProfiles?.[String(e.index)];
      return {
        index: e.index,
        name: e.name,
        length: r1(e.length),
        arc: !!e.bulge,
        ...(id && { profileId: id, profile: m.profiles[id]?.name ?? '' }),
      };
    }),
  };
}

function partRows(m: Model, c: Cabinet) {
  return (c.profileParts ?? []).map((p) => {
    const prof = m.profiles[p.profileId];
    const segs = prof ? partSegments(p, prof) : [];
    return {
      ...p,
      profile: prof?.name ?? '',
      segments: segs.map((s) => ({ length: s.length, cuts: s.cuts, curved: s.curved })),
    };
  });
}

export const cabinetBoardEdges = defineQuery<{ cabinetId: string; boardId?: string }, unknown>({
  name: 'cabinet.boardEdges',
  label: 'Hrany a obrys dílců',
  description:
    'Dílce skříně s hranami obrysu (index pro cabinet.setEdgeProfile, name přední / zadní / levá / pravá / ' +
    'horní / dolní / šikmá / oblouk, length, arc, profil hrany), rohy (corners: index pro cabinet.roundCorners, radius, max = největší poloměr), obrysem (outline, je-li tvarovaný) a blokem ' +
    'kresby obrysu (outlineBlockId); profileParts = profilové dílce (path, arcs, plane, pathBlockId) s kusy (rozvinutá délka na dlouhé ' +
    'straně, pokosy °, curved = po oblouku).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, boardId: { type: 'string' } }, ['cabinetId']),
  run(m: Model, p) {
    const c = m.cabinets?.[p.cabinetId];
    if (!c) return null;
    const boards = c.boards.filter((b) => !p.boardId || b.id === p.boardId).map((b) => boardRow(m, b));
    return { id: c.id, boards, profileParts: partRows(m, c) };
  },
});
