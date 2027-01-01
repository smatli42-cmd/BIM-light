// Hlášky jádra čte člověk i AI. Název příkazu („cabinet.setSpace › front“) je rada pro AI; člověk v programu má číst
// jen co se stalo a kde to najde (kontrola vydání 5, postřeh 2). Text pro AI se nemění, překládá se až tady.
import { createCoreRegistry } from '@bim-light/core';

/** Slova s tečkou uprostřed; která z nich jsou příkaz nebo dotaz, řekne registr (název souboru zůstane). */
const NAME = /\b[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z]*\b|\bsite_[a-zA-Z]+\b/g;

let registry: ReturnType<typeof createCoreRegistry> | undefined;
function isCommand(name: string): boolean {
  registry ??= createCoreRegistry();
  return name.startsWith('site_') || !!registry.get(name) || !!registry.getQuery(name);
}

/** Obsahuje text název příkazu? */
export const namesCommand = (text: string): boolean => (text.match(NAME) ?? []).some(isCommand);

/** Hlášky, kde název příkazu drží celou větu: co má uživatel udělat v programu. */
const IN_PROGRAM: readonly (readonly [RegExp, string])[] = [
  [/2D kresbu skryje view\.hideElements/, '2D kresbu skryješ ve Vrstvách'],
  [
    /Grafiku na dílci mění příkaz cabinet\.updateGraphic/,
    'Grafiku na dílci uprav v jejím vlastním nastavení',
  ],
  [/Stěně přidá popisku wallTag\.create.*/, 'Stěna má místo popisky značku – zapni ji v panelu stěny'],
  [/Zadej sectionId; .*/, 'Popiska se v tomto výkresu posouvá jinak – vyber ji a táhni'],
  [/Značku stěny posune wallTag\.move \((.*)\)/, 'Značku stěny posuň v panelu stěny ($1)'],
  [/Pořadí značky 2D mění symbol\.update.*/, 'Pořadí značky 2D se mění u značky samé'],
  [/seskup ho sestavou: .*/, 'seskup ho sestavou'],
  [/použij view\.setLock s onConflict/, 'nejdřív rozhodni, co s nimi'],
  [/nejdřív stair\.setPlanMark s locked: false/, 'nejdřív ji odemkni'],
  [/, příkazy assembly\.create \/ assembly\.addMember/, ''],
  [/rozměry mění cabinet\.setKit\. Skříň z něj udělá jen .*/, 'rozměry se mění u sestavy dílů'],
  [/lomy mění stair\.setFootprint.*/, 'lomy změň v její úpravě'],
  [/kopii udělá profile\.duplicate/, 'nejdřív si udělej jeho kopii'],
  [/: appearanceId z appearance\.list s module, .*/, ''],
  [/nejdřív ho ulož \(item\.update.*\)/, 'nejdřív ho polož na plochu'],
  [/– změň ho příkazem roofFrame\.update/, '– změň ho v panelu krovu'],
  [/dělí na pole jeho počet: .*/, 'dělí na pole jeho počet sloupců'],
  [
    /patří do podhledu, vloží ji ceiling\.addFixture/,
    'patří do podhledu – vlož ji na kartě Přidat v panelu podhledu',
  ],
];

const tidy = (text: string): string =>
  text
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/[\s–;,:]+$/, '')
    .trim();

/** Hláška bez názvů příkazů. */
export function plainText(message: string): string {
  if (!namesCommand(message)) return message;
  let text = IN_PROGRAM.reduce((t, [re, to]) => t.replace(re, to), message);
  // Rada v závorce, i s jednou vnořenou.
  text = text.replace(/\s*\((?:[^()]|\([^()]*\))*\)/g, (p) => (namesCommand(p) ? '' : p));
  // Zbylá rada je samostatná část věty za pomlčkou, středníkem nebo tečkou.
  const parts = text.split(/( – |; |(?<=[.!?]) )/);
  while (parts.length > 1 && namesCommand(parts.at(-1) ?? '')) parts.splice(-2);
  return tidy(parts.join(''));
}
