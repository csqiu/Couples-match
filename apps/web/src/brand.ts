/** All branding lives here (spec: "keep branding in one config file"). Working name only. */
export const BRAND = {
  name: 'Pairwise',
  tagline: 'The smart way to couples match.',
  description: 'Collaboratively create a match list that reflects your true preferences.',
  supportEmail: 'support@getpairwise.app',
  /** A plain link, not Buy Me a Coffee's widget script: the CSP allows no third-party scripts. */
  donateUrl: 'https://buymeacoffee.com/cecilqiu',
  /** Instagram: the handle as shown, and its page. A plain link, like the donation one. */
  instagramHandle: '@getpairwise',
  instagramUrl: 'https://www.instagram.com/getpairwise/',
} as const;
