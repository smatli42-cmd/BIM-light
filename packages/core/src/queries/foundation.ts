// Dotazy na základy (návrh základů kap. 7): seznam základů s vazbou, výškami a objemem, sloučený obrys po úrovních
// a podklad pro výkopy. Vše ze společného výpočtu footing/foundation.ts – totéž vidí kresba, řez i 3D.
import { S } from '../commands/schema.ts';
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { footingCandidates, wallPlace } from '../footing/candidates.ts';
import { footingLikeOn, foundationRules, postsWithoutFooting, unsupportedWalls } from '../footing/check.ts';
import { groundLevel } from '../footing/depth.ts';
import { earthStripOf, earthText } from '../footing/earth.ts';
import { excavations } from '../footing/excavation.ts';
import {
  foundation,
  stripExtentOf,
  type FootingBody,
  type FootingSolved,
  soleOf,
} from '../footing/foundation.ts';
import { taperOf, type PartLevel } from '../footing/levels.ts';
import { loftVolume } from '../footing/loft.ts';
import { mergedLofts } from '../footing/outline.ts';
import { footingDetail } from '../footing/section-detail.ts';
import { padExtent, type PadGeometry } from '../footing/pads.ts';
import { footingLength, footingQuantities, round2, totalQuantities } from '../footing/quantities.ts';
import { footingLocks, footingMark, widthOf } from '../footing/resolve.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r = (v: number) => Math.round(v);
const pts = (polys: readonly PlanePolygon[]) =>
  polys.map((p) => ({
    outer: p.outer.map((q) => ({ x: r(q.x), y: r(q.y) })),
    holes: p.holes.map((h) => h.map((q) => ({ x: r(q.x), y: r(q.y) }))),
  }));
const area = (polys: readonly PlanePolygon[]) => round2(polygonsArea(polys) / 1e6);

const padOf = (g: PadGeometry) => {
  const { width, length } = padExtent(g);
  return { at: { x: r(g.at.x), y: r(g.at.y) }, angle: round2(g.angle), width: r(width), length: r(length) };
};

const earthOf = (m: Model, s: FootingSolved) => {
  const e = earthStripOf(m, s);
  return (
    e && {
      name: earthText(e.strip),
      length: round2(e.length),
      outlets: (s.footing.earthOutlets ?? []).map(r),
    }
  );
};

/** Pas po délce: odskoky, úseky se stejnou spárou a prostupy (mm od začátku pasu). */
const alongOf = (m: Model, s: FootingSolved) => {
  const length = r(stripExtentOf(m, s)?.length ?? 0);
  return {
    stripLength: length,
    steps: (s.footing.steps ?? []).map((x) => ({ id: x.id, at: r(x.at), drop: r(x.drop) })),
    segments: s.segments.map((x) => ({ from: r(x.from), to: r(x.to || length), bottom: r(x.bottom) })),
    openings: s.openings.map(
      ({ opening: { id, mark, name, discipline, shape, at, width, height }, z0, volume }) => ({
        id,
        mark,
        name: name ?? null,
        discipline: discipline ?? null,
        shape,
        at: r(at),
        width: r(width),
        height: r(height),
        bottom: r(z0),
        volume: Math.round(volume * 1e4) / 1e4,
      }),
    ),
    foldedSections: (s.footing.foldedSections ?? []).map((x) => ({ id: x.id, at: r(x.at) })),
    earthStrip: earthOf(m, s),
    covered: s.cover.length > 0,
  };
};

/** Tvar užší nahoře: šířka (u patky i délka) nahoře a u zkoseného výška svislé části a zkosení. */
const narrowOf = (s: FootingSolved, x: PartLevel) => {
  const { id, profile, topWidth } = x.part;
  if (profile === 'rect' || !topWidth) return { profile };
  const pad = s.pad?.sizes[id];
  const width = pad?.topWidth ?? Math.min(s.widths[id] ?? 0, widthOf(topWidth, s.hostWidth));
  const taper = taperOf(x);
  return {
    profile,
    topWidth: r(width),
    ...(pad && { topLength: r(pad.topLength) }),
    ...(taper && { vertical: r(taper.z0 - x.z0), taper: r(taper.z1 - taper.z0) }),
  };
};

const STOREY = S.object({ storeyId: S.id }, []);

