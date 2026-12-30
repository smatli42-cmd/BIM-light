// Dlaždice Typy: typy všech druhů prvků v jednom seznamu, vzorek je miniatura z Editoru typů. Klik otevře typ
// v okně Editor typů, tlačítko dole okno tam, kde se naposledy zavřelo.
import type { Model } from '@bim-light/core';
import { DORMER_KIND } from '../../type-editor/dormer-types/dormer-kind.tsx';
import { FOOTING_KIND } from '../../type-editor/footing-types/footing-kind.tsx';
import { layerGroups } from '../../type-editor/layer-types/groups.ts';
import { BEAM_KIND } from '../../type-editor/member-types/beam-kind.tsx';
import { RAILING_KIND } from '../../type-editor/member-types/railing-kind.tsx';
import { found, pieces } from '../../type-editor/shell/keys.ts';
import type { TypeGroup, TypeRow } from '../../type-editor/shell/types.ts';
import { STAIR_KIND } from '../../type-editor/stair-types/stair-kind.tsx';
import { COVERING_KIND } from '../../type-editor/surface-types/covering-kind.tsx';
import { LABEL_KIND } from '../../type-editor/surface-types/label-kind.tsx';
import { openTypeEditor } from '../../type-editor/TypeEditorDialog.tsx';
import { windowGroups } from '../../type-editor/window-types/type-rows.ts';
import { Button } from '../../kit/Button.tsx';
import type { LibKind } from './types.ts';
import { svgHtml } from '../../kit/svg-html.ts';

/** Druhy v pořadí záložek Editoru typů; Povrchy a Materiály mají v Knihovně vlastní dlaždici. */
const SOURCES: readonly (readonly [string, (m: Model) => TypeGroup[]])[] = [
  ['stěna', (m) => layerGroups(m, 'wallType')],
  ['deska', (m) => layerGroups(m, 'slabType')],
  ['základ', FOOTING_KIND.groups],
  ['střecha', (m) => layerGroups(m, 'roofType')],
  ['trám', BEAM_KIND.groups],
  ['okno', windowGroups],
  ['vikýř', DORMER_KIND.groups],
  ['schodiště', STAIR_KIND.groups],
  ['zábradlí', RAILING_KIND.groups],
  ['úprava', COVERING_KIND.groups],
  ['popiska', LABEL_KIND.groups],
];

interface TypeLine {
  readonly row: TypeRow;
  readonly note: string;
  readonly text: string;
}

const lines = new WeakMap<Model, readonly TypeLine[]>();

/** Všechny typy projektu; počítají se jednou na stav modelu. */
function typeLines(m: Model): readonly TypeLine[] {
  const known = lines.get(m);
  if (known) return known;
  const all = SOURCES.flatMap(([kind, groups]) =>
    groups(m).flatMap((g) =>
      g.rows.map((row): TypeLine => {
        const note = kind === 'okno' ? openingNote(m, row.id) : kind;
        return { row, note, text: [row.mark, row.name, row.size, note, g.title].filter(Boolean).join(' ') };
      }),
    ),
  );
  lines.set(m, all);
  return all;
}

const openingNote = (m: Model, id: string) => (m.windowTypes[id]?.kind === 'door' ? 'dveře' : 'okno');

const Thumb = ({ svg }: { svg: string }) => <span class="sd-svg" dangerouslySetInnerHTML={svgHtml(svg)} />;

export const TYPES_KIND: LibKind = {
  id: 'types',
  name: 'Typy',
  icon: 'wall-types',
  testid: 'tab-types',
  rows: ({ s }, query) =>
    typeLines(s.model)
      .filter((l) => found(l.text, query))
      .map(({ row, note }) => ({
        id: row.id,
        testid: `library-type-${row.id}`,
        name: row.mark ? `${row.mark} ${row.name}` : row.name,
        note,
        title: `${row.size}${row.size ? ' · ' : ''}${row.count ? pieces(row.count) : 'nepoužitý'}`,
        swatch: () => <Thumb svg={row.thumb} />,
        onClick: () => openTypeEditor(s, row.id),
      })),
  foot: ({ s }) => (
    <Button testid="library-open-types" onClick={() => openTypeEditor(s)}>
      Otevřít Editor typů
    </Button>
  ),
};
