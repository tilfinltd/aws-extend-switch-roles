/**
 * Merge the profile set parsed from the local configuration with the one
 * fetched from Config Hub (remote).
 *
 * - Both sets are kept: local profiles come first, then remote profiles.
 * - Profiles with the same name are not deduplicated (both are shown).
 * - A remote complex (base) profile whose name collides with an existing one
 *   is renamed internally, because the base name is used as the key prefix
 *   (`${name};NNNNNN`) of its target profiles in the IndexedDB table.
 */
export function mergeProfileSets(localProfileSet, remoteProfileSet) {
  const local = normalize(localProfileSet);
  const remote = normalize(remoteProfileSet);

  const usedNames = new Set(local.complexes.map(it => it.name));
  const remoteComplexes = remote.complexes.map(baseProfile => {
    const name = uniqueName(baseProfile.name, usedNames);
    usedNames.add(name);
    return name === baseProfile.name ? baseProfile : { ...baseProfile, name };
  });

  return {
    singles: [...local.singles, ...remote.singles],
    complexes: [...local.complexes, ...remoteComplexes],
  };
}

function normalize(profileSet) {
  const { singles = [], complexes = [] } = profileSet || {};
  return { singles, complexes };
}

function uniqueName(name, usedNames) {
  if (!usedNames.has(name)) return name;
  let i = 1;
  let candidate;
  do {
    candidate = `${name}#remote${i > 1 ? i : ''}`;
    i++;
  } while (usedNames.has(candidate));
  return candidate;
}
