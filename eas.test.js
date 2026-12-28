import { readFileSync } from 'node:fs';
import path from 'node:path';

import appConfig from './app.config';
import appJson from './app.json';
import eas from './eas.json';

describe('eas.json', () => {
  const original = process.env.APP_VARIANT;
  afterAll(() => {
    if (original === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = original;
  });

  it.each([
    ['development', 'com.onstartv.app.dev'],
    ['preview', 'com.onstartv.app.staging'],
    ['production', 'com.onstartv.app'],
  ])('builds the %s profile as %s', (profile, appId) => {
    process.env.APP_VARIANT = eas.build[profile].env.APP_VARIANT;
    const config = appConfig({ config: appJson.expo });
    expect(config.ios?.bundleIdentifier).toBe(appId);
    expect(config.android?.package).toBe(appId);
  });

  it('pins a Node version on the same major as .nvmrc', () => {
    const nvmrc = readFileSync(path.join(__dirname, '.nvmrc'), 'utf8').trim();
    expect(eas.build.base.node).toMatch(/^\d+\.\d+\.\d+$/);
    expect(eas.build.base.node.split('.')[0]).toBe(nvmrc);
  });
});
