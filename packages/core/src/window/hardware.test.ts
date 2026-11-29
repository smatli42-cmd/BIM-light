import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { defaultHardware, hardwareText } from './hardware.ts';
import { fillSolidsDetailed, hardwareSolidsAt } from './hardware-solids.ts';
import { projectV52toV53 } from './migrate-v52.ts';
import { previewPlace } from './preview.ts';

function setup(template: string) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(5000, 0));
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  return { f, o: f.model.openings[o as string]!, t: t as string };
}

describe('katalog okna-dveře 6a–6c: kování', () => {
  it('katalog okna-dveře 6a: výchozí kování podle šablony a text pro výpis', () => {
    expect(defaultHardware('door', 'dvere-1k')).toMatchObject({
      handle: 'lever',
      lock: 'key',
      handleHeight: 1050,
      hinges: 2,
    });
    expect(hardwareText(defaultHardware('door', 'dvere-vchodove'))).toBe(
      'madlo, štít, vložka FAB, 3 závěsy, samozavírač',
    );
    expect(defaultHardware('window', 'okno-1k')).toMatchObject({ handle: 'window', ventilation: true });
    expect(hardwareText(defaultHardware('window', 'okno-pevne'))).toBe('');
  });

  it('katalog okna-dveře 6a: kování se mění příkazem a je ve Výpisu oken a dveří', () => {
    const { f, t } = setup('dvere-1k');
    f.run('windowType.update', { typeId: t, hardware: { lock: 'wc', hinges: 3 } });
    expect(f.model.windowTypes[t]!.hardware).toMatchObject({ handle: 'lever', lock: 'wc', hinges: 3 });
    const def = Object.values(f.model.schedules).find((s) => s.source === 'windows')!;
    expect(def.fields).toContain('hardware');
  });

  it('katalog okna-dveře 6b: 3D klika jen v jemné podrobnosti; dveře klika z obou stran ve výšce 1050', () => {
    const { f, o } = setup('dvere-1k');
    const roles = (d: 'medium' | 'fine') =>
      fillSolidsDetailed(f.model, o, d).filter((p) => p.role === 'hardware');
    expect(roles('medium')).toHaveLength(0);
    const hw = roles('fine');
    expect(hw).toHaveLength(6);
    const zs = hw.flatMap((p) => p.mesh.filter((_, i) => i % 3 === 2));
    expect(Math.min(...zs)).toBeGreaterThan(900);
    expect(Math.max(...zs)).toBeLessThan(1200);
    // Editor okna ukazuje kování vždy; pevné okno nemá žádné.
    const fixed = setup('okno-pevne');
    expect(hardwareSolidsAt(previewPlace(fixed.f.model.windowTypes[fixed.t]!))).toHaveLength(0);
  });

  it('základ 9: migrace 52 → 53 doplní kování a sloupec Kování do výpisu', () => {
    const out = projectV52toV53({
      windowTypes: { a: { kind: 'door', library: { itemId: 'dvere-vchodove' } } },
      schedules: { 'schedule-windows': { fields: ['mark'] } },
    }) as {
      windowTypes: Record<string, { hardware: { handle: string } }>;
      schedules: Record<string, { fields: string[] }>;
    };
    expect(out.windowTypes['a']!.hardware.handle).toBe('pull');
    expect(out.schedules['schedule-windows']!.fields).toEqual(['mark', 'hardware']);
  });
});
