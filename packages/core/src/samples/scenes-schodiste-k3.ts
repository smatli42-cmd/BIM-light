// Testovací scény etapy K3 – atyp a kontrola (navrh-schodiste-ai-2 tabulka etap K3, ukázka U4): nástupní
// stupeň podle tvaru nakresleného 2D kresbou (shapeId) a rozšířený zaoblený stupeň (extend / round); schodiště,
// které zasahuje do stěny a do prostoru dveří, s opravami v Kontrole. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { stairHall } from './scenes-schodiste-ai.ts';
import type { Sample, SampleContext } from './types.ts';

const flight = (x0: number, x1: number, y0: number, y1: number) => ({
  kind: 'flight',
  left: [vec(x0, y0), vec(x0, y1)],
  right: [vec(x1, y0), vec(x1, y1)],
});

/** Hala 2 600 × 5 200 (1.NP → 2.NP 3 100) a přímé schodiště podél levé stěny od y 400. */
function hallStair(c: SampleContext): string {
  stairHall(c, { length: 2600, width: 5200, height: 3100 });
  const [id = ''] = c.run('stair.create', {
    storeyId: c.storeyId,
    footprint: [flight(0, 1000, 400, 5000)],
    railings: 'right',
  });
  return id;
}

export const STAIR_CUSTOM_STEP_SCENE: Sample = {
  key: 'schodiste-atyp',
  title: 'Schodiště K3 – nástupní stupeň podle nakresleného tvaru (atyp)',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala s přímým schodištěm podél levé stěny; první stupeň má obrys podle uzavřené čáry nakreslené 2D kresbou ' +
    '(rozšířený do haly a zaoblený) – „ukázat místo popsat“. Zkus: 1) Půdorys – obrys prvního stupně, bok ramene ' +
    'začíná až za ním; 3D – plný blok od podlahy. 2) Vyber schodiště › Atyp stupně: stupeň 1 – Obrys z kostry ' +
    '(zpět), pak Vpravo 300 a Zaoblení 250. 3) Tvar z 2D kresby – vyber čáru nad stupněm. 4) Zámek: odškrtni ' +
    'a změň v Dělení počet výšek – obrys jde se stupněm. 5) AI: input.shapes {stairId} → stair.setStep {step: 1, ' +
    'shapeId}.',
  build(c) {
    const [id, shape] = hallWithShape(c);
    c.run('stair.setStep', { stairId: id, step: 1, shapeId: shape, lock: true });
  },
};

/** Hala se schodištěm a uzavřeným tvarem nakresleným nad prvním stupněm; vrátí [schodiště, tvar]. */
function hallWithShape(c: SampleContext): [string, string] {
  const id = hallStair(c);
  // Tvar prvního stupně: 350 do haly, 150 dopředu, zaoblený vnější přední roh (bulge = tan 22,5°).
  const back = 400 + 4600 / 17;
  const [shape = ''] = c.run('draft.create', {
    storeyId: c.storeyId,
    shape: {
      kind: 'polyline',
      path: {
        points: [vec(0, 250), vec(1100, 250), vec(1350, 500), vec(1350, back), vec(0, back)],
        bulges: [0, Math.tan(Math.PI / 8), 0, 0, 0],
        closed: true,
      },
    },
  });
  return [id, shape];
}

export const STAIR_AI_CUSTOM_STEP: Sample = {
  key: 'schodiste-ai-atyp',
  title: 'Schodiště K3 – zadání pro AI: první stupeň podle nakreslené křivky',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala s přímým schodištěm a uzavřenou čárou nakreslenou 2D kresbou nad prvním stupněm (stupeň zatím bez ' +
    'obrysu). Zkus v Claude Code s mostem k AI: „otevři ukázku schodiste-ai-atyp a udělej první stupeň podle ' +
    'nakreslené křivky“ – AI najde tvar dotazem input.shapes (leží nad stupněm 1) a předá jeho id ' +
    '(stair.setStep › shapeId); tvar nepřekresluje. Ručně: Atyp stupně › Tvar z 2D kresby.',
  build(c) {
    hallWithShape(c);
  },
};

export const STAIR_CLASH_SCENE: Sample = {
  key: 'schodiste-kolize',
  title: 'Schodiště K3 – kolize se stěnou a s prostorem dveří, opravy v Kontrole',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Hala s dveřmi v dolní stěně; přímé schodiště podél pravé stěny zasahuje 100 mm do zdi a jeho první stupně ' +
    'stojí v prostoru před dveřmi. Zkus: 1) Vyber schodiště › Kontrola: „zasahuje do stěny … o 100 mm“ ' +
    's opravou „posunout o 101 mm od stěny“ a „stupně 1–… v prostoru dveří“ s posunem, který prostor uvolní – ' +
    'každá oprava je vyzkoušená nanečisto (nevede do jiné stěny). 2) Klikni na opravu, Ctrl+Z ji vrátí. ' +
    '3) Hloubku prostoru dveří (1 000) mění sada pravidel (doorClearance). 4) AI: stair.check → fixes.',
  build(c) {
    stairHall(c, { length: 2600, width: 5200, height: 3100 });
    c.run('stair.create', {
      storeyId: c.storeyId,
      footprint: [flight(1700, 2700, 400, 5000)],
      railings: 'left',
    });
  },
};

export const STAIR_K3_SCENES: readonly Sample[] = [
  STAIR_CLASH_SCENE,
  STAIR_CUSTOM_STEP_SCENE,
  STAIR_AI_CUSTOM_STEP,
];
