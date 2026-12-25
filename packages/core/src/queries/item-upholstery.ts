// Výpis čalouněných panelů pro AI (STAV-nabytek-atyp / panel 7): stejné řádky jako kování skříně, za celý projekt.
import { S } from '../commands/schema.ts';
import { allPanels, panelRows, panelsOnCabinet, supportRows } from '../furniture/panel-rows.ts';
import { defineQuery } from './types.ts';

export const itemUpholstery = defineQuery<{ storeyId?: string; cabinetId?: string }, unknown>({
  name: 'item.upholstery',
  label: 'Výpis čalouněných panelů',
  description:
    'Samostatné čalouněné panely (item.place template cushionPanel nebo vlastní šablona čalounění) sečtené po ' +
    'stejných: name = vzor, podklad (deska), pěna a potah, length × width × thickness (mm), count (ks), area = ' +
    'čistá plocha potahu všech kusů (m²), volume = pěna (m³), buttons, material. supports = podpěry panelů mezi ' +
    'skříněmi (délka mm, ks). Volitelně jen podlaží storeyId nebo skříň cabinetId. Čalounění dílců skříně je v ' +
    'cabinet.parts › fittings. Nic nemění.',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, cabinetId: S.id }, []),
  run: (m, p) => {
    const all = (p.cabinetId ? panelsOnCabinet(m, p.cabinetId) : allPanels(m)).filter(
      (it) => !p.storeyId || it.storeyId === p.storeyId,
    );
    return { panels: panelRows(m, all), supports: supportRows(m, all) };
  },
});
