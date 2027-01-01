// Celistvost – prvky stavby: podlaží, typ, hostitel, vazby výšky, napojení stěn, otvory ve stěnách a deskách.
import type { BeamEndCut, BeamPlace } from '../beam/types.ts';
import type { Id } from '../ids/index.ts';
import { labelTypesOf } from '../label/registry.ts';
import type { HeightBinding, HeightTop } from '../model/height.ts';
import type { Element, VariantRef } from '../model/types.ts';
import { edgeSegmentCount } from '../slab/edge-path.ts';
import { checkAppearance } from './check-types.ts';
import { each, who, type Owner, type Report } from './report.ts';

/** Povinný odkaz: chybějící pole = poškozený záznam. */
export function req(v: unknown): Id {
  if (typeof v !== 'string' || !v) throw new Error('chybí povinný odkaz');
  return v;
}

/** Varianta musí být v sadě variant projektu. */
export function checkVariant(r: Report, o: Owner, v: VariantRef | undefined): void {
  if (!v || v.kind !== 'variant') return;
  const set = r.model.variantSets[v.setId];
  if (!set) return r.ref(o, 'variant.setId', 'variantSets', v.setId);
  if (!set.variants.some((x) => x.id === v.variantId))
    r.add('dangling-ref', o, 'variant.variantId', `${who(o)}: varianta ${v.variantId} v sadě není`, {
      part: 'variantSets',
      id: v.variantId,
    });
}

/** Společné pro vše, co patří podlaží: podlaží a varianta. */
export function checkPlaced(r: Report, o: Owner, rec: { storeyId: Id; variant?: VariantRef }): void {
  r.ref(o, 'storeyId', 'storeys', req(rec.storeyId));
  checkVariant(r, o, rec.variant);
}

export function checkTop(r: Report, o: Owner, field: string, top: HeightTop): void {
  if (top.kind === 'slab') r.element(o, `${field}.slabId`, req(top.slabId), 'slab');
}

export function checkHeight(r: Report, o: Owner, h: HeightBinding): void {
  r.ref(o, 'height.baseStoreyId', 'storeys', req(h.baseStoreyId));
  checkTop(r, o, 'height.top', h.top);
}

function checkPlace(r: Report, o: Owner, p: BeamPlace | undefined): void {
  if (!p) return;
  if (p.kind === 'wall') r.element(o, 'place.wallId', req(p.wallId), 'wall');
  else if (p.kind === 'underRoof') r.element(o, 'place.roofId', req(p.roofId), 'roof');
  else if (p.kind === 'brace') {
    r.element(o, 'place.postId', req(p.postId), 'beam');
    r.element(o, 'place.purlinId', req(p.purlinId), 'beam');
  } else p.rafterIds.forEach((id, i) => r.element(o, `place.rafterIds[${i}]`, req(id), 'beam'));
}

function checkCut(r: Report, o: Owner, field: string, c: BeamEndCut | undefined): void {
  if (!c) return;
  if (c.kind === 'element' || c.kind === 'miter') r.element(o, `${field}.elementId`, req(c.elementId));
  else if (c.kind === 'roof' || c.kind === 'roofPlane')
    r.element(o, `${field}.roofId`, req(c.roofId), 'roof');
}

