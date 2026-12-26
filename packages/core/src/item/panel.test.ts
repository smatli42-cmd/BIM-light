// Čalouněný panel na kterékoli ploše (docs/STAV-nabytek-atyp.md, akceptační list „Čalouněný panel“ 1–4).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture } from '../testing/fixture.ts';
import { board, boxIn, cabinet, panel } from '../testing/panel.ts';
import { itemShape } from './frame.ts';
import type { FaceMount } from './mount-types.ts';

const N = 'STAV-nabytek-atyp / panel';

describe(`${N} 1: čalouněný panel`, () => {
  it(`${N} 1: výchozí 400 × 400 × 60 s deskou 18, pěnou a potahem a materiály rolí`, () => {
    const f = fixture();
    const id = f.run('item.place', {
      template: 'cushionPanel',
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
    })[0]!;
    const s = itemShape(f.model, f.model.items[id]!)!;
    expect([s.width, s.depth, s.height]).toEqual([400, 60, 400]);
    const info = s.boxes.find((b) => b.cushion)!.cushion!;
    expect(info).toMatchObject({ base: 18, foam: 42, pattern: 'plain', corner: 20 });
    const t = f.model.itemTypes[f.model.items[id]!.typeId]!;
    expect(['fabric', 'foam', 'board'].map((r) => f.model.materials[t.materials[r]!]!.name)).toEqual([
      'Látka potahová',
      'Pěna PUR čalounická',
      'Překližka',
    ]);
  });

  it.each(['plain', 'channelsV', 'channelsH', 'squares', 'diamonds', 'piped'])(
    `${N} 1: vzor %s se vejde do svých rozměrů i se zaoblenými rohy`,
    (pattern) => {
      const f = fixture();
      const id = panel(
        f,
        { kind: 'free' },
        { pattern, width: 600, height: 500, corner: 120 },
        {
          ...{ storeyId: f.storeyId, point: { x: 0, y: 0 } },
        },
      );
      const s = itemShape(f.model, f.model.items[id]!)!;
      const pts = s.boxes.flatMap((b) => b.mesh?.points ?? []);
      const max = (k: 'x' | 'y' | 'z') => Math.max(...pts.map((p) => p[k]));
      expect(max('x')).toBeCloseTo(600, 0);
      expect(max('z')).toBeCloseTo(500, 0);
      expect(max('y')).toBeLessThanOrEqual(60.01);
      // Roh je kulatý: žádný bod potahu neleží blíž k rohu, než dovolí poloměr 120 mm.
      const far = Math.max(...pts.map((p) => Math.hypot(Math.max(0, 120 - p.x), Math.max(0, 120 - p.z))));
      expect(far).toBeLessThanOrEqual(120.5);
      expect(far).toBeGreaterThan(pattern === 'piped' ? 115 : 119);
    },
  );

  it(`${N} 1: plocha potahu počítá se zaoblenými rohy`, () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
    const id = panel(f, { kind: 'free' }, { corner: 100 }, at);
    const info = itemShape(f.model, f.model.items[id]!)!.boxes.find((b) => b.cushion)!.cushion!;
    const line = 4 * 200 + 2 * Math.PI * 100;
    expect(info.area).toBeCloseTo(400 * 400 - (4 - Math.PI) * 1e4 + line * 60, 3);
  });

  it(`${N} 1: moc tenký panel hlásí, kolik zbývá na pěnu`, () => {
    const f = fixture();
    expect(() =>
      panel(f, { kind: 'free' }, { thickness: 20 }, { storeyId: f.storeyId, point: { x: 0, y: 0 } }),
    ).toThrow(/na pěnu zbývá 2 mm/);
  });

  it(`${N} 1: vlastní šablona čalounění jde vložit i jako samostatný předmět`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const [tpl] = f.run('itemTemplate.create', {
      definition: {
        ...{
          name: 'Kulatý polštář',
          markPrefix: 'KP',
          function: 'furniture',
          mounts: ['upholstery', 'free'],
        },
        params: [
          { key: 'width', label: 'Šířka', unit: 'mm', default: 300, min: 100, max: 1000 },
          { key: 'depth', label: 'Tloušťka', unit: 'mm', default: 50, min: 20, max: 100 },
        ],
        roles: [{ key: 'foam', label: 'Pěna' }],
        parts: [
          {
            ...{ id: 'a', name: 'Polštář', role: 'foam', shape: { kind: 'cylinder', axis: 'y' } },
            ...{ x: 0, y: 0, z: 0, dx: 'width', dy: 'depth', dz: 'width' },
          },
        ],
      },
    });
    const side = board(f, cab, 'bok pravý');
    const id = f.run('item.place', {
      template: tpl,
      mount: { kind: 'face', host: { board: [cab, side.id] }, side: 'right' },
    })[0]!;
    expect(boxIn(f, id, cab).x).toEqual([800, 850]);
  });
});

