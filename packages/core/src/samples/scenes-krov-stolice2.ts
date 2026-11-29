// Testovací scéna – krov podle schématu uživatele (pokyn 2026-11-29: krov, který bude dělat jako první):
// sedlová střecha, stojatá stolice se 2 vaznicemi na sloupcích, vzpěry, dolní a horní kleštiny, hambalek;
// pod pozednicí obyčejná stěna (podezdívka = nadezdívka, ne prvek krovu). Krov z generátoru předvolbou
// standing2 (totéž co tlačítko Předvolba v okně průvodce), příčný řez plnou vazbou.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

const KNEE = 900;

export const KROV_STOLICE2: Sample = {
  key: 'krov-schema',
  title: 'Krov podle schématu – stojatá stolice se 2 vaznicemi, vzpěry, kleštiny, hambalek',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Domek 10 × 8 m s nadezdívkou 900 (podezdívka = stěna pod pozednicí), sedlová střecha 40°, krov z generátoru ' +
    'předvolbou „Stojatá stolice se 2 vaznicemi“: 1 pozednice, 2 krokve, 3 vaznice na sloupcích, 4 kleštiny ' +
    '(dolní u každé strany a horní nad vaznicemi), 5 hambalek, 6 sloupky, 7 vzpěry. Zkus: Obsah → Projekt → ' +
    'Řezy → Řez A (plná vazba). Vyber střechu → info box Krov → Nastavení krovu… → záložka Vaznice: výška ' +
    'vaznic, rozteč plných vazeb, průřez sloupků, vzpěry / kleštiny / hambalek; OK přepočítá krov. ' +
    'Nástroj Trám (J): ve schématu krovu klik na Hambalek nebo Vzpěru přepne roli. Výkaz trámů má role zvlášť.',
  build(c) {
    const wallIds = c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)],
      closed: true,
      height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
    });
    const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    const [roofId] = c.run('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
      shape: 'gable',
      slope: 40,
      overhang: 500,
      refOffset: KNEE,
    });
    if (!roofId) return;
    c.run('wall.attachRoof', { wallIds, roofId });
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 3500, status: 'existing' });
    // Řez plnou vazbou (stanice po 1/3 délky hřebene).
    const beams = Object.values(c.model.elements).filter((e) => e.category === 'beam' && e.role === 'post');
    const post = beams[0];
    const x = post?.category === 'beam' ? post.start.x + 20 : 3333;
    c.run('section.create', { start: vec(x, -1500), end: vec(x, 9500), name: 'Řez A' });
  },
};
