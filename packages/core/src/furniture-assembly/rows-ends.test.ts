// Tah konců, kóty, zapuštění a zamčená lišta u sestavy s víc řadami (navrh-nozky, etapa 2, kap. 6 / 5 a 8).
import { describe, expect, it } from 'vitest';
import { plinthFindings } from './plinth-legs.ts';
import { LEFT, lineOf, RIGHT, room, short, STRAIGHT, type Line } from './rows-fixture.ts';
import { setSharedTempDim, sharedTempDims } from './shared-dims.ts';
import { alongShared, dragSharedEnd, sharedEndGrips } from './shared-ends.ts';
import { sharedLabel, sharedLengths } from './shared-schedule.ts';
import { dragPlinthSetback, plinthSetbackGrip } from './shared-setback.ts';

const P = 'navrh-nozky 6';
const lshape = (extra: object = {}) => lineOf('legs', [...STRAIGHT, RIGHT], extra);
const rail = (l: Line) => short(l.cab(l.plinth));
const xy = (p: { x: number; y: number }) => [Math.round(p.x), Math.round(p.y)];

describe('konce soklu linky do L', () => {
  it(`${P} / 5: začátek leží na první řadě (tah po x), konec na kolmém rameni (tah po y), úchop na desce`, () => {
    const l = lshape();
    const [a, b] = sharedEndGrips(l.f.model, l.plinth);
    expect([a!.dir, Math.round(a!.x), ...xy(a!.at)]).toEqual(['x', 0, 0, 58]);
    expect([b!.dir, Math.round(b!.x), ...xy(b!.at)]).toEqual(['y', -900, 1298, -900]);
    expect(alongShared(l.f.model, l.plinth, { x: 1500, y: -700 }, 'end')).toBeCloseTo(-700, 6);
  });

  it(`${P} / 5: tah konce ramene zkrátí jen rameno, roh a první řada stojí`, () => {
    const l = lshape();
    const d = dragSharedEnd(l.f.model, l.plinth, 'end', -696, { tol: 0 })!;
    expect([d.params, d.length, d.error]).toEqual([{ id: l.plinth, endOffset: -200 }, 700, null]);
    l.f.run('assembly.updateSharedPart', d.params);
    // Rameno 916 → 716, první řada (1256) beze změny.
    expect(rail(l).filter((x) => /^plinth(:2)? /.test(x))).toEqual(['plinth 1256 oi', 'plinth:2 716 oi']);
    // Zpátky na hranu kusu: přichytí se a odsazení je 0.
    const back = dragSharedEnd(l.f.model, l.plinth, 'end', -895, { tol: 10 })!;
    expect(back.params).toMatchObject({ endOffset: 0 });
    expect(back.snap?.label).toMatch(/^hrana A\d+\.\d+$/);
  });

  it(`${P} / 5: dočasná kóta konce ramene měří po y od okraje sestavy a jde přepsat`, () => {
    const l = lshape();
    expect(sharedTempDims(l.f.model, l.plinth).map((d) => [d.key, d.dir, d.value])).toEqual([
      ['start', 'x', 0],
      ['end', 'y', 0],
      ['setback', 'y', 32],
    ]);
    l.f.run('assembly.updateSharedPart', setSharedTempDim(l.f.model, l.plinth, 'end', 150)!.params);
    expect(l.cab(l.plinth).shared).toMatchObject({ startOffset: 0, endOffset: -150 });
    expect(sharedTempDims(l.f.model, l.plinth)[1]!.value).toBe(150);
  });

  it(`${P} / 5: zapuštění se táhne na řadě po ose sestavy a platí pro všechny řady, roh sedí dál`, () => {
    const l = lshape({ returns: 'none' });
    const g = plinthSetbackGrip(l.f.model, l.plinth)!;
    expect([Math.round(g.y), Math.round(g.x0), Math.round(g.x1)]).toEqual([50, 0, 1306]);
    const d = dragPlinthSetback(l.f.model, l.plinth, 0, { tol: 0, exact: 62 })!;
    l.f.run('assembly.updateSharedPart', d.params);
    expect(rail(l)).toEqual(['plinth 1336 -i', 'plinth:2 996 -i']);
  });

  it(`${P} / 6: výpis – délky řad, běžné metry všech lišt i bočních; rovná sestava délky nerozepisuje`, () => {
    const l = lshape();
    expect(sharedLengths(l.cab(l.plinth))).toEqual([1256, 916]);
    // 1256 + 510 + 916 + 510
    expect(sharedLabel(l.cab(l.plinth), l.f.model)).toBe('Sokl (Soklová lišta 3,19 bm)');
    const s = lineOf('legs', STRAIGHT);
    expect(sharedLengths(s.cab(s.plinth))).toEqual([]);
  });
});

