// Příkazy střešního okna (návrh střešních oken 3.7): vložit okno do roviny střechy (bod v půdorysu, nebo
// rovina + poloha), upravit polohu / výšku spodní hrany / ukotvení, posunout do pole mezi krokvemi.
// Okno je otvor ve střeše (SlabOpening, řez kolmo k rovině) s výplní – typ okna se sekcí roof.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putSlabOpenings } from '../../model/update.ts';
import { roofFrameAt, sillFromT } from '../../roof-window/frame.ts';
import { planToRoof, rafterBayCenter, roofPlaneAt, settleRoofOpening } from '../../roof-window/place.ts';
import type { SlabOpening } from '../../slab-opening/types.ts';
import { ROOF_WINDOW_TEMPLATES } from '../../window/library.ts';
import { nextTag } from '../../window/tags.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { resolveType } from '../window/shared.ts';

export const ROOF_TEMPLATE_KEY = S.enumOf(
  ROOF_WINDOW_TEMPLATES.map((t) => t.key),
  'šablona střešního okna (windowTemplate.list › roof): stresni-kyvne-78x118, stresni-vyklopne-114x118…',
);

const ANCHOR = S.enumOf(
  ['height', 'plan'],
  'ukotvení při změně střechy: height = drží výšku spodní hrany (výchozí), plan = drží polohu ve střeše',
);

interface PlaceParams {
  point?: Vec2;
  roofId?: Id;
  edge?: number;
  s?: number;
  typeId?: Id;
  template?: string;
  sill?: number;
  anchor?: 'height' | 'plan';
  storeyId?: Id;
  mirror?: boolean;
  fitRafters?: boolean;
  atPoint?: boolean;
  status?: Status;
}

/** Rovina a poloha s, t (t = null → z výšky spodní hrany). */
function target(model: Parameters<typeof roofPlaneAt>[0], p: PlaceParams) {
  if (p.point) {
    const r = roofPlaneAt(model, p.point, p.storeyId, p.roofId);
    return r ?? fail('invalid-params', 'Pod bodem není šikmá rovina střechy');
  }
  if (p.roofId && p.edge !== undefined && p.s !== undefined) return { roofId: p.roofId, edge: p.edge };
  return fail('invalid-params', 'Zadej point, nebo roofId + edge + s');
}

export const roofWindowPlace = defineCommand<PlaceParams>({
  name: 'roofWindow.place',
  label: 'Střešní okno',
  description:
    'Vloží střešní okno do šikmé roviny střechy (otvor kolmo k rovině s ostěním + okno). Poloha: point = bod ' +
    'v půdorysu (rovina pod ním, střed okna po okapu v bodě), nebo roofId + edge (rovina = hrana obrysu, ' +
    'roof.planes) + s (střed po okapu od začátku hrany, mm). Výška: sill = spodní hrana rámu nad podlažím ' +
    '(výchozí z typu: madlo nahoře 1000, klika dole 1200); atPoint = bez sill střed okna v bodě point, SH se ' +
    'dopočte (jako klik nástrojem). Typ = typeId, nebo template (šablona). ' +
    'fitRafters = posunout doprostřed pole mezi krokvemi, když se okno vejde. Vrací [id otvoru].',
  group: 'Střešní okno',
  params: S.object(
    {
      point: S.point,
      roofId: S.id,
      edge: { type: 'integer', minimum: 0, description: 'rovina = index hrany obrysu střechy (roof.planes)' },
      s: S.number('střed okna po okapu od začátku hrany (mm)'),
      typeId: S.id,
      template: ROOF_TEMPLATE_KEY,
      sill: S.number('výška spodní hrany rámu nad podlažím (mm)'),
      anchor: ANCHOR,
      storeyId: { ...S.id, description: 'podlaží (výška spodní hrany); výchozí domovské podlaží střechy' },
      mirror: { type: 'boolean', description: 'zrcadlit (levé ↔ pravé)' },
      fitRafters: { type: 'boolean', description: 'posunout doprostřed pole mezi krokvemi' },
      atPoint: { type: 'boolean', description: 'bez sill: střed okna v bodě point (SH se dopočte)' },
      status: S.enumOf(STATUSES, 'stav'),
    },
    [],
  ),
  run(model, p, ctx) {
    const plane = target(model, p);
    const r = resolveType(model, p, ctx.newId);
    const t = r.type;
    if (!t.roof) fail('invalid-params', `Typ ${t.name} není střešní okno`);
    const f =
      roofFrameAt(r.model, plane.roofId, plane.edge, t) ?? fail('invalid-params', 'Rovina střechy chybí');
    const storeyId = p.storeyId ?? f.roof.storeyId;
    const at = p.point ? planToRoof(f, p.point) : { s: p.s ?? 0, t: 0 };
    const s = (p.fitRafters ? rafterBayCenter(r.model, f, at.s, t.width) : null) ?? at.s;
    // atPoint (nástroj myší, chyba od uživatele 2026-12-11): střed okna v bodě kliku, SH se dopočte.
    const t0 = at.t - t.height / 2;
    const sill = p.sill ?? (p.point && p.atPoint ? sillFromT(r.model, f, storeyId, t0) : t.sill);
    const o: SlabOpening = {
      id: ctx.newId(),
      ifcClass: 'IfcOpeningElement',
      category: 'opening',
      discipline: f.roof.discipline,
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId,
      hostIds: [plane.roofId],
      outline: [],
      roofPlace: {
        edge: plane.edge,
        s,
        t: t0,
        sill,
        anchor: p.anchor ?? 'height',
        width: t.width,
        height: t.height,
      },
      fill: { typeId: t.id, openSide: 'opp', mirror: p.mirror ?? false, tag: nextTag(r.model, t.kind) },
    };
    return {
      model: putSlabOpenings(r.model, [settleRoofOpening(r.model, o)]),
      created: [o.id, ...r.created],
    };
  },
});

