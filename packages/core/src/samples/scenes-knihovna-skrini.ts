// Testovací scéna vlastní knihovny skříní SK (docs/STAV-nabytek-knihovna.md): kuchyň se skříňkou s troubou
// nad zásuvkou; skříňka se zabalí jako položka knihovny „Spodní 60 trouba“ (sada Kuchyň – spodní) a dvakrát
// vloží příkazem cabinetLibrary.place – ke stěně a volně. Skutečná knihovna je v programu (prohlížeč), scéna ji
// nemění: uložení zkusí uživatel v editoru. Jen příkazy z registru, data vymyšlená.
import { cabinetPackage } from '../cabinet-library/place.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import { entryObject } from '../cabinet-library/file.ts';
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const ENTRY = { id: 'ukazka-spodni-60-trouba', name: 'Spodní 60 trouba', set: 'Kuchyň – spodní' };

/** Skříňka 600 × 870 × 600 zády ke stěně: nahoře trouba, dole zásuvka. */
function ovenCabinet(c: SampleContext): Id {
  const wall = wallNear(c.model, c.storeyId, vec(600, 2800), 1000);
  if (!wall) throw new Error('Scéna knihovna skříní: chybí stěna');
  const [id] = c.run('cabinet.create', {
    wallId: wall.id,
    point: vec(600, 2800),
    width: 600,
    height: 870,
    depth: 600,
    plinth: 100,
    name: 'Spodní s troubou',
  });
  c.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows' });
  c.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 590 });
  c.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'drawers', drawers: 1 });
  c.run('item.place', { template: 'oven', host: { cabinetId: id } });
  return id as Id;
}

export const CABINET_LIBRARY_SCENE: Sample = {
  key: 'knihovna-skrini',
  title: 'Knihovna skříní SK – uložit skříň s troubou, vložit z Moje skříně, aktualizovat z knihovny',
  kind: 'scena',
  date: '2026-12-15',
  description:
    'Kuchyň se skříňkou s troubou (vlevo) a dvěma kopiemi „z knihovny“. Zkus (s ?flags=knihovna-skrini): ' +
    'otevři editor levé skříňky › Uložit do knihovny… › název a sada (Kuchyň – spodní) › Uložit. Nástroj Skříň › ' +
    'Moje skříně › vyber skříňku a klikni ke stěně – vloží se i s troubou. Změň v editoru šířku a ulož znovu ' +
    '(přepsat) – info box kopie ukáže „v knihovně je novější verze“ a Aktualizovat z knihovny ji nahradí; ' +
    'poloha a označení zůstanou. Spravovat…: přejmenovat, sada, smazat, uložit do souboru a nahrát. Knihovna ' +
    'je v programu, otevři nový projekt a vlož skříňku i tam.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
      closed: true,
    });
    const k1 = ovenCabinet(c);
    const package_ = JSON.parse(JSON.stringify(cabinetPackage(c.model, k1))) as ClipPackage;
    const entry = entryObject({ ...ENTRY, version: 1, savedAt: '', package: package_ });
    c.run('cabinetLibrary.save', { cabinetId: k1, itemId: ENTRY.id, name: ENTRY.name, version: 1 });
    const top = wallNear(c.model, c.storeyId, vec(1400, 2800), 1000);
    if (top) c.run('cabinetLibrary.place', { entry, wallId: top.id, point: vec(1400, 2800) });
    c.run('cabinetLibrary.place', { entry, storeyId: c.storeyId, point: vec(1500, 800), angle: 0 });
  },
};
