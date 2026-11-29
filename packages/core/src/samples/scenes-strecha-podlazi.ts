// Testovací scéna k připomínkám uživatele 2026-11-29: domovské podlaží střechy (roof.setStorey) a Del ve 3D.
// Vymyšlený domek: přízemí, podkroví s nadezdívkou; střecha s krovem omylem patří 1.NP. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

const KNEE = 900;

export const ROOF_STOREY_SCENE: Sample = {
  key: 'strecha-podlazi',
  title: 'Domovské podlaží střechy, Del ve 3D',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Domek s podkrovím: sedlová střecha s krovem je omylem v podlaží 1.NP (kreslí se v půdorysu přízemí). Zkus: ' +
    'klikni na střechu → info box › Geometrie › Domovské podlaží → Podkroví: „Ref. čára nad podlahou“ (3900) ' +
    'zůstane a střecha se přesune s podlažím o 3000 výš – i s krovem a nadezdívkou (zkontroluj ve 3D a v Řezu A); ' +
    'Ctrl+Z vrátí. Se zaškrtnutým „Při změně zachovat výšku“ zůstane střecha na místě a odsazení se přepočte na ' +
    '900. Vršek stěny: klikni na nadezdívku podkroví › Výška a úroveň › Vršek – Nepřipojeno, názvy podlaží, ' +
    'K desce, Ke střeše; vyber Nepřipojeno a znovu Ke střeše; příčka podkroví (2200) jde Ke střeše také. Totéž v panelu nástroje Stěna (W). Del ve 3D: ' +
    'Obsah › 3D, klikni na střechu, trám (vpravo vedle domu) nebo stěnu a stiskni Del – Ctrl+Z vrátí.',
  build(c) {
    const [attic] = c.run('storey.create', { name: 'Podkroví', elevation: 3000, height: 2800 });
    if (!attic) return;
    const points = [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)];
    const wall = (storeyId: string, value: number) =>
      c.run('wall.chain', {
        storeyId,
        typeId: c.type('Zdivo 300'),
        points,
        closed: true,
        height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value } },
      });
    wall(c.storeyId, 3000);
    const knee = wall(attic, KNEE);
    const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    const [roofId] = c.run('roof.create', {
      storeyId: c.storeyId,
      typeId,
      outline: points,
      shape: 'gable',
      slope: 40,
      overhang: 500,
      refOffset: 3000 + KNEE,
    });
    if (!roofId) return;
    c.run('wall.attachRoof', { wallIds: knee, roofId });
    // Příčka v podkroví bez vazby ke střeše: v seznamu Vršek má i tak „Ke střeše“ (střecha je nad ní).
    c.line(vec(3000, 300), vec(3000, 7700), {
      storeyId: attic,
      typeId: c.type('Příčka 125'),
      height: { baseStoreyId: attic, baseOffset: 0, top: { kind: 'height', value: 2200 } },
    });
    c.run('roofFrame.create', { roofId, collars: true });
    // Volný trám vedle domu (pergola) – ve 3D je vidět i se střechou, zkouška Del na trámu.
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'beam',
      start: { x: 12000, y: 1000, z: 2500 },
      end: { x: 12000, y: 7000, z: 2500 },
    });
    c.run('section.create', { start: vec(5000, -2000), end: vec(5000, 10000) });
  },
};
