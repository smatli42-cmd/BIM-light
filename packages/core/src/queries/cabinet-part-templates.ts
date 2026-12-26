// Vlastní díly nábytku z 3D předmětů (STAV-tvary-3d D 8): které šablony projektu slouží jako úchytka čela, podnož
// stolu, podpěra police a čalounění desky, co převezmou a kde jsou použité – AI vidí totéž co dlaždice v panelech (základ 15).
import { libraryParts, partTemplates } from '../cabinet/custom-part.ts';
import { partUses } from '../cabinet/part-uses.ts';
import { S } from '../commands/schema.ts';
import { PART_LIBRARY } from '../item-template/example-parts.ts';
import { PART_MOUNT_NAMES, PART_MOUNTS, type PartMount } from '../item-template/furniture-part.ts';
import { templateFor } from '../item/template-for.ts';
import { defineQuery } from './types.ts';

export const cabinetPartTemplates = defineQuery<{ mount?: PartMount }, unknown>({
  name: 'cabinet.partTemplates',
  label: 'Vlastní díly nábytku',
  description:
    'Vlastní šablony projektu a vzory knihovny, které slouží jako díl nábytku: front = úchytka čela (cabinet.setSpace › handle), ' +
    'leg = noha stolu (cabinet.setTableLeg › part) nebo skříně a lavice (cabinet.setUnderside › kind foot, part), ' +
    'tableBase = podnož stolu (cabinet.setTable › basePart) i skříně (setUnderside › kind base), shelfSupport = podpěra police (cabinet.addFitting / ' +
    'updateFitting › part), upholstery = čalounění desky (cabinet.addFitting › kind upholstery). U každé id, name, takes (míra převzatá od nábytku: width, depth, height, count), ' +
    'params, typeIds a uses (nábytek, který ji používá). inProject false = vzor knihovny (rám X, lichoběžníkový ' +
    'rám, ližiny, ohýbaná konzole, kuželová noha turned-leg, vlásenková noha hairpin-leg, čalounění hladké, svislé a vodorovné kanály, prošité čtverce, kosočtverce s knoflíky, ' +
    'hladké s lemem): jeho id dej do template, do projektu se přidá sám. Šablonu na díl změní ' +
    'itemTemplate.setInfo › mounts.',
  group: 'Nábytek',
  params: S.object({ mount: S.enumOf(PART_MOUNTS, 'jen díly pro toto použití') }, []),
  run: (m, p) =>
    (p.mount ? [p.mount] : PART_MOUNTS).flatMap((mount) => [
      ...partTemplates(m, mount).map(({ id, name }) => {
        const tpl = templateFor(m, { custom: id });
        const typeIds = Object.values(m.itemTypes)
          .filter((t) => 'custom' in t.source && t.source.custom === id)
          .map((t) => t.id);
        return {
          ...{ id, name, mount, purpose: PART_MOUNT_NAMES[mount], inProject: true },
          takes: tpl.part?.takes ?? {},
          params: tpl.params.map(({ key, label, default: value }) => ({ key, label, default: value })),
          typeIds,
          uses: partUses(m, typeIds).map((u) => ({ id: u.ownerId, name: u.name, mount: u.mount })),
        };
      }),
      ...libraryParts(m, mount).map(({ id, name }) => {
        const def = PART_LIBRARY[id]?.def;
        return {
          ...{ id, name, mount, purpose: PART_MOUNT_NAMES[mount], inProject: false },
          takes: def?.takes ?? {},
          params: (def?.params ?? []).map((x) => ({ key: x.key, label: x.label, default: x.default })),
          ...{ typeIds: [], uses: [] },
        };
      }),
    ]),
});
