import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { typeFromTemplate, WINDOW_TEMPLATES, type WindowType } from '@bim-light/core';
import { cameraPosition, dragOrbit, type Orbit } from './preview-scene.ts';

const type = (): WindowType => ({
  ...typeFromTemplate(WINDOW_TEMPLATES.find((x) => x.key === 'okno-1k')!),
  id: 'id-1',
  mark: 'O1',
});

/** Kde je na obrazovce bod objektu (x vpravo, y nahoru, −1…1) pro danou kameru. */
function screenOf(o: Orbit, p: Vector3): { x: number; y: number } {
  const t = type();
  const { center, position } = cameraPosition(t, o);
  const cam = new PerspectiveCamera(40, 1, 10, 100000);
  cam.up.set(0, 0, 1);
  cam.position.copy(position);
  cam.lookAt(center);
  cam.updateMatrixWorld();
  const v = p.clone().project(cam);
  return { x: v.x, y: v.y };
}

describe('oprava podle uživatele 2026-11-30: otáčení náhledu v editoru okna sleduje ruku (jako 3D okno)', () => {
  it('tažení doprava → přední líc objektu se posune doprava', () => {
    const t = type();
    const o: Orbit = { yaw: 0.2, pitch: 0.25, dist: 2.6 };
    const { center, position } = cameraPosition(t, o);
    // Bod objektu blíž ke kameře než střed (přední líc).
    const front = center.clone().lerp(position, 0.1);
    const before = screenOf(o, front);
    dragOrbit(o, 30, 0);
    expect(screenOf(o, front).x).toBeGreaterThan(before.x);
  });

  it('tažení dolů → objekt se nakloní k pozorovateli (kamera výš, přední líc jde dolů)', () => {
    const t = type();
    const o: Orbit = { yaw: 0, pitch: 0.25, dist: 2.6 };
    const z0 = cameraPosition(t, o).position.z;
    dragOrbit(o, 0, 30);
    expect(cameraPosition(t, o).position.z).toBeGreaterThan(z0);
  });
});
