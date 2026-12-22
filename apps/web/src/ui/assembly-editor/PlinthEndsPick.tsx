// Konce společného soklu u boků, které stojí na podlaze (navrh-nozky 6.1): dvě dlaždice s pohledem zepředu na
// spodek dvou skříněk. Sokl je modrý; boky, které končí až za ním, jsou čárkované. Volba se ukáže, jen když
// na ní záleží (některý krajní bok jde k podlaze).
import { plinthEndsMatter, type Cabinet, type PlinthEnds } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-pics.css';
import { Floor, L, Pic, R } from '../cabinet-panel/draw.tsx';
import { Tiles } from '../cabinet-panel/fields.tsx';

const [W, H] = [116, 60];

function EndsPic({ ends }: { ends: PlinthEnds }) {
  // Řada dvou skříněk: boky tlusté 6, sokl vysoký 20 bodů.
  const [x0, x1, t, floor, top] = [10, 106, 6, 54, 34];
  const mid = (x0 + x1) / 2;
  const inner = ends === 'between' ? t : 0;
  const hidden = ends === 'between' ? [mid - t, mid, mid + t] : [x0 + t, mid - t, mid, mid + t, x1 - t];
  return (
    <Pic w={W} h={H}>
      {[x0, mid - t, mid, x1 - t].map((x) => (
        <R key={x} x={x} y={4} w={t} h={top - 4} c="d-cut2" />
      ))}
      {[x0 + t, mid + t].map((x) => (
        <R key={x} x={x} y={top - t} w={mid - x0 - 2 * t} h={t} c="d-cut2" />
      ))}
      {ends === 'between' &&
        [x0, x1 - t].map((x) => <R key={x} x={x} y={top} w={t} h={floor - top} c="d-cut2" />)}
      <R x={x0 + inner} y={top} w={x1 - x0 - 2 * inner} h={floor - top} c="d-hl" />
      {hidden.map((x) => (
        <L key={x} x1={x} y1={top} x2={x} y2={floor} c="d-hid" />
      ))}
      <Floor w={W} y={floor} />
    </Pic>
  );
}

const ITEMS: readonly (readonly [PlinthEnds, string, string])[] = [
  ['full', 'Přes celou délku', 'boky končí za soklem'],
  ['between', 'Mezi krajní boky', 'krajní boky až na zem'],
];

export function PlinthEndsPick(p: {
  s: Session;
  c: Cabinet;
  value: PlinthEnds | undefined;
  on: (v: PlinthEnds) => void;
}) {
  if (!plinthEndsMatter(p.s.model, p.c)) return null;
  return (
    <div class="plinth-ends">
      <Tiles
        testid="shared-ends"
        label="Sokl a krajní boky"
        cols={2}
        value={p.value ?? 'full'}
        items={ITEMS.map(([v, name, note]) => ({ v, name, note, pic: <EndsPic ends={v} /> }))}
        on={p.on}
      />
    </div>
  );
}
