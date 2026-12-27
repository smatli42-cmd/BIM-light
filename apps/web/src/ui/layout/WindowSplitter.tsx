// Dělítko mezi dvěma okny výkresu vedle sebe nebo pod sebou (koncepce rozhraní, část 2 E): tažením mění podíl oken,
// dvojklik je vrátí na půlky. Volba obrazovky, ne data modelu, proto nejde přes příkaz.
import { useState } from 'preact/hooks';
import { STACK_SPLIT } from '../../session/screen.ts';
import { SPLIT_DEFAULT, setStackSplit, setWindowSplit } from '../panel-sizes.ts';

/** `stacked` = okna jsou pod sebou, dělítko se táhne svisle. */
export function WindowSplitter({ stacked = false }: { stacked?: boolean }) {
  const [dragging, setDragging] = useState(false);
  const onDown = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const box = el.parentElement?.getBoundingClientRect();
    if (!box) return;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    const move = (ev: PointerEvent) =>
      stacked
        ? setStackSplit((ev.clientY - box.top) / box.height)
        : setWindowSplit((ev.clientX - box.left) / box.width);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      setDragging(false);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    e.preventDefault();
  };
  return (
    <div
      class={dragging ? 'splitter dragging' : 'splitter'}
      role="separator"
      aria-orientation={stacked ? 'horizontal' : 'vertical'}
      title="Tažením změníte poměr oken, dvojklikem je vrátíte"
      data-testid="splitter-windows"
      onPointerDown={onDown}
      onDblClick={() => (stacked ? setStackSplit(STACK_SPLIT) : setWindowSplit(SPLIT_DEFAULT))}
    />
  );
}
