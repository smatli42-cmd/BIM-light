// Testovací scéna k pokynu uživatele 2026-11-30 (trám v řezu): trám procházející konstrukcí se z jejího řezu
// odečte – šrafa desky, skladby střechy i stěny trám obtéká, trám má obrys a křížek (příčný řez dřevem);
// pozednice a vaznice oříznou krokev. Krov z ručně kreslených trámů (krov-frame.ts), jen příkazy z registru.
import { frame, LENGTH, rafters, sectionAt, SPAN } from './krov-frame.ts';
import type { Sample } from './types.ts';

export const BEAM_IN_SECTION: Sample = {
  key: 'tram-v-rezu',
  title: 'Trám v řezu – šrafa konstrukce obtéká trám, pozednice ořízne krokev',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Krov z pozednic, vaznic a krokví nad stropní deskou; ve stropní desce dřevěný trám podél domu. Zkus: ' +
    '1) Obsah → Řezy → Řez A (rovina vede krokví): šrafa ŽB desky obtéká trám, trám má obrys a křížek; ' +
    'pozednice a vaznice jsou celé, krokev je kolem nich oříznutá (osedlání); skladba střechy obtéká krokev ' +
    'i vaznice. 2) Pravým panelem přepni podrobnost hrubá / střední / jemná – obrys trámu zůstane vždy. ' +
    '3) Posuň trám v desce (info box trámu, výška) – řez se přepočítá.',
  build(c) {
    const f = frame(c);
    rafters(c, f);
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'beam',
      start: { x: 0, y: SPAN / 2 - 1000, z: -125 },
      end: { x: LENGTH, y: SPAN / 2 - 1000, z: -125 },
      vAlign: 'center',
    });
    sectionAt(c, 500);
  },
};
