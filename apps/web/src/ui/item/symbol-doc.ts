// Značka předmětu jako dokument společné plochy 2D tvarů (atyp A3a, navrh-atyp-nabytek-2 Rozhodl Code 5 –
// převod RK5, přepínač atyp-a3a): tvary značky podle role, podklad = obálka kusu a průmět 3D, kreslení motorem
// 2D kresby (úhly, délka číslem, vodítka). Soustava značky se pro plochu zrcadlí (čelo dole jako dřív).
// Každý tvar, smazání a tah bodu = jeden příkaz itemType.setSymbol.
import {
  mirrorSymbolShape,
  symbolFromDraft,
  symbolPath,
  symbolWithVertex,
  type DraftShape,
  type SymbolShape,
  type Vec2,
} from '@bim-light/core';
import type { ShapeDoc, ShapeItem } from '../../interaction/shape-surface/types.ts';
import type { Session } from '../../session/session.ts';
import { currentSymbol, saveSymbol, type SymbolEditorState } from './symbol-editor-state.ts';

export function symbolDoc(s: Session, st: SymbolEditorState): ShapeDoc {
  const sym = currentSymbol(s, st);
  const depth = sym?.depth ?? 0;
  const shapes = sym?.shapes ?? [];
  const flip = (x: SymbolShape) => mirrorSymbolShape(x, depth);
  const flipPt = (p: Vec2): Vec2 => ({ x: p.x, y: depth - p.y });
  const save = (next: readonly SymbolShape[]) => saveSymbol(s, st, next);
  const items: ShapeItem[] = shapes.map((x) => ({
    path: symbolPath(flip(x)),
    role: x.kind === 'fill' ? 'fill' : x.role,
  }));
  const envelope = [
    { x: 0, y: 0 },
    { x: sym?.width ?? 0, y: 0 },
    { x: sym?.width ?? 0, y: depth },
    { x: 0, y: depth },
  ];
  return {
    tools: ['select', 'polyline', 'line', 'rect', 'arc', 'circle', 'hatch'],
    items: () => items,
    underlay: () => [envelope, ...(sym?.guides ?? []).map((g) => g.map(flipPt))],
    frame: () => ({ x0: 0, y0: 0, x1: sym?.width ?? 100, y1: depth || 100 }),
    commit: (sh: DraftShape) => {
      const add = symbolFromDraft(sh, st.role).map(flip);
      if (add.length) save([...shapes, ...add]);
    },
    remove: (i) => save(shapes.filter((_, k) => k !== i)),
    setVertex: (v, p) =>
      shapes[v.item]?.kind !== 'arc' &&
      save(shapes.map((x, k) => (k === v.item ? flip(symbolWithVertex(flip(x), v.index, p)) : x))),
  };
}
