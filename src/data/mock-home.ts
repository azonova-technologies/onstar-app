import type { HomeFeed, Series } from '@/types/home';

/** Sample episode length for Continue watching (wireframe 3.2: 1:58). */
const SAMPLE_EPISODE_SECONDS = 118;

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
  synopsis:
    'Meera signs a one-year contract to become the secret wife of her icy boss, Arjun Rathore, so he can keep his grandfather’s company. The rules are simple: no feelings, no photos, no questions. But when his ex returns to claim the boardroom and his heart, Meera realises the contract has a clause nobody read.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 128400,
  tags: ['CEO', 'contract marriage', 'boss romance'],
  cast: ['Avery Kapoor', 'Rohan Malhotra'],
  isNew: false,
  publishedAt: '2026-03-14',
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
  synopsis:
    'Anu runs the best idli truck in Chennai until Karthik parks his fusion kitchen right across the street. Forced to share a stall through monsoon season, the rivals trade insults, recipes and eventually secrets. A food-festival prize could save one truck, but only if one of them walks away.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 40210,
  tags: ['chefs', 'rivals to lovers', 'rain'],
  cast: ['Meera Iyer', 'Karthik Raman'],
  isNew: true,
  publishedAt: '2026-10-18',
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
  synopsis:
    'Left at the altar and disowned on the same day, Kavya disappears for five years. She returns as the mystery investor who now owns her family’s company, with a new name and a long list of people who owe her. Revenge is going well, until the groom who abandoned her turns out to have been framed.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 215700,
  tags: ['heiress', 'betrayal', 'second chance'],
  cast: ['Ishita Rao', 'Vikram Sethi'],
  isNew: false,
  publishedAt: '2026-02-02',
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
  synopsis:
    'Naina marries the widowed heir of the Malhotra family, the same family that drove her father to ruin. Inside the mansion she plays the perfect second wife while collecting proof of their crimes. The harder part is the husband she never planned to fall for, and the first wife who may not be dead.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 96300,
  tags: ['second wife', 'betrayal', 'badla'],
  cast: ['Naina Kapoor', 'Arjun Bedi'],
  isNew: true,
  publishedAt: '2026-10-09',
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
  synopsis:
    'When Priya marries into the Joshi household, her mother-in-law hands her an apron and a list of thirty recipes she must master. Each dish hides a piece of a family secret buried three decades ago. As the kitchen wars heat up, the two women discover they are fighting the same enemy.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 74800,
  tags: ['saas bahu', 'joint family', 'drama'],
  cast: ['Kavita Joshi', 'Priya Nair'],
  isNew: false,
  publishedAt: '2026-04-21',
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
  synopsis:
    'After their father’s death, three brothers who haven’t spoken in ten years return to the old house in Pune to sell it. A buyer is ready, the papers are drawn up, and then a will appears that changes everything. To inherit, they must live under one roof for a single monsoon.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 18900,
  tags: ['homecoming', 'siblings', 'village'],
  cast: ['Sanjay Patil', 'Avery Desai'],
  isNew: true,
  publishedAt: '2026-10-03',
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
  synopsis:
    'On a quiet night shift, nurse Clara sees a man murdered in the building across from her hospital window. The police find no body and no blood, only a freshly painted flat. Then a new patient is admitted to her ward: the man she saw holding the knife.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 152300,
  tags: ['murder', 'witness', 'mystery'],
  cast: ['Daniel Brooks', 'Ananya Sen'],
  isNew: false,
  publishedAt: '2026-05-30',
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
  synopsis:
    'Inspector Riya Sen is handed a box of closed cases as punishment for embarrassing her superiors. Inside, she finds the same signature on five unsolved deaths spanning thirty years. The trail leads to the city’s most respected family, and to someone inside her own department.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 33100,
  tags: ['detective', 'cold case', 'conspiracy'],
  cast: ['Ritwik Bose', 'Moumita Das'],
  isNew: true,
  publishedAt: '2026-10-15',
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
  synopsis:
    'Ichha is a shape-shifting naagin bound by a centuries-old promise to protect the Raichand family. When the youngest son unknowingly breaks the curse that keeps her secret, she must choose between her vow and the man who freed her. Ancient enemies are already slithering back into the palace.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 61200,
  tags: ['naagin', 'shape-shifter', 'curse'],
  cast: ['Tara Sharma', 'Kabir Khanna'],
  isNew: false,
  publishedAt: '2026-06-11',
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
  synopsis:
    'Poisoned by her husband and her sister on the night of her coronation, Queen Yara wakes up ten years in the past. With every betrayal still fresh in her memory, she rewrites the palace’s fate one move at a time. This time, she will choose her allies, her husband and her crown.',
  freeEpisodes: 10,
  posterUrl: null,
  likeCount: 187600,
  tags: ['rebirth', 'palace', 'revenge'],
  cast: ['Lakshmi Reddy', 'Surya Varma'],
  isNew: false,
  publishedAt: '2026-01-19',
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
  synopsis:
    'To stop their families from arranging their marriages, best friends Rohan and Simran fake an engagement. The plan works too well: two families, one wedding planner and a date only six weeks away. Now they have to break it off without breaking anyone’s heart, including their own.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 52700,
  tags: ['wedding', 'fake engagement', 'family'],
  cast: ['Pooja Verma', 'Aditya Singh'],
  isNew: false,
  publishedAt: '2026-07-08',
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
  synopsis:
    'Four strangers share a two-bedroom flat in Koramangala because none of them can afford rent alone. Between startup pitches, failed diets and a landlord who keeps showing up, they become an accidental family. When one of them goes viral, the flat becomes the most famous address in Bengaluru.',
  freeEpisodes: 6,
  posterUrl: null,
  likeCount: 9400,
  tags: ['roommates', 'startup', 'friends'],
  cast: ['Nikhil Gowda', 'Sneha Hegde'],
  isNew: true,
  publishedAt: '2026-10-21',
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
  synopsis:
    'After her gangster husband is shot, quiet schoolteacher Rani is expected to hand his empire to his brothers. Instead, she takes the seat at the head of the table. Mumbai’s underworld underestimates her, the police want to use her, and she trusts no one, least of all herself.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 143900,
  tags: ['gangster', 'mafia', 'power'],
  cast: ['Zoya Qureshi', 'Imran Shaikh'],
  isNew: false,
  publishedAt: '2026-03-27',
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
  synopsis:
    'A skeleton found under a demolished cinema reopens a disappearance from 1998. Retired detective Shankar and his rookie granddaughter team up to solve the case he never could. Every witness has a story, every story has a hole, and the killer is still watching.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 27600,
  tags: ['cold case', 'police', 'detective'],
  cast: ['Divya Krishnan', 'Arun Prakash'],
  isNew: false,
  publishedAt: '2026-08-16',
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
  synopsis:
    'In 1947, as the princely states are dissolved, nineteen-year-old Maharani Devika must save her kingdom from being swallowed whole. Between British officers, rival royals and her own scheming uncle, she has weeks to negotiate a future. History says she lost. History doesn’t know everything.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 88100,
  tags: ['royalty', 'palace', 'partition'],
  cast: ['Rani Chauhan', 'Devendra Rathore'],
  isNew: true,
  publishedAt: '2026-10-06',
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
  synopsis:
    'Raised in secret as a sword-fighter, Peshwa Bajirao’s illegitimate daughter Yesu returns to Pune to claim a place at court. She hides her identity behind a mask and wins the empire’s fiercest tournament. But the man she must duel in the final round knows exactly who she is.',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 12300,
  tags: ['princess', 'sword', 'marathas'],
  cast: ['Gauri Deshmukh', 'Shivam Kulkarni'],
  isNew: true,
  publishedAt: '2026-10-12',
};

