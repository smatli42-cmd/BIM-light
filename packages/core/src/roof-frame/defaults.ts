// Výchozí nastavení generátoru krovu podle střechy (S4b): průřez krokví podle tloušťky nosné vrstvy
// skladby (krokve vyplní nosnou vrstvu – mezi nimi je izolace), ostatní průřezy z výchozích typů rolí,
// kleštiny zhruba v 55 % výšky od ref. čáry ke hřebeni (tesařská praxe – nad hlavou v podkroví).
import { defaultBeamTypeId } from '../beam/type-defaults.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { DEFAULT_SPACING, type RoofFrameSettings } from './types.ts';
import { TRUSS_DEFAULTS } from './truss-settings.ts';

/** Tloušťka nosné vrstvy skladby střechy (mm; bez nosné vrstvy 0). */
export function coreThickness(model: Model, roof: Roof): number {
  return roofLayers(model, roof).find((l) => l.function === 'core')?.thickness ?? 0;
}

/** Typ krokví: výška = tloušťka nosné vrstvy (nejužší takové řezivo), jinak výchozí krokev 80/160. */
export function rafterTypeFor(model: Model, roof: Roof): string {
  const core = coreThickness(model, roof);
  const fit = Object.values(model.beamTypes)
    .filter((t) => t.height === core && t.profile.kind === 'rect')
    .sort((a, b) => a.width - b.width)[0];
  return fit?.id ?? defaultBeamTypeId(model, 'rafter');
}

const round10 = (v: number) => Math.round(v / 10) * 10;

/** Výchozí výška osy kleštin nad podlažím střechy. */
export function defaultCollarHeight(model: Model, roof: Roof): number {
  const g = roofGeometry(model, roof);
  const e = model.storeys[roof.storeyId]?.elevation ?? 0;
  const top = Math.max(g.refZ, ...g.lines.filter((l) => l.kind === 'ridge').flatMap((l) => [l.a.z, l.b.z]));
  const rise = top - g.refZ;
  return round10(g.refZ - e + (rise > 500 ? rise * 0.55 : 2000));
}

/** Výchozí výšky plných vazeb: vaznice v 55 % výšky ref. čára → hřeben, dolní kleštiny ve 20 %. */
function trussHeights(model: Model, roof: Roof) {
  const g = roofGeometry(model, roof);
  const e = model.storeys[roof.storeyId]?.elevation ?? 0;
  const top = Math.max(g.refZ, ...g.lines.filter((l) => l.kind === 'ridge').flatMap((l) => [l.a.z, l.b.z]));
  const rise = top - g.refZ;
  return {
    ...TRUSS_DEFAULTS,
    postTypeId: defaultBeamTypeId(model, 'post'),
    purlinHeight: round10(g.refZ - e + rise * 0.55),
    lowerCollarHeight: round10(g.refZ - e + rise * 0.2),
  };
}

export function defaultFrameSettings(model: Model, roof: Roof): RoofFrameSettings {
  return {
    rafters: true,
    rafterTypeId: rafterTypeFor(model, roof),
    spacing: DEFAULT_SPACING,
    gableRafters: true,
    collars: true,
    collarKind: 'pair',
    collarTypeId: defaultBeamTypeId(model, 'collar'),
    collarHeight: defaultCollarHeight(model, roof),
    ridgePurlin: true,
    purlinTypeId: defaultBeamTypeId(model, 'purlin'),
    wallplates: true,
    wallplateTypeId: defaultBeamTypeId(model, 'wallplate'),
    wallplateInset: 0,
    wallplateOverhang: 0,
    hips: true,
    hipTypeId: defaultBeamTypeId(model, 'hip'),
    trimmers: true,
    status: 'new',
    ...trussHeights(model, roof),
  };
}
