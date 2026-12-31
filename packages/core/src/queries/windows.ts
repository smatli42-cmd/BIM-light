// Dotazy na okna a dveře pro AI (etapa 4): šablony, typy (s mřížkou polí a cestami k polím) a instance.
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { layoutGrid } from '../panel-grid/layout.ts';
import { OPERATION_NAMES } from '../panel-grid/types.ts';
import {
  frameSize,
  handOf,
  windowInstancesOf,
  KIND_NAMES,
  operationText,
  SHAPE_NAMES,
} from '../window/describe.ts';
import { ROOF_WINDOW_TEMPLATES, WINDOW_TEMPLATES } from '../window/library.ts';
import { hardwareText } from '../window/hardware.ts';
import { fillPlace } from '../window/place.ts';
import { sillAboveStorey } from '../opening/geometry.ts';
import { shadingSummary } from '../window/shading/describe.ts';
import { facadeWindows } from '../window/shading/facade.ts';
import { sillShapeOf, sillSideOf } from '../window/sill.ts';
import { allTags } from '../window/tags.ts';
import { DEFAULT_INSULATION_OVERLAP, insulationOverlaps } from '../opening/insulation-overlap.ts';
import type { WindowType } from '../window/types.ts';
import { defineQuery } from './types.ts';

export const windowTemplateList = defineQuery<Record<string, never>, unknown>({
  name: 'windowTemplate.list',
  label: 'Šablony oken a dveří',
  description:
    'Knihovna šablon (klíč pro window.place / windowType.create template): název, druh (window / door), ' +
    'popis, rozměr stavebního otvoru a výchozí parapet. Šablony střešních oken (roofWindow.place) mají ' +
    'roof = { code (rozměr rámu v cm), control, slopeMin, slopeMax } a parapet = výška spodní hrany rámu.',
  group: 'Okno',
  params: S.object({}, []),
  run: () =>
    [...WINDOW_TEMPLATES, ...ROOF_WINDOW_TEMPLATES].map((t) => ({
      key: t.key,
      name: t.name,
      kind: t.kind,
      description: t.description,
      width: t.width,
      height: t.height,
      sill: t.sill,
      ...(t.roof
        ? {
            roof: {
              code: t.roof.code,
              control: t.roof.control,
              slopeMin: t.roof.slopeMin,
              slopeMax: t.roof.slopeMax,
            },
          }
        : {}),
    })),
});

/** Pole typu s cestami (pro windowType.setPanel / splitPanel); šířky ve světlosti rámu jako v kresbě. */
function panelsOfType(t: WindowType) {
  const fw = t.frame.width;
  const l = layoutGrid(t.grid, { x0: fw, z0: fw, x1: t.width - fw, z1: t.height - fw }, fw);
  return l.panels.map((p) => ({
    path: p.path,
    op: p.panel.op,
    opName: OPERATION_NAMES[p.panel.op],
    hinge: p.panel.hinge,
    fill: p.panel.fill,
    width: Math.round(p.rect.x1 - p.rect.x0),
    height: Math.round(p.rect.z1 - p.rect.z0),
  }));
}

export function typeSummary(m: Model, t: WindowType) {
  return {
    id: t.id,
    mark: t.mark,
    name: t.name,
    kind: t.kind,
    kindName: KIND_NAMES[t.kind],
    template: t.library?.itemId ?? null,
    width: t.width,
    height: t.height,
    frameSize: frameSize(t),
    joint: t.joint,
    sill: t.sill,
    shape: t.shape,
    shapeName: SHAPE_NAMES[t.shape.kind],
    frame: t.frame,
    placement: t.placement,
    reveals: t.reveals,
    frameless: t.frameless ?? false,
    insulationOverlap: t.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP,
    insulationReveal: t.insulationReveal ?? 0,
    insulationOverlapTop: t.insulationOverlapTop ?? null,
    insulationRevealTop: t.insulationRevealTop ?? null,
    revealWrap: { exterior: 'wall', interior: 'wall', ...t.revealWrap },
    sills: {
      inner: { ...t.sills.inner, side: sillSideOf(t, 'inner') },
      outer: { ...t.sills.outer, side: sillSideOf(t, 'outer') },
    },
    door: t.door,
    railing: t.railing,
    lintel: t.lintel ?? null,
    shading: t.shading ?? null,
    hardware: t.hardware,
    hardwareText: hardwareText(t.hardware),
    props: t.props,
    operation: operationText(t),
    grid: t.grid,
    panels: panelsOfType(t),
    instances:
      windowInstancesOf(m, t.id).length +
      Object.values(m.slabOpenings).filter((o) => o.fill?.typeId === t.id).length,
    ...(t.roof ? { roof: t.roof } : {}),
  };
}