const list = defineQuery<{ storeyId?: string }, unknown>({
  name: 'foundation.list',
  label: 'Základy',
  description:
    'Základy projektu: id, mark, typ, shape = strip (pas) nebo pad (patka), stěna nad pasem (wallId, wallPlace = světová strana nebo ' +
    'střední) nebo sloupek nad patkou (postId), obojí null = samostatný; pad = střed, natočení, šířka a délka patky; ' +
    'top / bottom = horní líc a základová spára nad ±0,000 (mm), belowGround = nejmenší hloubka pod upraveným terénem, axis, ' +
    'offset, ends = volný (free) nebo spojený (joined) konec, length = délka osy, stripLength = celá délka od začátku pasu, od kterého se ' +
    'měří steps (odskoky: at, drop), segments (úseky from–to se spárou bottom) a openings (prostupy: at = osa, width, ' +
    'height, bottom = dno nad ±0,000, volume m³), foldedSections (sklopené řezy: at), ' +
    'earthStrip (zemnicí pásek: name, length m, outlets = vývody od začátku pasu; null = typ ho nemá), covered = má izolaci základu, parts = části shora dolů (name, ' +
    'materiál, width, profile = rect, step (stupeň) nebo taper (zkosený), bottom, top; užší nahoře má topWidth a patka topLength, ' +
    'zkosený výšku svislé části vertical a zkosení taper), concrete m³, formwork m², locks = ruční úpravy. total = součty (průnik v rohu ' +
    'jednou). free = nosné stěny nejnižšího podlaží bez základu, partitions = příčky. types = typy základů v projektu ' +
    'a jejich parts, jak je bere footingType.update.',
  group: 'Základy',
  params: STOREY,
  run: (m: Model, p) => {
    const own = foundation(m).filter((s) => !p.storeyId || s.footing.storeyId === p.storeyId);
    const c = footingCandidates(m, p.storeyId);
    const total = totalQuantities(own);
    return {
      footings: own.map((s) => {
        const q = footingQuantities(s);
        return {
          id: s.footing.id,
          mark: footingMark(m, s.footing),
          storeyId: s.footing.storeyId,
          typeId: s.type.id,
          typeName: s.type.name,
          shape: s.type.shape,
          wallId: s.wall?.id ?? null,
          postId: s.post?.id ?? null,
          ...(s.pad && { pad: padOf(s.pad) }),
          wallPlace: s.wall ? wallPlace(m, s.wall) : null,
          top: r(s.range.top),
          bottom: r(s.range.bottom),
          belowGround: r(groundLevel(m, s.footing.storeyId) - soleOf(s).high),
          axis: s.values.axis,
          offset: s.values.offset,
          ends: [s.ends.start, s.ends.end],
          length: r(footingLength(s)),
          ...(!s.pad && alongOf(m, s)),
          parts: s.parts.map((x) => ({
            name: x.part.name,
            material: m.materials[x.part.materialId]?.name ?? null,
            width: r(s.widths[x.part.id] ?? 0),
            ...narrowOf(s, x),
            bottom: r(x.z0),
            top: r(x.z1),
          })),
          concrete: round2(q.concrete),
          formwork: round2(q.formwork),
          locks: footingLocks(s.footing),
        };
      }),
      total: { concrete: round2(total.concrete), formwork: round2(total.formwork) },
      free: c?.bearing ?? [],
      partitions: c?.others ?? [],
      types: Object.values(m.footingTypes).map(({ id, mark, name, shape, parts, earthStrip, cover }) => ({
        ...{ id, mark, name, shape, parts },
        earthStrip: earthStrip ?? null,
        cover: (cover ?? []).map((l) => ({ ...l, material: m.materials[l.materialId]?.name ?? null })),
      })),
    };
  },
});

/** Výškové úrovně, ve kterých se obrys mění (shora dolů). */
function levels(bodies: readonly FootingBody[]) {
  const zs = [...new Set(bodies.flatMap((b) => [b.z0, b.z1]))].sort((a, b) => b - a);
  return zs.slice(1).map((z0, i) => {
    const z1 = zs[i] as number;
    return { z0, z1, in: bodies.filter((b) => b.z0 < z1 - 0.5 && b.z1 > z0 + 0.5) };
  });
}

