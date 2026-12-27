// AI scénář – vestavné spotřebiče S1–S3 (docs/STAV-nabytek-spotrebice.md): jen JSON voláními založí knihovnu
// obecných typů, doplní výrobce, postaví troubu a myčku do přihrádek skříněk (myčka s integrovaným čelem),
// zjistí hlášku niky dotazem appliance.list, položí varnou desku na pracovní desku (výřez), digestoř nad ni
// a výkaz Spotřebiče; nakonec smaže skříň s troubou – trouba zůstane volně s upozorněním, dostane vlastní
// typ (Duplikovat typ) a vloží se do jiné skříňky bez cesty k přihrádce.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'STAV-nabytek-spotrebice';

interface Row {
  id: string;
  template: string;
  mark: string;
  maker: string;
  cabinet: string;
  nicheMessage: string | null;
  mount: { kind: string; cabinetId?: string; path?: number[] };
}
interface Table {
  rows: { kind: string; cells: Record<string, unknown> }[];
}

describe(`AI scénář: ${P} / spotřebiče v kuchyni`, () => {
  it(`${P} S1–S3 / knihovna, trouba a myčka v přihrádkách, nika, varná deska, digestoř, výkaz`, () => {
    const c = start();
    const [left] = room(c);
    const lib = c.ai.call<string[]>('appliance.library', {});
    expect(lib).toHaveLength(9);
    const types = c.ai.call<{ types: { id: string; template: string }[] }>('item.list', {}).types;
    const oven = must(types.find((t) => t.template === 'oven'));
    c.ai.call('appliance.setType', { typeId: oven.id, maker: 'Výrobce A', code: 'BO-600' });

    const box = { height: 870, depth: 600 };
    const [k1] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 700 },
      width: 600,
      plinth: 100,
      ...box,
    });
    const [k2] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 1318 },
      width: 636,
      plinth: 0,
      ...box,
    });
    c.ai.call('cabinet.splitSpace', { cabinetId: k1, path: [], dir: 'rows' });
    c.ai.call('cabinet.setSpaceSize', { cabinetId: k1, path: [0], size: 590 });
    c.ai.call('cabinet.setSpace', { cabinetId: k1, path: [1], front: 'drawers', drawers: 1 });
    const [t] = c.ai.call<string[]>('item.place', {
      typeId: oven.id,
      mount: { kind: 'slot', cabinetId: k1, path: [0] },
    });
    const [my] = c.ai.call<string[]>('item.place', {
      template: 'dishwasher',
      mount: { kind: 'slot', cabinetId: k2, path: [] },
    });

    let list = c.ai.call<Row[]>('appliance.list', { storeyId: c.storeyId });
    expect(list.map((r) => [r.template, r.nicheMessage])).toEqual([
      ['oven', null],
      ['dishwasher', null],
    ]);
    expect(must(list.find((r) => r.id === t)).maker).toBe('Výrobce A');
    expect(must(list.find((r) => r.id === my)).mount).toMatchObject({
      kind: 'slot',
      cabinetId: k2,
      path: [],
    });

    // Užší nika: skříň K1 o 30 mm širší → trouba hlásí niku.
    c.ai.call('cabinet.setCorpus', { cabinetId: k1, width: 630 });
    list = c.ai.call<Row[]>('appliance.list', { cabinetId: k1 });
    expect(must(list[0]).nicheMessage).toContain('potřebuje niku š 560–568 mm, má 594 mm');
    c.ai.call('cabinet.setCorpus', { cabinetId: k1, width: 600 });

    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: [k1, k2] });
    const [hob] = c.ai.call<string[]>('item.place', {
      template: 'hob',
      storeyId: c.storeyId,
      point: { x: 80, y: 1000 }, // výřez celý v desce (Rozhodl Code J3 2)
      rotation: 90,
    });
    const wts = c.ai.call<{ id: string; cutouts?: { source?: string }[] }[]>('worktop.list', {
      worktopId: wt,
    });
    expect(must(wts[0]).cutouts?.map((x) => x.source)).toEqual([hob]);
    const [hood] = c.ai.call<string[]>('appliance.placeHood', { hobId: hob });
    expect(hood).toBeTruthy();

    const [sch] = c.ai.call<string[]>('schedule.create', { source: 'appliances', name: 'Spotřebiče' });
    const table = c.ai.call<Table>('schedule.table', { scheduleId: sch });
    expect(table.rows.filter((r) => r.kind === 'item').map((r) => r.cells['mark'])).toEqual([
      'DG1',
      'MY1',
      'T1',
      'VD1',
    ]);

    const r = c.ai.raw('selection.delete', { cabinetIds: [k1] });
    expect(r.ok).toBe(true);
    list = c.ai.call<Row[]>('appliance.list', {});
    expect(must(list.find((x) => x.id === t)).mount).toEqual({ kind: 'free' });

    // Připomínky 2026-12-14: vlastní typ trouby pro tento kus, pak klik do skříňky (přihrádku vybere jádro).
    c.ai.call('itemType.duplicate', { typeId: oven.id, itemIds: [t], name: 'Trouba B' });
    const [k3] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 2200 },
      width: 600,
      ...box,
    });
    c.ai.call('cabinet.splitSpace', { cabinetId: k3, path: [], dir: 'rows' });
    c.ai.call('cabinet.setSpaceSize', { cabinetId: k3, path: [0], size: 590 });
    c.ai.call('item.update', { itemId: t, mount: { kind: 'slot', cabinetId: k3 } });
    list = c.ai.call<Row[]>('appliance.list', { cabinetId: k3 });
    expect(list.map((x) => [x.mark, x.mount.path])).toEqual([['T2', [0]]]);
  });

  it('navrh-linka-spotrebice 4 / linka: trouba a myčka přestaví skříňky, hlášky mají opravu, prázdné místo se vrátí', () => {
    const c = start();
    interface Fix {
      label: string;
      commands: { name: string; params: Record<string, unknown> }[];
    }
    type WithFix = Row & { problems: { message: string; fix?: Fix }[] };
    const made = c.ai.call<string[]>('assembly.createRow', {
      ...{ kind: 'kitchen', storeyId: c.storeyId, point: { x: 0, y: 0 }, width: 2400, upper: false },
    });
    const [first, , , last] = made.slice(1, -1);
    const slot = (cabinetId: string | undefined) => ({ mount: { kind: 'slot', cabinetId } });
    c.ai.call('item.place', { template: 'oven', ...slot(first) });
    const [my] = c.ai.call<string[]>('item.place', { template: 'dishwasher', ...slot(last) });
    const problems = () =>
      c.ai.call<WithFix[]>('appliance.list', { storeyId: c.storeyId }).flatMap((x) => x.problems);
    const [end] = problems();
    expect(problems()).toHaveLength(1);
    expect(end?.fix?.label).toBe('Přidat krycí bok');
    for (const k of end?.fix?.commands ?? []) c.ai.call(k.name, k.params);
    expect(problems()).toEqual([]);
    c.ai.call('item.delete', { itemIds: [my] });
    c.ai.call('appliance.restoreCabinet', { cabinetId: last });
    expect(c.ai.raw('appliance.restoreCabinet', { cabinetId: last }).ok).toBe(false);
  });
});
