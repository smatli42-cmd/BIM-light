// Zaoblení rohů desky číslem (průchod nábytkem 3): vybrané rohy nebo všechny najednou, výsledek je obrys dílce jako
// z Editoru 2D (stejné zamčení, výpis i profil hrany kolem rohu).
import { boardCorners, withRoundedCorners } from '../../cabinet/board-corners.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { boardIn, boardWithOutline, redrawOutlineBlock, withOutline } from './outline.ts';
import { cabinetOf, GROUP } from './shared.ts';

export const cabinetRoundCorners = defineCommand<{
  cabinetId: string;
  boardId: string;
  radius: number;
  corners?: number[];
}>({
  name: 'cabinet.roundCorners',
  label: 'Zaoblit rohy desky',
  description:
    'Zaoblí rohy desky poloměrem radius (mm, 0 = ostrý roh): corners = pořadí rohů z cabinet.boardEdges (corners.index), ' +
    'bez corners všechny. Ostatní rohy drží svůj poloměr. Poloměr se musí vejít mezi sousední rohy (corners.max). ' +
    'Profil hrany obejde roh, když ho mají obě sousední hrany.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string' },
      radius: { type: 'number', minimum: 0, description: 'poloměr, mm' },
      corners: {
        type: 'array',
        items: { type: 'integer', minimum: 0 },
        description: 'rohy, bez nich všechny',
      },
    },
    ['cabinetId', 'boardId', 'radius'],
  ),
  examples: [{ cabinetId: 'cab1', boardId: 'd1', radius: 60, corners: [0, 1] }],
  run(model, p, ctx) {
    const c = cabinetOf(model, p.cabinetId);
    const was = boardIn(c, p.boardId);
    const all = boardCorners(was).map((x) => x.index);
    const picked = p.corners ?? all;
    const alien = picked.find((i) => !all.includes(i));
    if (alien !== undefined) fail('not-found', `Roh ${alien} deska ${was.name} nemá`);
    if (!all.length) fail('invalid', `Deska ${was.name} nemá roh mezi rovnými hranami`);
    const contour = withRoundedCorners(was, picked, p.radius);
    if (typeof contour === 'string') fail('invalid', `Poloměr ${p.radius} se do rohu nevejde: ${contour}`);
    const b = boardWithOutline(was, contour);
    const r = withOutline(model, c, b);
    return { ...r, model: redrawOutlineBlock(r.model, b, ctx) };
  },
});
