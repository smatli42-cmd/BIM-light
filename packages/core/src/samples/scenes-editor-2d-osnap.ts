// Testovací scéna úchopů F3 a jednoho Přesunout / Kopírovat / Zrcadlit (standard ručního kreslení 2.19,
// STAV-editor-2d ED 45–48, přepínač osnap): stanoviště s popisem pro každý druh úchopu, smíšený výběr stěny
// a 2D kresby a blok „Úchopy“ pro jednorázové zkratky (END, MID…) v příkazovém řádku Editoru 2D.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

export const EDITOR_2D_OSNAP_SCENE: Sample = {
  key: 'osnap',
  title: 'Úchopy F3 a jedno Přesunout / Kopírovat / Zrcadlit',
  kind: 'scena',
  date: '2026-12-16',
  description:
    'Nastavení úchopů jako v AutoCADu: šipka ▾ u F3 ve spodní liště otevře seznam druhů (koncový bod, střed, ' +
    'střed kružnice, kvadrant, průsečík, prodloužení, kolmo, tečna, nejbližší, bod vložení, uzel), Vybrat vše / ' +
    'Zrušit vše; platí v půdorysu, řezu, na výkrese i v Editoru 2D a pamatuje se. V Editoru 2D (blok Úchopy) ' +
    'napiš při kreslení END, MID, CEN, INT, PER, TAN nebo NEA – platí jen pro jeden bod. Dole stěna a čára ' +
    'k vybrání najednou: jedno Přesunout / Kopírovat / Zrcadlit v liště nahoře pohne obojím (jeden krok Zpět).',
  build(c) {
    const draft = (shape: unknown, owner: Record<string, string> = { storeyId: c.storeyId }) =>
      c.run('draft.create', { ...owner, shape })[0] ?? '';
    const line = (a: Vec2, b: Vec2) => draft({ kind: 'line', a, b });
    const text = (at: Vec2, t: string) => draft({ kind: 'text', at, text: t, height: 3.5 });
    // Řada 1: čáry na koncový bod, střed, průsečík a prodloužení; kružnice na střed, kvadrant a tečnu.
    line(vec(0, 0), vec(4000, 0));
    line(vec(2000, -1500), vec(2000, 1500));
    text(vec(0, 2200), 'Vypni Střed: u středu čáry se bod nenabídne');
    line(vec(6000, 0), vec(9000, 0));
    text(vec(6000, 2200), 'Zapni Prodloužení: za koncem čáry tečkovaná pomocná čára');
    draft({ kind: 'circle', center: vec(14000, 0), radius: 1200 });
    text(vec(12500, 2200), 'Střed kružnice, kvadrant, tečna (čára odjinud)');
    text(vec(18000, 0), 'Bod vložení: tento text (INS)');
    // Řada 2: stěna a čára vedle sebe – vyber obojí, Přesunout / Kopírovat / Zrcadlit v liště nahoře.
    c.line(vec(0, -6000), vec(5000, -6000));
    line(vec(0, -7500), vec(5000, -7500));
    text(vec(0, -4800), 'Vyber stěnu i čáru: Přesunout / Kopírovat / Zrcadlit pohne obojím');
    osnapBlock(c);
  },
};

/** Blok pro Editor 2D: dvě čáry a kružnice na jednorázové zkratky (END, MID, CEN, INT, PER, TAN). */
function osnapBlock(c: SampleContext) {
  const [id] = c.run('block.create', { name: 'Úchopy', purpose: 'symbol', units: 'paper' });
  if (!id) return;
  const at = { blockId: id };
  const add = (shape: unknown) => c.run('draft.create', { ...at, shape });
  add({ kind: 'line', a: vec(-20, 0), b: vec(20, 0) });
  add({ kind: 'line', a: vec(0, -15), b: vec(10, 15) });
  add({ kind: 'circle', center: vec(35, 0), radius: 8 });
}
