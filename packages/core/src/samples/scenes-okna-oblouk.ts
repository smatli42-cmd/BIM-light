// Testovací scéna – okna a dveře v obloukové stěně a hladký oblouk okna ve 3D (připomínky uživatele
// 2026-11-30, okna 2–6: parapet na spodním ostění, oblouk bez čar mezi dílky). Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const WINDOWS_ARC_SCENE: Sample = {
  key: 'okna-oblouk',
  title: 'Okna a dveře v obloukové stěně – ostění, hladký oblouk, výběr ve 3D',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Půlkruhová stěna (poloměr 5 m) s okny a dveřmi: dvoukřídlé okno, okno se zalomeným ostěním, dveře, půlkruhové ' +
    'okno a vpravo okno s rovnoběžným ostěním (ostatní radiální – kolmo k oblouku). Rovná stěna dole má ' +
    'půlkruhové a kulaté okno. Zkus: přidej &3d – líce otvorů sledují oblouk bez zubů, oblouk okna je ' +
    'hladký (ne schody), okno je rovné na tětivě; klik na okno ve 3D ho zbarví barvou výběru celé (rám, ' +
    'křídla, sklo). Info box nahoře píše Okno / Dveře / Otvor podle výběru. U otvoru v oblouku přepni ' +
    '„Ostění v oblouku“ radiálně ↔ rovnoběžně. Parapety (vnitřní deska i vnější plech) leží na ' +
    'spodním ostění, ne ve zdi; obloukový rám, křídlo i ostění nemají čáry mezi dílky oblouku, jen obrys, ' +
    'a jsou hladce stínované. Tvar parapetu: druhé okno (dvoukřídlé) má rovné parapety (přesah od líce ' +
    'v nejvzdálenějším bodě), ostatní (i stejné dvoukřídlé vpravo) podle stěny (soustředné s obloukem) – v info boxu okna „Vnitřní / ' +
    'Vnější parapet“ rovný ↔ podle stěny.',
  build(c) {
    const type = c.type('Obvodová zateplená 465');
    const [arc] = c.run('wall.create', {
      storeyId: c.storeyId,
      typeId: type,
      path: { kind: 'arc', start: vec(10000, 0), end: vec(0, 0), bulge: 1 },
    });
    const wallId = arc as string;
    c.line(vec(0, 0), vec(10000, 0), { typeId: type });
    const put = (template: string, offset: number) => c.run('window.place', { wallId, template, offset });
    const [, t1] = put('okno-1k', 2600);
    if (t1)
      c.run('windowType.update', {
        typeId: t1,
        placement: { ref: 'core', offset: 0 },
        reveals: { exterior: { kind: 'rebate', width: 60, depth: 80 } },
      });
    // Tvar parapetu: dvoukřídlé okno 4,8 m má rovné parapety, ostatní podle stěny (výchozí).
    const [straight2] = put('okno-2k', 4800);
    c.run('opening.setSillShape', { openingIds: [straight2], inner: 'straight', outer: 'straight' });
    put('dvere-1k', 7400);
    put('okno-oblouk', 9600);
    const [par] = put('okno-2k', 12000);
    c.run('opening.update', { openingIds: [par], jambs: 'parallel' });
    const straight = Object.values(c.model.elements).find((e) => e.category === 'wall' && e.id !== wallId)
      ?.id as string;
    c.run('window.place', { wallId: straight, template: 'okno-oblouk', center: vec(3000, 0) });
    c.run('window.place', { wallId: straight, template: 'okno-kulate', center: vec(7000, 0) });
  },
};
