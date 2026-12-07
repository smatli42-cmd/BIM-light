import { describe, expect, it } from 'vitest';
import { projectV75toV76 } from './migrate-v75.ts';

describe('rozhodnuti-prvky-stavby / 9 spárořez: migrace 75 → 76', () => {
  it('doplní prázdné rozvinuté pohledy a existující nechá', () => {
    expect(projectV75toV76({ rooms: {} })['roomElevations']).toEqual({});
    const kept = { a: { id: 'a' } };
    expect(projectV75toV76({ roomElevations: kept })['roomElevations']).toBe(kept);
  });
});
