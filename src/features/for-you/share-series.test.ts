import { Share } from 'react-native';

import { MOCK_FOR_YOU_SERIES } from '@/data/mock-for-you';
import { seriesShareUrl, shareOnWeb, shareSeries } from '@/features/for-you/share-series';

jest.mock('expo-linking', () => ({ createURL: (path: string) => `onstar://${path.replace(/^\//, '')}` }));

const series = MOCK_FOR_YOU_SERIES[0];
const URL = 'https://onstar.example/series/x';
const abortError = () => Object.assign(new Error('cancelled'), { name: 'AbortError' });

describe('shareOnWeb', () => {
  it('uses the browser share sheet when there is one', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    await expect(shareOnWeb(series, URL, { share })).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: series.title, url: URL }));
  });

  it('reports a cancelled share sheet without copying', async () => {
    const writeText = jest.fn();
    const result = await shareOnWeb(series, URL, { share: jest.fn().mockRejectedValue(abortError()), clipboard: { writeText } });
    expect(result).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link when there is no share sheet, or it refuses', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    await expect(shareOnWeb(series, URL, { clipboard: { writeText } })).resolves.toBe('copied');
    await expect(
      shareOnWeb(series, URL, { share: jest.fn().mockRejectedValue(new Error('NotAllowed')), clipboard: { writeText } }),
    ).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(URL);
  });

  it('falls back to the old copy command when the clipboard is blocked', async () => {
    const legacyCopy = jest.fn().mockReturnValue(true);
    const denied = { clipboard: { writeText: jest.fn().mockRejectedValue(new Error('denied')) } };
    await expect(shareOnWeb(series, URL, denied, legacyCopy)).resolves.toBe('copied');
    expect(legacyCopy).toHaveBeenCalledWith(URL);
  });

  it('fails when nothing works', async () => {
    const noCopy = () => false;
    await expect(shareOnWeb(series, URL, {}, noCopy)).resolves.toBe('failed');
    await expect(
      shareOnWeb(series, URL, { clipboard: { writeText: jest.fn().mockRejectedValue(new Error('denied')) } }, noCopy),
    ).resolves.toBe('failed');
  });
});

describe('shareSeries (iOS / Android)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('links to the Series page through the app scheme', () => {
    expect(seriesShareUrl(series.id)).toBe(`onstar://series/${series.id}`);
  });

  it('opens the native share sheet with a link to the Series page', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
    await expect(shareSeries(series)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: `onstar://series/${series.id}`, message: expect.stringContaining(series.title) }),
    );
  });

  it('reports a dismissed sheet and a failure', async () => {
    jest.spyOn(Share, 'share').mockResolvedValueOnce({ action: Share.dismissedAction });
    await expect(shareSeries(series)).resolves.toBe('cancelled');
    jest.spyOn(Share, 'share').mockRejectedValueOnce(new Error('boom'));
    await expect(shareSeries(series)).resolves.toBe('failed');
  });
});