it(`${P} / 3 (S8): konec zkrácený odsazením u stěny zůstane bez zalomení`, () => {
  const l = lineOf('legs', STRAIGHT);
  room(l.f, -300, -3000, 4000, 720); // stěna x = -300 až 0, líc u boku
  expect(rail(l).some((x) => x.startsWith('plinth-l'))).toBe(false);
  l.f.run('assembly.updateSharedPart', { id: l.plinth, startOffset: -60 });
  expect(rail(l).some((x) => x.startsWith('plinth-l'))).toBe(false);
});

describe('zamčená lišta (N1-1)', () => {
  const lock = (l: Line, n = 0) =>
    l.f.run('cabinet.setBoard', {
      cabinetId: l.plinth,
      boardId: l.cab(l.plinth).boards[n]!.id,
      locked: true,
    });
  const codes = (l: Line) => plinthFindings(l.f.model, l.cab(l.ids[0]!)).map((x) => x.code);

  it(`${P} / 8: zamčená lišta, u které se změnil roh, hlásí nález; oprava zámek zruší a pokos se přepočte`, () => {
    const l = lineOf('recessed', STRAIGHT);
    lock(l);
    expect(codes(l)).toEqual([]);
    const other = lineOf('recessed', [RIGHT], {}, l.f);
    expect(rail(l)).toEqual(['plinth 1800 --']); // zámek drží
    const [bad] = plinthFindings(l.f.model, l.cab(l.ids[0]!));
    expect([bad?.code, bad?.message]).toEqual([
      'plinth-locked',
      `Zamčená lišta ${l.cab(l.plinth).mark} (sokl) nemá konec podle dnešního rohu (pokos)`,
    ]);
    l.f.run(bad!.fix!.command, bad!.fix!.params);
    expect(rail(l)).toEqual(['plinth 1274 -i']);
    expect(codes(l)).toEqual([]);
    expect(rail(other)).toEqual(['plinth 934 i-']);
  });

  it(`${P} / 8: vedle zamčené lišty se nové kusy nekladou přes ni, ostatní řady se přepočítají`, () => {
    const l = lshape({ returns: 'none' });
    lock(l);
    l.f.run('cabinet.setBoard', {
      cabinetId: l.plinth,
      boardId: l.cab(l.plinth).boards[0]!.id,
      length: 1000,
    });
    expect(rail(l)).toHaveLength(2);
    expect(codes(l)).toEqual([]); // jiná délka je vůle uživatele
  });

  /** Přidá do sestavy levé rameno – řady se přečíslují (rameno je první). */
  const addLeft = (l: Line) => {
    const [x, y, angle, width] = LEFT;
    const [id] = l.f.run('cabinet.create', {
      ...{ storeyId: l.f.storeyId, point: { x, y }, angle, width, height: 820, depth: 560 },
      ...{ plinth: 100, doors: 1, plinthStyle: 'legs' },
    });
    l.f.run('assembly.addMember', { assemblyId: l.aid, memberIds: [id] });
  };

  it(`${P} / 8: rameno přidané před první řadu má svou lištu, i když je lišta první řady zamčená`, () => {
    const l = lineOf('legs', STRAIGHT);
    lock(l);
    const id = l.cab(l.plinth).boards[0]!.id;
    addLeft(l);
    const arm = l.cab(l.plinth).boards.filter((b) => b.orientation === 'side' && b.name === 'sokl');
    expect(arm.map((b) => [Math.round(b.length), b.gen])).toEqual([[916, 'shared:plinth.2']]);
    expect(l.cab(l.plinth).boards.find((b) => b.id === id)).toMatchObject({ locked: true, length: 1700 });
    expect(codes(l)).toEqual(['plinth-locked']);
    // Další přepočet nic nepřidá ani nepřejmenuje.
    const keys = l.cab(l.plinth).boards.map((b) => b.gen);
    l.f.run('assembly.updateSharedPart', { id: l.plinth, height: 90 });
    expect(
      l
        .cab(l.plinth)
        .boards.map((b) => b.gen)
        .sort(),
    ).toEqual([...keys].sort());
  });

  it(`${P} / 8: úpravy lišty zůstanou jí, když se před její řadu přidá rameno`, () => {
    const l = lineOf('legs', STRAIGHT);
    const front = l.cab(l.plinth).boards.find((b) => b.gen === 'shared:plinth')!;
    addLeft(l);
    const now = l.cab(l.plinth).boards.find((b) => b.id === front.id)!;
    expect([now.gen, now.orientation]).toEqual(['shared:plinth:2', front.orientation]);
  });
});
