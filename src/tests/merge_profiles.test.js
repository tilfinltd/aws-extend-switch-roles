import { DBManager } from '../js/lib/db.js';
import { rebuildProfilesTable } from '../js/lib/profile_db.js';
import { findTargetProfiles } from '../js/lib/target_profiles.js';
import { externalConfigReceived } from '../js/handlers/external.js';
import { deleteRemoteConnectInfo } from '../js/handlers/remote_connect.js';
import { updateProfilesTable } from '../js/handlers/update_profiles.js';

const remoteProfileSet = {
  singles: [
    { name: 'remote-single', aws_account_id: '777700000000', role_name: 'remote-user' },
  ],
  complexes: [
    {
      name: 'tilfin',
      aws_account_id: '444488881111',
      target_role_name: 'remote-role',
      targets: [
        { name: 'remote-dev', aws_account_id: '888800000000' },
      ],
    },
  ],
};

const localIni = `[single]
aws_account_id = 111100000000
role_name = local-user

[profile tilfin]
aws_account_id = 444488881111

[dev]
role_arn = arn:aws:iam::666677770000:role/developer
source_profile = tilfin
`;

async function allItems() {
  const dbManager = new DBManager('aesr');
  await dbManager.open();
  let items;
  await dbManager.transaction('profiles', async dbTable => {
    items = await dbTable.all();
  });
  await dbManager.close();
  return items;
}

export async function rebuildProfilesTableMergeTest() {
  await chrome.storage.sync.set({ configSenderId: 'test_sender_id' });
  await chrome.storage.local.set({ remoteProfileSet });

  // Receiving a local configuration keeps the cached remote profiles
  await externalConfigReceived('updateConfig', 'ini', localIni, 'test_sender_id');

  assert((await allItems()).map(({ profilePath, name }) => ({ profilePath, name })), [
    { profilePath: '[COMPLEX];000003', name: 'tilfin' },
    { profilePath: '[COMPLEX];000005', name: 'tilfin#remote' },
    { profilePath: '[SINGLE];000001', name: 'single' },
    { profilePath: '[SINGLE];000002', name: 'remote-single' },
    { profilePath: 'tilfin#remote;000006', name: 'remote-dev' },
    { profilePath: 'tilfin;000004', name: 'dev' },
  ]);

  // Both base profiles match the account, so both targets are listed
  const results = await findTargetProfiles({ baseAccount: '444488881111', loginRole: 'any' });
  assert(results.map(it => [it.name, it.role_name]), [
    ['single', 'local-user'],
    ['remote-single', 'remote-user'],
    ['dev', 'developer'],
    ['remote-dev', 'remote-role'],
  ]);

  // Disconnecting removes the remote profiles only
  await chrome.storage.local.set({ remoteConnectInfo: { subdomain: 'x', clientId: 'y' } });
  await deleteRemoteConnectInfo();
  assert((await allItems()).map(it => it.name), ['tilfin', 'single', 'dev']);
  const storage = await chrome.storage.local.get(['remoteConnectInfo', 'remoteProfileSet']);
  assertUndefined(storage.remoteConnectInfo);
  assertUndefined(storage.remoteProfileSet);
}

export async function rebuildProfilesTableRemoteOnlyTest() {
  await rebuildProfilesTable({ remoteProfileSet });
  assert((await allItems()).map(it => it.profilePath), [
    '[COMPLEX];000002',
    '[SINGLE];000001',
    'tilfin;000003',
  ]);
}

export async function updateProfilesTableUpdateSyncMergeRemoteTest() {
  // Sync storage is updated while the remote profile set is cached
  const epochTime = Math.floor(new Date().getTime() / 1000);
  await chrome.storage.sync.set({
    configStorageArea: 'sync',
    profilesLastUpdated: epochTime - 5,
    lztext: `᭢汁䅌ހ崢䆠眣ᰯ匡䘸Ỡ坈ƕ℠ጠТ磨࣫㪠䲯根䬓`,
    lztext_1: `㤆ɠ匠滼û〠㯠ʖ怽溬⩅ᥐ夠屩䢴↡ɴ坡䦻6ኩ⤡`,
    lztext_2: `璀ƈ⇘䀢ᮓ஬䞬⍔炩\u0086ࡳ珣⇠炤挒溎⟇䒤䜤  `,
    lztext_3: '',
    lztext_4: '',
    lztext_5: '',
    lztext_6: '',
    lztext_7: '',
  });
  await chrome.storage.local.set({ profilesTableUpdated: epochTime - 10, remoteProfileSet });

  await updateProfilesTable();

  assert((await allItems()).map(it => it.profilePath), [
    '[COMPLEX];000002',
    '[COMPLEX];000004',
    '[SINGLE];000001',
    'main;000003',
    'tilfin;000005',
  ]);
}
