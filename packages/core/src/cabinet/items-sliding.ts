// Katalog položek kresby posuvných dveří skříně (data s továrními hodnotami, ne generátor; STAV-nabytek-atyp
// „Posuvné dveře“): v půdorysu osy kolejí a šipka posunu u křídla, v pohledu a řezu pojezdy (tělesa kování).
// Pero a typ čáry z významů čar (osa, pohled).
import { sameIn } from '../style/items/types.ts';

const GROUP = 'Nábytek';

export const SLIDING_ITEMS = [
  {
    key: 'cabinet.slideTrack',
    kind: 'cabinet',
    group: GROUP,
    label: 'Osy kolejí posuvných dveří',
    description:
      'Půdorys: osa každé koleje posuvných dveří přes šířku otvoru (čerchovaně, nejtenčím perem); křídla ' +
      'na sebe po kolejích přejíždějí.',
    views: ['plan'],
    line: 'axis',
    defaults: sameIn({ visible: true, pen: 1 }),
  },
  {
    key: 'cabinet.slideArrow',
    kind: 'cabinet',
    group: GROUP,
    label: 'Šipka posunu křídla',
    description:
      'Půdorys: před křídlem posuvných dveří oboustranná šipka ve směru posunu (krajní křídlo jednostranná ' +
      'k druhému konci). Pohled kreslí šipku čarou „Otevírání dvířek v pohledu“.',
    views: ['plan'],
    line: 'projection',
    defaults: sameIn({ visible: true, pen: 1 }),
  },
  {
    key: 'cabinet.viewTrack',
    kind: 'cabinet',
    group: GROUP,
    label: 'Pojezdy posuvných dveří',
    description:
      'Pohled a řez: průřez horní a dolní kolejnice posuvných dveří a hliníkový rám zrcadla nebo skla ' +
      '(kreslí se jako ostatní dílce skříně). Studie je vynechá, Projekt a jemná podrobnost kreslí.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: { visible: false }, medium: { visible: true }, fine: { visible: true } },
  },
  {
    key: 'cabinet.viewRoller',
    kind: 'cabinet',
    group: GROUP,
    label: 'Vozíky a vodítka posuvných dveří',
    description:
      'Pohled a řez: vozíky, vodítka a úhelníky, na kterých posuvná křídla jezdí. Jen jemná podrobnost; ' +
      'bez pojezdů se nekreslí.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: { visible: false }, medium: { visible: false }, fine: { visible: true } },
  },
  {
    key: 'cabinet.planTrack',
    kind: 'cabinet',
    group: GROUP,
    label: 'Dolní kolejnice posuvných dveří',
    description:
      'Půdorys: obrys dolní kolejnice (každá samostatná kolej zvlášť) čárkovaně; u dveří před korpusem je ' +
      'pod dnem za křídly. Studie ji vynechá.',
    views: ['plan'],
    line: 'hidden',
    defaults: {
      coarse: { visible: false },
      medium: { visible: true, pen: 1 },
      fine: { visible: true, pen: 1 },
    },
  },
] as const;
