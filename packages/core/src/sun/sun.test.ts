import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { sjtskToLatLon } from './krovak.ts';
import { localToUtc, sunAngles, sunDirection } from './position.ts';

describe('3D náhled / slunce a stíny: poloha slunce z data, času a místa stavby', () => {
  it('základ 17: S-JTSK → zeměpisné souřadnice (Praha, Brno)', () => {
    const praha = sjtskToLatLon(743000, 1043000);
    expect(praha.lat).toBeCloseTo(50.08, 1);
    expect(praha.lon).toBeCloseTo(14.42, 1);
    const brno = sjtskToLatLon(598500, 1160500);
    expect(brno.lat).toBeCloseTo(49.19, 1);
    expect(brno.lon).toBeCloseTo(16.6, 1);
  });

  it('základ 17: S-JTSK → zeměpisné souřadnice přesně podle vzorového příkladu EPSG (Křovákovo zobrazení)', () => {
    const p = sjtskToLatLon(568990.995, 1050538.634);
    expect(p.lat).toBeCloseTo(50 + 12 / 60 + 32.442 / 3600, 5);
    expect(p.lon).toBeCloseTo(16 + 50 / 60 + 59.179 / 3600, 5);
  });

  it('místní čas: změna času v poslední neděli března a října (2026: 29. 3. a 25. 10.; 2025: 30. 3. a 26. 10.)', () => {
    const hour = (date: string) => new Date(localToUtc(date, '12:00')).getUTCHours();
    expect(['2026-03-28', '2026-03-29', '2026-10-24', '2026-10-25'].map(hour)).toEqual([11, 10, 10, 11]);
    expect(['2025-03-29', '2025-03-30', '2025-10-25', '2025-10-26'].map(hour)).toEqual([11, 10, 10, 11]);
  });

  it('časová rovnice: Praha má pravé poledne 11. 2. ve 12:16:30 a 3. 11. v 11:45:50 SEČ', () => {
    const at = { lat: 50.08, lon: 14.42 };
    expect(sunAngles(Date.parse('2026-02-11T11:16:30Z'), at).azimuth).toBeCloseTo(180, 0);
    expect(sunAngles(Date.parse('2026-11-03T10:45:50Z'), at).azimuth).toBeCloseTo(180, 0);
    // Rovnodennost: v poledne je slunce 90° − zeměpisná šířka.
    expect(sunAngles(Date.parse('2026-03-20T11:09:50Z'), at).altitude).toBeCloseTo(90 - 50.08, 0);
  });

  it('místní čas: léto SELČ (UTC+2), zima SEČ (UTC+1)', () => {
    expect(new Date(localToUtc('2026-06-21', '12:00')).toISOString()).toBe('2026-06-21T10:00:00.000Z');
    expect(new Date(localToUtc('2026-12-21', '12:00')).toISOString()).toBe('2026-12-21T11:00:00.000Z');
  });

  it('Praha 21. 6. v pravé poledne: slunce na jihu asi 63° nad obzorem; v zimě asi 16°', () => {
    const at = { lat: 50.08, lon: 14.42 };
    const noon = (date: string) => Date.parse(`${date}T11:02:00Z`);
    const summer = sunAngles(noon('2026-06-21'), at);
    expect(summer.azimuth).toBeGreaterThan(175);
    expect(summer.azimuth).toBeLessThan(185);
    expect(summer.altitude).toBeCloseTo(63.4, 0);
    const winter = sunAngles(noon('2026-12-21'), at);
    expect(winter.altitude).toBeCloseTo(16.5, 0);
  });

  it('směr ke slunci v osách modelu: azimut 180° = −Y, natočení georeference ho otočí', () => {
    const f = fixture();
    const sun = { shadows: true, mode: 'manual' as const, azimuth: 180, altitude: 0, date: '', time: '' };
    const d = sunDirection(f.model, sun);
    expect([d.x, d.y, d.z].map((v) => Math.round(v * 1000) / 1000)).toEqual([0, -1, 0]);
    const turned = {
      ...f.model,
      project: { ...f.model.project, georef: { ...f.model.project.georef, rotationDeg: 90 } },
    };
    const t = sunDirection(turned, sun);
    expect([t.x, t.y].map((v) => Math.round(v * 1000) / 1000)).toEqual([1, 0]);
  });
});
