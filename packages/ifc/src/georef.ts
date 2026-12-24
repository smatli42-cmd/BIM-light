// Poloha stavby v S-JTSK a Bpv (základ 17): IfcMapConversion a IfcProjectedCRS (EPSG:5514, osa X na východ,
// Y na sever, v ČR obě záporné). Soubor má souřadnice stavby v mm od ±0,000, mapa metry, proto Scale 0,001.
// Přepočet je jediný v jádře (terrain/place.ts), stejný jako u terénu a situace.
import { isPlaced, toJtsk, type Georeference } from '@bim-light/core';
import { DERIVED, en, str, type Raw, type StepWriter } from './step.ts';

/** Směr severu sítě S-JTSK v osách stavby; bez polohy osa Y. */
export function northOf(g: Georeference): readonly [number, number] {
  if (!isPlaced(g)) return [0, 1];
  const a = (g.rotationDeg * Math.PI) / 180;
  return [-Math.sin(a), Math.cos(a)];
}

/** Zapíše polohu ke kontextu modelu; projekt bez polohy nic. */
export function writeGeoreference(w: StepWriter, g: Georeference, context: Raw): void {
  if (!isPlaced(g)) return;
  const [e, n] = toJtsk(g, { x: 0, y: 0 });
  const [ex, nx] = toJtsk({ ...g, sjtskY: 0, sjtskX: 0 }, { x: 1000, y: 0 });
  const metre = w.add('IfcSIUnit', [DERIVED, en('LENGTHUNIT'), null, en('METRE')]);
  const crs = w.add('IfcProjectedCRS', [
    str('EPSG:5514'),
    str('S-JTSK / Krovak East North'),
    str('S-JTSK'),
    str('Bpv'),
    str('Krovak'),
    null,
    metre,
  ]);
  w.add('IfcMapConversion', [context, crs, e, n, g.elevationBpv, ex, nx, 0.001]);
}
