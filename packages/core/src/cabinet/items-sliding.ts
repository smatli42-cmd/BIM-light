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
      'Pohled a řez: spodní kolejnice a horní profil posuvných dveří přes šířku otvoru v hloubce zóny ' +
      'kolejí (kreslí se jako ostatní dílce skříně). Studie je vynechá, Projekt a jemná podrobnost kreslí.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: { visible: false }, medium: { visible: true }, fine: { visible: true } },
  },
] as const;
