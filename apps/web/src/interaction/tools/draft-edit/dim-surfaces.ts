// Plochy s kótami 2D (standard ručního kreslení 2.21): každá plocha (půdorys, řez, výkres, razítko, okno
// Editoru 2D) zapíše, jak převést bod vlastníka na obrazovku. Tlačítko nabídky kóty, pole čísla a nabídka
// se pak kreslí jednou společnou komponentou (ui/DimActions.tsx) u správné plochy.
import { draftOwnerId, type DraftItem, type Vec2 } from '@bim-light/core';

type ToScreen = (p: Vec2) => Vec2;
const surfaces = new Map<string, ToScreen>();

/** Klíč plochy podle vlastníka kresby: `storey:<id>`, `section:<id>`, `sheet:<id>`, `titleBlock:<id>`, `block:<id>`. */
export const ownerKey = (o: DraftItem['owner']): string => `${o.kind}:${draftOwnerId(o)}`;

export function registerDimSurface(key: string, toScreen: ToScreen): void {
  surfaces.set(key, toScreen);
}

export const dimSurface = (key: string): ToScreen | undefined => surfaces.get(key);

/** Plochy s vlastním oknem (pole a nabídku kreslí ony, ne překryvy hlavního okna). */
export const ownWindow = (key: string | undefined): boolean => !!key && /^(block|titleBlock):/.test(key);
