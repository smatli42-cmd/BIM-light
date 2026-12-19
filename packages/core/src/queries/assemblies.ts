// Dotaz na sestavy nábytku (A5): členové v pořadí označení, společné díly a obálka – AI vidí totéž co info
// box a výpis (základ 15). Výběr sestavy pro selection.move / transform / copy = memberIds + sharedPartIds.
import { S } from '../commands/schema.ts';
import { allAssemblies, orderedMembers } from '../furniture-assembly/members.ts';
import { cabinetBox, cabinetFrame, boxOutline } from '../cabinet/frame.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r = (v: number) => Math.round(v);

export const assemblyList = defineQuery<{ storeyId?: string; assemblyId?: string }, unknown>({
  name: 'assembly.list',
  label: 'Sestavy nábytku',
  description:
    'Sestavy nábytku: id, mark (A10), name, storeyId; members = členové v pořadí označení (id, mark A10.1, ' +
    'name, outline v půdorysu); sharedParts = společné díly (id, role topCover, name, mark, cabinetIds – podrobně ' +
    'worktop.list). Celou sestavu posuneš / otočíš selection.move / transform s cabinetIds = memberIds a ' +
    'worktopIds = id společných dílů.',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, assemblyId: S.id }, []),
  run: (m: Model, p) =>
    allAssemblies(m)
      .filter((a) => (!p.storeyId || a.storeyId === p.storeyId) && (!p.assemblyId || a.id === p.assemblyId))
      .map((a) => ({
        id: a.id,
        mark: a.mark,
        name: a.name,
        storeyId: a.storeyId,
        memberIds: a.memberIds,
        members: orderedMembers(m, a).map((c) => ({
          id: c.id,
          mark: c.mark,
          name: c.name,
          outline: boxOutline(cabinetFrame(m, c), cabinetBox(c)).map((q) => ({ x: r(q.x), y: r(q.y) })),
        })),
        sharedParts: Object.values(m.worktops)
          .filter((w) => w.assemblyId === a.id)
          .map((w) => ({
            id: w.id,
            role: w.role ?? 'topCover',
            name: w.name,
            mark: w.mark,
            cabinetIds: w.cabinetIds,
          })),
      })),
});
