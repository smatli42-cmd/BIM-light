// Šatní tyč s vlastním profilem z editoru (navrh-atyp-nabytek-2 kap. 5 A3 příklad 6, Rozhodl Code 15;
// akceptační list docs/STAV-nabytek-atyp.md A3a).
import { describe, expect, it } from 'vitest';
import { cabinetFittings } from '../cabinet/handles.ts';
import { cabinetRails } from '../cabinet/rails.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const P = 'navrh-atyp-nabytek-2 / A3a příklad 6';

function wardrobe() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1036, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 1 },
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  return { f, id: id as string, c };
}

describe(`${P} – šatní tyč z profilu`, () => {
  it(`${P}: tyč z profilu má jeho rozměr a jméno ve výpisu kování; úprava profilu přepíše všechny tyče`, () => {
    const { f, id, c } = wardrobe();
    const [pid] = f.run('profile.create', { form: 'rhs', dims: { b: 20, h: 40, t: 2 }, name: 'Jekl tyč' });
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ kind: 'fixed', floor: 1700, profileId: pid }],
    });
    const r = cabinetRails(c())[0];
    expect(r?.box).toMatchObject({ dy: 20, dz: 40 });
    expect(cabinetFittings(c()).map((x) => x.name)).toContain('Šatní tyč Jekl tyč, délka 996 mm (2 držáky)');
    f.run('profile.update', { profileId: pid, dims: { b: 25 }, name: 'Jekl 25' });
    expect(cabinetRails(c())[0]?.box.dy).toBe(25);
    expect(cabinetRails(c())[0]?.profile?.name).toBe('Jekl 25');
  });

  it(`${P}: tyč bez profilu je ovál 30 × 15; null profil vrátí; použitý profil smazat nejde`, () => {
    const { f, id, c } = wardrobe();
    const [pid] = f.run('profile.create', { template: 'round-25' });
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ id: 't1', kind: 'fixed', profileId: pid }],
    });
    const r = f.editor.execute('profile.delete', { profileId: pid });
    expect(r.ok ? null : r.error.message).toMatch(/nejde smazat/);
    // Bez profileId zůstane uložený profil (tah tyče, nová výška).
    f.run('cabinet.setRails', { cabinetId: id, path: [], rails: [{ id: 't1', kind: 'fixed', floor: 1500 }] });
    expect(cabinetRails(c())[0]?.profile?.id).toBe(pid);
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ id: 't1', kind: 'fixed', profileId: null }],
    });
    expect(cabinetRails(c())[0]?.box).toMatchObject({ dy: 15, dz: 30 });
    expect(cabinetFittings(c()).map((x) => x.name)[0]).toMatch(/ovál 30 × 15/);
    f.run('profile.delete', { profileId: pid });
    expect(f.model.profiles[pid as string]).toBeUndefined();
  });
});
