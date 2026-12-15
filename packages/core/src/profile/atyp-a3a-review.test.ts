// Nálezy kontroly rozdílu A3a (navrh-atyp-nabytek-2 3.2, STAV-nabytek-atyp A3a Rozhodl Code 2–4): otvor přes
// výřez nekonvexního obrysu, překryv otvorů, kóty po odebrání otvoru, prázdný profil u tyče a profil v typu skříně.
import { describe, expect, it } from 'vitest';
import type { Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { ProfileDef } from './types.ts';

const P = 'navrh-atyp-nabytek-2 A3a / kontrola rozdílu';
const sq = (x: number, y: number, a: number, b = a) => ({
  points: [vec(x, y), vec(x + a, y), vec(x + a, y + b), vec(x, y + b)],
});

describe(P, () => {
  it(`${P}: otvor s vrcholy v obrysu U, jehož hrana jde přes výřez, se odmítne; překryv otvorů také`, () => {
    const f = fixture();
    const [pid] = f.run('profile.create', { name: 'U' });
    const u = [
      vec(0, 0),
      vec(60, 0),
      vec(60, 40),
      vec(40, 40),
      vec(40, 10),
      vec(20, 10),
      vec(20, 40),
      vec(0, 40),
    ];
    f.run('profile.addRing', { profileId: pid, ring: { points: u } });
    const over = f.editor.execute('profile.addRing', { profileId: pid, ring: sq(5, 20, 50, 10) });
    expect(over.ok).toBe(false);
    f.run('profile.addRing', { profileId: pid, ring: sq(2, 2, 10) });
    const cross = f.editor.execute('profile.addRing', { profileId: pid, ring: sq(8, 3, 6) });
    expect(cross.ok ? null : cross.error.message).toMatch(/protnout/);
  });

  it(`${P}: odebrání otvoru 1 přečísluje kótu otvoru 2 na otvor 1 a hodnota zůstane`, () => {
    const f = fixture();
    const [pid] = f.run('profile.create', { name: 'Deska' });
    f.run('profile.addRing', { profileId: pid, ring: sq(0, 0, 100, 40) });
    f.run('profile.addRing', { profileId: pid, ring: sq(10, 10, 10) });
    f.run('profile.addRing', { profileId: pid, ring: sq(50, 10, 30, 20) });
    const prof = () => f.model.profiles[pid as string] as ProfileDef;
    const shape = prof().shape;
    const hole = shape.kind === 'drawn' ? shape.contour.holes![1]! : null;
    const xs = hole!.points.map((p) => p.x);
    const [a, b] = [xs.indexOf(Math.min(...xs)), xs.indexOf(Math.max(...xs))];
    f.run('profile.addDim', { profileId: pid, a: { ring: 2, index: a }, b: { ring: 2, index: b }, dir: 'x' });
    f.run('profile.removeRing', { profileId: pid, ring: 1 });
    expect(prof().dims).toMatchObject([{ a: { ring: 1, index: a }, b: { ring: 1, index: b } }]);
    const q = f.editor.query('profile.list', { profileId: pid });
    const d = q.ok ? (q.data as { profile: { dims: { value: number }[] } }) : null;
    expect(d?.profile.dims[0]?.value).toBe(30);
  });

  it(`${P}: prázdný profil tyči přiřadit nejde; profil v typu skříně se počítá jako použitý`, () => {
    const f = fixture();
    const [cid] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 1036, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 1 },
    });
    const [empty] = f.run('profile.create', { name: 'Nic' });
    const r = f.editor.execute('cabinet.setRails', {
      cabinetId: cid,
      path: [],
      rails: [{ kind: 'fixed', profileId: empty }],
    });
    expect(r.ok ? null : r.error.message).toMatch(/nemá tvar/);
    const [pid] = f.run('profile.create', { template: 'round-25' });
    f.run('cabinet.setRails', { cabinetId: cid, path: [], rails: [{ kind: 'fixed', profileId: pid }] });
    f.run('cabinetType.save', { cabinetId: cid, name: 'Šatna typ' });
    f.run('cabinet.setRails', { cabinetId: cid, path: [], rails: [{ kind: 'fixed', profileId: null }] });
    expect((f.model.cabinets[cid as string] as Cabinet).spaces).toBeDefined();
    const del = f.editor.execute('profile.delete', { profileId: pid });
    expect(del.ok ? null : del.error.message).toMatch(/nejde smazat/);
    f.run('profile.update', { profileId: pid, name: 'Kulatina 25 nová' });
    const t = Object.values(f.model.cabinetTypes)[0]!;
    expect(JSON.stringify(t.body.spaces)).toContain('Kulatina 25 nová');
  });
});
