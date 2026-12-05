const paths = {
  cart: <><path d="M2 3h3l3 13h11l3-10H6"/><circle cx="9" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></>,
  bot: <><rect x="3" y="7" width="18" height="14" rx="4"/><path d="M12 7V3m-2 0h4M7 12h1m8 0h1m-8 5h6M3 14H1m20 0h2"/></>,
  fridge: <><rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M5 10h14M9 6v2m0 5v4M8 21.5V23m8-1.5V23"/></>,
  keyboard: <><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M6 9h1m4 0h1m4 0h1M6 13h1m4 0h1m4 0h1M8 16h8"/></>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></>,
  scan: <><path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m13-5v4a1 1 0 0 1-1 1h-4M7 8v8m3-8v8m4-8v8m3-8v8"/></>,
  box: <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10m-4.5-16 9 4"/></>,
  book: <><path d="M12 5C9 3 6 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/></>,
  food: <><path d="M4 3v6a4 4 0 0 0 8 0V3M8 3v19m11-19c-3 3-4 7-4 11h4m0-11v19"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="m9 3-.8 2.4-2.5 1-2.4-.8-1.5 2.7 1.8 1.8v2.8l-1.8 1.8 1.5 2.7 2.4-.8 2.5 1L9 21h3l.8-2.4 2.5-1 2.4.8 1.5-2.7-1.8-1.8v-2.8l1.8-1.8-1.5-2.7-2.4.8-2.5-1L12 3z" transform="translate(1.5 0)"/></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5 8a8 8 0 0 1 13-3l2 7M4 12l2 7a8 8 0 0 0 13-3"/></>,
  arrow: <path d="m9 6 6 6-6 6"/>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  snow: <><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m13 9-4 1 1 4M4 14l4 1-1 4m13-9-4-1 1-4"/></>
};
export default function SfIcon({ name, size = 22 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" focusable="false">{paths[name] ?? paths.box}</svg>;
}
