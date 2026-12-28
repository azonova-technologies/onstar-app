import { withXcodeProject } from '@expo/config-plugins';
import type { ConfigContext, ExpoConfig } from 'expo/config';

const VARIANTS = {
  development: { name: 'OnStarTV Dev', scheme: 'onstar-dev', appId: 'com.onstartv.app.dev' },
  staging: { name: 'OnStarTV Staging', scheme: 'onstar-staging', appId: 'com.onstartv.app.staging' },
  production: { name: 'OnStarTV', scheme: 'onstar', appId: 'com.onstartv.app' },
};

function readVariant() {
  const value = process.env.APP_VARIANT;
  if (!value) return undefined;
  if (!Object.hasOwn(VARIANTS, value)) {
    throw new Error(`Unknown APP_VARIANT "${value}". Use ${Object.keys(VARIANTS).join(', ')} or leave it unset.`);
  }
  return VARIANTS[value as keyof typeof VARIANTS];
}

// Silence Xcode's "ambiguous dependencies" warning on the dev-launcher strip script by explicitly
// marking it as always-run (alwaysOutOfDate = 1). Without this, Xcode warns every build because
// the script has no declared input/output files.
function withDevLauncherScriptAlwaysRun(config: ExpoConfig): ExpoConfig {
  return withXcodeProject(config, (c) => {
    const phases = c.modResults.hash.project.objects['PBXShellScriptBuildPhase'] ?? {};
    for (const [key, phase] of Object.entries(phases)) {
      if (key.endsWith('_comment')) continue;
      const p = phase as Record<string, unknown>;
      if (p['name'] === '"[Expo Dev Launcher] Strip Local Network Keys for Release"') {
        p['alwaysOutOfDate'] = 1;
      }
    }
    return c;
  });
}

// appId is both the iOS bundle ID and the Android package. With APP_VARIANT unset, name, scheme and Android stay as
// app.json has them: web builds rely on that.
export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = readVariant();
  // Only the dev client needs the extra exp+onstar scheme; app.json keeps it off for every other build.
  const basePlugins =
    variant === VARIANTS.development
      ? config.plugins?.map((plugin): NonNullable<ExpoConfig['plugins']>[number] =>
          Array.isArray(plugin) && plugin[0] === 'expo-dev-client' ? [plugin[0], { addGeneratedScheme: true }] : plugin,
        )
      : config.plugins;
  // iOS 27 SDK requires the UIKit scene life cycle; SDK 57 requires deploymentTarget 17.0.
  const plugins: ExpoConfig['plugins'] = [
    ...(basePlugins ?? []),
    ['expo-build-properties', { ios: { enableSceneSupport: true, deploymentTarget: '17.0' } }],
  ];
  return withDevLauncherScriptAlwaysRun({
    ...(config as ExpoConfig),
    ...(variant && { name: variant.name, scheme: variant.scheme }),
    plugins,
    ...(variant && { android: { ...config.android, package: variant.appId } }),
    ios: {
      ...config.ios,
      bundleIdentifier: (variant ?? VARIANTS.production).appId,
      supportsTablet: false,
      config: { ...config.ios?.config, usesNonExemptEncryption: false },
    },
  });
};
