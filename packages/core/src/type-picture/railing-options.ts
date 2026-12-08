// Obrázky voleb typu zábradlí (požadavek uživatele 2026-12-09, Archicad – náhled u volby): madlo a kotvení
// sloupku v příčném řezu sloupkem, výplň, rozteč a přesahy madla v pohledu na zábradlí u nástupu / výstupu.
// Klíč = cesta pole typu (posts.mount, infill.kind). Nová volba bez obrázku neprojde testem (pictures.test.ts).
import type { PictureRegion } from './regions.ts';
import type { PictureHighlight } from './render.ts';
import type { OptionPicture } from './stair-options.ts';

const rail = (...match: string[]): PictureHighlight => ({ kind: 'railing', match });
const o = (region: PictureRegion, hint: string, highlight: PictureHighlight | null): OptionPicture => ({
  region,
  hint,
  highlight,
});
const INFILL = rail('bar', 'cable', 'glass', 'panel');

export const RAILING_TYPE_PICTURES: Readonly<Record<string, OptionPicture>> = {
  'topRail.profile': o(
    'rail',
    'Profil madla (trubka, jekl, dřevo) – nastaví i rozměry a materiál.',
    rail('rail'),
  ),
  'topRail.width': o('rail', 'Šířka madla (u kruhu průměr).', rail('rail')),
  'topRail.depth': o('rail', 'Výška průřezu madla.', rail('rail')),
  'topRail.materialId': o('rail', 'Materiál madla.', rail('rail')),
  'posts.profile': o('rail-cross', 'Profil sloupku (jekl, trubka, plochá ocel, hranol).', rail('post')),
  'posts.width': o(
    'elevation',
    'Průřez sloupku podél trasy; 0 = bez sloupků (celoskleněné zábradlí).',
    rail('post'),
  ),
  'posts.depth': o('rail-cross', 'Průřez sloupku napříč trasou.', rail('post')),
  'posts.spacing': o(
    'elevation',
    'Největší rozteč sloupků – sloupek stojí na každém n-tém stupni.',
    rail('post'),
  ),
  'posts.materialId': o('rail-cross', 'Materiál sloupků.', rail('post')),
  'posts.mount': o(
    'post-foot',
    'Kotvení sloupku: shora na nášlap, nebo z boku do schodnice či čela desky.',
    rail('post'),
  ),
  'posts.onTread': o(
    'elevation',
    'Kde na stupni sloupek stojí: u přední hrany, uprostřed, nebo u zadní hrany.',
    rail('post'),
  ),
  'posts.anchor': o('post-foot', 'Kotvení z boku: o kolik sloupek sahá pod nášlap.', rail('post')),
  'infill.kind': o('elevation', 'Výplň mezi sloupky: svislé pruty, lanka, sklo, plech, nebo nic.', INFILL),
  'infill.spacing': o(
    'elevation',
    'Světlá mezera mezi pruty, u lanek jejich rozteč (ČSN: koule Ø 120 neprojde).',
    INFILL,
  ),
  'infill.size': o('elevation', 'Průřez prutu, průměr lanka nebo tloušťka skla / plechu.', INFILL),
  'infill.bottomGap': o('elevation', 'Spodní mezera mezi výplní a nášlapem.', INFILL),
  'infill.materialId': o('elevation', 'Materiál výplně.', INFILL),
  extensionStart: o('elevation', 'Přesah madla za první stupeň (vodorovně).', rail('rail')),
  extensionEnd: o('elevation-head', 'Přesah madla za poslední stupeň (vodorovně).', rail('rail')),
  end: o('elevation', 'Zakončení madla na konci: rovně, nebo ohyb dolů.', rail('rail')),
};