/**
 * Sample watch times relative to app load (5.2-A), so History reads "2 h ago", "Yesterday",
 * "3 days ago"… on any day instead of ageing. Same order as before: Home is unchanged.
 * `days` lands on that calendar day, earlier in the day than now, so 1 day is always "Yesterday".
 */
export function sampleWatchedAt(ago: { hours: number } | { days: number }, now: Date = new Date()): string {
  if ('hours' in ago) return new Date(now.getTime() - ago.hours * 3_600_000).toISOString();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sinceMidnight = now.getTime() - startOfToday.getTime();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago.days);
  return new Date(day.getTime() + sinceMidnight / 2).toISOString();
}

export const MOCK_HOME_FEED: HomeFeed = {
  banners: [
    { id: 'banner-heiress', series: returnOfTheHeiress },
    { id: 'banner-ceo-bride', series: ceoSecretBride },
    { id: 'banner-reborn-queen', series: rebornQueen },
    { id: 'banner-midnight-witness', series: midnightWitness },
  ],
  // Sample viewer progress (3.2-G): position / duration draw the poster bar (wireframe 0:42 / 1:58).
  // Saved progress from the Player replaces an entry (3.2 §1.4).
  continueWatching: [
    { series: ceoSecretBride, lastWatched: { seriesId: ceoSecretBride.id, number: 12 }, positionSeconds: 42, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ hours: 2 }) },
    { series: badlaSecondWife, lastWatched: { seriesId: badlaSecondWife.id, number: 24 }, positionSeconds: 75, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ days: 1 }) },
    { series: rebornQueen, lastWatched: { seriesId: rebornQueen.id, number: 3 }, positionSeconds: 20, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ days: 3 }) },
    { series: saasVsBahu, lastWatched: { seriesId: saasVsBahu.id, number: 36 }, positionSeconds: 90, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ days: 4 }) },
    { series: chennaiColdCase, lastWatched: { seriesId: chennaiColdCase.id, number: 15 }, positionSeconds: 60, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ days: 6 }) },
    // My List sample (5.1-N): EP 10 watched to the end when 10 were out ("New EPs" now that 12 are)…
    { series: bengaluruRoommates, lastWatched: { seriesId: bengaluruRoommates.id, number: 10 }, positionSeconds: SAMPLE_EPISODE_SECONDS, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ days: 9 }) },
    // …and a completed series watched to the end of its last episode ("Finished").
    { series: gharWapsi, lastWatched: { seriesId: gharWapsi.id, number: 45 }, positionSeconds: SAMPLE_EPISODE_SECONDS, durationSeconds: SAMPLE_EPISODE_SECONDS, updatedAt: sampleWatchedAt({ days: 12 }) },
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
