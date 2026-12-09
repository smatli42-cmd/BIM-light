// Testovací scéna – schodiště a zábradlí v půdorysu tenkými čarami (pokyn uživatele 2026-12-09): pod i nad
// rovinou řezu pero 1; stěny a nad nimi otvor ve stropě drží svá pera. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const STAIR_THIN_SCENE: Sample = {
  key: 'schodiste-tenke-cary',
  title: 'Schodiště a zábradlí – v půdorysu tenkými čarami, pod i nad rovinou řezu',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Schodiště do U se zábradlím mezi stěnami. Zkus: 1) půdorys 1.NP – všechny čáry schodiště a zábradlí jsou ' +
    'tenké (pero 1), nad zlomem zůstávají dvojčerchované; stěny kolem jsou tlusté jako dřív. 2) 2.NP – celé ' +
    'schodiště plnou tenkou. 3) Zobrazení ⋯ › Nastavení zobrazení… › Významy čar – řádky „Schodiště a ' +
    'zábradlí“, „… nad rovinou řezu“ a „… zakryté“: změň pero (např. zpět na 3 a 5) v tabulce projektu, nebo ' +
    'jen u jednoho stylu. 4) Klikni na schodiště – info box › Položky kresby ukáže pero a proč. 5) Řez se ' +
    'nezměnil: řezaná deska schodiště je dál tlustě.',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const pts = [vec(0, 0), vec(5000, 0), vec(5000, 3000), vec(0, 3000)];
    pts.forEach((p, i) => c.line(p, pts[(i + 1) % pts.length] ?? p));
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'U-landing',
      origin: vec(900, 850),
      direction: 0,
      turn: 'left',
      width: 1100,
      railings: 'both',
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'medium' });
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    c.run('section.create', { start: vec(-800, 850), end: vec(5800, 850), direction: 'left' });
  },
};
