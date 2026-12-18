export const BANNER_POSITIONS = [
  'HOME_HERO',
  'HOME_AO_DAI',
  'HOME_COLLECTION',
  'ABOUT',
] as const;

export type BannerPositionValue = (typeof BANNER_POSITIONS)[number];

export const BANNER_LINK_PATTERN = /^(?:\/(?!\/)[^\s]*|https?:\/\/[^\s]+)$/i;
