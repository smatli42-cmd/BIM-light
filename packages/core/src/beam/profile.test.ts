import { describe, expect, it } from 'vitest';
import { migrate } from '../persistence/migrate.ts';
import { PROJECT_MIGRATIONS } from '../persistence/project-file.ts';
import { drawSection } from '../section/draw.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import { beamMass, beamPartSolids, beamTriangles, beamVolume } from './geometry.ts';
import { profileArea, profileParts } from './profile.ts';
import { beamCut } from './section.ts';
import { effectiveFrame } from '../section/frame.ts';

/** Ocelový trám zadaného typu podél osy x ve výšce 2600, řez A napříč (x = 2000). */
function steel(typeId: string) {
  const f = beamProject();
  const id = f.beam({ typeId, start: { x: 0, y: 0, z: 2600 }, end: { x: 4000, y: 0, z: 2600 } });
  const [sec] = f.run('section.create', { start: { x: 2000, y: -1000 }, end: { x: 2000, y: 1000 } });
  const s = f.ed.model.sections[sec as string];
  const cut = () =>
    beamCut(f.ed.model, f.get(id), effectiveFrame(f.ed.model.sectionPresets, s as never), null);
  return { ...f, id, sec: sec as string, cut };
}

const area = (pts: readonly { x: number; y: number }[]) =>
  Math.abs(
    pts.reduce(
      (s, p, i) => s + p.x * (pts[(i + 1) % pts.length]?.y ?? 0) - (pts[(i + 1) % pts.length]?.x ?? 0) * p.y,
      0,
    ),
  ) / 2;

describe('K3 / knihovna profilů', () => {
  it('K3 / profily: plocha průřezu IPE 160, jekl 100/100/5, U 120, L 60×60×6', () => {
    expect(Math.round(profileArea({ kind: 'ipe', tw: 5, tf: 7.4 }, 82, 160))).toBe(1940);
    expect(profileArea({ kind: 'rhs', t: 5 }, 100, 100)).toBe(1900);
    expect(profileParts({ kind: 'u', tw: 7, tf: 9 }, 55, 120)).toHaveLength(3);
    expect(profileArea({ kind: 'l', t: 6 }, 60, 60)).toBe(684);
  });

  it('K3 / profil IPE v řezu: průřez tvaru I (plocha profilu), ve střední podrobnosti vyčerněný', () => {
    const f = steel('beam-type-ipe-160');
    const pieces = f.cut();
    const sh = pieces[0]?.shapes ?? [];
    expect(sh).toHaveLength(1);
    expect(Math.round(area(sh[0]?.outer ?? []))).toBe(1940);
    const prims = drawSection(f.ed.model, f.sec).primitives;
    expect(prims.some((p) => p.kind === 'fill' && p.source.role === 'ocel v řezu')).toBe(true);
  });

  it('K3 / jekl v řezu: obrys s dírou; 3D těleso ze 4 stěn profilu; objem a hmotnost', () => {
    const f = steel('beam-type-rhs-100-5');
    const sh = f.cut()[0]?.shapes[0];
    expect(sh?.holes).toHaveLength(1);
    const solids = beamPartSolids(f.ed.model, f.get(f.id));
    expect(solids).toHaveLength(4);
    expect(solids.flatMap((s) => beamTriangles(s)).length).toBe(48);
    expect(Math.round(beamVolume(f.ed.model, f.get(f.id)) / 1e3)).toBe(7600);
    // 1900 mm² × 4 m × 7850 kg/m³ = 59,66 kg.
    expect(Math.round(beamMass(f.ed.model, f.get(f.id)) * 10) / 10).toBe(59.7);
  });

  it('K3 / typ trámu: tvar a rozměry profilu příkazem, kontrola tloušťek', () => {
    const f = beamProject();
    const [t] = f.run('beamType.create', {
      width: 120,
      height: 240,
      profile: { kind: 'ipe', tw: 6.2, tf: 9.8 },
      materialId: 'mat-steel-s235',
      name: 'IPE 240',
    });
    expect(f.ed.model.beamTypes[t as string]?.profile).toEqual({ kind: 'ipe', tw: 6.2, tf: 9.8 });
    const bad = f.ed.execute('beamType.update', { typeId: t, profile: { kind: 'rhs', t: 80 } });
    expect(bad.ok).toBe(false);
    f.run('beamType.update', { typeId: t, profile: { kind: 'rect' } });
    expect(f.ed.model.beamTypes[t as string]?.profile).toEqual({ kind: 'rect' });
  });

  it('K3 / migrace 50 → 51: stávající typy = plný obdélník, přibude ocel S235 a ocelové profily', () => {
    const { ed } = beamProject();
    const old = {
      ...ed.model,
      schemaVersion: 50,
      beamTypes: {
        a: { id: 'a', name: '80/160', mark: 'T1', width: 80, height: 160, materialId: 'mat-timber-c24' },
      },
      materials: Object.fromEntries(
        Object.entries(ed.model.materials).filter(([k]) => k !== 'mat-steel-s235'),
      ),
    };
    const res = migrate(old, 51, PROJECT_MIGRATIONS);
    const data = (res.ok ? res.data : {}) as {
      beamTypes: Record<string, { profile: unknown }>;
      materials: object;
    };
    expect(data.beamTypes['a']?.profile).toEqual({ kind: 'rect' });
    expect(data.beamTypes['beam-type-ipe-160']?.profile).toEqual({ kind: 'ipe', tw: 5, tf: 7.4 });
    expect(Object.keys(data.materials)).toContain('mat-steel-s235');
  });
});
