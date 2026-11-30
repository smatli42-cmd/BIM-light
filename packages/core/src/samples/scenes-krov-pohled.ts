// Testovací scéna k opravě zakrývání v pohledu (hlášení uživatele 2026-11-30): krov pod střechou se v pohledu
// nekreslí, vidět zůstane jen to, co střecha nezakryje (paty krokví pod okapem, štítové krokve v přesahu).
// Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import { LENGTH, SPAN, sectionAt, shell } from './krov-frame.ts';
import type { Sample } from './types.ts';

export const KROV_VIEW_HIDDEN: Sample = {
  key: 'krov-pohled-zakryt',
  title: 'Krov v pohledu – střecha zakryje krokve, přední rovina zakryje zadní',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Sedlová střecha s krovem (stojatá stolice) a pultovým vikýřem na zadní straně. Oprava: v pohledu se ' +
    'krokve, vaznice ani zadní vikýř přes střechu nekreslí – zakrývání porovnává hloubku šikmé roviny ' +
    'a trámu v každém bodě výkresu. Zkus: 1) Obsah → Pohledy → Jižní: jen plocha střechy a paty krokví pod ' +
    'okapem. 2) Severní: vikýř s oknem a jeho krokve v přesahu, krov hlavní střechy schovaný. 3) Východní: ' +
    'štít, krajní krokve v přesahu štítu. 4) Řez A: krov za rovinou řezu zevnitř vidět dál.',
  build(c) {
    const { roofId } = shell(c);
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 3000 });
    c.run('dormer.create', {
      roofId,
      point: vec(LENGTH / 2, SPAN - 2000),
      width: 2000,
      frontHeight: 1000,
      window: { template: 'okno-1k' },
    });
    sectionAt(c, LENGTH / 2 - 1500);
  },
};
