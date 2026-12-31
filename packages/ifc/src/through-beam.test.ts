// Trám skrz zeď v IFC: těleso zdi má otvor jen v průřezu trámu (nález z praxe 31. 12. 2026).
import { describe, expect, it } from 'vitest';
import { throughBeam, THROUGH } from '../../core/src/testing/through-beam.ts';
import { wallHeight } from '../../core/src/wall-height/resolve.ts';
import { prismVolume } from '../../core/src/wall-roof/prisms.ts';
import { roofedParts } from './slab-joint.ts';

describe('nález z praxe 31. 12. / trám skrz zeď v IFC', () => {
  it('objem těles zdi je menší jen o trám', () => {
    const volume = (beam: boolean) => {
      const { f, wallId } = throughBeam(beam);
      const w = f.wall(wallId);
      return (roofedParts(f.model, w, wallHeight(f.model, w)) ?? []).reduce((a, p) => a + prismVolume(p), 0);
    };
    const { width, height, thick } = THROUGH;
    expect((volume(false) - volume(true)) / 1e6).toBeCloseTo((width * height * thick) / 1e6, 1);
  });
});
