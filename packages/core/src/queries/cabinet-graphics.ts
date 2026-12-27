// Grafika na dílcích a nahrané soubory (atyp A6): AI vidí totéž, co levé menu nábytku (základ 15).
import { assetFine, SYMBOL_KEYS, SYMBOLS } from '../asset/index.ts';
import { allCabinets } from '../cabinet/draw-view.ts';
import { graphicLabel } from '../cabinet/graphic-rows.ts';
import { boardFace, graphicDepth, graphicEdges, graphicProblem, graphicsOf } from '../cabinet/graphic.ts';
import { assetUsers } from '../commands/cabinet/asset.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const cabinetGraphicsQuery = defineQuery<{ cabinetId?: string }, unknown>({
  name: 'cabinet.graphics',
  label: 'Grafika na dílcích',
  description:
    'Piktogramy, texty a loga na dílcích nábytku. cabinets = skříně s grafikou (id, mark, name, graphics: id, host = id ' +
    'dílce, board = jeho název, side = plocha, label, source, technique, width, height, angle, depth, tool, color, at = ' +
    'řídicí kóty, edges = vzdálenosti od všech čtyř hran při pohledu na plochu, face = rozměr plochy, problem = proč ' +
    'grafika na desce nesedí). assets = nahrané soubory (id, name, kind shapes = z SVG / png, width, height, ok = jde ' +
    'nakreslit, usedBy = skříně a typy skříní). symbols = knihovna piktogramů (key, name).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, []),
  run: (m: Model, p) => ({
    cabinets: allCabinets(m)
      .filter((c) => (!p.cabinetId || c.id === p.cabinetId) && graphicsOf(c).length)
      .map((c) => ({
        ...{ id: c.id, mark: c.mark, name: c.name },
        graphics: graphicsOf(c).map(({ f, b }) => {
          const face = boardFace(b, f.side);
          const depth = graphicDepth(f.graphic);
          return {
            ...{ id: f.id, host: b.id, board: b.name, side: f.side, label: graphicLabel(m, f.graphic) },
            ...f.graphic,
            ...(depth && { depth }),
            edges: graphicEdges(face, f.graphic),
            face: { width: Math.round(face.w), height: Math.round(face.h) },
            problem: graphicProblem(m, b, f.side, f.graphic),
          };
        }),
      })),
    assets: Object.values(m.assets).map((a) => ({
      ...{ id: a.id, name: a.name, kind: a.kind, width: a.width, height: a.height },
      ok: assetFine(a),
      usedBy: assetUsers(m, a.id).map((c) => c.id),
    })),
    symbols: SYMBOL_KEYS.map((key) => ({ key, name: SYMBOLS[key].name })),
  }),
});
