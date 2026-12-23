// Dotazy na terén (navrh-teren kap. 7): výška v bodě, přehled, parcely.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { gridBox, round2 } from '../terrain/grid.ts';
import { heightAtLocal, slopeAt, terrainRange } from '../terrain/height.ts';
import { toJtsk, toLocal } from '../terrain/place.ts';
import type { Terrain } from '../terrain/types.ts';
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
    '(m n. m.), počet parcel, letecký snímek a uvedení zdroje. Bez terénu exists = false.',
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
        const { id, origin, fetched, step } = s;
        const size = { width: round2(b.x1 - b.x0), depth: round2(b.y1 - b.y0) };
        return { id, origin, fetched, step, ...size, points: s.cols * s.rows };
      }),
      minBpv: range && round2(range.min),
      maxBpv: range && round2(range.max),
      parcels: m.site?.parcels.length ?? 0,
      photo: (m.site?.images.length ?? 0) > 0,
      credit: t.sources.some((s) => s.origin === 'cuzk') ? '© ČÚZK, CC BY 4.0' : null,
      elevationBpv: m.project.georef.elevationBpv,
    };
  },
});

export const siteParcels = defineQuery<Record<string, never>, unknown>({
  name: 'site.parcels',
  label: 'Parcely',
  description:
    'Parcely u stavby: id, číslo, katastrální území, výměra m² a obrysy v souřadnicích stavby (mm).',
  group: 'Terén',
  params: S.object({}, []),
  run: (m) =>
    (m.site?.parcels ?? []).map((p) => ({
      id: p.id,
      number: p.number,
      cadastre: p.cadastre,
      areaM2: p.areaM2,
      rings: p.rings.map((r) =>
        r.map((q) => {
          const v = toLocal(m.project.georef, q);
          return { x: Math.round(v.x), y: Math.round(v.y) };
        }),
      ),
    })),
});

export const TERRAIN_QUERIES = [terrainHeightAt, terrainSummary, siteParcels] as const;
