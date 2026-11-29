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
    'klikni na střechu → info box › Geometrie › Domovské podlaží → Podkroví: střecha zůstane na místě, „Ref. čára ' +
    'nad podlahou“ se přepočte z 3900 na 900, v půdorysu 1.NP zmizí a je v Podkroví; krov, nadezdívka i štíty ' +
    'zůstanou (zkontroluj ve 3D a v Řezu A). Zaškrtni „Při změně zachovat odsazení“ a vrať 1.NP – střecha ' +
    'klesne o výšku podlaží; Ctrl+Z vrátí. Del ve 3D: otevři 3D (Obsah › 3D), klikni na střechu, trám (vpravo vedle domu) nebo ' +
    'stěnu a stiskni Del (nebo Backspace) – smaže se stejně jako v půdorysu, Ctrl+Z vrátí.',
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
