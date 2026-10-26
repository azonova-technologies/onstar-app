import type { HomeFeed, Series } from '@/types/home';

/**
 * Static stand-in for the future Home API. Only `fetchHomeFeed()` reads this file,
 * so swapping in a real request changes nothing else. Two series per catalogue genre,
 * so every genre rail has cards.
 */
const ceoSecretBride: Series = {
  id: 'ceo-secret-bride',
  title: 'The CEO’s Secret Bride',
  genre: 'romance',
  language: 'hindi',
  episodeCount: 60,
  releasedEpisodeCount: 60,
  status: 'completed',
  hook: 'A contract marriage with her boss was supposed to last one year. Then he fell first.',
  posterUrl: null,
  likeCount: 128400,
};

const monsoonHearts: Series = {
  id: 'monsoon-hearts',
  title: 'Monsoon Hearts',
  genre: 'romance',
  language: 'tamil',
  episodeCount: 50,
  releasedEpisodeCount: 20,
  status: 'ongoing',
  hook: 'Two rival chefs, one Chennai food truck, and a rainy season neither will forget.',
  posterUrl: null,
  likeCount: 40210,
};

const returnOfTheHeiress: Series = {
  id: 'return-of-the-heiress',
  title: 'Return of the Heiress',
  genre: 'revenge',
  language: 'hindi',
  episodeCount: 80,
  releasedEpisodeCount: 80,
  status: 'completed',
  hook: 'Thrown out on her wedding day, she comes back owning the family company.',
  posterUrl: null,
  likeCount: 215700,
};

const badlaSecondWife: Series = {
  id: 'badla-second-wife',
  title: 'Badla: The Second Wife',
  genre: 'revenge',
  language: 'hindi',
  episodeCount: 70,
  releasedEpisodeCount: 30,
  status: 'ongoing',
  hook: 'She married into the family that ruined hers — and they have no idea who she is.',
  posterUrl: null,
  likeCount: 96300,
};

const saasVsBahu: Series = {
  id: 'saas-vs-bahu',
  title: 'Saas vs Bahu',
  genre: 'family',
  language: 'hindi',
  episodeCount: 60,
  releasedEpisodeCount: 60,
  status: 'completed',
  hook: 'One kitchen, two queens, and a family secret buried under thirty years of recipes.',
  posterUrl: null,
  likeCount: 74800,
};

const gharWapsi: Series = {
  id: 'ghar-wapsi',
  title: 'Ghar Wapsi',
  genre: 'family',
  language: 'marathi',
  episodeCount: 45,
  releasedEpisodeCount: 45,
  status: 'completed',
  hook: 'Three estranged brothers come home to Pune to sell the house their father never left.',
  posterUrl: null,
  likeCount: 18900,
};

const midnightWitness: Series = {
  id: 'midnight-witness',
  title: 'The Midnight Witness',
  genre: 'thriller',
  language: 'english',
  episodeCount: 45,
  releasedEpisodeCount: 45,
  status: 'completed',
  hook: 'A night-shift nurse sees a murder through a hospital window. The killer saw her too.',
  posterUrl: null,
  likeCount: 152300,
};

const kolkataFiles: Series = {
  id: 'kolkata-files',
  title: 'The Kolkata Files',
  genre: 'thriller',
  language: 'bengali',
  episodeCount: 50,
  releasedEpisodeCount: 15,
  status: 'ongoing',
  hook: 'A journalist’s missing notebook names every powerful man in the city.',
  posterUrl: null,
  likeCount: 33100,
};

const naaginsPromise: Series = {
  id: 'naagins-promise',
  title: 'Naagin’s Promise',
  genre: 'fantasy',
  language: 'hindi',
  episodeCount: 60,
  releasedEpisodeCount: 60,
  status: 'completed',
  hook: 'A shape-shifting serpent swore to protect one bloodline for a hundred years. Tonight it ends.',
  posterUrl: null,
  likeCount: 61200,
};

const rebornQueen: Series = {
  id: 'reborn-queen',
  title: 'The Reborn Queen',
  genre: 'fantasy',
  language: 'telugu',
  episodeCount: 90,
  releasedEpisodeCount: 90,
  status: 'completed',
  hook: 'Betrayed and killed, the queen wakes up ten years earlier — and remembers everything.',
  posterUrl: null,
  likeCount: 187600,
};

