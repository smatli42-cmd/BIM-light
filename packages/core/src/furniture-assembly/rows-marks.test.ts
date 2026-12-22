// Označení stejných skříní v sestavě s víc řadami (navrh-nozky, etapa 2; STAV-interier „Označení po druzích“):
// zalomený sokl na volném konci, rameno linky ani ostrůvek stejné skříně nerozliší a kopii z knihovny neoznačí.
import { describe, expect, it } from 'vitest';
import { contentHash } from '../atyp-library/content-hash.ts';
import { cabinetLegs } from '../cabinet/leg-clear.ts';
import { cabinetTypeKeys } from '../furniture/type-key.ts';
import { plinthFindings } from './plinth-legs.ts';
import { BACK, lineOf, RIGHT, room, short, STRAIGHT, type Line, type PlinthKind } from './rows-fixture.ts';

const P = 'navrh-nozky 6';
const KINDS: readonly PlinthKind[] = ['legs', 'flush', 'recessed'];
/** Podřízená čísla kusů (A05.2 → 2). */
const subs = (l: Line) => l.ids.map((id) => l.cab(id).mark.split('.')[1]);
const keys = (l: Line) => new Set(l.ids.map((id) => cabinetTypeKeys(l.f.model).get(id))).size;

/** Očekávaná označení: rameno L a ostrůvek. Kde sokl obchází bok, je bok zkrácený a skříň se vyrobí jinak. */
const MARKS: Readonly<Record<PlinthKind, readonly [string[], string[]]>> = {
  legs: [
    ['1', '1', '1'],
    ['1', '1', '1', '1'],
  ],
  flush: [
    ['1', '2', '3'],
    ['1', '2', '1', '2'],
  ],
  recessed: [
    ['1', '1', '1'],
    ['1', '2', '1', '2'],
  ],
};

describe('označení stejných skříní v řadách', () => {
  it.each(KINDS)(
    `${P} / 8: linka do L a ostrůvek – stejná označení mají skříně, které se vyrobí stejně (sokl %s)`,
    (kind) => {
      [
        [...STRAIGHT, RIGHT],
        [...STRAIGHT, ...BACK],
      ].forEach((places, i) => {
        const l = lineOf(kind, places);
        expect(short(l.cab(l.plinth)).length).toBeGreaterThan(1);
        const want = MARKS[kind][i] as string[];
        expect([keys(l), [...subs(l)].sort()]).toEqual([new Set(want).size, [...want].sort()]);
      });
    },
  );

  it(`${P} / 8: nožky odsunuté u volného konce skříň neodliší, ruční odsazení nožek ano`, () => {
    const l = lineOf('legs', [...STRAIGHT, RIGHT]);
    const side = (id: string) => Math.min(...cabinetLegs(l.f.model, l.cab(id))!.points.map((q) => q.x));
    // Stejný výrobek, jen nožky na stavbě uhnou liště: na volném konci 90, uvnitř řady 50.
    expect([side(l.ids[0]!), side(l.ids[1]!)]).toEqual([90, 50]);
    l.f.run('cabinet.setCorpus', { cabinetId: l.ids[1], legs: { side: 90 } });
    expect(subs(l)).toEqual(['1', '2', '1']);
  });

  it(`${P} / 8: stěna u volného konce změní sokl, ale ne označení ani otisk sestavy z knihovny`, () => {
    const l = lineOf('legs', STRAIGHT);
    const [hash, before] = [contentHash(l.f.model, l.aid), short(l.cab(l.plinth))];
    room(l.f, -300, -3000, 4000, 720);
    expect(short(l.cab(l.plinth))).not.toEqual(before);
    expect(contentHash(l.f.model, l.aid)).toBe(hash);
    expect(subs(l)).toEqual(['1', '1']);
  });

  it(`${P} / 8 (N1-2): v lince do L stojí nožky za společnou lištou i u skříňky bez dvířek a bez nálezu`, () => {
    const l = lineOf('legs', [...STRAIGHT, RIGHT]);
    l.f.run('cabinet.setCorpus', { cabinetId: l.ids[1], doors: 0 });
    for (const id of l.ids) expect(plinthFindings(l.f.model, l.cab(id))).toEqual([]);
    // Lišta posunutá dozadu do nožek: hlásí to každá skříň, které se týká.
    l.f.run('assembly.updateSharedPart', { id: l.plinth, overhang: 60 });
    const codes = l.ids.map((id) => plinthFindings(l.f.model, l.cab(id)).map((x) => x.code));
    expect(codes).toEqual([['leg-before-plinth'], ['leg-before-plinth'], ['leg-before-plinth']]);
  });
});
