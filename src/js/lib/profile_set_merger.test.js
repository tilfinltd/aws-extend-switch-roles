import { expect } from 'chai'
import { mergeProfileSets } from './profile_set_merger.js'

describe('mergeProfileSets', () => {
  it('returns local profiles first and then remote profiles', () => {
    const local = {
      singles: [{ name: 'l-single', aws_account_id: '111111111111', role_name: 'a' }],
      complexes: [{ name: 'l-base', aws_account_id: '222222222222', targets: [{ name: 'l-t1' }] }],
    };
    const remote = {
      singles: [{ name: 'r-single', aws_account_id: '333333333333', role_name: 'b' }],
      complexes: [{ name: 'r-base', aws_account_id: '444444444444', targets: [{ name: 'r-t1' }] }],
    };

    const result = mergeProfileSets(local, remote);
    expect(result.singles.map(it => it.name)).to.deep.eq(['l-single', 'r-single']);
    expect(result.complexes.map(it => it.name)).to.deep.eq(['l-base', 'r-base']);
    expect(result.complexes[1].targets).to.deep.eq([{ name: 'r-t1' }]);
  })

  it('keeps both singles with the same name', () => {
    const local = { singles: [{ name: 'dup', aws_account_id: '1' }], complexes: [] };
    const remote = { singles: [{ name: 'dup', aws_account_id: '2' }], complexes: [] };

    const result = mergeProfileSets(local, remote);
    expect(result.singles).to.deep.eq([
      { name: 'dup', aws_account_id: '1' },
      { name: 'dup', aws_account_id: '2' },
    ]);
  })

  it('renames remote complexes whose names collide without changing inputs', () => {
    const local = {
      singles: [],
      complexes: [
        { name: 'base', aws_account_id: '1', targets: [{ name: 'l' }] },
        { name: 'base#remote', aws_account_id: '9', targets: [] },
      ],
    };
    const remoteBase = { name: 'base', aws_account_id: '1', targets: [{ name: 'r' }] };
    const remote = {
      singles: [],
      complexes: [remoteBase, { name: 'base', aws_account_id: '2', targets: [] }],
    };

    const result = mergeProfileSets(local, remote);
    expect(result.complexes.map(it => it.name)).to.deep.eq(['base', 'base#remote', 'base#remote2', 'base#remote3']);
    expect(result.complexes[2].targets).to.deep.eq([{ name: 'r' }]);
    expect(remoteBase.name).to.eq('base');
  })

  it('handles missing profile sets', () => {
    const set = { singles: [{ name: 's' }], complexes: [{ name: 'c', targets: [] }] };
    expect(mergeProfileSets(set, null)).to.deep.eq(set);
    expect(mergeProfileSets(undefined, set)).to.deep.eq(set);
    expect(mergeProfileSets(null, undefined)).to.deep.eq({ singles: [], complexes: [] });
    expect(mergeProfileSets({ singles: [{ name: 's' }] }, {})).to.deep.eq({ singles: [{ name: 's' }], complexes: [] });
  })
})
