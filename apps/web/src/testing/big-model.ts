// Velký zkušební model pro měření 3D okna (STAV-3d, přírůstková scéna): několik stejných podlaží s mřížkou
// místností, okny a dveřmi, deskou, nábytkem a místnostmi, nahoře sedlová střecha. Jen příkazy z registru,
// vymyšlená data.
import { vec, type Id } from '@bim-light/core';
import { fixture, type Fixture } from '../../../../packages/core/src/testing/fixture.ts';

export interface BigSize {
  /** Místností v řadě a řad. */
  readonly nx: number;
  readonly ny: number;
  readonly storeys: number;
}

/** 4 podlaží × 6 × 5 místností = 212 stěn, 112 otvorů, 48 skříní. */
export const BIG: BigSize = { nx: 6, ny: 5, storeys: 4 };
const CELL = 4000;

/** Stěny jedné mřížky: každé pole stěny je samostatná stěna (v uzlech T a křížové napojení). */
function grid(f: Fixture, { nx, ny }: BigSize): Id[] {
  const [W, H] = [nx * CELL, ny * CELL];
  const outer = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Obvodová zateplená 465'),
    a: vec(0, 0),
    b: vec(W, H),
  }) as Id[];
  const inner: Id[] = [];
  const typeId = f.type('Příčka 125');
  for (let i = 1; i < nx; i++)
    for (let j = 0; j < ny; j++)
      inner.push(f.line(vec(i * CELL, j * CELL), vec(i * CELL, (j + 1) * CELL), { typeId }));
  for (let j = 1; j < ny; j++)
    for (let i = 0; i < nx; i++)
      inner.push(f.line(vec(i * CELL, j * CELL), vec((i + 1) * CELL, j * CELL), { typeId }));
  return [...outer, ...inner];
}

export function bigModel(size: BigSize = BIG) {
  const f = fixture();
  const walls = grid(f, size);
  const [W, H] = [size.nx * CELL, size.ny * CELL];
  walls.forEach((wallId, i) => {
    if (i < 4) f.run('opening.create', { wallId, offset: 1500, width: 1500, height: 1500, sill: 900 });
    else if (i % 2) f.run('opening.create', { wallId, offset: 1500, width: 800, height: 2000, sill: 0 });
  });
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.model.slabTypes)[0]?.id,
    rect: { a: vec(0, 0), b: vec(W, H) },
  });
  for (let i = 0; i < size.nx; i++)
    for (let j = 0; j < size.ny; j++) {
      const at = vec((i + 0.5) * CELL, (j + 0.5) * CELL);
      f.run('room.create', { storeyId: f.storeyId, point: at });
      f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: at });
      if (j % 2)
        f.run('cabinet.create', {
          storeyId: f.storeyId,
          point: vec(at.x + 900, at.y),
          width: 800,
          height: 2000,
          depth: 600,
          doors: 2,
        });
    }
  for (let k = 1; k < size.storeys; k++) f.run('storey.duplicate', { storeyId: f.storeyId });
  const top = Object.values(f.model.storeys).sort((a, b) => b.elevation - a.elevation)[0]?.id as Id;
  f.run('roof.create', {
    storeyId: top,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(-300, -300), b: vec(W + 300, H + 300) },
    shape: 'gable',
    slope: 35,
  });
  return Object.assign(f, { walls });
}