const shaadiKaJugaad: Series = {
  id: 'shaadi-ka-jugaad',
  title: 'Shaadi Ka Jugaad',
  genre: 'comedy',
  language: 'hindi',
  episodeCount: 50,
  releasedEpisodeCount: 50,
  status: 'completed',
  hook: 'To dodge their parents’ matchmaking, two strangers fake an engagement. Both families love it.',
  posterUrl: null,
  likeCount: 52700,
};

const bengaluruRoommates: Series = {
  id: 'bengaluru-roommates',
  title: 'Bengaluru Roommates',
  genre: 'comedy',
  language: 'kannada',
  episodeCount: 40,
  releasedEpisodeCount: 12,
  status: 'ongoing',
  hook: 'Four techies, one 2BHK, and a landlord who lives in the WhatsApp group.',
  posterUrl: null,
  likeCount: 9400,
};

const underworldQueen: Series = {
  id: 'underworld-queen',
  title: 'Mumbai Underworld Queen',
  genre: 'crime',
  language: 'hindi',
  episodeCount: 70,
  releasedEpisodeCount: 70,
  status: 'completed',
  hook: 'A dabbawala’s daughter learns the city’s routes — then takes them over.',
  posterUrl: null,
  likeCount: 143900,
};

const chennaiColdCase: Series = {
  id: 'chennai-cold-case',
  title: 'Chennai Cold Case',
  genre: 'crime',
  language: 'tamil',
  episodeCount: 55,
  releasedEpisodeCount: 55,
  status: 'completed',
  hook: 'A rookie inspector reopens the case that sent her father to prison.',
  posterUrl: null,
  likeCount: 27600,
};

const lastMaharani: Series = {
  id: 'last-maharani',
  title: 'The Last Maharani',
  genre: 'historical',
  language: 'hindi',
  episodeCount: 80,
  releasedEpisodeCount: 80,
  status: 'completed',
  hook: 'Widowed at nineteen, she has one monsoon to save her kingdom from the Company.',
  posterUrl: null,
  likeCount: 88100,
};

const peshwasDaughter: Series = {
  id: 'peshwas-daughter',
  title: 'The Peshwa’s Daughter',
  genre: 'historical',
  language: 'marathi',
  episodeCount: 60,
  releasedEpisodeCount: 25,
  status: 'ongoing',
  hook: 'A princess trained in secret with the sword is promised to her father’s enemy.',
  posterUrl: null,
  likeCount: 12300,
};

export const MOCK_HOME_FEED: HomeFeed = {
  banners: [
    { id: 'banner-heiress', series: returnOfTheHeiress },
    { id: 'banner-ceo-bride', series: ceoSecretBride },
    { id: 'banner-reborn-queen', series: rebornQueen },
    { id: 'banner-midnight-witness', series: midnightWitness },
  ],
  continueWatching: [
    { series: ceoSecretBride, lastWatched: { seriesId: ceoSecretBride.id, number: 12 } },
    { series: badlaSecondWife, lastWatched: { seriesId: badlaSecondWife.id, number: 24 } },
    { series: rebornQueen, lastWatched: { seriesId: rebornQueen.id, number: 3 } },
    { series: saasVsBahu, lastWatched: { seriesId: saasVsBahu.id, number: 36 } },
    { series: chennaiColdCase, lastWatched: { seriesId: chennaiColdCase.id, number: 15 } },
  ],
  trending: [
    returnOfTheHeiress,
    ceoSecretBride,
    midnightWitness,
    saasVsBahu,
    underworldQueen,
    rebornQueen,
    shaadiKaJugaad,
  ],
  newReleases: [
    monsoonHearts,
    badlaSecondWife,
    kolkataFiles,
    bengaluruRoommates,
    peshwasDaughter,
    gharWapsi,
    lastMaharani,
  ],
  catalogue: [
    ceoSecretBride,
    monsoonHearts,
    returnOfTheHeiress,
    badlaSecondWife,
    saasVsBahu,
    gharWapsi,
    midnightWitness,
    kolkataFiles,
    naaginsPromise,
    rebornQueen,
    shaadiKaJugaad,
    bengaluruRoommates,
    underworldQueen,
    chennaiColdCase,
    lastMaharani,
    peshwasDaughter,
  ],
};
