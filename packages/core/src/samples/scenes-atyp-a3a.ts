// Testovací scéna atypu A3a (navrh-atyp-nabytek-2 kap. 5, STAV-nabytek-atyp.md): knihovna profilů – vlys ze
// šablony upravený na 60 mm, nakreslený profil tyče 40 × 20 s otvorem a řídicí kótou, ocelová trubka
// z parametrů; šatna A31 s tyčí z vlastního profilu. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Nakreslený profil tyče 40 × 20 se zaoblenými konci (oblouky) a otvorem ø 8, kóta výšky 20. */
function drawnRail(c: SampleContext): Id {
  const [id] = c.run('profile.create', { name: 'Tyč ovál 40 × 20' });
  const pid = id as Id;
  const outline = [vec(10, 0), vec(30, 0), vec(30, 20), vec(10, 20)];
  c.run('profile.addRing', { profileId: pid, ring: { points: outline, bulges: [0, 1, 0, 1] } });
  c.run('profile.addRing', { profileId: pid, ring: { points: [vec(24, 10), vec(16, 10)], bulges: [1, 1] } });
  c.run('profile.addDim', { profileId: pid, a: { ring: 0, index: 1 }, b: { ring: 0, index: 2 }, dir: 'y' });
  return pid;
}

export const ATYP_A3A_SCENE: Sample = {
  key: 'atyp-a3a',
  title: 'Atyp A3a – knihovna profilů a šatní tyč s vlastním profilem',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Knihovna profilů projektu: Vlys 60 (šablona vlysu 70 × 20 přepsaná na šířku 60), nakreslená Tyč ovál ' +
    '40 × 20 s otvorem a kótou výšky a Trubka 30 × 2 z parametrů. Šatna A31 má tyč z profilu Tyč ovál. ' +
    'Zkus: pravý panel › Profily – vyber profil, klikni na číslo kóty a přepiš ho (tvar se natáhne), ' +
    'nakresli nový profil (Nový ▾ › Prázdný, lomená čára, délky číslem + Enter, klik na první bod uzavře; ' +
    'tvar uvnitř = otvor), Ctrl+Z. Vyber skříň › Upravit v editoru › tyč › Profil. Editor značky předmětu ' +
    'kreslí na stejné ploše.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-300, -300), vec(1800, -300), vec(1800, 1500), vec(-300, 1500)],
      closed: true,
    });
    const [vlys] = c.run('profile.create', { template: 'vlys-70x20', name: 'Vlys 60' });
    c.run('profile.setDimValue', { profileId: vlys as Id, dimId: 'width', value: 60 });
    const rail = drawnRail(c);
    c.run('profile.create', { form: 'tube', dims: { d: 30, t: 2 }, name: 'Trubka 30 × 2' });
    const [cab] = c.run('cabinet.create', {
      storeyId: c.storeyId,
      point: vec(200, 600),
      ...{ width: 1000, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0 },
      mark: 'A31',
      name: 'Šatna – vlastní tyč',
    });
    c.run('cabinet.setRails', {
      cabinetId: cab as Id,
      path: [],
      rails: [{ kind: 'fixed', profileId: rail }],
    });
  },
};
