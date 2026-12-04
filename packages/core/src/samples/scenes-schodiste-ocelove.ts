// Testovací scéna – venkovní ocelové schodiště (katalog-schodiste 9b, etapa S5a, cílový vzor uživatele):
// do L s podestou z terénu (1.NP) na balkon ve 2.NP. Ocelové boční schodnice, otevřené dřevěné stupně, podesta
// rámem, jeden sloupek pod vnějším rohem podesty s patkou, betonová patka pod nástupem, zábradlí s vodorovnými
// lanky kotvené z boku po obou stranách. Vedle druhé schodiště se středovou zubovou schodnicí (jako na
// vizualizaci), zábradlí na něm kotvené shora na nášlapy.
// Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { stairGeometry } from '../stair/geometry.ts';
import type { Sample, SampleContext } from './types.ts';

function steelStair(c: SampleContext, from: string, x: number, railingTypeId: string | undefined): string {
  const [typeId] = c.run('stairType.create', { from });
  const [stairId = ''] = c.run('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'L-landing',
    origin: vec(x, -4500),
    direction: 90,
    turn: 'right',
    typeId,
    width: 900,
    baseOffset: 150,
    railings: 'both',
    ...(railingTypeId ? { railingTypeId } : {}),
    startFooting: { length: 1100, width: 500, height: 150 },
  });
  // Sloupek pod vnějším rohem podesty (výchozí bod příkazu), spodek k terénu, s patkou.
  c.run('stair.addSupport', { stairId, bottomOffset: 150, footing: true });
  return stairId;
}

export const STAIR_STEEL_SCENE: Sample = {
  key: 'schodiste-ocelove',
  title: 'Schodiště – venkovní ocelové: boční schodnice, sloupek pod podestou, patky (S5a)',
  kind: 'scena',
  date: '2026-12-04',
  description:
    'Dvě venkovní ocelová schodiště do L z terénu do 2.NP. Zkus: 1) 3D – boční ocelové schodnice, otevřené ' +
    'dřevěné stupně, podesta rámem, ocelový sloupek pod rohem podesty na betonové patce, betonový blok pod ' +
    'nástupem; vedle středová zubová schodnice. 2) Vyber schodiště – úchop sloupku (čtvereček pod podestou) ' +
    'táhni, sloupek se posune a ve 3D sahá vždy ke spodku podesty. 3) Info box › Podpory: profil sloupku ' +
    '(ocelové profily), spodek, patka, Přidat sloupek, Smazat; Patka pod nástupem. 4) Půdorys 1.NP: sloupek ' +
    'proříznutý rovinou řezu vyčerněný, patky čárkovaně (jemná podrobnost). 5) Řez A přes sloupek: ocel ' +
    'vyčerněná, beton šrafou. 6) Zábradlí kotvené z boku stojí za bokem schodnice.',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [cables] = c.run('railingType.create', { from: 'ocel-lanka' });
    if (cables) c.run('railingType.update', { typeId: cables, posts: { mount: 'side' } });
    const a = steelStair(c, 'bocni-schodnice', 0, cables);
    const [onTreads] = c.run('railingType.create', { from: 'ocel-lanka' });
    steelStair(c, 'schodnicove', 4000, onTreads);
    // Fasáda domu za podestami (osa 300 mm od hrany podesty); schodiště stojí volně před ní.
    const st = c.model.stairs[a];
    const g = st && stairGeometry(c.model, st);
    const edge =
      g && typeof g !== 'string' ? Math.max(...(g.layout.landings[0]?.outline ?? []).map((p) => p.y)) : 0;
    c.line(vec(-1500, edge + 300), vec(8500, edge + 300));
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    // Řez A svisle přes sloupek prvního schodiště (podél prvního ramene).
    const sp = c.model.stairs[a]?.supports[0]?.point;
    if (sp)
      c.run('section.create', {
        start: vec(sp.x, sp.y - 4000),
        end: vec(sp.x, sp.y + 1000),
        direction: 'left',
      });
  },
};
