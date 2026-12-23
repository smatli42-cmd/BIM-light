// Paleta editoru šablony (schválená maketa): Výběr, Díly (tvary podle registru PART_KINDS), Míry (Kóta míry,
// Kontrola) a Upravit (Zrcadlit, Opakovat, Kopie, Smazat vybraný díl). Vzhled má GroupPalette.
import type { CustomTemplate } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { pickedPart, setTemplateUi, templateUi } from '../../session/template-editor.ts';
import { GroupPalette, type PalEntry } from '../palette/GroupPalette.tsx';
import type { PalGroup } from '../palette/pal-model.ts';
import { useSession } from '../use-session.ts';
import { duplicatePart, removePart, toggleMirror, toggleRepeat } from './part-actions.ts';
import { addCheck } from './RulesSection.tsx';
import { addPart, addPartHint } from './ShapeMenu.tsx';
import { kindIcon, shownKinds } from './texts.ts';

const shapeId = (k: string) => `tpl-add-${k}`;

const GROUPS: readonly PalGroup[] = [
  { id: 'dily', name: 'Díly', tools: shownKinds().map((k) => ({ id: shapeId(k.key), label: k.label })) },
  {
    id: 'miry',
    name: 'Míry',
    tools: [
      { id: 'tpl-dim-tool', label: 'Kóta míry – nová míra z rozměru dílu' },
      { id: 'tpl-check', label: 'Kontrola' },
    ],
  },
  {
    id: 'upravit',
    name: 'Upravit',
    tools: [
      { id: 'tpl-mirror-part', label: 'Zrcadlit díl' },
      { id: 'tpl-repeat-part', label: 'Opakovat díl' },
      { id: 'tpl-copy-part', label: 'Kopie dílu' },
      { id: 'tpl-delete-part', label: 'Smazat díl' },
    ],
  },
];

function newCheck(s: Session, t: CustomTemplate) {
  const index = t.checks?.length ?? 0;
  if (addCheck(s, t))
    setTemplateUi(s, t.id, { part: null, flex: false, open: 'rules', expanded: `check:${index}` });
}

function editTools(s: Session, t: CustomTemplate): [string, PalEntry][] {
  const p = pickedPart(t);
  const entry = (
    icon: PalEntry['icon'],
    hint: string,
    run: () => void,
    extra: Partial<PalEntry> = {},
  ): PalEntry => ({
    icon,
    hint: p ? hint : 'Nejdřív vyber díl',
    disabled: !p,
    run,
    ...extra,
  });
  return [
    [
      'tpl-mirror-part',
      entry('mirror', 'Druhý díl zrcadlově do šířky; znovu ho zruší', () => p && toggleMirror(s, t, p)),
    ],
    [
      'tpl-repeat-part',
      entry('array', 'Další kopie v kroku; počet a krok jsou v panelu', () => p && toggleRepeat(s, t, p)),
    ],
    ['tpl-copy-part', entry('copy', 'Nový díl se stejnými vzorci', () => p && duplicatePart(s, t, p))],
    [
      'tpl-delete-part',
      entry('trash', 'Smaže vybraný díl', () => p && removePart(s, t, p), { key: 'Delete' }),
    ],
  ];
}

function tools(s: Session, t: CustomTemplate): Map<string, PalEntry> {
  const { dimTool } = templateUi(t.id);
  const setTool = (on: boolean) => setTemplateUi(s, t.id, { dimTool: on, flex: false });
  return new Map<string, PalEntry>([
    [
      'tpl-select',
      {
        icon: 'select',
        key: 'Esc',
        hint: 'Klik na díl ho vybere',
        pressed: !dimTool,
        run: () => setTool(false),
      },
    ],
    ...shownKinds().map((k): [string, PalEntry] => [
      shapeId(k.key),
      { icon: kindIcon(k.key), hint: addPartHint(k), run: () => addPart(s, t, k) },
    ]),
    [
      'tpl-dim-tool',
      {
        icon: 'tpl-measure',
        hint: 'Vyber díl a klikni na jeho šedé číslo: stane se mírou šablony',
        pressed: dimTool,
        disabled: !t.parts.length,
        run: () => setTool(!dimTool),
      },
    ],
    [
      'tpl-check',
      { icon: 'tpl-rule', hint: 'Podmínka, která musí platit, a hláška u kusu', run: () => newCheck(s, t) },
    ],
    ...editTools(s, t),
  ]);
}

export function TemplatePalette({ s, t }: { s: Session; t: CustomTemplate }) {
  useSession(s);
  return (
    <GroupPalette
      label="Nástroje šablony"
      testid="tpl-palette"
      select={{ id: 'tpl-select', label: 'Výběr' }}
      groups={GROUPS}
      tools={tools(s, t)}
    />
  );
}
