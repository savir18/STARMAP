// The tabs next to the sky: Discover, Learn, Games and Badges. Each is a page of its own with its own link (#games…).
export type HubTab = "discover" | "learn" | "games" | "badges";
export const HUB_TABS: HubTab[] = ["discover", "learn", "games", "badges"];
export const hubFromHash = (hash: string): HubTab | null => HUB_TABS.find((t) => hash === `#${t}`) ?? null;

/** Small line pictures for the cards, by what the card opens. */
export const CARD_ICONS: Record<string, string> = {
  daily: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/><path d="m12 12 1 2.3 2.4.2-1.8 1.6.6 2.4-2.2-1.3-2.2 1.3.6-2.4-1.8-1.6 2.4-.200z"/>',
  hunt: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/><path d="M12 1.500v3M12 19.500v3M1.5 12h3M19.5 12h3"/>',
  con: '<path d="M4 17 8 9l6 3 6-7"/><circle cx="4" cy="17" r="1.6"/><circle cx="8" cy="9" r="1.6"/><circle cx="14" cy="12" r="1.6"/><circle cx="20" cy="5" r="1.6"/><path d="M15 20h.01M12.8 16.800a2.2 2.2 0 1 1 2.2 1.2"/>',
  compare: '<path d="M7 19V6M3.5 9.5 7 6l3.5 3.500M17 5v13M13.5 14.5 17 18l3.5-3.5"/>',
  light: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/><path d="M3.5 12a8.5 8.5 0 0 1 3-6.500M6.5 2.500v3.300h3.3"/>',
  birthday: '<path d="M4 20h16v-8H4zM4 15c2 1.6 3.3 1.6 5.3 0s3.3-1.6 5.3 0 3.4 1.6 5.4 0"/><path d="M12 12V8.500M12 3l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.900z"/>',
  meteors: '<path d="M20 4 9 15M17 3l-6 6M21 8l-6 6"/><circle cx="7" cy="17" r="2.6"/>',
  scale: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="9.5"/>',
  satellites: '<path d="m9 9 6 6M7.5 12 12 7.500l4.5 4.5-4.5 4.500zM3 8l3.5-3.5 3 3L6 11zM14.5 16.500l3-3L21 17l-3.5 3.500z"/>',
  depth: '<path d="M12 3 21 8l-9 5-9-5z"/><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5"/>',
  planets: '<circle cx="12" cy="12" r="2.5"/><ellipse cx="12" cy="12" rx="10" ry="5"/><circle cx="20" cy="9" r="1.7"/><circle cx="6.5" cy="16" r="1.3"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.500h7M7 16h4"/>',
  point: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="m12 7 .9 2.6 2.6.9-2.6.900L12 14l-.9-2.600L8.5 10.500l2.6-.900zM11 18.500h2"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  teach: '<path d="M3 5h18v11H3zM12 16v3M8 21l4-2 4 2M7 12l3-3 2.5 2L17 8"/>',
  maker: '<path d="m14 5 5 5L8 21H3v-5z"/><path d="m12 7 5 5M5 3v4M3 5h4"/>',
  vr: '<path d="M3 8.500A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.500v6a2.5 2.5 0 0 1-2.5 2.500h-3.200l-1.8-2.400a1.9 1.9 0 0 0-3 0L8.7 17H5.500A2.5 2.5 0 0 1 3 14.500z"/><circle cx="8" cy="11.5" r="1.6"/><circle cx="16" cy="11.5" r="1.6"/>',
  moon: '<path d="M15.5 4.500a8 8 0 1 0 0 15A9.500 9.500 0 0 1 15.500 4.500z"/><circle cx="9.500" cy="10" r="1.200"/><circle cx="11" cy="15" r="1"/>',
  listen: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
  worlds: '<circle cx="8" cy="14" r="5"/><circle cx="17.500" cy="7" r="3"/><path d="M8 11.500V14l1.700 1.300"/>',
  hologram: '<path d="M4 20h16l-5-6H9zM9 14 5.5 4h13L15 14"/><path d="m12 5 .8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  films: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/><path d="m10.5 9.5 4 2.5-4 2.500z"/>',
  offline: '<path d="M12 3v11M7.5 10 12 14.5 16.5 10M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  objects: '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="M3.5 7 12 11.5 20.5 7M12 11.500v10"/>',
};
