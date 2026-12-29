// Panel schodiště (kontrola panelu a nápovědy 2026-12-29): nález kolize vybere stěnu nebo dveře, volba bez účinku se
// neukáže a u víc schodišť panel řekne, co platí jen prvnímu.
import { buildSample, SAMPLES, sequentialIds, type Model } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';

installPanelDom();
const { SelectedStairInfo } = await import('./StairInfo.tsx');

function openPanel(key: string, pick: (m: Model) => string[]) {
  const sample = SAMPLES.find((x) => x.key === key);
  if (!sample) throw new Error(`Ukázka ${key} chybí`);
  const s = new Session(buildSample(sample, sequentialIds()));
  const stairs = pick(s.model).flatMap((id) => s.model.stairs[id] ?? []);
  return { s, p: panel(() => <SelectedStairInfo s={s} stairs={stairs} />) };
}

describe('STAV-schodiste / kontrola panelu: vybrané schodiště', () => {
  it('schodiste „Kolize“: klik na nález vybere stěnu nebo dveře', () => {
    const { s, p } = openPanel('schodiste-kolize', (m) => Object.keys(m.stairs).slice(0, 1));
    const id = p.show().find((x) => x.startsWith('stair-pick-'));
    expect(id).toBeDefined();
    p.click(id ?? '');
    expect([...s.selection.of('wallIds'), ...s.selection.of('openingIds')]).toHaveLength(1);
  });

  it('přímé schodiště nenabízí „V zalomení“, zalomené ano', () => {
    const shown = (bent: boolean) =>
      openPanel('docasne-koty-prvky', (m) => {
        const st = Object.values(m.stairs).find((x) => x.corners.length > 0 === bent);
        return st ? [st.id] : [];
      })
        .p.show()
        .includes('stair-sel-corner');
    expect([shown(false), shown(true)]).toEqual([false, true]);
  });

  it('u víc schodišť řekne, které části patří jen prvnímu', () => {
    const first = (n: number) =>
      openPanel('docasne-koty-prvky', (m) => Object.keys(m.stairs).slice(0, n))
        .p.show()
        .includes('stair-first-only');
    expect([first(1), first(2)]).toEqual([false, true]);
  });
});
