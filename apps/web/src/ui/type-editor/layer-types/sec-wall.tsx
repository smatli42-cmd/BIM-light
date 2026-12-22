// Sekce jen pro stěnu (docs/maketa-editor-typu-ostatni.md 2.1): Referenční čára a Vlastnosti a výpis.
import {
  typeHasCore,
  typeProperties,
  WALL_PROPERTY_PARAMS,
  type ReferenceLine,
  type WallPropertyParam,
  type WallType,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { Pick, Row } from '../../field-picture/parts.tsx';
import { refTile } from '../../layer-picture/index.ts';
import { TextField, Tiles } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Note, YesNo } from './controls.tsx';
import type { LayerCtx } from './ctx.ts';
import { CompositionFields } from './sec-common.tsx';
import { REF_LINES, wallPropsSum } from './summary.ts';

/** Referenční čára nových stěn; typ bez jádra líc jádra nemá. */
export const refLineOf = (s: Session, t: WallType): ReferenceLine =>
  s.wallRefLine === 'core-face' && !typeHasCore(t) ? 'face' : s.wallRefLine;

export function refSection(c: LayerCtx, t: WallType): TypeSection {
  const value = refLineOf(c.s, t);
  const lines = REF_LINES.filter(([v]) => v !== 'core-face' || typeHasCore(t));
  return {
    id: 'ref',
    icon: 'place-center',
    title: 'Referenční čára',
    sum: REF_LINES.find(([v]) => v === value)?.[1] ?? '',
    view: 'pl',
    keys: 'ref',
    body: () => (
      <>
        <Tiles
          label="Nové stěny se kreslí po"
          testid="type-refline"
          k="ref"
          v="pl"
          cols={4}
          items={lines.map(([v, name]) => [v, name, refTile(v)] as const)}
          value={value}
          onPick={(v) => ((c.s.wallRefLine = v as ReferenceLine), c.s.changed())}
        />
        <Note>Čára drží při změně tlouštěk. U nakreslené stěny ji změníš v info panelu.</Note>
      </>
    ),
  };
}

const PLACEHOLDERS: Partial<Record<string, string>> = {
  fireRating: 'např. REI 60 DP1',
  acousticRating: 'např. R′w 52 dB',
};

function PropField({ c, t, p }: { c: LayerCtx; t: WallType; p: WallPropertyParam }) {
  const v = typeProperties(t)[p.key];
  const set = (x: unknown) => c.run('wallType.setProperties', { properties: { [p.key]: x } });
  const testid = `type-prop-${p.key}`;
  if (typeof v === 'boolean')
    return <YesNo label={p.label} testid={testid} on={v} onSet={(on) => void set(on)} />;
  if (p.options)
    return (
      <Row label={p.label} box>
        <Pick
          testid={testid}
          value={v}
          options={p.options.map((o) => [o.value, o.label.toLowerCase()] as const)}
          onPick={set}
        />
      </Row>
    );
  return (
    <Row label={p.label}>
      <TextField
        testid={testid}
        value={v}
        placeholder={PLACEHOLDERS[p.key] ?? 'neurčeno'}
        onSet={(x) => void set(x.trim())}
      />
    </Row>
  );
}

export const wallPropsSection = (c: LayerCtx, t: WallType): TypeSection => ({
  id: 'props',
  icon: 'contents',
  title: 'Vlastnosti a výpis',
  sum: wallPropsSum(t),
  view: 'd3',
  keys: '',
  body: () => (
    <>
      {WALL_PROPERTY_PARAMS.map((p) => (
        <PropField key={p.key} c={c} t={t} p={p} />
      ))}
      <CompositionFields c={c} pens />
    </>
  ),
});
