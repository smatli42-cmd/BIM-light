// Testovací scéna ke kolu 2 oprav z revize (2026-12-03): kontrola celistvosti modelu a cesty, které ji
// porušovaly – smazání podlaží (06-1), kopie otvoru schodiště (07-1, 18-2), smazání materiálu (13-1),
// označení kopií oken (16-1) a sloučení stěn v uzlu (09-2).
import { electroTypeId } from '../electro/library.ts';
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const INTEGRITY_SCENE: Sample = {
  key: 'kontrola-modelu',
  title: 'Kontrola modelu – celistvost a cesty, které ji porušovaly (kolo 2 oprav z revize)',
  kind: 'scena',
  date: '2026-12-03',
  description:
    'Dům 14 × 6 m, tři podlaží, schodiště s otvorem ve stropě, vpředu stěna rozdělená na dvě části s oknem, ' +
    'dveřmi, vypínačem a značkou typu. Zkus: 1) Nástroj Výběr bez výběru, info box › Kontrola › Zkontrolovat ' +
    'celý model: „Model je v pořádku“. 2) Nastavení podlaží: smaž 3.NP – odmítne se, je na něm zábradlí ' +
    '(dřív zmizelo podlaží a zábradlí osiřelo). 3) 2.NP: vyber otvor ve stropě u schodiště a zkopíruj ho ' +
    'o 6 m doprava – kopie zůstane tam, kam jsi ji dal, a je to samostatný otvor. 4) Zkopíruj přední stěnu ' +
    's oknem O01 a dveřmi D01 o 3 m dolů – kopie mají O02 a D02. 5) Klik na uzel uprostřed přední stěny › ' +
    'Smazat uzel: stěny se sloučí, vypínač i značka typu zůstanou na místě. 6) Nastavení › Materiály: smaž ' +
    'materiál typu trámu (dřevo) – program chce náhradu. 7) Znovu Zkontrolovat celý model: stále v pořádku.',
  build(c) {
    rect(c, 'Zdivo 300', 14000, 6000);
    const storeys = [
      c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0] ?? '',
      c.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 })[0] ?? '',
    ];
    c.run('slab.create', {
      storeyId: storeys[0],
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(0, 0), b: vec(14000, 6000) },
      topOffset: 0,
    });
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(900, 3500),
      width: 1000,
    });
    // 3.NP: jen volné zábradlí – podlaží proto nejde smazat (06-1).
    c.run('railing.create', {
      storeyId: storeys[1],
      segments: [{ kind: 'free', points: [vec(1000, 1000), vec(5000, 1000)] }],
    });
    // Samostatná stěna před domem: okno, dveře, rozdělení v uzlu, vypínač a značka typu na druhé části.
    const wall = c.line(vec(0, -4000), vec(10000, -4000));
    c.run('window.place', { wallId: wall, template: 'okno-1k', offset: 1500 });
    c.run('window.place', { wallId: wall, template: 'dvere-1k', offset: 3500 });
    c.run('wall.split', { wallId: wall, point: vec(6000, -4000) });
    const second = Object.values(c.model.elements).find(
      (e) => e.category === 'wall' && e.id !== wall && e.path.start.y === -4000 && e.path.end.y === -4000,
    );
    if (!second) return;
    c.run('electro.create', { typeId: electroTypeId('switch1'), wallId: second.id, offset: 1500 });
    c.run('wallTag.create', { wallIds: [second.id], viewId: c.viewId });
  },
};
