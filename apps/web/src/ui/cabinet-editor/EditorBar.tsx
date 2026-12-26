// Spodní lišta okna, když je před uživatelem editor skříně (schválená maketa okna, R7 A): přiblížení velkého pohledu, okna, přichytávání, nabídka Zobrazení, nápověda
// a poloha kurzoru ve skříni. Trasování podlaží, vrstvy a Kóty do patří výkresu, tady nejsou.
import type { Cabinet } from '@bim-light/core';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { dimToolOn } from '../../session/cabinet-dim-tool.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { legToolOf } from '../../session/cabinet-leg-tool.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';
import type { Session } from '../../session/session.ts';
import { BarMenu } from '../bottom/BarMenu.tsx';
import { MoreMenu, type MoreRow, type MoreToggle } from '../bottom/MoreMenu.tsx';
import { SnapMenu } from '../bottom/SnapMenu.tsx';
import { WindowsGroup } from '../bottom/windows.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { useCursor } from '../use-session.ts';
import { insideHint, legHint, placeHint } from '../cabinet-menu/hints.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { FACE_HINTS } from './face-hints.ts';
import { cursorAt, mainView } from './main-view.ts';

function Zoom({ s, whole, scale }: { s: Session; whole: string; scale: string }) {
  useCursor(s);
  const v = mainView(s.active);
  const p = v?.percent() ?? null;
  const sections = [
    {
      items: [
        { label: whole, testid: 'zoom-all', onPick: () => v?.fit() },
        { label: '100 %', testid: 'zoom-100', disabled: p === null, onPick: () => p && v?.zoom(1 / p) },
      ],
    },
  ];
  return (
    <div class="tool-group">
      <IconButton icon="zoom-out" label="Oddálit" onClick={() => v?.zoom(1 / 1.25)} />
      <IconButton icon="zoom-in" label="Přiblížit" onClick={() => v?.zoom(1.25)} />
      <BarMenu
        label={p === null ? '3D' : `${Math.round(p * 100)} %`}
        title={scale}
        testid="zoom-menu"
        down
        sections={sections}
      />
    </div>
  );
}

/** Co teď dělá klik do kresby. */
function hintOf(id: string): string {
  if (boardCutoutPlacing(id)?.template) return 'Klikni do desky stolu, kam doplněk patří. Esc ukončí.';
  if (boardCutoutPlacing(id)) return 'Klikni do dílce, kam výřez patří. Esc ukončí.';
  if (dimToolOn(id)) return 'Klikni na body kóty, klik mimo skříň ji usadí. Esc ukončí.';
  if (placeToolOf(id)) return `${placeHint(id)} Esc ukončí.`;
  const inside = insideToolOf(id);
  if (inside) return `${insideHint(inside.kind)} Esc ukončí.`;
  const leg = legToolOf(id);
  if (leg) return `${legHint(leg)} Esc ukončí.`;
  const face = faceToolOf(id);
  if (face) return `${FACE_HINTS[face].charAt(0).toUpperCase()}${FACE_HINTS[face].slice(1)}.`;
  return 'Klikni na přihrádku nebo dílec.';
}

/** 4250 → „4 250“ (úzká mezera tisíců). */
const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');

function Status({ s, hint, testid }: { s: Session; hint: string; testid: string }) {
  useCursor(s);
  const p = cursorAt();
  return (
    <>
      <span class="hint" data-testid="hint" title={hint}>
        {hint}
      </span>
      <span class="cbar-xy" data-testid={testid}>
        {p && `X ${mm(p.x)} Y ${mm(p.y)}`}
      </span>
    </>
  );
}

interface BarProps {
  readonly s: Session;
  readonly toggles: readonly MoreToggle[];
  readonly rows: readonly MoreRow[];
}

/** Lišta editoru v okně (skříň, šablona předmětu): liší se jen názvy přiblížení a nápovědou. */
export function BarFrame(p: BarProps & { whole: string; scale: string; hint: string; xyTestid: string }) {
  const { s } = p;
  return (
    <footer class="bottombar cab-bar" data-testid="bottombar">
      <span class="bar-entry">
        <Zoom s={s} whole={p.whole} scale={p.scale} />
      </span>
      <span class="bar-entry">
        <WindowsGroup s={s} />
      </span>
      <span class="bar-entry">
        <SnapMenu s={s} />
      </span>
      <span class="bar-entry">
        <MoreMenu toggles={p.toggles} rows={p.rows} overflow={[]} />
      </span>
      <Status s={s} hint={p.hint} testid={p.xyTestid} />
    </footer>
  );
}

export function EditorBar(p: BarProps & { c: Cabinet }) {
  return (
    <BarFrame
      s={p.s}
      toggles={p.toggles}
      rows={p.rows}
      whole="Celá skříň"
      scale="Přiblížení (100 % = měřítko 1 : 20)"
      hint={hintOf(p.c.id)}
      xyTestid="cab-xy"
    />
  );
}
