// Dotaz na skříně (návrh nábytku N1): poloha, rozměry, nastavení rolí a dílce – stejná data jako info box.
// AI vidí totéž co UI (základ 15).
import { allCabinets } from '../cabinet/draw-view.ts';
import { cabinetBox } from '../cabinet/frame.ts';
import { boardMaterialId } from '../cabinet/materials.ts';
import { ROLE_NAMES } from '../cabinet/roles.ts';
import { editorCutOf } from '../cabinet/editor-cut.ts';
import { slopeFromRoof, slopeOf } from '../cabinet/slope.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const matName = (m: Model, id: string | null) => (id ? (m.materials[id]?.name ?? null) : null);

export const cabinetList = defineQuery<{ cabinetId?: string; storeyId?: string }, unknown>({
  name: 'cabinet.list',
  label: 'Skříně',
  description:
    'Skříně na míru: id, podlaží, označení atypu mark, název, position (levý přední dolní roh), angle (°), ' +
    'elevation, size (šířka, výška, hloubka obálky dílců, mm), corpus (poslední parametry pomůcky), roles ' +
    '(role → materiál, dekor, hrana, tloušťka) a boards (dílce: id, role, název, natočení, roh x / y / z ' +
    'v lokální soustavě, length / width / thickness, materiál, závěs dvířek), slope (šikmina: offset od ' +
    'střechy, cover = zaklopení, manual = ruční šikmina se zámkem low / angle / height nebo null, roof = ' +
    'šikmina ze střechy v téže podobě nebo null, když skříň pod střechou není) a editorCut (poloha řezu ' +
    'v editoru skříně od levého boku, mm) a dims (vlastní kóty pohledů: id, view, a, b, offset).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, storeyId: S.id }, []),
  run: (m: Model, p) =>
    allCabinets(m)
      .filter((c) => (!p.cabinetId || c.id === p.cabinetId) && (!p.storeyId || c.storeyId === p.storeyId))
      .map((c) => {
        const box = cabinetBox(c);
        return {
          id: c.id,
          storeyId: c.storeyId,
          mark: c.mark,
          name: c.name,
          status: c.status,
          position: { x: r1(c.position.x), y: r1(c.position.y) },
          angle: r1(c.angle),
          elevation: c.elevation,
          size: { width: r1(box.dx), height: r1(box.dz), depth: r1(box.dy) },
          corpus: c.corpus ?? null,
          slope: { ...slopeOf(c), roof: slopeFromRoof(m, c) },
          editorCut: editorCutOf(c),
          dims: c.dims ?? [],
          roles: Object.fromEntries(
            Object.entries(c.roles).map(([role, r]) => [
              role,
              {
                ...r,
                roleName: ROLE_NAMES[role as keyof typeof ROLE_NAMES],
                material: matName(m, r.materialId),
              },
            ]),
          ),
          boards: c.boards.map((b) => ({
            ...b,
            roleName: ROLE_NAMES[b.role],
            material: matName(m, boardMaterialId(c, b)),
          })),
        };
      }),
});
