// Testovací scéna „kuchyňská linka v panelu sestavy“ (docs/maketa-menu-nabytku.md, etapa 6): linka u stěny a linka do L
// jako sestavy s deskou, spoji, rohem a spotřebiči, šatní stěna a jediná skříňka bez desky. Vymyšlené rozměry, jen
// příkazy z registru.
import { vec } from '../geometry/index.ts';
import { worktopCornerPoints } from '../worktop/corner-points.ts';
import type { Sample, SampleContext } from './types.ts';

/** Věc na pracovní desku nad kus `cabinet`, `u` od jeho levé strany a `v` od jeho čela. */
function onTop(c: SampleContext, worktop: string | undefined, template: string, cabinet: string | undefined) {
  const mount = { kind: 'face', side: 'top', host: { worktop, cabinet }, u: 300, v: 290 };
  return c.run('item.place', { template, mount })[0];
}

/** Linka 3 m u stěny: dřez, varná deska s digestoří, trouba pod ní, rovný spoj a zaoblený roh desky. */
function straight(c: SampleContext, wallId: string | undefined): void {
  const made = c.run('assembly.createRow', { kind: 'kitchen', wallId, point: vec(2200, 3900), width: 3000 });
  const [id, , sink, , hob, , , , , over] = made;
  const top = made.at(-1);
  onTop(c, top, 'sink', sink);
  c.run('selection.delete', { cabinetIds: [over] });
  c.run('appliance.placeHood', { hobId: onTop(c, top, 'hob', hob) });
  c.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: hob } });
  c.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth' });
  c.run('worktop.update', { worktopId: top, joints: [1800], overhang: { right: 20 } });
  // Pravý přední roh desky: nejdál vpravo a nejblíž k místnosti.
  const w = top ? c.model.worktops[top] : undefined;
  const at = w && worktopCornerPoints(c.model, w).sort((p, q) => q.at.x - q.at.y - p.at.x + p.at.y)[0]?.at;
  c.run('worktop.setCorners', { worktopId: top, corners: [{ at, radius: 60 }] });
}

/** Linka do L: druhá řada stojí kolmo, deska má roh ke spojení na pokos nebo na tupo. */
function corner(c: SampleContext): void {
  const at = { storeyId: c.storeyId, upper: false };
  const a = c.run('assembly.createRow', { ...at, kind: 'kitchen', point: vec(700, 0), width: 1800 });
  const row = a.slice(1, -1);
  const side = [0, 600].map(
    (y) =>
      c.run('cabinet.createFromTemplate', {
        ...{ template: 'kitchen-base', storeyId: c.storeyId, point: vec(1940, -y), angle: 270 },
        ...{ width: 600, depth: 560, height: 862 },
      })[0],
  );
  c.run('worktop.delete', { worktopIds: [a.at(-1)] });
  c.run('assembly.addMember', { assemblyId: a[0], memberIds: side });
  c.run('worktop.create', { cabinetIds: [...row, ...side] });
}

export const LINKA_SCENE: Sample = {
  key: 'linka',
  title: 'Kuchyňská linka, linka do L a šatní stěna v panelu sestavy',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Kuchyňská linka u stěny jako jedna sestava (3 m, dřez, varná deska s digestoří, trouba, společný sokl, spoj desky ' +
    '1800 od levého konce, zaoblený roh), linka do L s rohem desky, šatní stěna ze tří skříní a samostatná skříňka bez ' +
    'desky. Zkus: dvojklik na linku, Kusy › vyber kus a Doprava; vyber desku › Rohy a Spoje; ' +
    'Společné díly › Krycí deska a ukaž první a poslední kus. Samostatná skříňka › Vestavby › Pracovní deska založí ' +
    'sestavu sama. Linka u stěny › Nastavit › Kóty a výkres › Výkres obkladu stěny. AI: „dej ke stěně kuchyňskou linku 3 m a dřez vyměň s první skříňkou“.',
  build(c) {
    const walls = c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 0), vec(0, 4000), vec(8600, 4000), vec(8600, -2500), vec(0, -2500)],
      closed: true,
    });
    c.run('room.create', { storeyId: c.storeyId, point: vec(4000, 1800), name: 'Kuchyně' });
    straight(c, walls[1]);
    corner(c);
    const at = { storeyId: c.storeyId };
    c.run('assembly.createRow', { ...at, kind: 'wardrobe', point: vec(4800, 3200), width: 2700 });
    c.run('cabinet.createFromTemplate', { ...at, template: 'kitchen-base', point: vec(5200, 0), mark: 'K9' });
  },
};
