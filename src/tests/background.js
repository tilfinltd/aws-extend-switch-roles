import { assert } from 'chai';
import { writeProfileSetToTable } from '../js/lib/profile_db.js';
import * as externalTest from './external.test.js';
import * as findTargetProfilesTest from './find_target_profiles.test.js';
import * as updateProfileTableTest from './update_profiles.test.js';
import * as mergeProfilesTest from './merge_profiles.test.js';

self.loadProfileSet = writeProfileSetToTable

self.assert = assert.deepStrictEqual;

self.assertNever = function () {
  throw new Error('fail');
}

self.assertTrue = function (actual) {
  if (!actual) throw new Error(`${actual} is falsy`);
}

self.assertUndefined = function (actual) {
  if (actual !== undefined) throw new Error(`${actual} is not undefined`);
}

self.__tests__ = {
  ...externalTest,
  ...findTargetProfilesTest,
  ...updateProfileTableTest,
  ...mergeProfilesTest,
};
