export interface PlatformInfo {
  id: string;
  name: string;
  url: string;
  /** Short label shown on chips. */
  chip: string;
  /** Some platforms need slightly different guidance. */
  note?: string;
}

/**
 * Default display list. The actual set of *supported* services comes from the
 * configured Cobalt instance via `GET /` (see lib/cobalt.ts:getInstanceInfo),
 * and the Supported Sites page maps the returned service ids onto this table.
 * Services that the instance does not report are kept out of the UI.
 */
export const PLATFORM_CATALOG: Record<string, PlatformInfo> = {
  youtube: {
    id: "youtube",
    name: "YouTube",
    url: "https://www.youtube.com",
    chip: "YouTube",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    url: "https://www.facebook.com",
    chip: "Facebook",
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    url: "https://www.instagram.com",
    chip: "Instagram",
    note: "Some public posts may require authentication on the platform side.",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    url: "https://www.tiktok.com",
    chip: "TikTok",
  },
  twitter: {
    id: "twitter",
    name: "X / Twitter",
    url: "https://x.com",
    chip: "X",
  },
  pinterest: {
    id: "pinterest",
    name: "Pinterest",
    url: "https://www.pinterest.com",
    chip: "Pinterest",
  },
  reddit: {
    id: "reddit",
    name: "Reddit",
    url: "https://www.reddit.com",
    chip: "Reddit",
  },
  vk: {
    id: "vk",
    name: "VK",
    url: "https://vk.com",
    chip: "VK",
  },
  tumblr: {
    id: "tumblr",
    name: "Tumblr",
    url: "https://www.tumblr.com",
    chip: "Tumblr",
  },
  vimeo: {
    id: "vimeo",
    name: "Vimeo",
    url: "https://vimeo.com",
    chip: "Vimeo",
  },
  soundcloud: {
    id: "soundcloud",
    name: "SoundCloud",
    url: "https://soundcloud.com",
    chip: "SoundCloud",
  },
  rutube: {
    id: "rutube",
    name: "Rutube",
    url: "https://rutube.ru",
    chip: "Rutube",
  },
  bilibili: {
    id: "bilibili",
    name: "Bilibili",
    url: "https://www.bilibili.com",
    chip: "Bilibili",
  },
  vimeo_live: {
    id: "vimeo_live",
    name: "Vimeo Live",
    url: "https://vimeo.com",
    chip: "Vimeo Live",
  },
  streamable: {
    id: "streamable",
    name: "Streamable",
    url: "https://streamable.com",
    chip: "Streamable",
  },
  twitch: {
    id: "twitch",
    name: "Twitch Clips",
    url: "https://www.twitch.tv",
    chip: "Twitch",
  },
  "ok": {
    id: "ok",
    name: "Odnoklassniki",
    url: "https://ok.ru",
    chip: "OK",
  },
  loom: {
    id: "loom",
    name: "Loom",
    url: "https://www.loom.com",
    chip: "Loom",
  },
  loop: {
    id: "loop",
    name: "Loop",
    url: "https://loop.com",
    chip: "Loop",
  },
  dailymotion: {
    id: "dailymotion",
    name: "Dailymotion",
    url: "https://www.dailymotion.com",
    chip: "Dailymotion",
  },
  kick: {
    id: "kick",
    name: "Kick",
    url: "https://kick.com",
    chip: "Kick",
  },
  twitter_space: {
    id: "twitter_space",
    name: "X Spaces",
    url: "https://x.com",
    chip: "X Spaces",
  },
  vine: {
    id: "vine",
    name: "Vine Archive",
    url: "https://vine.co",
    chip: "Vine",
  },
  "9gag": {
    id: "9gag",
    name: "9GAG",
    url: "https://9gag.com",
    chip: "9GAG",
  },
  mastodon: {
    id: "mastodon",
    name: "Mastodon",
    url: "https://mastodon.social",
    chip: "Mastodon",
  },
  oldtwitter: {
    id: "oldtwitter",
    name: "Twitter (legacy)",
    url: "https://twitter.com",
    chip: "Twitter",
  },
};

/** Chips shown on the home page (curated, always-relevant). */
export const HOMEPAGE_CHIPS = [
  "YouTube",
  "Instagram",
  "TikTok",
  "Facebook",
  "Reddit",
  "Vimeo",
  "SoundCloud",
  "X",
  "More public platforms",
];

/** Extra services reported by a Cobalt instance that we may not know about. */
export function fallbackPlatformInfo(id: string): PlatformInfo {
  return {
    id,
    name: id,
    url: "",
    chip: id,
  };
}