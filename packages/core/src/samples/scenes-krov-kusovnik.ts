// Testovací scéna ke kroku krovu S4d (výstupy pro tesaře, 2026-11-30): domek se stojatou stolicí z generátoru
// a výkresy krovu jedním příkazem (roofFrame.drawings) – Půdorys krovu se značkami pozic a popisy, Příčná
// vazba s kótami a značkami; výpis řeziva = výkazy Kusovník krovu a Řezivo po průřezech. Jen příkazy z registru.
import { shell } from './krov-frame.ts';
import type { Sample } from './types.ts';

export const KROV_KUSOVNIK: Sample = {
  key: 'krov-kusovnik',
  title: 'Krov – kusovník, půdorys krovu a příčná vazba (výstupy pro tesaře)',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Stojatá stolice z generátoru a výkresy krovu (info box střechy → Krov → Výkresy krovu). Zkus: 1) Obsah → ' +
    'Pohledy → Půdorys krovu: krov shora, u každého prvku kroužek s číslem pozice a popis (krokev 100/160); ' +
    'u sloupku kroužek vedle. 2) Obsah → Řezy → Příčná vazba: pozice a popisy, kóty os pozednic a sloupků, ' +
    'výškové kóty horních líců. 3) Obsah → Výkazy → Kusovník krovu (pozice, prvek, průřez, délka kusu, počet, ' +
    'délka, objem m³) a Řezivo po průřezech. 4) Klikni na trám – info box ukáže jeho pozici. 5) Panel Vrstvy ' +
    '→ Co je ve stylu vidět → Krov: značky a popisy jde vypnout.',
  build(c) {
    const { roofId } = shell(c);
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 3500 });
    c.run('roofFrame.drawings', { roofId });
  },
};