export const windowTypeList = defineQuery<{ kind?: 'window' | 'door' }, unknown>({
  name: 'windowType.list',
  label: 'Typy oken a dveří',
  description:
    'Typy oken a dveří v projektu: značka, název, druh, rozměr otvoru a rámu, spára, parapet, tvar, rám, ' +
    'osazení, ostění, přetažení zateplení přes rám (insulationOverlap), zateplení v ostění (insulationReveal), ' +
    'obojí nahoře zvlášť (insulationOverlapTop, insulationRevealTop; null = stejné jako na stranách), ' +
    'napojení vrstev stěny (revealWrap vně / uvnitř: wall / none), parapety, překlad (lintel: on, height, bearing, materialId; null = bez), venkovní stínění (shading; null = bez), dveře, zábradlí, kování (hardware + text), vlastnosti, otevírání textem, mřížka polí (grid) a pole ' +
    's cestami (path pro windowType.setPanel / splitPanel), počet instancí.',
  group: 'Okno',
  params: S.object({ kind: S.enumOf(['window', 'door'], 'jen okna / dveře') }, []),
  run: (m, p) =>
    Object.values(m.windowTypes)
      .filter((t) => !p.kind || t.kind === p.kind)
      .sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }))
      .map((t) => typeSummary(m, t)),
});

export const windowList = defineQuery<{ storeyId?: string; typeId?: string }, unknown>({
  name: 'window.list',
  label: 'Okna a dveře',
  description:
    'Instance oken a dveří (otvory s výplní): id otvoru, stěna, podlaží, typ a značka, poloha (offset ' +
    'po stěně), šířka × výška, parapet, strana otvírání (openSide), zrcadlení, L / P (ČSN EN 12519), ' +
    'hloubka rámu od vnějšího líce (frameDepth), tloušťka stěny, označení v popisce (tag: O01, D01…), ' +
    'přetažení zateplení přes rám na stranách a nahoře (insulationOverlap, insulationOverlapTop, mm) a u obloukové stěny tvar parapetů (sillShape: ' +
    'straight = rovný, wall = podle stěny). Venkovní stínění (shading, null = bez): lamela kind, provedení mount, ' +
    'šířka žaluzie width, světlá výška pod kastlíkem clearHeight, svazek stack, kastlík boxHeight × boxLength, izolace ' +
    'za ním insulationBehind, own = úprava jen tohoto kusu, warnings = upozornění.',
  group: 'Okno',
  params: S.object({ storeyId: S.id, typeId: S.id }, []),
  run: (m, p) => {
    const tags = allTags(m);
    return Object.values(m.openings)
      .filter(
        (o) =>
          o.fill && (!p.storeyId || o.storeyId === p.storeyId) && (!p.typeId || o.fill.typeId === p.typeId),
      )
      .flatMap((o) => {
        const pl = fillPlace(m, o);
        if (!pl) return [];
        return [
          {
            id: o.id,
            wallId: o.hostId,
            storeyId: o.storeyId,
            typeId: pl.type.id,
            mark: pl.type.mark,
            // Označení v popisce (O01, D01…).
            tag: tags.get(o.id) ?? '',
            kind: pl.type.kind,
            offset: Math.round(o.offset * 10) / 10,
            width: o.width,
            height: o.height,
            sill: Math.round(sillAboveStorey(m, o, pl.wall) * 10) / 10,
            openSide: pl.fill.openSide,
            mirror: pl.fill.mirror,
            hand: handOf(pl.type, pl.fill),
            frameDepth: Math.round(pl.frameDepth * 10) / 10,
            thickness: pl.thickness,
            insulationOverlap: insulationOverlaps(m, o).side,
            insulationOverlapTop: insulationOverlaps(m, o).top,
            ...(pl.wall.path.kind === 'arc'
              ? { sillShape: { inner: sillShapeOf(pl.fill, 'inner'), outer: sillShapeOf(pl.fill, 'outer') } }
              : {}),
            shading: shadingSummary(m, o),
            status: o.status,
          },
        ];
      });
  },
});

export const windowFacade = defineQuery<{ openingId: string }, unknown>({
  name: 'window.facade',
  label: 'Okna fasády',
  description:
    'Okna stejné fasády jako zadané okno: obvodové stěny stejného směru ve všech podlažích budovy (ids), a okna, ' +
    'která stínění mít nemůžou, s důvodem (skipped). Stínění jim dá window.setShading s facadeOf.',
  group: 'Okno',
  params: S.object({ openingId: S.id }, ['openingId']),
  run: (m, p) => facadeWindows(m, p.openingId),
});
