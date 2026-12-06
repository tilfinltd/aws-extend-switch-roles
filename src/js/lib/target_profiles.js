import { ConfigParser } from "aesr-config";
import { DBManager } from "./db.js";
import { loadConfigIni } from "./config_ini";
import { StorageProvider } from "./storage_repository.js";
import { mergeProfileSets } from "./profile_set_merger.js";
import { loadRemoteProfileSet } from "./remote_profile_set.js";

export async function findTargetProfiles(ctx) {
  try {
    return await retrieveTargetProfilesFromDB(ctx);
  } catch (err) {
    // Firefox private browsing
    return await retrieveTargetProfilesFromLztext(ctx);
  }
}

async function retrieveTargetProfilesFromDB(ctx) {
  const { baseAccount, loginRole, filterByTargetRole } = ctx;
  const dbManager = new DBManager('aesr');
  await dbManager.open();

  const results = [];
  await dbManager.transaction('profiles', async dbTable => {
    const singles = await dbTable.query(`[SINGLE];`);
    results.push(...singles)

    // Local and remote base profiles can both match the current account,
    // so collect the targets of every matched base profile.
    const complexSrcItems = await dbTable.query('[COMPLEX];');
    const matchedComplexSrcs = complexSrcItems.filter(it => matchSourceProfile(it, baseAccount, loginRole));
    for (const matchedComplexSrc of matchedComplexSrcs) {
      const complexTargetItems = await dbTable.query(`${matchedComplexSrc.name};`);
      let targets = complexTargetItems.map(it => convertComplexTarget(it, matchedComplexSrc));
      if (filterByTargetRole) {
        targets = targets.filter(it => matchRoleNameLeaf(it, filterByTargetRole));
      }
      results.push(...targets)
    }
  }, 'readonly');

  await dbManager.close();

  return results;
}

function matchSourceProfile(item, account, role) {
  const { aws_account_id, aws_account_alias, role_name } = item;
  if (role_name && role_name !== role) return false;
  return (aws_account_id === account || aws_account_alias === account);
}

function convertComplexTarget(item, baseProfile) {
  if (!item.role_name) {
    item.role_name = baseProfile.target_role_name
  }

  if (!item.region && baseProfile.target_region) {
    item.region = baseProfile.target_region
  }

  return item
}

async function retrieveTargetProfilesFromLztext(ctx) {
  const { baseAccount, loginRole, filterByTargetRole } = ctx;
  
  const localRepo = StorageProvider.getLocalRepository();
  const cfgText = await loadConfigIni(localRepo);
  const localProfileSet = cfgText ? ConfigParser.parseIni(cfgText) : null;
  const remoteProfileSet = await loadRemoteProfileSet();
  if (!localProfileSet && !remoteProfileSet) return [];

  const profileSet = mergeProfileSets(localProfileSet, remoteProfileSet);

  const results = [...profileSet.singles];

  const matchedComplexSrcs = profileSet.complexes.filter(it => matchSourceProfile(it, baseAccount, loginRole));
  for (const matchedComplexSrc of matchedComplexSrcs) {
    let targets = matchedComplexSrc.targets.map(it => convertComplexTarget({ ...it }, matchedComplexSrc));
    if (filterByTargetRole) {
      targets = targets.filter(it => matchRoleNameLeaf(it, filterByTargetRole));
    }
    results.push(...targets)
  }

  return results;
}

function matchRoleNameLeaf(item, targetLeaf) {
  return item.role_name.split('/').pop() === targetLeaf;
}
