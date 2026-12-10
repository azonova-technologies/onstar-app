import { buildLiveCatalogue, playableRun, type LiveEpisodeRow, type LiveSeriesRow } from '@/features/catalogue/live-catalogue';

const NOW = new Date('2026-11-13T12:00:00Z');

const series = (over: Partial<LiveSeriesRow> = {}): LiveSeriesRow => ({
  id: 'mountains',
  title: 'Mountains',
  hook: 'Hook',
  synopsis: 'Synopsis',
  genre: 'historical',
  language: 'hindi',
  run_status: 'ongoing',
  planned_episodes: null,
  free_episode_count: 3,
  poster_url: 'https://pub.r2.dev/p.png',
  banner_url: null,
  hero_position: null,
  trending_rank: null,
  tags: ['hills'],
  cast_members: ['A'],
  published_at: '2026-11-12T08:00:00Z',
  like_count: 5,
  ...over,
});

const episode = (position: number, over: Partial<LiveEpisodeRow> = {}): LiveEpisodeRow => ({
  series_id: 'mountains',
  position,
  title: `Episode ${position}`,
  cliffhanger: `Cliff ${position}`,
  stream_uid: `uid-${position}`,
  duration_seconds: 10 + position,
  thumbnail_url: `https://thumb/${position}.jpg`,
  ...over,
});

describe('playableRun (what the app shows: EP 1…N with no gap)', () => {
  it('keeps the unbroken run from EP 1', () => {
    expect(playableRun([episode(1), episode(2), episode(3)]).map((row) => row.position)).toEqual([1, 2, 3]);
  });

  it('holds back every episode after a gap (EP 4 ready but EP 3 missing)', () => {
    expect(playableRun([episode(1), episode(2), episode(4)]).map((row) => row.position)).toEqual([1, 2]);
  });

  it('shows nothing when EP 1 is missing', () => {
    expect(playableRun([episode(2), episode(3)])).toEqual([]);
  });

  it('treats an episode without a video as a gap', () => {
    expect(playableRun([episode(1), episode(2, { stream_uid: null }), episode(3)]).map((row) => row.position)).toEqual([1]);
  });

  it('does not depend on the order of the rows', () => {
    expect(playableRun([episode(3), episode(1), episode(2)]).map((row) => row.position)).toEqual([1, 2, 3]);
  });
});

describe('buildLiveCatalogue', () => {
  it('maps a series with its released episodes, free count, poster and details', () => {
    const { catalogue, episodeDetails } = buildLiveCatalogue([series()], [episode(1), episode(2), episode(3), episode(4)], NOW);
    expect(catalogue).toHaveLength(1);
    expect(catalogue[0]).toMatchObject({
      id: 'mountains',
      genre: 'historical',
      language: 'hindi',
      releasedEpisodeCount: 4,
      episodeCount: 4,
      freeEpisodes: 3,
      status: 'ongoing',
      posterUrl: 'https://pub.r2.dev/p.png',
      publishedAt: '2026-11-12',
      isNew: true,
    });
    expect(episodeDetails['mountains']?.[2]).toEqual({
      cliffhanger: 'Cliff 2',
      thumbnailUrl: 'https://thumb/2.jpg',
      streamUid: 'uid-2',
      durationSeconds: 12,
    });
  });

  it('carries the wide hero banner when the series has one', () => {
    const { catalogue } = buildLiveCatalogue([series({ banner_url: 'https://pub.r2.dev/b.jpg' })], [episode(1)], NOW);
    expect(catalogue[0]).toMatchObject({ posterUrl: 'https://pub.r2.dev/p.png', bannerUrl: 'https://pub.r2.dev/b.jpg' });
  });

  it('uses the planned total when it is higher than what is released', () => {
    const { catalogue } = buildLiveCatalogue([series({ planned_episodes: 40 })], [episode(1), episode(2)], NOW);
    expect(catalogue[0]).toMatchObject({ episodeCount: 40, releasedEpisodeCount: 2 });
  });

  it('marks a completed run', () => {
    const { catalogue } = buildLiveCatalogue([series({ run_status: 'completed' })], [episode(1)], NOW);
    expect(catalogue[0]?.status).toBe('completed');
  });

  it('leaves out a series with nothing watchable, or with a language the app does not know', () => {
    const rows = [
      series({ id: 'none' }),
            series({ id: 'bad-lang', language: 'klingon' }),
      series({ id: 'ok' }),
    ];
    const episodes = ['none', 'bad-lang', 'ok'].flatMap((id) => (id === 'none' ? [] : [episode(1, { series_id: id })]));
    expect(buildLiveCatalogue(rows, episodes, NOW).catalogue.map((entry) => entry.id)).toEqual(['ok']);
  });

  it('is "New" only for 14 days', () => {
    const old = series({ id: 'old', published_at: '2026-10-01T00:00:00Z' });
    const { catalogue, newReleases } = buildLiveCatalogue([series(), old], [episode(1), episode(1, { series_id: 'old' })], NOW);
    expect(catalogue.find((entry) => entry.id === 'old')?.isNew).toBe(false);
    expect(newReleases.map((entry) => entry.id)).toEqual(['mountains']);
  });

  it('orders banners by hero position and trending by rank, then likes', () => {
    const rows = [
      series({ id: 'a', title: 'A', hero_position: 2, trending_rank: 1, like_count: 1 }),
      series({ id: 'b', title: 'B', hero_position: 1, trending_rank: 1, like_count: 9 }),
      series({ id: 'c', title: 'C', hero_position: null, trending_rank: 2, like_count: 100 }),
    ];
    const episodes = rows.map((row) => episode(1, { series_id: row.id }));
    const built = buildLiveCatalogue(rows, episodes, NOW);
    expect(built.banners.map((banner) => banner.series.id)).toEqual(['b', 'a']);
    expect(built.trending.map((entry) => entry.id)).toEqual(['b', 'a', 'c']);
  });
});