describe(`${N} 2: na kterékoli ploše dílce`, () => {
  const sides: [string, string, string, 'x' | 'y' | 'z', number, number][] = [
    ['bok zvenku', 'bok levý', 'left', 'x', -60, 0],
    ['bok zevnitř', 'bok levý', 'right', 'x', 18, 78],
    ['strop shora', 'strop', 'top', 'z', 900, 960],
    ['strop zespodu', 'strop', 'bottom', 'z', 822, 882],
    ['dno shora', 'dno', 'top', 'z', 18, 78],
  ];
  it.each(sides)(`${N} 2: %s`, (_n, name, side, axis, lo, hi) => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const id = panel(f, { kind: 'face', host: { board: [cab, board(f, cab, name).id] }, side });
    const got = boxIn(f, id, cab)[axis];
    expect(got[0]).toBeCloseTo(lo, 0);
    expect(got[1]).toBeCloseTo(hi, 0);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N} 2: dvířka z obou stran, záda a police`, () => {
    const f = fixture();
    const cab = cabinet(f, 0, { shelves: 1 });
    const door = f.model.cabinets[cab]!.boards.find((b) => b.role === 'door')!;
    const params = { width: 300, height: 300 };
    const out = panel(f, { kind: 'face', host: { board: [cab, door.id] } }, params);
    expect(f.model.items[out]!.mount).toMatchObject({ side: 'front' });
    expect(boxIn(f, out, cab).y[1]).toBeCloseTo(door.y, 0);
    const inner = panel(f, { kind: 'face', host: { board: [cab, door.id] }, side: 'back' }, params);
    expect(boxIn(f, inner, cab).y[0]).toBeCloseTo(door.y + door.thickness, 0);
    const back = f.model.cabinets[cab]!.boards.find((b) => b.role === 'back')!;
    const onBack = panel(f, { kind: 'face', host: { board: [cab, back.id] }, side: 'front' }, params);
    expect(boxIn(f, onBack, cab).y[1]).toBeCloseTo(back.y, 0);
  });

  it(`${N} 2: vzdálenosti od hran platí při pohledu na plochu, levý i pravý bok`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const at = (name: string, side: string) =>
      boxIn(
        f,
        panel(
          f,
          {
            kind: 'face',
            host: { board: [cab, board(f, cab, name).id] },
            side,
            edges: { left: 20, bottom: 100 },
          },
          { width: 200, height: 300 },
        ),
        cab,
      );
    // Na pravý bok se díváš zprava: vlevo je přední hrana. Na levý zleva: vlevo je zadní hrana.
    const [r, l] = [at('bok pravý', 'right'), at('bok levý', 'left')];
    const side = board(f, cab, 'bok pravý');
    expect(r.y[0]).toBeCloseTo(side.y + 20, 0);
    expect(l.y[1]).toBeCloseTo(side.y + side.length - 20, 0);
    expect([r.z[0], l.z[0]]).toEqual([100, 100]);
  });

  it(`${N} 2: otočení v ploše o libovolný úhel – střed zůstane, obálka odpovídá`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const id = panel(
      f,
      { kind: 'face', host: { board: [cab, board(f, cab, 'bok pravý').id] }, angle: 30 },
      { width: 300, height: 100, corner: 0, edge: 3 },
    );
    const b = boxIn(f, id, cab);
    const [w, h] = [300 * Math.cos(Math.PI / 6) + 50, 150 + 100 * Math.cos(Math.PI / 6)];
    expect(b.y[1]! - b.y[0]!).toBeGreaterThan(w - 6);
    expect(b.y[1]! - b.y[0]!).toBeLessThanOrEqual(w + 0.2);
    expect(b.z[1]! - b.z[0]!).toBeGreaterThan(h - 6);
    expect((b.z[0]! + b.z[1]!) / 2).toBeCloseTo(450, 0);
    f.run('item.rotate90', { itemIds: [id] });
    expect((f.model.items[id]!.mount as FaceMount).angle).toBe(120);
  });

  it(`${N} 2: panel jede se skříní při posunu i otočení a přejde na jiný dílec i jinou skříň`, () => {
    const f = fixture();
    const [a, b] = [cabinet(f, 0), cabinet(f, 3000)];
    const id = panel(f, { kind: 'face', host: { board: [a, board(f, a, 'bok pravý').id] } });
    const was = boxIn(f, id, a);
    f.run('cabinet.update', { cabinetId: a, angle: 90, position: { x: 500, y: 700 } });
    expect(boxIn(f, id, a)).toEqual(was);
    f.run('item.update', {
      itemId: id,
      mount: { kind: 'face', host: { board: [b, board(f, b, 'strop').id] } },
    });
    expect(boxIn(f, id, b).z).toEqual([900, 960]);
    expect(f.model.items[id]!.mount).toMatchObject({ side: 'top' });
    f.run('selection.delete', { cabinetIds: [b] });
    expect(f.model.items[id]).toBeUndefined();
  });

  it(`${N} 2: zrcadlení skříně převrátí i panel na ní; Zpět vrátí`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const id = panel(
      f,
      { kind: 'face', host: { board: [cab, board(f, cab, 'bok pravý').id] }, edges: { left: 20 }, angle: 10 },
      { width: 200 },
    );
    const was = boxIn(f, id, cab);
    f.run('selection.transform', {
      cabinetIds: [cab],
      mirror: { a: { x: 5000, y: 0 }, b: { x: 5000, y: 1000 } },
    });
    const now = boxIn(f, id, cab);
    expect(now.x[1]).toBeCloseTo(0, 0);
    expect(now.y).toEqual(was.y);
    expect(now.z).toEqual(was.z);
  });

  it(`${N} 2: panel otočený na boku zůstane po uvolnění i po smazání dílce, jak byl`, () => {
    for (const gone of [false, true]) {
      const f = fixture();
      const [a, ref] = [cabinet(f, 0), cabinet(f, 3000)];
      const host = { board: [a, board(f, a, 'bok pravý').id] };
      const id = panel(f, { kind: 'face', host, angle: 30 }, { width: 300 });
      const box = boxIn(f, id, ref);
      if (gone) f.run('cabinet.deleteBoards', { cabinetId: a, boardIds: [host.board[1]] });
      else f.run('item.update', { itemId: id, mount: { kind: 'free' } });
      expect(f.model.items[id]!.mount).toBeUndefined();
      expect(boxIn(f, id, ref)).toEqual(box);
    }
  });

  it(`${N} 2: strana, kterou dílec nemá, a sklo – chyba řekne, co zadat`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const host = { board: [cab, board(f, cab, 'bok levý').id] };
    expect(() => panel(f, { kind: 'face', host, side: 'top' })).toThrow(
      /„bok levý“ stranu top nemá – zadej left nebo right/,
    );
    expect(() => panel(f, { kind: 'face', host, edges: { left: 1, right: 1 } })).toThrow(
      /zadej left, nebo right/,
    );
    expect(() => panel(f, { kind: 'face', host, u: 2000, v: 0 })).toThrow(/skoro neleží/);
  });
});

describe(`${N} 3–4: přesah a stěna`, () => {
  it(`${N} 3: panel přes dvě skříně vedle sebe drží na jedné a smí ji přesahovat`, () => {
    const f = fixture();
    const [a] = [cabinet(f, 0, { doors: 0 }), cabinet(f, 800, { doors: 0 })];
    const top = board(f, a!, 'strop');
    const id = panel(
      f,
      { kind: 'face', host: { board: [a, top.id] }, edges: { right: -800 } },
      { width: 1500, height: 450 },
    );
    expect(boxIn(f, id, a!).x[1]).toBeCloseTo(top.x + top.length + 800, 0);
  });

  it(`${N} 4: na stěně ve zvolené výšce, jde se stěnou a po jejím smazání zůstane stát s hláškou`, () => {
    const f = fixture();
    const w = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const id = panel(
      f,
      { kind: 'face', host: { wall: w } },
      { width: 1200, height: 500 },
      {
        ...{ point: { x: 1500, y: -100 }, elevation: 520 },
      },
    );
    const it = f.model.items[id]!;
    expect(it.mount).toMatchObject({ side: 'front', u: 1500, v: 770 });
    expect(it.elevation).toBeCloseTo(520);
    const y = it.point.y;
    f.run('selection.move', { wallIds: [w], vector: { x: 0, y: 700, z: 0 } });
    expect(f.model.items[id]!.point.y).toBeCloseTo(y + 700);
    f.run('item.update', { itemId: id, elevation: 600 });
    expect(f.model.items[id]!.elevation).toBeCloseTo(600);
    expect(checkIntegrity(f.model)).toEqual([]);
    f.run('selection.delete', { wallIds: [w] });
    expect(f.model.items[id]!.mount).toBeUndefined();
    expect(f.model.items[id]!.elevation).toBeCloseTo(600);
  });
});
