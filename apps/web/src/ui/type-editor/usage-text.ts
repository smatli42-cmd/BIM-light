// Použití typu stěny a střechy: počet z jádra zahrnuje i typy vikýře (nálezy 11-1, 19-4), proto je editor
// jmenuje zvlášť (nález 23-4).
import type { DormerType, Model } from '@bim-light/core';

const marks = (model: Model, uses: (t: DormerType) => boolean): string[] =>
  Object.values(model.dormerTypes ?? {})
    .filter(uses)
    .map((t) => t.mark);

/** Značky typů vikýře, které drží typ stěny nebo střechy `typeId`. */
export const dormerMarks = (model: Model, typeId: string): string[] =>
  marks(model, (t) => [t.frontWallTypeId, t.cheekWallTypeId, t.roofTypeId].includes(typeId));
