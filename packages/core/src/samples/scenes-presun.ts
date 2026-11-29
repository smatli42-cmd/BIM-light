// Testovací scéna K1 (2026-11-29): přesun a kopie s pomocnou čarou pro všechny prvky – místnost s příčkou,
// oknem a stropem, kóta mezi líci, dvojice vaznic se sloupkem oříznutým k vaznici a Řez A napříč vaznicemi.
// Jen příkazy z registru (vymyšlená data).
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const MOVE_COPY_SCENE: Sample = {
  key: 'presun-kopie',
  title: 'Přesun a kopie s pomocnou čarou – všechny prvky, půdorys i řez',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Místnost 8 × 6 m s příčkou, oknem a stropem, zamčená kóta levá stěna – příčka; nahoře dvě vaznice a sloupek oříznutý ' +
    'k vaznici, Řez A napříč nimi. Zkus: vyber příčku, K (Kopie), klikni základní bod na líc příčky (přichytí ' +
    'se i k ní), veď pomocnou čáru – drží 0° / 15° / 30°… a rovnoběžky / kolmice k hranám; napiš 1200, Tab ' +
    '= úhel, Enter. Další kliky = další kopie (v panelu „Další kopie od“ originálu / poslední kopie), Esc ' +
    'končí. M (Přesun) a P (Pole: počet 6, rozteč nebo celková délka, např. 4200) fungují pro stěny, okno, ' +
    'strop, trámy, kótu i místnost. Přesun samotné příčky (nebo levé stěny) se kvůli zamčené kótě odmítne s vysvětlením; obě naráz projdou. Řez A: vyber ' +
    'sloupek, K, klik na jeho konec, napiš 3000 a Enter → kopie se připojí pod druhou vaznici (zakončení k ní); ' +
    'kopie jinam má kolmý řez. Kopie v řezu se drží roviny řezu, v půdorysu výšky. Ctrl+Z vrátí celou operaci.',
  build(c) {
    const t = { typeId: c.type('Zdivo 300') };
    const bottom = c.line(vec(0, 0), vec(8000, 0), t);
    c.line(vec(8000, 0), vec(8000, 6000), t);
    c.line(vec(8000, 6000), vec(0, 6000), t);
    const left = c.line(vec(0, 6000), vec(0, 0), t);
    const part = c.line(vec(3000, 1000), vec(3000, 5000), { typeId: c.type('Příčka 125') });
    c.run('opening.create', { wallId: bottom, offset: 1200, width: 1200, height: 1500, sill: 900 });
    const [dim] = c.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: left, face: 'ref' },
        { wallId: part, face: 'ref' },
      ],
      viewId: c.viewId,
    });
    c.run('dimension.setLocked', { dimensionId: dim, locked: true });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(5000, 1000), b: vec(7500, 5000) },
    });
    const purlin = (y: number) =>
      c.run('beam.create', {
        storeyId: c.storeyId,
        role: 'purlin',
        start: { x: 4000, y, z: 2600 },
        end: { x: 7500, y, z: 2600 },
      })[0] as string;
    const p1 = purlin(1500);
    purlin(4500);
    const [post] = c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'post',
      start: { x: 6000, y: 1500, z: 0 },
      end: { x: 6000, y: 1500, z: 2500 },
    });
    c.run('beam.update', { beamIds: [post], endCut: { kind: 'element', elementId: p1 } });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(6000, -1500), end: vec(6000, 7500), styleId });
  },
};
