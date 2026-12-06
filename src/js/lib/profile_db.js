import { ConfigParser } from 'aesr-config';
import { DBManager } from './db.js';
import { loadConfigIni } from './config_ini.js';
import { StorageProvider } from './storage_repository.js';
import { mergeProfileSets } from './profile_set_merger.js';
import { loadRemoteProfileSet } from './remote_profile_set.js';

export async function writeProfileSetToTable(profileSet) {
  const dbManager = new DBManager('aesr');
  await dbManager.open();

  await dbManager.transaction('profiles', async dbTable => {
    await dbTable.truncate();
  });

  await dbManager.transaction('profiles', async dbTable => {
    const { singles = [], complexes = [] } = profileSet;
    let i = 0;

    for (const profile of singles) {
      await dbTable.insert({
        profilePath: `[SINGLE];${formatNum(++i)}`,
        ...profile,
      });
    }

    for (const baseProfile of complexes) {
      const { targets, ...props } = baseProfile;
      await dbTable.insert({
        profilePath: `[COMPLEX];${formatNum(++i)}`,
        ...props,
      });

      for (const targetProfile of targets) {
        await dbTable.insert({
          profilePath: `${props.name};${formatNum(++i)}`,
          ...targetProfile,
        });
      }
    }
  });

  await dbManager.close();
}

export async function writeProfileItemsToTable(items, replace = false) {
  const dbManager = new DBManager('aesr');
  await dbManager.open();

  if (replace) {
    await dbManager.transaction('profiles', async dbTable => {
      await dbTable.truncate();
    });
  }

  await dbManager.transaction('profiles', async dbTable => {
    let i = 1;
    for (const item of items) {
      const num = `${i}`.padStart(6, '0')
      const { profile, source_profile, single, ...props } = item;
      const profilePath = (() => {
        if (single) return `[SINGLE];${num}`;
        if (source_profile) {
          return `${source_profile};${num}`;
        } else {
          return `[COMPLEX];${num}`;
        }
      })();
      const record = {
        profilePath,
        name: profile,
        ...props,
      };
      await dbTable.insert(record);
      i++;
    }
  });

  await dbManager.close();
}

/**
 * Rebuild the profiles table from the merged local and remote (Config Hub) profile sets.
 * A profile set that is not given is loaded from local storage
 * (local: the configuration text, remote: the cached profile set).
 */
export async function rebuildProfilesTable({ localProfileSet, remoteProfileSet } = {}) {
  const local = localProfileSet !== undefined ? localProfileSet : await loadLocalProfileSet();
  const remote = remoteProfileSet !== undefined ? remoteProfileSet : await loadRemoteProfileSet();
  await writeProfileSetToTable(mergeProfileSets(local, remote));
}

async function loadLocalProfileSet() {
  const cfgText = await loadConfigIni(StorageProvider.getLocalRepository());
  return cfgText ? ConfigParser.parseIni(cfgText) : null;
}

export async function refreshDB(storageRepo) {
  const cfgText = await loadConfigIni(storageRepo);
  if (cfgText) {
    const profileSet = ConfigParser.parseIni(cfgText);
    await rebuildProfilesTable({ localProfileSet: profileSet });
  }
  return cfgText;
}

function formatNum(num) {
  return `${num}`.padStart(6, '0');
}
