// Scénář AI: ochrany a omezení v místě (navrh-situace kap. 7 a 8, etapa S4): AI uloží zjištěné, dotazem je přečte, doplní
// územní plán ručně a seznam vloží na výkres.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const DAY = '2026-12-25';
interface Out {
  place: string | null;
  moved: string | null;
  warning: string;
  rows: {
    kind: string;
    label: string;
    state: string;
    text: string;
    source: string;
    checked: string | null;
  }[];
}

describe('navrh-situace S4: AI pracuje se seznamem ochran', () => {
  it('uložení, dotaz, nezjištěné řádky, ruční doplnění a výkres', () => {
    const c = start();
    room(c);
    const early = c.ai.raw('site.setLimits', { rows: [] });
    expect(early.error?.message).toMatch(/nemá polohu/);
    c.ai.call('project.setGeoreference', {
      sjtskY: 741_600,
      sjtskX: 1_044_000,
      rotationDeg: 0,
      elevationBpv: 250,
    });
    const limits = () => c.ai.call<Out>('site.limits');
    const row = (kind: string) => must(limits().rows.find((r) => r.kind === kind));
    expect(limits().place).toBeNull();
    expect(limits().rows.every((r) => r.state === 'unknown' && r.checked === null)).toBe(true);

    const from = { checked: DAY, origin: 'service' };
    c.ai.call('site.setLimits', {
      rows: [
        { kind: 'zone', state: 'yes', text: 'Vzorová zóna', ...from },
        { kind: 'flood', state: 'no', text: 'mimo', ...from },
        { kind: 'radon', state: 'unknown', text: 'nezjištěno', ...from },
      ],
    });
    expect(limits()).toMatchObject({ place: 'stavba SO 01', moved: null });
    expect(limits().warning).toMatch(/Nenahrazuje vyjádření úřadů/);
    expect(row('zone')).toMatchObject({ state: 'yes', source: 'NPÚ', checked: DAY });
    expect(row('radon').state).toBe('unknown');
    expect(row('nature')).toMatchObject({ state: 'unknown', checked: null });

    const plan = {
      kind: 'plan',
      state: 'info',
      text: 'SV, všeobecně smíšené',
      checked: DAY,
      source: 'územní plán obce',
    };
    c.ai.call('site.setLimits', { rows: [plan] });
    expect(row('plan')).toMatchObject({ text: plan.text, source: 'územní plán obce' });
    expect(row('zone').state).toBe('yes');

    const sheetId = must(c.ai.call<string[]>('situace.placeLimits', {})[0]);
    const list = c.ai
      .call<{ id: string; source: string }[]>('schedule.list')
      .find((d) => d.source === 'site-limits');
    const csv = c.ai.call<string>('schedule.table', { scheduleId: must(list).id, format: 'csv' });
    expect(csv).toContain('Vzorová zóna');
    expect(csv).toContain('Nenahrazuje vyjádření úřadů');
    expect(sheetId).toBeTruthy();
  });
});
