import { describe, expect, it } from 'vitest';
import { box, withoutSeams, type Face } from './solids.ts';

const P = 'maketa-editor-typu-ostatni 2.6 / spoje dílu ve 3D';

describe(P, () => {
  const length = (f: Face | undefined) =>
    (f?.lines ?? []).reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0);

  it(`${P}: kusy vedle sebe mají na společné rovině jeden obrys bez dělicí čáry`, () => {
    const [low, high] = withoutSeams([box([0, 100], [0, 50], [0, 40]), box([100, 200], [0, 50], [0, 60])]);
    const front = (s: typeof low) => s?.faces.find((f) => f.n[1] === -1);
    // 100 dole + 40 vlevo + 100 nahoře; u vyššího kusu zbude ze spoje jen 20 nad nižším.
    expect([length(front(low)), length(front(high))]).toEqual([240, 100 + 60 + 100 + 20]);
  });
});
