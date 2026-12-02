// Testovací scéna – čtyři konstrukce schodiště (připomínka uživatele 2026-12-02): monolitické, trámové
// (schodnicové), konzolové (stupně vetknuté do stěny) a s bočními schodnicemi vedle sebe, každé se zábradlím
// na volné straně. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

const KEYS = ['zb-170-290', 'schodnicove', 'konzolove', 'bocni-schodnice'] as const;

export const STAIR_STRUCTURE_SCENE: Sample = {
  key: 'schodiste-konstrukce',
  title: 'Schodiště – čtyři konstrukce: monolitické, schodnicové, konzolové, s bočními schodnicemi',
  kind: 'scena',
  date: '2026-12-02',
  description:
    'Čtyři rovná schodiště z 1.NP do 2.NP vedle sebe. Zkus: 1) 3D – ŽB deska, středová zubová schodnice pod ' +
    'dřevěnými nášlapy, dřevěné stupně vetknuté do zdi, ocelové boční schodnice s nášlapy mezi nimi. 2) Vyber ' +
    'schodiště – Instance › Typ a konstrukce: přepni typ, konstrukce se ve 3D, řezu i půdorysu hned změní. ' +
    '3) Půdorys v jemné podrobnosti – boční schodnice plně, schodnice pod stupni čárkovaně. 4) Typ › Nášlapy, ' +
    'Schodnice, Podesta; Editor typů › Schodiště › Nový typ z knihovny. 5) Kontrola ČSN je dole v info boxu; ' +
    'u konzolového hlásí stěnu pro vetknutí. 6) Řez A – nášlapy, schodnice a deska se šrafou svého materiálu.',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    // Stěna podél konzolového schodiště (třetí): stupně se do ní vetknou samy.
    c.line(vec(-500, 2 * 2000 + 650), vec(6000, 2 * 2000 + 650));
    KEYS.forEach((from, i) => {
      const [typeId] = c.run('stairType.create', { from });
      c.run('stair.createPreset', {
        storeyId: c.storeyId,
        shape: 'straight',
        origin: vec(0, i * 2000),
        typeId,
        railings: from === 'konzolove' ? 'right' : 'both',
      });
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(2500, -1000), end: vec(2500, 7000), direction: 'right' });
  },
};
