// Revize 2026-12-24 (RD-37, semínko 3628): schodiště k podlaží, které v budově není, se řádně odmítne.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

describe('revize 2026-12-24 RD-37: výška schodiště z předvolby', () => {
  it('RD-37: vršek o víc podlaží výš, než má budova, je odmítnutí příkazu, ne výjimka', () => {
    const f = fixture();
    const p = { storeyId: f.storeyId, shape: 'U-landing', origin: vec(12000, 2965), topStoreys: 1250 };
    const r = f.editor.execute('stair.createPreset', p);
    expect(!r.ok && r.error.message).toBe('Budova nemá podlaží + 1250');
    expect(f.editor.preview('stair.createPreset', p)).toBeNull();
  });
});
