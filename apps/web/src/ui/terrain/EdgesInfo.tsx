// Terénní hrany v info boxu terénu (navrh-teren T2): seznam a volby vybrané hrany. Každá změna je příkaz registru.
import { useState } from 'preact/hooks';
import { surveysOf, terrainEdges, type EdgeChange } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Group } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { openCount } from './edge-texts.ts';
import { EdgeEnds, EdgeKind, EdgeTolerance, WallHeight } from './EdgeOptions.tsx';
import { EdgeRows } from './EdgesTab.tsx';
import { count } from './survey-answers.ts';

export function EdgesGroup({ s }: { s: Session }) {
  const t = s.model.site?.terrain;
  const [picked, pick] = useState<string | null>(null);
  const list = t ? terrainEdges(t) : [];
  if (!t || !list.length) return null;
  const open = openCount(list);
  const r = list.find((x) => x.line.id === picked);
  const set = (c: EdgeChange) => r && s.run('terrain.setBreaklineHeights', { breaklineId: r.line.id, ...c });
  const shift = surveysOf(t).find((x) => x.id === r?.line.sourceId)?.shiftZ ?? 0;
  const sum = `${count(list.length, 'hrana', 'hrany', 'hran')}${open ? `, ${open} bez výšky` : ''}`;
  return (
    <Group s={s} k="ter-hrany" icon="terrain-edge" title="Terénní hrany" sum={sum}>
      <p class="tw-hint">Trojúhelníky terénu přes hranu nepřejdou, vrstevnice se na ní zlomí.</p>
      <EdgeRows list={list} picked={picked} pick={(id) => pick(id === picked ? null : id)} />
      {r && (
        <>
          <EdgeKind r={r} set={set} />
          <EdgeTolerance r={r} set={set} />
          <WallHeight r={r} set={set} />
          <EdgeEnds r={r} set={set} shift={shift} />
          {r.line.sourceId === undefined && (
            <div>
              <Button testid="edge-remove" onClick={() => s.run('terrain.removeBreaklines', { ids: [r.line.id] })}>
                Odebrat hranu
              </Button>
            </div>
          )}
        </>
      )}
    </Group>
  );
} // prettier-ignore
