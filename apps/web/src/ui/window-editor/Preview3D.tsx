// 3D náhled typu okna / dveří v editoru (pokyn uživatele 2026-11-29): scéna v preview-scene.ts. Levé
// tlačítko otáčí, kolečko přibližuje; Zvenku / Zevnitř otočí kameru na stranu.
import type { WindowType } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { mountPreview, type Orbit } from './preview-scene.ts';

export function Preview3D({ t, outside }: { t: WindowType; outside: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const orbit = useRef<Orbit>({ yaw: 0, pitch: 0.25, dist: 2.6 });
  useEffect(() => {
    orbit.current.yaw = outside ? -0.5 : Math.PI + 0.5;
    // Střešní okno ve střeše (Rozhodl Code 48): zvenku shora na krytinu, zevnitř zespodu z podkroví.
    if (t.roof) orbit.current.pitch = outside ? 0.7 : -0.45;
  }, [outside, t.roof]);
  useEffect(() => {
    const canvas = ref.current;
    return (canvas && mountPreview(canvas, t, orbit.current)) || undefined;
  }, [t, outside]);
  return <canvas ref={ref} class="we-3d" data-testid="window-preview-3d" />;
}
