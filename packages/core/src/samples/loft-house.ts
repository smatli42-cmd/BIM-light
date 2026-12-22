// Ukázkový projekt „Rodinný dům s podkrovím“ (?ukazka=dum-podkrovi, vymyšlený dům).
import { loftRoof } from './loft-house-roof.ts';
import { loftOpenings } from './loft-house-openings.ts';
import { loftRooms } from './loft-house-rooms.ts';
import { loftElectro } from './loft-house-electro.ts';
import { loftFurniture } from './loft-house-furniture.ts';
import { loftKitchen } from './loft-house-kitchen.ts';
import { loftDrawings, loftViews } from './loft-house-drawings.ts';
import { loftRailings, loftShell, stairwell } from './loft-house-shell.ts';
import type { Sample } from './types.ts';

export const LOFT_HOUSE: Sample = {
  key: 'dum-podkrovi',
  title: 'Rodinný dům s podkrovím',
  kind: 'projekt',
  date: '2026-12-22',
  description:
    'Dům 11,7 × 8,8 m s 1.NP a obytným podkrovím pod sedlovou střechou 40°, celý zařízený. Co v něm hledat: ' +
    'skladby stěn, hambalkový krov se střešními okny mezi krokvemi, schodiště do U s otvorem a zábradlím, kuchyň ' +
    'do L s dřezem a varnou deskou v pracovní desce, skříň pod šikminou v šatně, obklady a dlažby v koupelnách. ' +
    'Obsah › Pohledy má sady Studie, Projekt a Elektro, řezy A–A a B–B (schodištěm) a čtyři pohledy; Výkresy list ' +
    'půdorysů s řezy a list pohledů; Výkazy místnosti, nábytek i spotřebiče. Ve 3D zkus uložené pohledy ' +
    '„Podkroví bez střechy“, „Zařízené 1.NP“ a „Řez domem s krovem“.',
  build(c) {
    loftShell(c);
    const views = loftViews(c);
    const roofId = loftRoof(c);
    loftRailings(c);
    loftOpenings(c, roofId);
    loftRooms(c);
    stairwell(c);
    loftKitchen(c);
    loftFurniture(c);
    loftElectro(c);
    loftDrawings(c, views);
  },
};
