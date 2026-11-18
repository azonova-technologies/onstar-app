const { applyReleaseSigning, versionCodeFromEnv } = require('./with-android-release-signing');

// Trimmed copy of the SDK 57 template's android/app/build.gradle (the parts the plugin touches).
const TEMPLATE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe('applyReleaseSigning', () => {
  it('adds a release signing config guarded by the store-file property', () => {
    const out = applyReleaseSigning(TEMPLATE);
    expect(out).toContain("if (findProperty('ONSTAR_UPLOAD_STORE_FILE')) {");
    expect(out).toContain("storeFile file(findProperty('ONSTAR_UPLOAD_STORE_FILE'))");
    expect(out).toContain("keyAlias findProperty('ONSTAR_UPLOAD_KEY_ALIAS')");
    // Inside signingConfigs, before the debug config.
    expect(out.indexOf('ONSTAR_UPLOAD_STORE_FILE')).toBeGreaterThan(out.indexOf('signingConfigs {'));
    expect(out.indexOf('ONSTAR_UPLOAD_STORE_FILE')).toBeLessThan(out.indexOf("storeFile file('debug.keystore')"));
  });

  it('switches only the release build type, keeping debug on the debug key', () => {
    const out = applyReleaseSigning(TEMPLATE);
    const buildTypes = out.slice(out.indexOf('buildTypes {'));
    const debugBlock = buildTypes.slice(0, buildTypes.indexOf('release {'));
    const releaseBlock = buildTypes.slice(buildTypes.indexOf('release {'));
    expect(debugBlock).toContain('signingConfig signingConfigs.debug');
    expect(releaseBlock).toContain(
      "signingConfig findProperty('ONSTAR_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
    expect(releaseBlock).not.toMatch(/signingConfig signingConfigs\.debug\n/);
  });

  it('is idempotent', () => {
    const once = applyReleaseSigning(TEMPLATE);
    expect(applyReleaseSigning(once)).toBe(once);
  });

  it('fails loudly if the template changes shape', () => {
    expect(() => applyReleaseSigning('android {}')).toThrow(/signingConfigs/);
    expect(() => applyReleaseSigning('android { signingConfigs { } buildTypes { debug { } } }')).toThrow(/release/);
    expect(() =>
      applyReleaseSigning('android { signingConfigs { } buildTypes { release { signingConfig signingConfigs.foo } } }'),
    ).toThrow(/signingConfigs\.debug/);
  });
});

describe('versionCodeFromEnv', () => {
  it('returns null when unset or empty', () => {
    expect(versionCodeFromEnv({})).toBeNull();
    expect(versionCodeFromEnv({ ONSTAR_ANDROID_VERSION_CODE: '' })).toBeNull();
  });

  it('parses a positive integer', () => {
    expect(versionCodeFromEnv({ ONSTAR_ANDROID_VERSION_CODE: '42' })).toBe(42);
  });

  it('rejects anything else', () => {
    for (const bad of ['0', '-3', '1.5', 'abc', '2100000001']) {
      expect(() => versionCodeFromEnv({ ONSTAR_ANDROID_VERSION_CODE: bad })).toThrow(/positive integer/);
    }
  });
});
