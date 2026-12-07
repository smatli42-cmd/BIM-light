// Testovací scény etapy K3b (navrh-schodiste-ai-2 tabulka etap K3): návrh tvaru schodiště z prostoru
// (stair.propose, varianta A) a první / poslední stupeň se skladbami podlah (nosná úroveň z desek modelu,
// ukázka U1). Příkazy z registru; návrh je dotaz (čte model), založí se jeho hotovým voláním. Data vymyšlená.
import { vec } from '../geometry/index.ts';
import { proposeStairs } from '../stair/propose.ts';
import type { Sample, SampleContext } from './types.ts';

const L = 4000;
const W = 6000;

/** Hala 4 000 × 6 000 mezi líci zdiva, dveře dole vpravo; dole ŽB 300 + anhydrit 150, nahoře ŽB 250 + dřevo 120. */
function hallWithFloors(c: SampleContext): void {
  const [, , bottom] = c.run('wall.rectangle', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(L, W),
  });
  if (bottom)
    c.run('window.place', { wallId: bottom, template: 'dvere-1k', center: vec(L - 700, 0), sill: 0 });
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  const rect = { a: vec(-300, -300), b: vec(L + 300, W + 300) };
  const slab = (storeyId: string, name: string, topOffset: number) =>
    c.run('slab.create', { storeyId, typeId: c.slabType(name), rect, topOffset });
  slab(c.storeyId, 'ŽB základová deska 300', -150);
  slab(c.storeyId, 'Podlaha anhydrit 150', 0);
  slab(upper, 'ŽB strop 250', -120);
  slab(upper, 'Podlaha dřevěná 120', 0);
}

const SPACE = [vec(0, 0), vec(L, 0), vec(L, W), vec(0, W)];

export const STAIR_PROPOSE_SCENE: Sample = {
  key: 'schodiste-navrh',
  title: 'Schodiště K3b – tvar navržený z prostoru, nosná úroveň podle skladeb podlah',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala 4 000 × 6 000 s podlahami 150 (dole) a 120 (nahoře) na nosných deskách. Schodiště je první varianta, ' +
    'kterou program navrhl dotazem stair.propose (bez nálezů), skladba ŽB deska s obkladem s nosnou úrovní „podle ' +
    'skladby podlahy“. Zkus: 1) Vyber schodiště › Kontrola: „první stupeň nosné konstrukce vyšší o 110 mm, ' +
    'poslední nižší o 80 mm“. 2) 3D / řez: deska dosedá na ŽB pod anhydritem. 3) Typ › Skladba › Zakončení dole: ' +
    'odškrtni Podle skladby podlahy a zadej 100 – Kontrola nabídne opravu. 4) AI: stair.propose {storeyId, space}.',
  build(c) {
    hallWithFloors(c);
    const v = proposeStairs(c.model, {
      storeyId: c.storeyId,
      space: SPACE,
      shapes: ['U-landing', 'L-landing', 'straight'],
      variants: 3,
    }).variants.find((x) => x.ok);
    if (!v) return;
    const [id] = c.run(v.create.command, v.create.args);
    const end = { shape: 'horizontal', auto: true, depth: 0, length: 0 };
    c.run('stair.setAssembly', {
      stairId: id,
      from: 'zb-deska-obklad',
      parts: [{ part: 'body', foot: end, head: end }],
    });
  },
};

export const STAIR_AI_PROPOSE: Sample = {
  key: 'schodiste-ai-navrh',
  title: 'Schodiště K3b – zadání pro AI: „navrhni schodiště do haly“',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Prázdná hala 4 000 × 6 000 s podlahami a stropem, dveře dole vpravo. Zkus v Claude Code s mostem k AI: ' +
    '„otevři ukázku schodiste-ai-navrh a navrhni schodiště do haly – ukaž mi varianty“ – AI zavolá ' +
    'stair.propose (prostor mezi líci stěn), ukáže 3–5 tvarů s n × h/b a vybraný založí hotovým voláním.',
  build(c) {
    hallWithFloors(c);
  },
};

export const STAIR_K3B_SCENES: readonly Sample[] = [STAIR_PROPOSE_SCENE, STAIR_AI_PROPOSE];
