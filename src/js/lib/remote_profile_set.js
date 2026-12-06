import { StorageProvider } from './storage_repository.js';

// The profile set fetched from Config Hub is cached in local storage so that
// it can be merged again whenever the local configuration changes, and so
// that it is available when IndexedDB cannot be used.
const KEY = 'remoteProfileSet';

export async function loadRemoteProfileSet() {
  const localRepo = StorageProvider.getLocalRepository();
  const { [KEY]: profileSet = null } = await localRepo.get([KEY]);
  return profileSet;
}

export async function saveRemoteProfileSet(profileSet) {
  const localRepo = StorageProvider.getLocalRepository();
  await localRepo.set({ [KEY]: profileSet });
}

export function deleteRemoteProfileSet() {
  const localRepo = StorageProvider.getLocalRepository();
  localRepo.delete([KEY]);
}
