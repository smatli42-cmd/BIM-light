// Dotazy na terén (navrh-teren kap. 7): výška v bodě, přehled. Parcely jsou v site-plan.ts.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { gridBox, round2 } from '../terrain/grid.ts';
import { sectionOf } from '../commands/section/section.ts';
import { effectiveFrame } from '../section/frame.ts';
import { groundZ } from '../terrain/drawing/ground-z.ts';
import { heightAtLocal, slopeAt, terrainRange } from '../terrain/height.ts';
import { toJtsk } from '../terrain/place.ts';
import { terrainPhoto, type Terrain } from '../terrain/types.ts';
import { groundOf } from '../commands/terrain/survey.ts';
import { waiting } from '../terrain/survey/decide.ts';
import { isUsed } from '../terrain/survey/points.ts';
import { BLEND, MAX_EDGE, terrainEdges, terrainMesh } from '../terrain/survey/surface.ts';
import { comparedText, SURVEY_QUERIES } from './terrain-survey.ts';
import { defineQuery } from './types.ts';

const need = (m: Model): Terrain => m.site?.terrain ?? fail('not-found', 'V projektu není terén');

export const terrainHeightAt = defineQuery<{ point: Vec2; state?: string }, unknown>({
  name: 'terrain.heightAt',
  label: 'Výška terénu v bodě',
  description:
    'Výška terénu v bodě stavby (mm): z = od ±0,000 v mm, bpv = nadmořská v m; mimo terén null. state: natural = ' +
    'rostlý, excavated = vykopaný, graded = upravený (bez úprav a výkopů jsou stejné). Vrátí i spád v % a směr.',
  group: 'Terén',
  params: S.object({ point: S.point, state: S.enumOf(['natural', 'excavated', 'graded'], 'stav terénu') }, [
    'point',
  ]),
  run(m, { point }) {
    const t = need(m);
    const g = m.project.georef;
    const z = heightAtLocal(t, g, point);
    const slope = slopeAt(t, toJtsk(g, point));
    return {
      z: z === null ? null : Math.round(z),
      bpv: z === null ? null : Math.round(z + g.elevationBpv * 1000) / 1000,
      slopePercent: slope && Math.round(slope.percent * 10) / 10,
      slopeToward: slope?.toward ?? null,
    };
  },
});

export const terrainSummary = defineQuery<Record<string, never>, unknown>({
  name: 'terrain.summary',
  label: 'Přehled terénu',
  description:
    'Terén projektu: podklady (id, původ, den stažení, rozměr v m, rozteč, počet bodů), nejnižší a nejvyšší výška ' +
    '(m n. m.), počet parcel, letecký snímek a uvedení zdroje. U zaměření (kind points) i soubor, počet bodů v terénu ' +
    'a čekajících, posun a rozdíl proti ČÚZK (againstCuzk), počet terénních hran a kolik čeká na výšku. Bez terénu exists = false.',
  group: 'Terén',
  params: S.object({}, []),
  run(m) {
    const t = m.site?.terrain;
    if (!t) return { exists: false };
    const range = terrainRange(t);
    return {
      exists: true,
      id: t.id,
      status: t.status,
      sources: t.sources.map((s) => {
        const b = gridBox(s);
        const { id, kind, origin, fetched } = s;
        const size = { width: round2(b.x1 - b.x0), depth: round2(b.y1 - b.y0) };
        if (s.kind === 'grid') return { id, kind, origin, fetched, step: s.step, ...size, points: s.cols * s.rows }; // prettier-ignore
        const { file, shiftZ = 0, points } = s;
        const counts = { points: points.filter(isUsed).length, waiting: waiting(points).length, excluded: points.filter((p) => p.state === 'excluded').length }; // prettier-ignore
        return { id, kind, origin, fetched, file, shiftZ, ...size, ...counts, againstCuzk: comparedText(points, groundOf(t), shiftZ) }; // prettier-ignore
      }),
      ...(terrainMesh(t) && { blend: t.blend ?? BLEND, maxEdge: t.maxEdge ?? MAX_EDGE }),
      ...(t.surveyBoundary && { surveyBoundary: t.surveyBoundary }),
      ...(t.breaklines && { breaklines: { count: t.breaklines.length, open: terrainEdges(t).filter((r) => r.state === 'open' || r.state === 'low').length } }), // prettier-ignore
      minBpv: range && round2(range.min),
      maxBpv: range && round2(range.max),
      parcels: m.site?.parcels.length ?? 0,
      photo: !!terrainPhoto(m.site),
      credit: t.sources.some((s) => s.origin === 'cuzk') ? '© ČÚZK, CC BY 4.0' : null,
      elevationBpv: m.project.georef.elevationBpv,
    };
  },
});

type ProfileParams = { sectionId?: string; start?: Vec2; end?: Vec2; step?: number };

export const terrainProfileQuery = defineQuery<ProfileParams, unknown>({
  name: 'terrain.profile',
  label: 'Průběh terénu',
  description:
    'Průběh terénu jako seznam bodů [x, z] v mm po kroku step (výchozí 1000): v řezu nebo pohledu (sectionId; x = po ' +
    'výkrese jako at u levelDim.create, z = čára, která je ve výkrese), nebo mezi dvěma body stavby (start, end; x = ' +
    'vzdálenost od start). z od ±0,000; mimo terén null.',
  group: 'Terén',
  params: S.object(
    { sectionId: S.id, start: S.point, end: S.point, step: S.number('krok (mm)', { minimum: 10 }) },
    [],
  ),
  run(m, p) {
    const t = need(m);
    const step = p.step ?? 1000;
    const at = (length: number, z: (x: number) => number | null) => {
      const n = Math.ceil(length / step);
      if (n > 2000) fail('invalid', 'Moc bodů – zvětšete krok');
      return Array.from({ length: n + 1 }, (_, i) => Math.min(i * step, length)).map((x) => {
        const v = z(x);
        return [Math.round(x), v === null ? null : Math.round(v)];
      });
    };
    if (p.sectionId) {
      const id = p.sectionId;
      const f = effectiveFrame(m.sectionPresets, sectionOf(m, id));
      return { points: at(f.length, (x) => groundZ(m, id, x)) };
    }
    const { start, end } = p;
    if (!start || !end) return fail('invalid', 'Zadejte sectionId, nebo start a end');
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (!length) return fail('invalid', 'Body start a end jsou stejné');
    const on = (x: number) => ({
      x: start.x + ((end.x - start.x) * x) / length,
      y: start.y + ((end.y - start.y) * x) / length,
    });
    return { points: at(length, (x) => heightAtLocal(t, m.project.georef, on(x))) };
  },
});

export const TERRAIN_QUERIES = [
  terrainProfileQuery,
  terrainHeightAt,
  terrainSummary,
  ...SURVEY_QUERIES,
] as const;
