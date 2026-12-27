// Dotaz na sestavy nábytku (A5): členové v pořadí označení, společné díly a obálka – AI vidí totéž co info
// box a výpis (základ 15). Výběr sestavy pro selection.move / transform / copy = memberIds + sharedPartIds.
import { S } from '../commands/schema.ts';
import { orderedMembers } from '../furniture-assembly/member-order.ts';
import { allAssemblies } from '../furniture-assembly/members.ts';
import { sharedParts } from '../furniture-assembly/shared-follow.ts';
import { sharedPattern } from '../furniture-assembly/shared-upholstery.ts';
import { rangeMembers, rowsOf } from '../furniture-assembly/shared-range.ts';
import { axisOf } from '../furniture-assembly/shared-ends.ts';
import { itemsOfAssembly } from '../item/furniture-part.ts';
import { worktopsOfAssembly } from '../furniture-assembly/assembly-worktops.ts';
import { assemblyDims } from '../furniture-assembly/user-dims.ts';
import { joinCandidates } from '../furniture-assembly/join-candidates.ts';
import { assemblyWall } from '../furniture-assembly/wall-behind.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { cabinetBox, cabinetFrame, boxOutline } from '../cabinet/frame.ts';
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r = (v: number) => Math.round(v);

const outline = (m: Model, c: Cabinet) =>
  boxOutline(cabinetFrame(m, c), cabinetBox(c)).map((q) => ({ x: r(q.x), y: r(q.y) }));

function sharedFacts(m: Model, c: Cabinet) {
  const s = c.shared;
  const a = s && m.furnitureAssemblies[s.assemblyId];
  const k = cabinetBox(c);
  const soft = sharedPattern(c);
  return {
    id: c.id,
    mark: c.mark,
    name: c.name,
    ...s,
    memberIds: a && s ? rangeMembers(m, a, s).map((x) => x.id) : [],
    ...(soft && {
      upholstery: { fittingId: soft.id, typeId: soft.typeId, cols: soft.cols ?? 1, rows: soft.rows ?? 1 },
    }),
    size: `${r(k.dx)} × ${r(k.dy)} × ${r(k.dz)}`,
    outline: outline(m, c),
    axis: axisOf(m, c),
  };
}

/** Řady sestavy (navrh-nozky etapa 2): kusy zleva doprava, natočení proti první řadě, rohy a záda. */
const rowFacts = (m: Model, a: FurnitureAssembly) =>
  (rowsOf(m, a, 'lower')?.rows ?? []).map((x) => ({
    memberIds: x.cabs.map((c) => c.id),
    turn: x.turn * 90,
    corners: Object.keys(x.corner),
    backToBack: x.backed,
  }));

function joinIds(m: Model, a: FurnitureAssembly) {
  const j = joinCandidates(m, a);
  return { joinCabinetIds: j.cabinets.map((c) => c.id), joinAssemblyIds: j.assemblies.map((o) => o.id) };
}

export const assemblyList = defineQuery<{ storeyId?: string; assemblyId?: string }, unknown>({
  name: 'assembly.list',
  label: 'Sestavy nábytku',
  description:
    'Sestavy nábytku: id, mark (A10), name, storeyId, library (odkaz na Moje atypy {itemId, version, name} nebo null); members = členové v pořadí označení (id, mark A10.1, ' +
    'name, outline v půdorysu); sharedParts = společné díly (atypy – id, mark A10.S1, name, kind, face, row, ' +
    'from, to, startOffset, endOffset, params, memberIds = kusy pod dílem, size š × h × v, outline; dílce ' +
    'cabinet.get). Celou sestavu posuneš / otočíš selection.move / transform s cabinetIds = memberIds + id ' +
    'společných dílů (díly se ale vždy přepočtou z kusů). axis = poloha po ose sestavy {x0, x1} v mm (osa ' +
    'po čele prvního člena) – konec dílu posuneš assembly.updateSharedPart startOffset / endOffset (+ = delší). ' +
    'dims = vlastní kóty editoru (id, view, points, value; assembly.addDim / setDimValue / deleteDims). ' +
    'rows = řady spodních kusů poznané z polohy (rovná 1, linka do L 2, do U 3, ostrůvek 2 zády k sobě): ' +
    'memberIds zleva doprava, turn natočení ve °, corners = konce ve vnitřním rohu, backToBack. ' +
    'worktopIds = pracovní desky, jejichž všechny skříňky jsou v sestavě (nová: worktop.create {cabinetIds}). ' +
    'itemIds = čalouněné panely, sedáky a kování, které k sestavě patří (item.list; nový: item.place s mount na dílec, ' +
    'mezi dva členy nebo na stěnu za kusem) – posouvají se, kopírují a mažou s ní. ' +
    'wallBehind = stěna místnosti za celou sestavou (roomId, wallId, side – výkres obkladu roomElevation.create), null = ' +
    'není jen jedna. ' +
    'joinCabinetIds = volné skříně, které jde přidat (assembly.addMember), joinAssemblyIds = sestavy, které ' +
    'jde sloučit s touto (assembly.create {memberIds: [id, druhá]}) – stejné podlaží a skupina, od nejbližší.',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, assemblyId: S.id }, []),
  run: (m: Model, p) =>
    allAssemblies(m)
      .filter((a) => (!p.storeyId || a.storeyId === p.storeyId) && (!p.assemblyId || a.id === p.assemblyId))
      .map((a) => ({
        id: a.id,
        mark: a.mark,
        name: a.name,
        storeyId: a.storeyId,
        library: a.library ?? null,
        memberIds: a.memberIds,
        members: orderedMembers(m, a).map((c) => ({
          id: c.id,
          mark: c.mark,
          name: c.name,
          outline: outline(m, c),
          axis: axisOf(m, c),
        })),
        rows: rowFacts(m, a),
        sharedParts: sharedParts(m, a.id).map((c) => sharedFacts(m, c)),
        dims: assemblyDims(m, a),
        worktopIds: worktopsOfAssembly(m, a).map((w) => w.id),
        itemIds: itemsOfAssembly(m, a).map((it) => it.id),
        wallBehind: assemblyWall(m, a),
        ...joinIds(m, a),
      })),
});
