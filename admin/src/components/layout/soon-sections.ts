export type SoonSection = {
  slug: string;
  /** Nav label. */
  label: string;
  /** Small uppercase line above the heading. */
  eyebrow: string;
  /** One sentence shown on the Coming soon page. */
  blurb: string;
};

export const SOON_SECTIONS: readonly SoonSection[] = [
  {
    slug: 'home-rails',
    label: 'Home rails & banners',
    eyebrow: 'HOME RAILS & BANNERS',
    blurb: 'Home rails & banners isn’t part of this demo build. It’ll let you reorder the Home screen’s rails and hero banners.',
  },
  {
    slug: 'genres-tags',
    label: 'Genres & tags',
    eyebrow: 'CONTENT · GENRES & TAGS',
    blurb: 'Genres & tags isn’t part of this demo build. It’ll manage the genre list and the tags that Search and the taste picker use.',
  },
  {
    slug: 'payments',
    label: 'Payments',
    eyebrow: 'MONEY · PAYMENTS',
    blurb: 'Payments isn’t part of this demo build. It’ll track coin purchases and VIP subscriptions once the store is wired up.',
  },
  {
    slug: 'coin-packs-vip',
    label: 'Coin packs & VIP',
    eyebrow: 'MONEY · COIN PACKS & VIP',
    blurb: 'Coin packs & VIP isn’t part of this demo build. It’ll set coin pack prices and VIP plans once the store is wired up.',
  },
  {
    slug: 'rewards',
    label: 'Rewards',
    eyebrow: 'MONEY · REWARDS',
    blurb: 'Rewards isn’t part of this demo build. It’ll manage the coins people earn for checking in and watching.',
  },
  {
    slug: 'users',
    label: 'Users',
    eyebrow: 'PEOPLE · USERS',
    blurb: 'Users isn’t part of this demo build. It’ll list viewers with their coin balance, VIP status and activity.',
  },
  {
    slug: 'support-tickets',
    label: 'Support tickets',
    eyebrow: 'PEOPLE · SUPPORT TICKETS',
    blurb: 'Support tickets isn’t built yet. It’ll show the feedback people send from the app, with status and replies, in an upcoming feature.',
  },
  {
    slug: 'admins-roles',
    label: 'Admins & roles',
    eyebrow: 'PEOPLE · ADMINS & ROLES',
    blurb: 'Admins & roles isn’t part of this demo build. For now everyone on the admin list has full access.',
  },
];

export function findSoonSection(slug: string | undefined): SoonSection | undefined {
  return SOON_SECTIONS.find((section) => section.slug === slug);
}