function checkElement(r: Report, o: Owner, el: Element): void {
  checkPlaced(r, o, el);
  for (const [key, s] of Object.entries(el.surfaces ?? {}))
    checkAppearance(r, o, `surfaces.${key}.appearanceId`, s.appearanceId);
  if (el.category === 'wall') {
    r.ref(o, 'typeId', 'wallTypes', req(el.typeId));
    checkHeight(r, o, el.height);
    r.element(o, 'roofAttach.roofId', el.roofAttach?.roofId, 'roof');
    r.element(o, 'roofBase.roofId', el.roofBase?.roofId, 'roof');
    r.ref(o, 'coping.materialId', 'materials', el.coping?.materialId);
    r.ref(o, 'ringBeam.materialId', 'materials', el.ringBeam?.materialId);
    r.element(o, 'front.wallId', el.front?.wallId, 'wall');
  } else if (el.category === 'slab') {
    r.ref(o, 'typeId', 'slabTypes', req(el.typeId));
    if (el.link?.kind === 'room') r.ref(o, 'link.roomId', 'rooms', req(el.link.roomId));
    // Hrany musí pokrýt obrys a deska vázaná na místnost je nemá (poškozený soubor, nález DS1a-1).
    if (el.edges && (el.link || edgeSegmentCount(el.edges) !== el.outline.length))
      r.add('malformed', o, 'edges', `${who(o)}: hrany desky nesedí s obrysem`);
    (el.edges ?? []).forEach((e, i) =>
      e.link?.wallIds.forEach((id, k) => r.element(o, `edges[${i}].link.wallIds[${k}]`, req(id), 'wall')),
    );
    r.element(o, 'roofJoin.roofId', el.roofJoin?.roofId, 'roof');
    r.ref(o, 'edgeStrip.materialId', 'materials', el.edgeStrip?.materialId);
  } else if (el.category === 'roof') {
    r.ref(o, 'typeId', 'roofTypes', req(el.typeId));
    r.element(o, 'joinRoof.roofId', el.joinRoof?.roofId, 'roof');
    r.ref(o, 'hollowEave.materialId', 'materials', el.hollowEave?.materialId);
  } else if (el.category === 'beam') {
    r.ref(o, 'typeId', 'beamTypes', req(el.typeId));
    checkPlace(r, o, el.place);
    checkCut(r, o, 'startCut', el.startCut);
    checkCut(r, o, 'endCut', el.endCut);
  } else throw new Error('neznámá kategorie prvku');
}

function checkSlabHosts(r: Report, o: Owner, hostIds: readonly Id[]): void {
  if (!hostIds.length)
    r.add('dangling-ref', o, 'hostIds', `${who(o)}: otvor nemá žádnou desku ani střechu, ve které by byl`);
  hostIds.forEach((id, i) => {
    const host = r.model.elements[id];
    if (host && host.category !== 'slab' && host.category !== 'roof')
      r.add('wrong-kind', o, `hostIds[${i}]`, `${who(o)}: hostitel ${id} není deska ani střecha`, {
        part: 'elements',
        id,
      });
    else r.element(o, `hostIds[${i}]`, req(id));
  });
}

export function checkElements(r: Report): void {
  each(r, 'storeys', (s, o) => r.ref(o, 'buildingId', 'buildings', req(s.buildingId)));
  each(r, 'elements', (el, o) => checkElement(r, o, el));
  each(r, 'openings', (op, o) => {
    checkPlaced(r, o, op);
    r.element(o, 'hostId', req(op.hostId), 'wall');
    if (op.fill) r.ref(o, 'fill.typeId', 'windowTypes', req(op.fill.typeId));
    r.ref(o, 'fill.shading.materialId', 'materials', op.fill?.shading?.materialId);
    for (const [spot, id] of Object.entries(op.fill?.labelTypes ?? {}))
      if (!labelTypesOf(r.model.display)[id])
        r.add('dangling-ref', o, `fill.labelTypes.${spot}`, `${who(o)}: typ popisky ${id} v projektu není`);
  });
  each(r, 'slabOpenings', (op, o) => {
    checkPlaced(r, o, op);
    checkSlabHosts(r, o, op.hostIds);
    if (op.fill) r.ref(o, 'fill.typeId', 'windowTypes', req(op.fill.typeId));
  });
  each(r, 'relations', (rel, o) => {
    if (rel.kind === 'foundation') {
      r.ref(o, 'footingId', 'footings', req(rel.footingId));
      const typeId = r.model.footings[rel.footingId]?.typeId ?? '';
      const pad = r.model.footingTypes[typeId]?.shape === 'pad';
      r.element(o, 'hostId', req(rel.hostId), pad ? 'beam' : 'wall');
      return;
    }
    r.element(o, 'relating.wallId', req(rel.relating.wallId), 'wall');
    r.element(o, 'related.wallId', req(rel.related.wallId), 'wall');
    r.element(o, 'throughWallId', rel.throughWallId, 'wall');
  });
}
