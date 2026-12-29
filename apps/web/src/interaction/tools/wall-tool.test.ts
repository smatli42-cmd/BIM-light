// Nástroj Stěna myší a klávesnicí (docs/katalog-kresleni-sten-kotovani.md část 1; fronta 51-2): kliky, čísla,
// Esc, Backspace a Zpět.
import { describe, expect, it } from 'vitest';
import { ends, toolBench } from '../../testing/tool-bench.ts';

const T = 'katalog-kresleni';

function bench() {
  const b = toolBench();
  b.s.setTool('wall');
  const links = () => Object.values(b.s.model.relations).filter((r) => r.kind === 'wall-connection');
  return { ...b, links };
}

describe(`${T} 1: nástroj Stěna, čísla z klávesnice`, () => {
  it(`${T} 1.4: napsaná délka platí přesně ve směru myši, Enter stěnu potvrdí a řetěz pokračuje`, () => {
    const { click, move, type, key, walls, s, links } = bench();
    click(0, 0);
    move(2600, 0);
    type('4000');
    expect(s.tool.tracker()?.[0]).toMatchObject({ label: 'Délka', value: '4000▏', active: true });
    expect(walls()).toHaveLength(0);
    key('Enter');
    expect(ends(walls()[0])).toEqual([0, 0, 4000, 0]);
    expect(s.typed).toEqual({ field: 'len', len: '', ang: '' });
    move(4000, 1700);
    type('1250,5');
    key('Enter');
    expect(ends(walls()[1])).toEqual([4000, 0, 4000, 1250.5]);
    expect(links()).toHaveLength(1);
  });

  it(`${T} 1.4: Tab přepne na úhel (90° = doprava od předchozí stěny), délka zůstane napsaná`, () => {
    const { click, move, type, key, walls, s } = bench();
    click(0, 3000);
    click(4000, 3000);
    move(6000, 3000);
    type('2000');
    key('Tab');
    type('90');
    expect(
      s.tool
        .tracker()
        ?.map((f) => [f.label, f.active])
        .slice(0, 2),
    ).toEqual([
      ['Délka', false],
      ['Úhel', true],
    ]);
    key('Enter');
    expect(ends(walls()[1])).toEqual([4000, 3000, 4000, 1000]);
  });

  it(`${T} 1.4: Backspace maže nejdřív číslice, nula ani prázdné číslo stěnu nekreslí`, () => {
    const { click, move, type, key, walls } = bench();
    click(0, 0);
    move(3000, 0);
    type('55');
    key('Backspace');
    type('00');
    key('Enter');
    expect(ends(walls()[0])).toEqual([0, 0, 500, 0]);
    // Myš na počátku a nulová délka: není co nakreslit.
    move(500, 0);
    type('0');
    key('Enter');
    expect(walls()).toHaveLength(1);
  });

  it(`${T} 2.5: číslo, které délkou být nemůže (0, −500), stěnu podle myši nenakreslí`, () => {
    for (const text of ['0', '-500', '-']) {
      const { click, move, type, key, walls, bad } = bench();
      click(0, 0);
      move(3000, 0);
      type(text);
      key('Enter');
      expect(walls(), text).toHaveLength(0);
      expect(bad(), text).toHaveLength(1);
    }
  });
});

describe(`${T} 1: nástroj Stěna, řetěz a konec`, () => {
  it(`${T} 1.5: klik na první bod obrys uzavře – čtyři stěny, čtyři napojení, řetěz skončí`, () => {
    const { click, walls, links, s, bad } = bench();
    click(0, 0);
    click(5000, 0);
    click(5000, 4000);
    click(0, 4000);
    // Vedle prvního bodu (4 px) se bod chytí na něj.
    click(30, 20);
    expect(walls()).toHaveLength(4);
    expect(ends(walls()[3])).toEqual([0, 4000, 0, 0]);
    expect(links()).toHaveLength(4);
    expect(s.toasts.at(-1)?.text).toBe('Obrys uzavřen.');
    expect(s.tool.tracker()).toBeNull();
    expect(s.tool.id).toBe('wall');
    expect(bad()).toEqual([]);
  });

  it(`${T} 1.5: Esc ukončí řetěz a stěny nechá, druhý Esc vrátí Výběr`, () => {
    const { click, move, type, key, walls, s } = bench();
    click(0, 0);
    click(3000, 0);
    move(3000, 2000);
    type('12');
    key('Escape');
    expect(s.typed.len).toBe('');
    expect(s.tool.tracker()).toBeNull();
    expect(s.tool.id).toBe('wall');
    // Další klik začíná nový řetěz, ne stěnu od starého konce.
    click(0, 4000);
    expect(walls()).toHaveLength(1);
    key('Escape');
    key('Escape');
    expect(s.tool.id).toBe('select');
    expect(walls()).toHaveLength(1);
  });

  it(`${T} 1.5: řetěz ukončí i pravé tlačítko a dvojklik`, () => {
    for (const end of ['right', 'double'] as const) {
      const { click, controller, walls, s } = bench();
      click(0, 0);
      click(3000, 0);
      if (end === 'right') click(3000, 2000, { button: 2 });
      else controller.dblclick({ x: 0, y: 0, button: 0, shift: false, ctrl: false, alt: false });
      expect(walls(), end).toHaveLength(1);
      expect(s.tool.tracker(), end).toBeNull();
    }
  });

  it(`${T} 1.5: Backspace vrátí poslední stěnu a další navazuje na předchozí; Zpět vrátí každou zvlášť`, () => {
    const { click, move, key, walls, s, links } = bench();
    const empty = s.model;
    click(0, 0);
    click(3000, 0);
    click(3000, 2000);
    move(6000, 2000);
    key('Backspace');
    expect(walls()).toHaveLength(1);
    click(3000, 3000);
    expect(ends(walls()[1])).toEqual([3000, 0, 3000, 3000]);
    expect(links()).toHaveLength(1);
    key('Escape');
    key('z', { ctrl: true });
    expect(walls()).toHaveLength(1);
    key('z', { ctrl: true });
    expect(s.model).toBe(empty);
    key('y', { ctrl: true });
    expect(ends(walls()[0])).toEqual([0, 0, 3000, 0]);
  });
});

describe(`${T} 1: nástroj Stěna, strana a metoda`, () => {
  it(`${T} 1: mezerník přehodí stranu nové stěny, referenční čára zůstane pod kliky`, () => {
    const { click, key, walls, s } = bench();
    expect(s.wallSide).toBe('left');
    click(0, 0);
    key(' ');
    click(3000, 0);
    expect(walls()[0]).toMatchObject({ side: 'right' });
    expect(ends(walls()[0])).toEqual([0, 0, 3000, 0]);
  });

  it(`koncepce-rozhrani 2 D: metoda Jedna stěna po druhém kliku skončí a dvě stěny se neřetězí`, () => {
    const { click, walls, s } = bench();
    s.wallMethod = 'single';
    click(0, 0);
    click(3000, 0);
    expect(s.tool.tracker()).toBeNull();
    click(0, 3000);
    expect(walls()).toHaveLength(1);
    click(3000, 3000);
    expect(walls()).toHaveLength(2);
  });

  it(`základ 6: stěna myší a příkazem wall.create je stejná`, () => {
    const { click, move, type, key, walls, wall, s } = bench();
    click(0, 0);
    move(1000, 0);
    type('4000');
    key('Enter');
    const [mouse] = walls();
    key('Escape');
    s.undo();
    wall({ x: 0, y: 0 }, { x: 4000, y: 0 });
    expect({ ...walls()[0], id: '' }).toEqual({ ...mouse, id: '' });
  });
});
