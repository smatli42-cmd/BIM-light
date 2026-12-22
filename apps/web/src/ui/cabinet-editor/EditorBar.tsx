// Spodní lišta okna, když je před uživatelem editor skříně (schválená maketa okna, R7 A): přiblížení velkého pohledu, okna, přichytávání s krokem, nabídka Zobrazení, nápověda
// a poloha kurzoru ve skříni. Trasování podlaží, vrstvy a Kóty do patří výkresu, tady nejsou.
import type { Cabinet } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { dimToolOn } from '../../session/cabinet-dim-tool.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';
import type { Session } from '../../session/session.ts';
import { BarMenu } from '../bottom/BarMenu.tsx';
import { FKeyToggles } from '../bottom/FKeyToggles.tsx';
import { SnapGroup } from '../bottom/groups.tsx';
import { MoreMenu, type MoreRow, type MoreToggle } from '../bottom/MoreMenu.tsx';
import { WindowsGroup } from '../bottom/windows.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { useCursor } from '../use-session.ts';
import { FACE_HINTS } from './face-hints.ts';
import { ptPx } from './local-viewport.ts';
import { cursorAt, mainView } from './main-view.ts';

/** Od jaké šířky okna (body makety) jsou F-klávesy v liště; v užším jsou v Zobrazení. */
const WIDE = 1500;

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

function useWide(): boolean {
  const fits = () => innerWidth >= WIDE * ptPx();
  const [wide, setWide] = useState(fits);
  useEffect(() => {
    const on = () => setWide(fits());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return wide;
}

interface BarProps {
  readonly s: Session;
  readonly toggles: readonly MoreToggle[];
  readonly rows: readonly MoreRow[];
}

/** Lišta editoru v okně (skříň, šablona předmětu): liší se jen názvy přiblížení a nápovědou. */
export function BarFrame(p: BarProps & { whole: string; scale: string; hint: string; xyTestid: string }) {
  const { s } = p;
  const wide = useWide();
  const keys = (
    <div class="tool-group fkeys">
      <FKeyToggles s={s} prefix="bar" compact />
    </div>
  );
  return (
    <footer class="bottombar cab-bar" data-testid="bottombar">
      <span class="bar-entry">
        <Zoom s={s} whole={p.whole} scale={p.scale} />
      </span>
      <span class="bar-entry">
        <WindowsGroup s={s} />
      </span>
      <span class="bar-entry">
        <SnapGroup s={s} word="krok " />
      </span>
      {wide && <span class="bar-entry">{keys}</span>}
      <span class="bar-entry">
        <MoreMenu
          toggles={p.toggles}
          rows={p.rows}
          overflow={wide ? [] : [{ id: 'fkeys', label: 'F-klávesy', node: keys }]}
          count={false}
        />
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
