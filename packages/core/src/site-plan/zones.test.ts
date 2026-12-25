// Ochranná pásma: co z dat pásem zatím není ověřené v předpisu.
import { describe, expect, it } from 'vitest';
import { zoneOf } from './zones.ts';

describe('STAV-situace / Ověřeno před S3', () => {
  it('STAV-situace / S3: neověřená platnost pásem elektřiny a tepla pro přípojku a odstavec u plynu to o sobě říkají', () => {
    for (const kind of ['power', 'heat'] as const) {
      expect(zoneOf({ kind, purpose: 'connection' }).unverified).toBe(true);
      expect(zoneOf({ kind, purpose: 'relocation' }).unverified).toBeUndefined();
    }
    expect(zoneOf({ kind: 'gas', purpose: 'connection' }).unverified).toBe(true);
    expect(zoneOf({ kind: 'gas', purpose: 'relocation' }).unverified).toBe(true);
    for (const kind of ['water', 'sewer', 'telecom'] as const)
      expect(zoneOf({ kind, purpose: 'connection' }).unverified).toBeUndefined();
    // ručně zadaná šířka se o předpis neopírá
    expect(zoneOf({ kind: 'gas', purpose: 'connection', zone: 1.2 }).unverified).toBeUndefined();
  });
});
