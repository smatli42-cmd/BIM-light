// Katalog položek kresby soklu na nožkách (data s továrními hodnotami; navrh-nozky 3.3): v půdorysu lišta
// (střední) a nožky (jemná) čárkovaně, v řezu a pohledu nožky, klipy s rozsahem nastavení a nožky za lištou.
const GROUP = 'Nábytek';
const ON = { visible: true } as const;
const OFF = { visible: false } as const;
const DASH = { visible: true, lineType: 'dashed-fine' } as const;
const NO_DASH = { visible: false, lineType: 'dashed-fine' } as const;

export const LEG_ITEMS = [
  {
    key: 'cabinet.plinthRail',
    kind: 'cabinet',
    group: GROUP,
    label: 'Soklová lišta pod korpusem',
    description:
      'Půdorys, střední podrobnost (skříň obrysem): lišta skříně na nožkách čárkovaně. Ve Studii a jemné ' +
      'podrobnosti ji kreslí Zakryté dílce.',
    views: ['plan'],
    line: 'hidden',
    defaults: { coarse: NO_DASH, medium: DASH, fine: NO_DASH },
  },
  {
    key: 'cabinet.legs',
    kind: 'cabinet',
    group: GROUP,
    label: 'Nožky pod korpusem',
    description: 'Půdorys, jemná podrobnost: rektifikační nožky pod dnem kroužkem čárkovaně.',
    views: ['plan'],
    line: 'hidden',
    defaults: { coarse: NO_DASH, medium: NO_DASH, fine: DASH },
  },
  {
    key: 'cabinet.viewLegs',
    kind: 'cabinet',
    group: GROUP,
    label: 'Nožky skříně',
    description:
      'Pohled a řez: rektifikační nožky mezi podlahou a dnem. Studie kreslí jen lištu a mezeru pod dnem.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: OFF, medium: ON, fine: ON },
  },
  {
    key: 'cabinet.viewLegsHidden',
    kind: 'cabinet',
    group: GROUP,
    label: 'Nožky za soklem',
    description: 'Pohled a řez, jemná podrobnost: nožky zakryté soklovou lištou čárkovaně.',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: { coarse: NO_DASH, medium: NO_DASH, fine: DASH },
  },
  {
    key: 'cabinet.viewClips',
    kind: 'cabinet',
    group: GROUP,
    label: 'Klipy soklu',
    description: 'Řez, jemná podrobnost: klip mezi soklovou lištou a přední nožkou.',
    views: ['section'],
    line: 'projection',
    defaults: { coarse: OFF, medium: OFF, fine: ON },
  },
  {
    key: 'cabinet.viewLegRange',
    kind: 'cabinet',
    group: GROUP,
    label: 'Rozsah nastavení nožky',
    description:
      'Řez, jemná podrobnost: kóta výšky nožky s rozsahem nastavení podle řady (např. 90–120). Vzhled jako kóty.',
    views: ['section'],
    defaults: { coarse: OFF, medium: OFF, fine: ON },
  },
] as const;
