import type { ExpoConfig } from 'expo/config';

import appConfig from './app.config';
import appJson from './app.json';

const base = appJson.expo as ExpoConfig;

function resolve(variant?: string) {
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  return appConfig({ config: base } as Parameters<typeof appConfig>[0]);
}

describe('app.config', () => {
  const original = process.env.APP_VARIANT;
  afterAll(() => {
    if (original === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = original;
  });

  it('changes nothing outside ios and plugins when APP_VARIANT is unset', () => {
    const { ios, plugins, mods: _mods, ...rest } = resolve() as ExpoConfig & { mods?: unknown }; // withXcodeProject adds `mods`, not in ExpoConfig
    const { ios: baseIos, plugins: _basePl, ...baseRest } = base;
    expect(rest).toEqual(baseRest);
    expect(ios).toEqual({
      ...baseIos,
      bundleIdentifier: 'com.onstartv.app',
      supportsTablet: false,
      config: { usesNonExemptEncryption: false },
    });
    expect(plugins).toContainEqual(['expo-build-properties', { ios: { enableSceneSupport: true, deploymentTarget: '17.0' } }]);
  });

  it.each([
    ['development', 'OnStar TV Dev', 'onstar-dev', 'com.onstartv.app.dev'],
    ['staging', 'OnStar TV Staging', 'onstar-staging', 'com.onstartv.app.staging'],
    ['production', 'OnStar TV', 'onstar', 'com.onstartv.app'],
  ])('sets the %s identity and leaves Android alone', (variant, name, scheme, bundleIdentifier) => {
    const config = resolve(variant);
    expect(config.name).toBe(name);
    expect(config.scheme).toBe(scheme);
    expect(config.ios?.bundleIdentifier).toBe(bundleIdentifier);
    expect(config.android).toEqual(base.android);
    const devClient = ['expo-dev-client', { addGeneratedScheme: variant === 'development' }];
    expect(config.plugins).toContainEqual(devClient);
    expect(config.plugins).toContainEqual(['expo-build-properties', { ios: { enableSceneSupport: true, deploymentTarget: '17.0' } }]);
    const skipPlugins = (p: unknown) => !Array.isArray(p) || (p[0] !== 'expo-dev-client' && p[0] !== 'expo-build-properties');
    expect(config.plugins?.filter(skipPlugins)).toEqual(base.plugins?.filter(skipPlugins));
  });

  it('rejects a mistyped variant instead of falling back to production', () => {
    expect(() => resolve('stagging')).toThrow('Unknown APP_VARIANT');
  });
});
