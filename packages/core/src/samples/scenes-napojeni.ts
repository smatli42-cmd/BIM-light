// Testovací scéna k volbě napojení stěn (hlášení uživatele 2026-11-29): dole řada rohů L zateplených stěn
// ve všech stylech (Automaticky, Pokos, Na tupo, Průběžně, Bez napojení) a roh ŽB × zdivo s pokosem; nahoře
// domek se sedlovou střechou a krovem z generátoru – štíty nad nižšími okapovými zdmi, pozednice končí o
// vnitřní líc štítu. Jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const KNEE = 900;
const STYLES = ['auto', 'miter', 'butt', 'through', 'none'] as const;

/** Roh L: vodorovná stěna do rohu (x, y), svislá z rohu nahoru; styl na konci vodorovné. */
function corner(c: SampleContext, x: number, y: number, style: string, typeA: string, typeB = typeA) {
  const a = c.line(vec(x + 2400, y), vec(x, y), { typeId: c.type(typeA) });
  c.line(vec(x, y), vec(x, y + 2400), { typeId: c.type(typeB) });
  if (style !== 'auto') c.run('wall.setJoinStyle', { wallId: a, end: 'end', style });
}

function house(c: SampleContext, points: Vec2[]) {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    points,
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    outline: points,
    shape: 'gable',
    slope: 40,
    overhang: 500,
    refOffset: KNEE,
  });
  if (!roofId) return;
  c.run('wall.attachRoof', { wallIds, roofId });
  c.run('roofFrame.create', { roofId, collarHeight: 2600 });
}

export const JOIN_STYLE_SCENE: Sample = {
  key: 'napojeni-sten',
  title: 'Napojení stěn v rohu – Pokos, Na tupo, Průběžně; štít nad okapovou zdí, pozednice u štítu',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Dole zleva rohy zateplených stěn: Automaticky, Pokos, Na tupo, Průběžně, Bez napojení a vpravo ŽB × zdivo ' +
    's pokosem (automaticky by ŽB projel celý roh). U Na tupo jde nosná vrstva průběžné stěny jen na líc zdiva ' +
    'druhé stěny, zateplení obejde roh souvisle. Zkus: vyber stěnu → info box › Napojení › Začátek / Konec ' +
    '(rozbalovací seznam), nebo klikni na značku napojení v rohu vybrané stěny – přepne průběžnou stěnu. ' +
    'Nahoře domek se sedlovou střechou, přidej &3d: štítové zdi jdou nad korunou okapových zdí celou ' +
    'tloušťkou až na vnější líc rohu (žádná šikmá plocha pokosu), pozednice končí o vnitřní líc štítu. ' +
    'Řez A vede rohem podél okapové zdi (Obsah → Projekt → Řezy → Řez A). Ctrl+Z vrátí každou změnu.',
  build(c) {
    STYLES.forEach((s, i) => corner(c, i * 4000, -6000, s, 'Obvodová zateplená 465'));
    corner(c, 20000, -6000, 'miter', 'ŽB stěna 200', 'Zdivo 300');
    house(c, [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)]);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(-2000, 250), end: vec(4000, 250), styleId });
  },
};
