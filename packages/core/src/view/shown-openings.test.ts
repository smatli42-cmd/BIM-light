// Počet popisek oken a dveří u typu a `visible` v label.list odpovídá skutečné kresbě půdorysů (fronta P3-1).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { labelTypeUsage, openingSpots } from '../label/usage.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { labelList } from '../queries/label-list.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from './draw-view.ts';
import { openingLabelIn } from './shown-openings.ts';

const K = 'fronta P3-1';
const TYPE = 'label-window-circle';

/** Stěna se dvěma okny, popisky oken zapnuté stylem. */
function scene() {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(8000, 0));
  const windows = [2000, 5000].map(
    (x) => f.run('window.place', { wallId, template: 'okno-1k', center: vec(x, 0) })[0]!,
  );
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
  const drawn = () => {
    const ids = drawView(f.model, f.viewId).primitives.flatMap((p) =>
      p.source.role === 'popiska okna' ? [p.source.elementId] : [],
    );
    return windows.map((id) => ids.includes(id));
  };
  const listed = () => {
    const rows = labelList.run(f.model, { storeyId: f.storeyId, target: 'window' }) as {
      elementId: string;
      visible: boolean;
    }[];
    return windows.map((id) => rows.find((r) => r.elementId === id)?.visible);
  };
  const use = () => {
    const u = labelTypeUsage(f.model, TYPE);
    return [u.count, u.hidden];
  };
  return { f, wallId, windows, drawn, listed, use };
}

describe(`${K}: popiska otvoru, kterou výkres nekreslí, se nepočítá`, () => {
  const cases: [string, (s: ReturnType<typeof scene>) => void][] = [
    [
      'okno skryté v pohledu',
      ({ f, windows }) => f.run('view.hideElements', { viewId: f.viewId, elementIds: [windows[0]] }),
    ],
    [
      'okno nad rovinou řezu (čárkovaný obrys)',
      ({ f, windows }) => f.run('opening.setPlanDisplay', { openingIds: [windows[0]], display: 'overhead' }),
    ],
  ];
  it(`${K}: bez úprav kreslí výkres obě popisky`, () => {
    const s = scene();
    expect([s.drawn(), s.listed(), s.use()]).toEqual([
      [true, true],
      [true, true],
      [2, 0],
    ]);
  });
  for (const [name, change] of cases)
    it(`${K}: ${name}`, () => {
      const s = scene();
      change(s);
      expect(s.drawn()).toEqual([false, true]);
      expect(s.listed()).toEqual([false, true]);
      expect(s.use()).toEqual([1, 1]);
    });

  it(`${K}: skrytá stěna vezme popisky obou oken`, () => {
    const s = scene();
    s.f.run('element.setGraphicOverride', { elementIds: [s.wallId], effect: { visible: false } });
    expect([s.drawn(), s.listed(), s.use()]).toEqual([
      [false, false],
      [false, false],
      [0, 2],
    ]);
  });

  it(`${K}: v ukázkách sedí odpověď s kresbou každého půdorysu`, () => {
    let seen = 0;
    for (const key of ['popisky-okna', 'dum', 'pohled-na-strop'].filter((k) => findSample(k))) {
      const m: Model = buildSample(findSample(key)!, sequentialIds());
      for (const v of Object.values(m.views)) {
        const drawn = new Set(
          drawView(m, v.id).primitives.flatMap((p) =>
            p.source.role === 'popiska okna' || p.source.role === 'popiska dveří'
              ? [`${p.source.elementId}|${p.source.role}`]
              : [],
          ),
        );
        const said = Object.values(m.openings).flatMap((o) =>
          openingSpots(m, o)
            .filter((spot) => openingLabelIn(m, v, o, spot))
            .map((spot) => `${o.id}|popiska ${spot === 'door.label' ? 'dveří' : 'okna'}`),
        );
        expect(new Set(said), `${key} ${v.name}`).toEqual(drawn);
        seen += drawn.size;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });
});
