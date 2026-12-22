import { describe, expect, it } from 'vitest';
import { beamCreateParams, beamDefaults } from './beam-defaults.ts';
import { adoptTypeRole, pickBeamType } from './beam-role.ts';
import { Session } from './session.ts';

describe('výchozí prvek krovu z typu', () => {
  it('maketa-editor-typu-ostatni 2.4: typ vybraný v nástroji předá prvek i po změně v Editoru typů', () => {
    const s = new Session();
    const [typeId = '', other = ''] = Object.keys(s.model.beamTypes);
    const role = () => beamCreateParams(s, { x: 0, y: 0, z: 0 }, { x: 4000, y: 0, z: 0 }).role;
    pickBeamType(s, typeId);
    expect(role()).toBe('rafter');
    s.run('beamType.update', { typeId, role: 'purlin' });
    adoptTypeRole(s, typeId);
    expect(role()).toBe('purlin');
    s.run('beamType.update', { typeId: other, role: 'post' });
    adoptTypeRole(s, other);
    expect(role()).toBe('purlin');
    pickBeamType(s, other);
    expect([role(), beamDefaults(s).typeId]).toEqual(['post', other]);
  });
});
