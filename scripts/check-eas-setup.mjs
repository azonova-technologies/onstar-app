// Stops an EAS run early, with a readable reason, while the one-off account setup is incomplete.
// Usage: npx expo config --json > config.json && node scripts/check-eas-setup.mjs config.json
// Env: PLATFORM (ios or android), PROFILE (eas.json build profile), SUBMIT ("true" to send to the store), HAS_EXPO_TOKEN.
import { readFileSync } from 'node:fs';

const { PLATFORM, PROFILE, SUBMIT, HAS_EXPO_TOKEN } = process.env;
const config = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const eas = JSON.parse(readFileSync('eas.json', 'utf8'));

const problems = [];
if (!eas.build?.[PROFILE]) problems.push(`eas.json has no build profile "${PROFILE}".`);
if (HAS_EXPO_TOKEN !== 'true') problems.push('The EXPO_TOKEN repository secret is not set.');
if (!config.extra?.eas?.projectId) problems.push('extra.eas.projectId is missing: run `npx eas-cli@latest init` and commit it.');
if (SUBMIT === 'true' && PLATFORM !== 'android' && !eas.submit?.[PROFILE]?.ios?.ascAppId) {
  problems.push(`eas.json is missing submit.${PROFILE}.ios.ascAppId (the App Store Connect app ID). Add it, or run with submit off.`);
}

for (const problem of problems) console.log(`::error::${problem}`);
if (problems.length > 0) process.exit(1);
console.log(`EAS setup looks complete for profile "${PROFILE}".`);
