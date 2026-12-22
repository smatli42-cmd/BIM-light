// „Použití: …“ u typu stěny a střechy: počet z jádra zahrnuje i typy vikýře (nálezy 11-1, 19-4), proto je text
// vypíše zvlášť (nález 23-4).
import type { DormerType, Model } from '@bim-light/core';

const marks = (model: Model, uses: (t: DormerType) => boolean): string[] =>
  Object.values(model.dormerTypes ?? {})
    .filter(uses)
    .map((t) => t.mark);

/** Značky typů vikýře, které drží typ stěny nebo střechy `typeId`. */
export const dormerMarks = (model: Model, typeId: string): string[] =>
  marks(model, (t) => [t.frontWallTypeId, t.cheekWallTypeId, t.roofTypeId].includes(typeId));

/** `used` = počet z jádra (prvky + typy vikýře), `noun` = „stěn“ / „střech“. */
function text(used: number, noun: string, dormers: readonly string[]): string {
  const tail = dormers.length ? `, typy vikýře: ${dormers.join(', ')}` : '';
  return `Použití: ${used - dormers.length} ${noun}${tail}`;
}

export const wallUsageText = (model: Model, typeId: string, used: number): string =>
  text(
    used,
    'stěn',
    marks(model, (t) => t.frontWallTypeId === typeId || t.cheekWallTypeId === typeId),
  );

export const roofUsageText = (model: Model, typeId: string, used: number): string =>
  text(
    used,
    'střech',
    marks(model, (t) => t.roofTypeId === typeId),
  );

/** Důvod zakázaného Smazat u typu střechy: kdo ho drží. */
export function roofDeleteReason(model: Model, typeId: string, used: number): string {
  const dormers = marks(model, (t) => t.roofTypeId === typeId);
  const who = [
    ...(used > dormers.length ? ['střechy'] : []),
    ...(dormers.length ? [`typy vikýře ${dormers.join(', ')}`] : []),
  ];
  return `Typ používají ${who.join(' a ')} – nejdřív jim dej jiný typ`;
}
