import type { ConfigContext, ExpoConfig } from 'expo/config';

const VARIANTS = {
  development: { name: 'OnStar TV Dev', scheme: 'onstar-dev', bundleIdentifier: 'com.onstartv.app.dev' },
  staging: { name: 'OnStar TV Staging', scheme: 'onstar-staging', bundleIdentifier: 'com.onstartv.app.staging' },
  production: { name: 'OnStar TV', scheme: 'onstar', bundleIdentifier: 'com.onstartv.app' },
};

function readVariant() {
  const value = process.env.APP_VARIANT;
  if (!value) return undefined;
  if (!Object.hasOwn(VARIANTS, value)) {
    throw new Error(`Unknown APP_VARIANT "${value}". Use ${Object.keys(VARIANTS).join(', ')} or leave it unset.`);
  }
  return VARIANTS[value as keyof typeof VARIANTS];
}

// With APP_VARIANT unset, name, scheme and Android stay as app.json has them: the Gradle APK and web builds rely on that.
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
  return {
    ...(config as ExpoConfig),
    ...(variant && { name: variant.name, scheme: variant.scheme }),
    plugins,
    ios: {
      ...config.ios,
      bundleIdentifier: (variant ?? VARIANTS.production).bundleIdentifier,
      supportsTablet: false,
      config: { ...config.ios?.config, usesNonExemptEncryption: false },
    },
  };
};
