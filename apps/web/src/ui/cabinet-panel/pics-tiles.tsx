// Obrázek stylu čela na dlaždici: pohled zepředu, vlysy podle stylu.
import type { FrontStyleSpec } from '@bim-light/core';
import { Pic } from './draw.tsx';
import { Face } from './face-pic.tsx';

/** Šířka dlaždice v bodech (12 = 1 rem). */
const W = 76;

/** Styl čela: dvířka s vlysy, spojem a výplní podle stylu. */
export const StylePic = ({ spec }: { spec: FrontStyleSpec }) => (
  <Pic w={W} h={74}>
    <Face r={{ x: 16, y: 4, w: 44, h: 66 }} style={spec} k={0.13} />
  </Pic>
);
