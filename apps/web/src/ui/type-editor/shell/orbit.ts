// Otáčení 3D obrázku v náhledu Editoru typů: tah levým tlačítkem otáčí, kolečko přibližuje, dvojklik vrátí výchozí
// pohled. Do modelu se nic nezapisuje.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Turn } from './types.ts';
import { wheelZoomStep } from '../../../canvas/wheel.ts';

const START: Turn = { az: 0, el: 0 };
/** Od kolika px je stisk otáčením, ne klikem na díl. */
const DRAG_PX = 4;
const DEG_PER_PX = 0.4;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function useTurn(on: boolean, outside: boolean) {
  const [turn, setTurn] = useState(START);
  const [zoom, setZoom] = useState(1);
  const moved = useRef(false);
  const reset = () => (setTurn(START), setZoom(1));
  useEffect(reset, [on, outside]);
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    moved.current = false;
    const [x, y] = [e.clientX, e.clientY];
    const move = (m: PointerEvent) => {
      const [dx, dy] = [m.clientX - x, m.clientY - y];
      if (!moved.current && Math.hypot(dx, dy) < DRAG_PX) return;
      moved.current = true;
      setTurn({ az: turn.az - dx * DEG_PER_PX, el: clamp(turn.el + dy * DEG_PER_PX, -60, 60) });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    setZoom((z) => clamp(z * wheelZoomStep(e), 0.5, 5));
  };
  return {
    turn: on ? turn : undefined,
    zoom: on ? zoom : 1,
    /** Právě skončilo otáčení – klik po něm díl nevybírá. */
    turned: () => on && moved.current,
    on: on ? { onPointerDown: down, onWheel: wheel, onDblClick: reset } : {},
  };
}
