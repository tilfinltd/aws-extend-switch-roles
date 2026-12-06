import { testInWorker } from './fixtures.js';

testInWorker('externalConfigReceived tests', async () => {
  for (const test of [
    self.__tests__.externalConfigReceivedTest,
    self.__tests__.externalConfigReceivedFailureTest,
  ]) {
    await test();
    await self.__tests__.clean();
  }
})

testInWorker('findProfilesTable tests', async () => {
  await self.__tests__.findTargetProfilesTest();
})

for (const name of [
  'updateProfilesTableMigrateSyncTest',
  'updateProfilesTableMigrateLocalTest',
  'updateProfilesTableUpdateSyncTest',
  'updateProfilesTableUpdateLocalTest',
  'updateProfilesTableNoUpdateTest',
  'updateProfilesTableUpdateSyncMergeRemoteTest',
  'rebuildProfilesTableMergeTest',
  'rebuildProfilesTableRemoteOnlyTest',
]) {
  testInWorker(name, async testName => {
    await self.__tests__.clean();
    try {
      await self.__tests__[testName]();
    } finally {
      await self.__tests__.clean();
    }
  }, name);
}
