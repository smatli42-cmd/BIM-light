// Co náhled vikýře kreslí: projekt (skladby) a typ vikýře. Klíče dílů: front = čelo, side = bočnice, roof = střecha.
import type { DormerType, Model } from '@bim-light/core';

export interface DormerPicture {
  readonly m: Model;
  readonly t: DormerType;
}
