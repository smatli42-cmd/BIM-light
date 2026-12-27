// Profil hrany dílce (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 3, STAV-nabytek-atyp A3b Rozhodl Code 4–5):
// profil z knihovny projektu na hraně obrysu dílce (R3 na přední hraně police). Jeden krok Zpět.
import { boardOutlineEdges } from '../../cabinet/board-edges.ts';
import { edgeDepth, edgeSection, edgeStrips } from '../../cabinet/edge-profile.ts';
import { withCorners } from '../../cabinet/edge-corners.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { boardIn, withBoard } from './outline.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';
import { pickProfile, TEMPLATE_PARAM } from './profile-pick.ts';

export const cabinetSetEdgeProfile = defineCommand<{
  cabinetId: string;
  boardId: string;
  edge: number;
  profileId?: string | null;
  template?: string;
}>({
  name: 'cabinet.setEdgeProfile',
  label: 'Profil hrany',
  description:
    'Profil hrany dílce (A3b): edge = index hrany obrysu, i oblouku (cabinet.boardEdges: u police 0 = přední), ' +
    'profileId = profil z profile.list (šablona hrana-r3 = R3 zaoblení; profil hrany = pás hrany: x0 napojení ' +
    'na desku, x1 líc hrany, y přes tloušťku – jiná tloušťka ho protáhne), nebo template, null = rovná hrana. Řez ukáže ' +
    'tvar hrany, výpis „hrana: R3 (přední) 1200 mm“. Oblý roh mezi dvěma rovnými hranami se stejným profilem ho dostane sám.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string' },
      edge: { type: 'integer', minimum: 0, description: 'index hrany (cabinet.boardEdges)' },
      profileId: { oneOf: [S.id, { type: 'null' }], description: 'profil, null = bez profilu' },
      template: TEMPLATE_PARAM,
    },
    ['cabinetId', 'boardId', 'edge'],
  ),
  examples: [{ cabinetId: 'cab1', boardId: 'd5', edge: 0, profileId: 'p-r3' }],
  run(model0, p, ctx) {
    const off = p.profileId === null;
    const { model, id } = off ? { model: model0, id: '' } : pickProfile(model0, p, ctx);
    const c = cabinetOf(model, p.cabinetId);
    const b = boardIn(c, p.boardId);
    const e =
      boardOutlineEdges(b)[p.edge] ??
      fail('invalid', `Dílec ${b.name} nemá hranu ${p.edge} (cabinet.boardEdges)`);
    const key = String(p.edge);
    const own: Record<string, string> = Object.fromEntries(
      Object.entries(b.edgeProfiles ?? {}).filter(([k]) => k !== key),
    );
    if (!off) {
      const prof = model.profiles[id] ?? fail('not-found', `Profil ${id} v projektu není`);
      if (!edgeSection(prof, b.thickness))
        fail('invalid', `Profil ${prof.name} se na tloušťku ${b.thickness} mm nevejde (deska je tenká)`);
      if (edgeDepth(prof) * 2 > Math.min(b.length, b.width))
        fail('invalid', `Profil ${prof.name} je hlubší než polovina dílce`);
      own[key] = prof.id;
    }
    // Oblé rohy vedle rovné hrany jdou s ní.
    const map = withCorners(boardOutlineEdges(b), own, (_, beside) => beside.some((x) => x.index === p.edge));
    const { edgeProfiles: _e, ...rest } = b;
    const next = { ...rest, ...(Object.keys(map).length && { edgeProfiles: map }) };
    if (!off && !edgeStrips(model, next).some((x) => x.edge === p.edge))
      fail('invalid', e.bulge ? 'Oblouk má na profil malý poloměr' : `Hrana ${e.name} je na profil krátká`);
    return { model: putCabinet(model, withBoard(c, next)) };
  },
});
