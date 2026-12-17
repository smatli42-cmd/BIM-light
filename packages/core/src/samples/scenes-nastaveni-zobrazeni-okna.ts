// Testovací scéna NZ3 – okna a dveře řízené stylem (návrh nastavení zobrazení, akceptační list NZ3): dům
// s okny a dveřmi z ukázky „směr otevírání“ a vlastní styl, kde se dveře otevírají čarou pod 45° a rám dveří
// je jen obrysem, kování oken skryté a kování dveří vidět. Jen příkazy.
import { WINDOWS_OPENING_SCENE } from './scenes-okna-otevirani.ts';
import type { Sample } from './types.ts';

export const DISPLAY_DOORS_SCENE: Sample = {
  key: 'nz3-okna-dvere',
  title: 'Nastavení zobrazení – okna a dveře (otevírání, rám, řez)',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'Okna a dveře z ukázky „směr otevírání“ a vlastní styl „Ukázka – dveře čarou“: otevírání dveří přímkou ' +
    'pod 45°, rám dveří jen obrysem, kování oken skryté, kování dveří vidět. Zkus: Zobrazení ⋯ › Nastavení ' +
    'zobrazení… – skupiny Okna a Dveře jsou zvlášť (skrytí kování oken neskryje kování dveří). U řádku ' +
    '„Otevírání dveří v půdorysu“ změň Čáru otevírání (oblouk / přímka / bez) a Úhel otevření; u Rámu dveří ' +
    'a Okna / dveří v řezu Tvar (obrys / profily) a sklo (osa / tabule). Náhled pod tabulkou se hned ' +
    'překreslí. Vyber dveře: info box › Položky kresby ukáže jen položky dveří s „proč“.',
  build(c) {
    WINDOWS_OPENING_SCENE.build(c);
    const projekt = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    if (!projekt) return;
    const [styleId] = c.run('style.create', { name: 'Ukázka – dveře čarou', fromStyleId: projekt });
    c.run('display.setItems', {
      styleId,
      items: {
        'door.planSwing': { options: { swing: 'line', angle: 45 } },
        'door.planFrame': { options: { form: 'outline' } },
        'door.planHardware': { visible: true },
        'window.planHardware': { visible: false },
      },
    });
    c.run('view.setStyle', { viewId: c.viewId, styleId });
  },
};