const windowOf = (model: Parameters<typeof settleRoofOpening>[0], id: Id): SlabOpening => {
  const o = model.slabOpenings[id];
  return o?.roofPlace ? o : fail('not-found', `Střešní okno ${id} neexistuje`);
};

interface UpdateParams {
  id: Id;
  ids?: Id[];
  s?: number;
  t?: number;
  sill?: number;
  anchor?: 'height' | 'plan';
  typeId?: Id;
  template?: string;
  mirror?: boolean;
  status?: Status;
}

/** Další střešní okna téže změny (výběr více kusů = jeden krok Zpět). */
const MORE = { type: 'array', items: S.id, description: 'další střešní okna, která dostanou totéž' } as const;
const allOf = (p: { id: Id; ids?: Id[] }): Id[] => [...new Set([p.id, ...(p.ids ?? [])])];

/** Okno se změnou poslanou příkazem (jen zadané hodnoty). */
function updated(o: SlabOpening, p: UpdateParams): SlabOpening {
  const place = o.roofPlace as NonNullable<SlabOpening['roofPlace']>;
  const anchor = p.anchor ?? (p.t !== undefined ? 'plan' : p.sill !== undefined ? 'height' : place.anchor);
  return {
    ...o,
    status: p.status ?? o.status,
    roofPlace: {
      ...place,
      s: p.s ?? place.s,
      t: p.t ?? place.t,
      sill: p.sill ?? place.sill,
      anchor,
    },
    ...(o.fill && (p.typeId || p.mirror !== undefined)
      ? { fill: { ...o.fill, typeId: p.typeId ?? o.fill.typeId, mirror: p.mirror ?? o.fill.mirror } }
      : {}),
  };
}

export const roofWindowUpdate = defineCommand<UpdateParams>({
  name: 'roofWindow.update',
  label: 'Upravit střešní okno',
  description:
    'Změní polohu střešního okna: s = střed po okapu (mm od začátku hrany), t = spodní hrana stavebního ' +
    'otvoru po spádnici od referenční čáry (mm), sill = výška spodní hrany rámu nad podlažím (mm), anchor = ' +
    'ukotvení, typeId / template = jiný typ střešního okna, mirror, status = stav. Zadané t přepne ukotvení ' +
    'na polohu, sill na výšku. ids = další okna, která dostanou totéž.',
  group: 'Střešní okno',
  params: S.object(
    {
      id: S.id,
      ids: MORE,
      s: S.number('střed po okapu (mm)'),
      t: S.number('spodní hrana stavebního otvoru po spádnici (mm)'),
      sill: S.number('výška spodní hrany rámu nad podlažím (mm)'),
      anchor: ANCHOR,
      typeId: S.id,
      template: ROOF_TEMPLATE_KEY,
      mirror: { type: 'boolean', description: 'zrcadlit (levé ↔ pravé)' },
      status: S.enumOf(STATUSES, 'stav'),
    },
    ['id'],
  ),
  run(model0, p0, ctx) {
    const r = p0.typeId || p0.template ? resolveType(model0, p0, ctx.newId) : null;
    const model = r?.model ?? model0;
    const p: UpdateParams = r ? { ...p0, typeId: r.type.id } : p0;
    if (p.typeId && !model.windowTypes[p.typeId]?.roof) fail('invalid-params', 'Typ není střešní okno');
    const next = allOf(p).map((id) => settleRoofOpening(model, updated(windowOf(model, id), p)));
    return { model: putSlabOpenings(model, next), created: r?.created ?? [] };
  },
});

export const roofWindowFitRafters = defineCommand<{ id: Id; ids?: Id[] }>({
  name: 'roofWindow.fitRafters',
  label: 'Do pole mezi krokve',
  description:
    'Posune střešní okno po okapu doprostřed pole mezi krokvemi, ve kterém leží jeho střed (krov střechy). ' +
    'Když se okno do pole nevejde nebo střecha krov nemá, odmítne – krov pak udělá výměnu sám. ids = další okna.',
  group: 'Střešní okno',
  params: S.object({ id: S.id, ids: MORE }, ['id']),
  run(model, p) {
    const next = allOf(p).map((id) => {
      const o = windowOf(model, id);
      const place = o.roofPlace as NonNullable<SlabOpening['roofPlace']>;
      const f = roofFrameAt(model, o.hostIds[0] ?? '', place.edge);
      const s = f ? rafterBayCenter(model, f, place.s, place.width) : null;
      if (s === null)
        return fail('invalid-params', 'Okno se do pole mezi krokvemi nevejde (nebo krov chybí)');
      return settleRoofOpening(model, { ...o, roofPlace: { ...place, s } });
    });
    return { model: putSlabOpenings(model, next) };
  },
});

export const ROOF_WINDOW_COMMANDS = [roofWindowPlace, roofWindowUpdate, roofWindowFitRafters] as const;
