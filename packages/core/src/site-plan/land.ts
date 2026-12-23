// Číselníky katastru: druh pozemku a způsob využití slovem (vyhláška 357/2013 Sb., kódy služby RÚIAN).
const KIND: Readonly<Record<number, string>> = {
  2: 'orná půda',
  3: 'chmelnice',
  4: 'vinice',
  5: 'zahrada',
  6: 'ovocný sad',
  7: 'trvalý travní porost',
  8: 'trvalý travní porost',
  10: 'lesní pozemek',
  11: 'vodní plocha',
  13: 'zastavěná plocha a nádvoří',
  14: 'ostatní plocha',
};

const USE = [
  'skleník, pařeniště', 'školka', 'plantáž dřevin', 'les jiný než hospodářský', 'lesní pozemek, na kterém je budova',
  'rybník', 'koryto vodního toku přirozené nebo upravené', 'koryto vodního toku umělé', 'vodní nádrž přírodní',
  'vodní nádrž umělá', 'zamokřená plocha', 'společný dvůr', 'zbořeniště', 'dráha', 'dálnice', 'silnice',
  'ostatní komunikace', 'ostatní dopravní plocha', 'zeleň', 'sportoviště a rekreační plocha', 'pohřebiště',
  'kulturní a osvětová plocha', 'manipulační plocha', 'dobývací prostor', 'skládka', 'jiná plocha', 'neplodná půda',
  'vodní plocha, na které je budova', 'fotovoltaická elektrárna', 'mez, stráň',
]; // prettier-ignore

export const landKindName = (code: number | undefined): string | null =>
  code === undefined ? null : (KIND[code] ?? `druh ${code}`);
export const landUseName = (code: number | undefined): string | null =>
  code === undefined ? null : (USE[code - 1] ?? `využití ${code}`);
