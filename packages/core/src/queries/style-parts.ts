// Dotaz pro AI (pokyn uživatele 2026-11-30): co lze ve stylu / pohledu zapnout a vypnout – katalog podprvků
// kresby s českým popisem a stavem. AI podle slovního popisu vybere položky a nastaví je příkazem
// style.setParts (nový styl: style.create).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { DRAWING_PARTS, partDefault, partsOfView } from '../style/parts.ts';
import { defineQuery } from './types.ts';

export const styleParts = defineQuery<{ styleId?: string; viewId?: string }, unknown>({
  name: 'style.parts',
  label: 'Co je ve stylu vidět',
  description:
    'Katalog podprvků kresby (klíč, skupina, název, popis, výchozí ve Studii a v Projektu) se stavem: pro ' +
    'styl styleId (uložená hodnota nebo výchozí podle podrobnosti), nebo pro pohled viewId (včetně místní ' +
    'úpravy). Bez parametrů jen katalog. Nastavení: style.setParts / view.setParts, nový styl: style.create.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, viewId: S.id }, []),
  run(m, p) {
    if (p.viewId) {
      const v =
        m.views[p.viewId] ?? m.sections[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`);
      return partsOfView(m.display, v);
    }
    if (p.styleId) {
      const s = m.display.styles[p.styleId] ?? fail('not-found', `Styl ${p.styleId} neexistuje`);
      return DRAWING_PARTS.map((d) => ({
        ...d,
        visible: s.items?.[d.key]?.visible ?? partDefault(d.key, s.detail === 'coarse'),
        stored: s.items?.[d.key]?.visible !== undefined,
      }));
    }
    return DRAWING_PARTS;
  },
});
