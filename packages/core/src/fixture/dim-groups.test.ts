// Kóty os v sadách, míra od rohu a sušička na pračce (nálezy koordinátora 2026-12-29 k etapě Z5 B; STAV body 65–68).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { drawItemPlan, itemFacts } from '../item/draw-view.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { isFixtureList } from '../schedule/fixture-list.ts';
import { FIXTURE_PICTURE } from './list-picture.ts';
import { dryerPart } from './list-picture.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { sequentialIds } from '../ids/index.ts';
import { otherDimStyles, viewFixtureDims } from './dim-groups.ts';
import { fixtureDims } from './dim-plan.ts';
import { spotOfItem } from './spot.ts';
import { stopName } from './stops.ts';
import { mockupBath } from './test-bath.ts';

const T = 'navrh-zarizovaci-predmety';

describe(`${T} 6: míra začíná v rohu`, () => {
  const stopLeft = (m: Model, id: Id) => must(spotOfItem(m, must(m.items[id])) ?? undefined).stops.left;

  it(`${T} 6: žebřík na kolmé stěně do pásu jen zasahuje – měří se od rohu; vana v rohu dorazem je`, () => {
    const c = mockupBath();
    c.ai.call('item.delete', { itemIds: [c.shower, c.wc, c.basin] });
    // Žebřík na levé stěně 600 od horního rohu, zasahuje do hloubky pračky.
    const place = (template: string, wall: Id, from: string, axis: number) =>
      must(c.ai.call<string[]>('item.place', { template, along: { wall, from, axis } })[0]);
    const ladder = place('towelRadiator', c.left, c.top, 650);
    const washer = place('washer', c.top, 'left', 1050);
    const left = stopLeft(c.ai.model(), washer);
    expect([left.kind, stopName(c.ai.model(), left)]).toEqual(['corner', 'rohu vlevo']);
    // Místo ale žebřík zabírá dál.
    const spots = c.ai.call<{ runs?: unknown }>('item.wallSpots', { wallId: c.top });
    expect(JSON.stringify(spots)).toContain(ladder);
    c.ai.call('item.delete', { itemIds: [ladder] });
    const bath = place('bathtub', c.left, c.top, 850);
    expect(stopLeft(c.ai.model(), washer)).toMatchObject({ kind: 'edge', id: bath });
  });
});

describe(`${T} 4: pračka se sušičkou na sobě jsou dva stroje`, () => {
  const model = () => buildSample(must(findSample('technicka-mistnost')), sequentialIds());
  const washerOf = (m: Model) => must(Object.values(m.items).find((x) => Number(x.params['stack'] ?? 0)));

  it(`${T} 4: v půdorysu je PR a pod ním SU, bez sušičky jen PR`, () => {
    const m = model();
    const view = must(Object.values(m.views)[0]);
    const w = washerOf(m);
    const texts = (it: typeof w) =>
      drawItemPlan(m, it, resolveGraphics(m.display, view, itemFacts(m, it)), view).filter(
        (p) => p.kind === 'text',
      );
    const [pr, su] = texts(w);
    expect(texts(w).map((t) => t.text)).toEqual(['PR', 'SU']);
    // Obě zkratky (písmo 2,5 mm) stojí v 1:50 i 1:100 mezi zády a čárou čela (540 mm od zad).
    const back = w.point.y;
    const from = [must(pr), must(su)].map((t) => Math.abs(t.at.y - back));
    expect(from).toEqual([expect.closeTo(135, 6), expect.closeTo(405, 6)]);
    expect(Number(from[0]) - 125).toBeGreaterThan(0);
    expect(Number(from[1]) + 125).toBeLessThan(540);
    expect(texts({ ...w, params: { ...w.params, stack: 0 } }).map((t) => t.text)).toEqual(['PR']);
  });

  it(`${T} 6: ve výpisu je pračka i sušička, každá se svou výškou, připojením a značkou`, () => {
    const m = model();
    const def = must(Object.values(m.schedules).find(isFixtureList));
    const rows = JSON.stringify(computeSchedule(m, def).rows).replace(/\u00a0/g, ' ');
    expect(rows).toContain('Pračka, na ní sušička');
    expect(rows).toContain('PR1-SU');
    expect(rows).toContain('Sušička na pračce');
    expect(rows).toContain('600 × 600 × 850');
    expect(rows).not.toContain('1 700');
    const id = washerOf(m).id;
    const texts = (row: Id) =>
      FIXTURE_PICTURE.draw(m, row, FIXTURE_PICTURE.defaults)?.primitives.flatMap((p) =>
        p.kind === 'text' ? [p.text] : [],
      );
    expect([texts(id), texts(dryerPart(id))]).toEqual([['PR'], ['SU']]);
  });

  it(`${T} 4: dřez s odkapem má vanu i v hrubé kresbě sady Studie`, () => {
    const m = model();
    const sink = must(
      Object.values(m.items).find((x) => {
        const s = m.itemTypes[x.typeId]?.source;
        return s && 'template' in s && s.template === 'kitchenSink';
      }),
    );
    const view = must(Object.values(m.views).find((v) => m.display.styles[v.styleId]?.detail === 'coarse'));
    const lines = drawItemPlan(m, sink, resolveGraphics(m.display, view, itemFacts(m, sink)), view);
    expect(lines.filter((p) => p.kind === 'line' && p.closed)).toHaveLength(2);
  });
});

describe('zaklady 28: kóty os v každé sadě zvlášť', () => {
  it('zaklady 28: kóty ze Studie v Projektu vidět nejsou, jdou přidat a zase smazat, Studie zůstane', () => {
    const c = mockupBath();
    const styles = c.ai.model().display.styles;
    const styleOf = (name: string) => must(Object.values(styles).find((s) => s.name === name)).id;
    const viewIn = (name: string) =>
      must(c.ai.call<Id[]>('view.create', { storeyId: c.storeyId, styleId: styleOf(name) })[0]);
    const [study, project] = [viewIn('Studie'), viewIn('Projekt')];
    const own = (viewId: Id) => {
      const m = c.ai.model();
      return viewFixtureDims(m, c.roomId, must(m.views[viewId])).length;
    };
    const others = () => otherDimStyles(c.ai.model(), c.roomId, must(c.ai.model().views[project]));
    const n = c.ai.call<Id[]>('fixture.dimension', { roomId: c.roomId, viewId: study }).length;
    expect([own(study), own(project), others()]).toEqual([n, 0, ['Studie']]);
    const state = (viewId: Id) =>
      c.ai.call<{ dims: string }>('fixture.room', { roomId: c.roomId, viewId }).dims;
    expect([state(study), state(project)]).toEqual(['all', 'none']);
    const [storeyId] = c.ai.call<Id[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upstairs = must(Object.values(c.ai.model().views).find((v) => v.storeyId === storeyId)).id;
    expect(() => state(upstairs)).toThrow(/jiného podlaží/);

    c.ai.call('fixture.dimension', { roomId: c.roomId, viewId: project });
    c.ai.call('fixture.dimension', { roomId: c.roomId, viewId: project });
    expect([own(study), own(project), others()]).toEqual([n, n, []]);
    c.ai.call('fixture.dimension', { roomId: c.roomId, viewId: project, remove: true });
    expect([own(study), own(project)]).toEqual([n, 0]);
    c.ai.call('fixture.dimension', { roomId: c.roomId, remove: true });
    expect(fixtureDims(c.ai.model(), c.roomId)).toEqual([]);
  });
});
