// Položky kresby skutečných tvarů kování a profilů (STAV-nabytek-atyp „Skutečné tvary“): v hrubé podrobnosti
// (malá měřítka) má kování jen vnější obrys a dutý profil je plný, od střední je v řezu a pohledu celý tvar.
const GROUP = 'Nábytek';
const ON = { visible: true } as const;
const OFF = { visible: false } as const;

export const SHAPE_ITEMS = [
  {
    key: 'cabinet.hardware',
    kind: 'cabinet',
    group: GROUP,
    label: 'Kování a dutiny profilů',
    description:
      'Půdorys, jemná podrobnost: úchytky, háčky, kolečka a nožky obrysem shora (pod deskou čárkovaně) ' +
      'a dutina nohy z jeklu nebo trubky.',
    views: ['plan'],
    line: 'projection',
    defaults: { coarse: OFF, medium: OFF, fine: ON },
  },
  {
    key: 'cabinet.viewShapes',
    kind: 'cabinet',
    group: GROUP,
    label: 'Skutečné tvary kování a profilů',
    description:
      'Pohled a řez: díly úchytek, háčků a koleček, duté profily s dutinou a rám čela podle profilu vlysu. ' +
      'Vypnuto (hrubá podrobnost) = kování jen vnějším obrysem, profily obalem.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: OFF, medium: ON, fine: ON },
  },
  {
    key: 'cabinet.viewGraphics',
    kind: 'cabinet',
    group: GROUP,
    label: 'Grafika na dílcích',
    description:
      'Pohled a řez: obrys piktogramu, textu a loga na desce (potisk, gravura, frézování, nálepka).',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: ON, medium: ON, fine: ON },
  },
] as const;
