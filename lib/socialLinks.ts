// lib/socialLinks.ts
//
// Red Planet Social & External Platform Directory.
// WIN is the flagship artist identity; Red Planet is the wider creative and business platform.
// Founders: deblaq & WIN | Operations and technology: deblaq

export type SocialLink = {
  platform: string;
  url: string | null;
  handle?: string;
  category: 'social' | 'broadcast' | 'satellite' | 'direct_contact';
  // Whether an automated sync/posting pipeline is active for this node.
  automationSyncActive: boolean;
  featured?: boolean;
  description?: string;
};

export const SOCIAL_LINKS: SocialLink[] = [
  {
    platform: 'Instagram (WIN)',
    url: 'https://www.instagram.com/wwwinana/',
    handle: '@wwwinana',
    category: 'social',
    automationSyncActive: false,
    featured: true,
    description: 'WIN’s official artist Instagram account, formerly labelled African Motivation in the Red Planet account directory. The account remains the same profile: @wwwinana. Official provider authorization is still required before automated publishing or inbox access.',
  },
  {
    platform: 'Instagram (Pillar Alliance)',
    url: 'https://instagram.com/pillar.alliance/',
    handle: '@pillar.alliance',
    category: 'social',
    automationSyncActive: false,
    featured: true,
    description: 'Sovereign alliance network supporting creative infrastructure and independent artist growth.',
  },
  {
    platform: 'YouTube (Deblaq443 — Primary Node)',
    url: 'https://youtube.com',
    handle: '@deblaq443',
    category: 'broadcast',
    automationSyncActive: false,
    featured: true,
    description: 'Primary YouTube network and operations channel.',
  },
  {
    platform: 'YouTube (WIN — Music & Visuals)',
    url: 'https://youtube.com',
    handle: '@kidsoulwin',
    category: 'broadcast',
    automationSyncActive: false,
    featured: true,
    description: 'WIN music releases, artist visuals and creative work.',
  },
  {
    platform: 'YouTube (Produced By WestLif)',
    url: 'https://youtube.com',
    handle: '@YSociety-q1u',
    category: 'broadcast',
    automationSyncActive: false,
    featured: false,
    description: 'Audio production and beat engineering channel.',
  },
  {
    platform: 'YouTube (Sam White)',
    url: 'https://youtube.com',
    handle: '@Samwitr22',
    category: 'broadcast',
    automationSyncActive: false,
    featured: false,
    description: 'Media operations and network coordination channel.',
  },
  {
    platform: 'YouTube (Deon Edwards)',
    url: 'https://youtube.com',
    handle: '@DeonEdwards-y9e',
    category: 'broadcast',
    automationSyncActive: false,
    featured: false,
    description: 'Network and communication channel.',
  },
  {
    platform: 'YouTube (Playing Outside Somewhere)',
    url: 'https://youtube.com',
    handle: '@Eagleeyetoo',
    category: 'broadcast',
    automationSyncActive: false,
    featured: false,
    description: 'Field broadcast and cultural content channel.',
  },
  {
    platform: 'YouTube (Canarazy Beats)',
    url: 'https://youtube.com',
    handle: '@thiswomanfromcanada1826',
    category: 'broadcast',
    automationSyncActive: false,
    featured: false,
    description: 'Beat production and rhythm engineering channel.',
  },
  {
    platform: 'YouTube (GetLikeMessiah)',
    url: 'https://youtube.com',
    handle: '@GetLikeMessiah',
    category: 'broadcast',
    automationSyncActive: false,
    featured: false,
    description: 'Outreach channel and community growth channel.',
  },
  {
    platform: 'Orbital Satellite Relay 08',
    url: null,
    handle: 'Node-08',
    category: 'satellite',
    automationSyncActive: false,
    featured: false,
    description: 'Red Planet satellite relay concept; no live telemetry connection is represented here.',
  },
  {
    platform: 'WhatsApp Direct',
    url: 'https://wa.me/254794190600',
    handle: '+254 794 190 600',
    category: 'direct_contact',
    automationSyncActive: false,
    featured: true,
    description: 'Direct Red Planet contact channel.',
  },
  {
    platform: 'Email Uplink',
    url: 'mailto:redplanetcodes@gmail.com',
    handle: 'redplanetcodes@gmail.com',
    category: 'direct_contact',
    automationSyncActive: false,
    featured: true,
    description: 'Partnerships, business inquiries and support.',
  },
  {
    platform: 'Syndicate Members',
    url: '/members',
    handle: 'Join list',
    category: 'direct_contact',
    automationSyncActive: false,
    featured: true,
    description: 'Join the Red Planet member list for updates and releases.',
  },
];

// Automated syndication must use official provider APIs, scoped OAuth permissions,
// and server-side credentials. A directory entry does not mean an account is connected.