const outline = defineQuery<{ storeyId?: string }, unknown>({
  name: 'foundation.outline',
  label: 'Obrys základů',
  description:
    'Sloučený obrys základů po výškových úrovních shora dolů: bottom / top nad ±0,000 (mm), polygons = plochy s dírami ' +
    '(mm, spojené pasy bez dělicích čar), area m², volume m³; zkosená úroveň má polygons dole a topPolygons nahoře. Ze stejného obrysu je půdorys základů, řez, 3D i objem; prostupy se tu neodečítají (ty jsou ve foundation.list).',
  group: 'Základy',
  params: STOREY,
  run: (m: Model, p) => {
    const own = foundation(m).filter((s) => !p.storeyId || s.footing.storeyId === p.storeyId);
    return levels(own.flatMap((s) => s.bodies)).flatMap((l) =>
      mergedLofts(l.in, l.z0, l.z1)
        .reverse()
        .filter((x) => loftVolume(x) > 0)
        .map((x) => ({
          bottom: r(x.z0),
          top: r(x.z1),
          polygons: pts(x.shape),
          ...(x.top && { topPolygons: pts(x.top) }),
          area: area(x.shape),
          volume: round2(loftVolume(x) / 1e9),
        })),
    );
  },
});

const excavation = defineQuery<{ storeyId?: string }, unknown>({
  name: 'foundation.excavation',
  label: 'Podklad pro výkopy',
  description:
    'Co se musí vykopat pro základy, po úrovních dna: kind = trench (rýha pasů), pit (jáma pod deskou), pad (patky ' +
    'i patky schodiště), level = dno nad ±0,000 (mm) = spodní líc nejnižší vrstvy, polygons = sloučený obrys konstrukce na dně ' +
    '(bez pracovního prostoru), area m², workspace = pracovní prostor po stranách (0 při betonáži do výkopu, jinak 600), ' +
    'layers = podkladní vrstvy (materiál, tloušťka, m³), structures = objem konstrukcí m³ pro zásyp, sourceIds.',
  group: 'Základy',
  params: STOREY,
  run: (m: Model, p) =>
    excavations(m, p.storeyId).map((e) => ({
      ...e,
      outline: undefined,
      polygons: pts(e.outline),
      area: round2(e.area / 1e6),
      layers: e.layers.map((l) => ({
        ...l,
        material: m.materials[l.materialId]?.name ?? null,
        volume: round2(l.volume),
      })),
      structures: round2(e.structures),
    })),
});

const unsupported = defineQuery<{ storeyId?: string }, unknown>({
  name: 'foundation.unsupported',
  label: 'Stěny a sloupky bez základu',
  description:
    'Nosné stěny bez základu na podlažích, kde už základy jsou (nestojí na jiné nosné stěně): wallId, typeName, place = ' +
    'světová strana nebo střední, thickness, length (mm). suggest = typ, horní líc a spára podle ostatních pasů pro ' +
    'footing.create. posts = sloupky u země, které nestojí na desce ani na základu (id, storeyId; patka footing.create ' +
    '{postId}). rules = meze kontroly (project.setFoundationRules). Další varování základů jsou v model.check.',
  group: 'Základy',
  params: STOREY,
  run: (m: Model, p) => ({
    walls: unsupportedWalls(m, p.storeyId).map((w) => ({ ...w, suggest: footingLikeOn(m, w.storeyId) })),
    posts: postsWithoutFooting(m, p.storeyId).map((b) => ({ id: b.id, storeyId: b.storeyId })),
    rules: foundationRules(m),
  }),
});

const detail = defineQuery<{ sectionId: string }, unknown>({
  name: 'foundation.detail',
  label: 'Základ v řezu',
  description:
    'Co řez sectionId protíná u paty stěny: title („pas Z1, deska ZD1“), footingId a rows = řádky key, label, value ' +
    '(stěna, podlaha, hydroizolace, deska, štěrk, izolace soklu, ztracené bednění, pas, zemnič). null = řez základem ' +
    'nevede.',
  group: 'Základy',
  params: S.object({ sectionId: S.id }, ['sectionId']),
  run: (m: Model, p) => {
    const d = footingDetail(m, p.sectionId);
    return d && { ...d, rows: d.rows.map(({ key, label, value }) => ({ key, label, value })) };
  },
});

export const FOUNDATION_QUERIES = [list, outline, excavation, unsupported, detail] as const;
