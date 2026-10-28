import type { EpisodeDetails } from '@/types/series';

/**
 * Sample per-episode details (3.5-K): the cliffhanger line on the Up next card. Episodes not listed
 * have none (the card then shows only "EP 13"). No thumbnails yet: the card falls back to the
 * series poster, then the themed 9:16 tile. Only the data layer (`series-detail.ts`) reads this.
 */
export const MOCK_EPISODE_DETAILS: Readonly<Record<string, Readonly<Record<number, EpisodeDetails>>>> = {
  'ceo-secret-bride': {
    1: { cliffhanger: 'She signs the contract without reading the last page.' },
    2: { cliffhanger: 'The last page says the marriage starts tonight.' },
    3: { cliffhanger: 'His mother arrives with a wedding sari and a warning.' },
    4: { cliffhanger: 'Someone at the office already knows their secret.' },
    5: { cliffhanger: 'He was never supposed to see her old diary.' },
    6: { cliffhanger: 'A photo from the wedding goes viral overnight.' },
    7: { cliffhanger: 'His ex-fiancée walks into the board meeting.' },
    8: { cliffhanger: 'The contract has a clause neither of them wrote.' },
    9: { cliffhanger: 'She hears him say her name in his sleep.' },
    10: { cliffhanger: 'Her father’s debt was paid — by him.' },
    11: { cliffhanger: 'A one-year marriage, and only six months left.' },
    12: { cliffhanger: 'He tears up the contract in front of everyone.' },
    13: { cliffhanger: 'Then he asks her to stay. For real this time.' },
  },
  'monsoon-hearts': {
    1: { cliffhanger: 'Two chefs, one food truck, one parking spot.' },
    2: { cliffhanger: 'Her secret recipe goes missing before the festival.' },
    3: { cliffhanger: 'The rain floods the market — and they’re stuck together.' },
    4: { cliffhanger: 'He finds her grandmother’s recipe book in his truck.' },
    5: { cliffhanger: 'A food critic is coming, and only one of them can cook.' },
  },
  'bengaluru-roommates': {
    1: { cliffhanger: 'The flat is perfect. The roommate is not.' },
    2: { cliffhanger: 'Two alarms, one bathroom, a 9 a.m. stand-up.' },
    3: { cliffhanger: 'The landlord thinks they’re married.' },
    4: { cliffhanger: 'Her startup pitch is to his company.' },
    5: { cliffhanger: 'The power cut lasts all night.' },
    6: { cliffhanger: 'His parents are visiting. Tomorrow.' },
    7: { cliffhanger: 'Pretending to be a couple is harder than it looks.' },
    8: { cliffhanger: 'An offer letter from Mumbai arrives.' },
    9: { cliffhanger: 'He reads the message she never meant to send.' },
    10: { cliffhanger: 'The lease ends in a week.' },
    11: { cliffhanger: 'One of them has to move out.' },
    12: { cliffhanger: 'She leaves the key on the table.' },
  },
};
