// AI scénář: rovina řezu v místě otvoru (pokyn uživatele 2026-12-01, STAV-rovina-rezu) – jen JSON
// voláními nástrojů: okno nad rovinou řezu se řeže ve středu své výšky, nadsvětlík zůstává čárkovaný,
// volba u otvoru pravidlo přepíše.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Plan {
  id: string;
  plan: string;
  planCutHeight: number;
  planLifted?: boolean;
  planDisplay?: string;
}

describe('AI scénář: rovina řezu v místě otvoru', () => {
  it('STAV-rovina-rezu 1–3: výška řezu otvoru v půdorysu, nadsvětlík čárkovaně, volba zobrazení v půdorysu', () => {
    const c = start();
    const bottom = must(room(c)[3]);
    const [high] = c.ai.call<string[]>('window.place', {
      wallId: bottom,
      template: 'okno-1k',
      offset: 600,
      sill: 1500,
    });
    const [top] = c.ai.call<string[]>('window.place', {
      wallId: bottom,
      template: 'okno-kulate',
      offset: 3000,
      sill: 2200,
    });
    const list = () => c.ai.call<Plan[]>('opening.list', { wallId: bottom, viewId: c.viewId });
    const of = (id?: string) => must(list().find((o) => o.id === id));
    expect(of(high)).toMatchObject({ plan: 'cut', planCutHeight: 2100, planLifted: true });
    expect(of(top)).toMatchObject({ plan: 'above', planCutHeight: 1000 });
    c.ai.call('opening.setPlanDisplay', { openingIds: [top], display: 'cut' });
    expect(of(top)).toMatchObject({ plan: 'cut', planCutHeight: 2600, planDisplay: 'cut' });
    c.ai.call('view.setCutPlane', { viewId: c.viewId, height: 1800 });
    expect(of(high)).toMatchObject({ plan: 'cut', planCutHeight: 1800 });
    expect(of(high).planLifted).toBeUndefined();
  });
});
