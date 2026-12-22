const definitions = `
  <linearGradient id="gold" x2=".8" y2="1">
    <stop stop-color="#fff0a3"/><stop offset=".45" stop-color="#efbd43"/><stop offset="1" stop-color="#b77a20"/>
  </linearGradient>
  <linearGradient id="ribbon" x2="0" y2="1">
    <stop stop-color="#ed5d61"/><stop offset=".5" stop-color="#bc263e"/><stop offset="1" stop-color="#831b32"/>
  </linearGradient>
  <path id="holly" d="M0 0Q-5-7-2-12Q4-10 7-15Q9-9 15-10Q13-4 18 0Q12 4 14 10Q7 7 5 13Q1 8-4 10Q-3 3 0 0Z" fill="#22794d" stroke="#155239" stroke-width="1"/>
  <g id="bell">
    <path d="M-3-15Q0-21 3-15" fill="none" stroke="#b48127" stroke-width="2"/>
    <path d="M-10 4Q-7-2-8-7Q-7-16 0-16Q7-16 8-7Q7-2 10 4Z" fill="url(#gold)" stroke="#b1812f"/>
    <ellipse cy="4" rx="10" ry="3" fill="#d99c29" stroke="#aa7326"/>
    <circle cy="7" r="3" fill="#9b6424"/><path d="M-4-10Q-6-5-5-2" stroke="#fff4b6" stroke-width="2" fill="none"/>
  </g>
  <g id="snow" fill="none" stroke="#80badb" stroke-width="2">
    <path d="M0-19V19M-16.5-9.5L16.5 9.5M-16.5 9.5L16.5-9.5"/>
    <path id="snow-arm" d="M-5-14L0-10L5-14M-5-19L0-15L5-19"/>
    <use href="#snow-arm" transform="rotate(60)"/><use href="#snow-arm" transform="rotate(120)"/>
    <use href="#snow-arm" transform="rotate(180)"/><use href="#snow-arm" transform="rotate(240)"/>
    <use href="#snow-arm" transform="rotate(300)"/>
  </g>
  <path id="star" d="M0-17L5-5L18-5L8 3L12 16L0 8L-12 16L-8 3L-18-5L-5-5Z" fill="url(#gold)" stroke="#ce9631"/>
  <g id="tree"><path d="M-2 16V23H2V16" stroke="#805034" stroke-width="3"/><path d="M0-23L-10-7H-6L-16 7H-10L-21 21H21L10 7H16L6-7H10Z" fill="#26764d"/><path d="M0-23L-8-10H-3L-12 3H-6L-16 16" fill="none" stroke="#71a77b" stroke-width="2"/></g>
  <g id="bow" fill="#cf3048" stroke="#9d2037" stroke-width="1.2">
    <path d="M0 0Q-22-20-23-5Q-25 10 0 0Q23-21 24-5Q25 10 0 0Z"/>
    <path d="M-2 0L-12 20L-12 12L-20 14L-5-1M2 0L14 19L13 11L21 13L5-1"/>
    <ellipse rx="5" ry="6"/><path d="M-17-8L-7-2M16-8L7-2" stroke="#f9898c" fill="none"/>
  </g>
  <g id="orange">
    <circle r="19" fill="#d57b2b" stroke="#a95427"/><circle r="16" fill="#ffd18a" stroke="#f5ac51"/>
    <path d="M0-13Q5-13 9-9L2-3ZM12-7Q16 0 12 7L4 1ZM9 10Q3 16-4 13L0 4ZM-8 11Q-15 6-14-2L-4 1ZM-12-7Q-7-14-2-13L-2-4Z" fill="#e79743"/>
    <circle r="2" fill="#fff1b6"/>
  </g>`;

export const patterns = [
  {
    id: 'holly', label: 'Holly and ivy',
    art: `<path d="M-3 35Q20 21 48 34T99 33" fill="none" stroke="#557839" stroke-width="3"/>
      <use href="#holly" transform="translate(22 29) rotate(-45)"/>
      <use href="#holly" transform="translate(44 39) rotate(140)"/>
      <path d="M65 34L56 20L67 23L73 13L77 25L89 28L78 35L79 46Z" fill="#71a05b" stroke="#426e3c"/>
      <g fill="#cc3446" stroke="#a32036"><circle cx="45" cy="27" r="5"/><circle cx="53" cy="31" r="5"/><circle cx="45" cy="36" r="5"/></g>
      <g fill="#ffb1a7"><circle cx="44" cy="25" r="1.5"/><circle cx="52" cy="29" r="1.5"/></g>`,
  },
  {
    id: 'bells', label: 'Jingle bells',
    art: `<path d="M-2 18Q24 38 48 18T98 18" fill="none" stroke="#c22d43" stroke-width="4"/>
      <use href="#bell" transform="translate(25 36) rotate(-15)"/>
      <use href="#bell" transform="translate(70 36) rotate(15)"/>
      <use href="#bow" transform="translate(48 20) scale(.52)"/>`,
  },
  {
    id: 'lights', label: 'Christmas lights',
    art: `<path d="M-2 23Q23 40 48 23T98 23" fill="none" stroke="#26553e" stroke-width="2.5"/>
      <g stroke="#366143" stroke-width="2"><path d="M15 30V36M47 24V31M79 16V23"/></g>
      <g stroke-width="1"><path d="M10 36H20V43Q15 58 10 43Z" fill="#e54451" stroke="#b5273c"/>
      <path d="M42 31H52V38Q47 53 42 38Z" fill="#efc843" stroke="#c69826"/>
      <path d="M74 23H84V30Q79 45 74 30Z" fill="#61b9e8" stroke="#2789bc"/></g>
      <path d="M13 39V43M45 34V38M77 26V30" stroke="#fff6d8" stroke-width="2"/>`,
  },
  {
    id: 'pine', label: 'Pine garland',
    art: `<path d="M-3 33Q24 25 48 32T99 32" stroke="#795535" stroke-width="3" fill="none"/>
      <g stroke="#2b774c" stroke-width="3"><path d="M4 32L0 15M10 31L8 10M16 30L21 8M23 30L33 13M29 30L43 17M36 31L47 20M50 32L53 11M58 34L67 12M65 35L79 17M75 35L92 19M83 35L99 24M8 32L13 51M19 30L25 53M30 30L37 49M43 32L46 55M54 33L62 54M68 35L75 53M82 34L91 49"/></g>
      <g stroke="#71a477" stroke-width="1.5"><path d="M6 31L4 19M22 30L29 19M57 33L62 18M77 34L90 24M18 31L22 44M53 33L59 46"/></g>
      <ellipse cx="46" cy="39" rx="7" ry="11" fill="#9b6742" transform="rotate(-25 46 39)"/>
      <path d="M40 34L49 39L41 40L50 45" stroke="#d4aa79" fill="none" stroke-width="1.5"/>
      <g fill="#c93546"><circle cx="75" cy="31" r="3"/><circle cx="80" cy="36" r="3"/></g>`,
  },
  {
    id: 'candy', label: 'Candy canes',
    art: `<defs><pattern id="candy-stripes" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="12" height="12" fill="#fff7df"/><rect width="5" height="12" fill="#d93648"/></pattern></defs>
      <path d="M21 51V22C21 7 43 7 43 22V28" stroke="#b52d40" stroke-width="12" fill="none"/>
      <path d="M21 51V22C21 7 43 7 43 22V28" stroke="url(#candy-stripes)" stroke-width="9" fill="none"/>
      <circle cx="72" cy="32" r="19" fill="#fff6df" stroke="#d4394a"/>
      <g fill="none" stroke="#df4050" stroke-width="4"><path d="M72 32Q53 16 72 14M72 32Q88 13 90 32M72 32Q92 48 72 50M72 32Q56 52 54 32"/></g>`,
  },
  {
    id: 'snowflakes', label: 'Snowflakes',
    art: `<use href="#snow" transform="translate(24 31)"/><use href="#snow" transform="translate(73 33) rotate(30) scale(.8)"/>
      <g fill="#b9dded"><circle cx="49" cy="14" r="2"/><circle cx="48" cy="49" r="2.5"/><circle cx="3" cy="50" r="1.5"/><circle cx="94" cy="12" r="2"/></g>`,
  },
  {
    id: 'ornaments', label: 'Ornaments',
    art: `<path d="M0 12Q24 23 48 12T96 12" fill="none" stroke="#d2a44c" stroke-width="1.5"/>
      <path d="M23 18V23M72 7V20" stroke="#bc913c" stroke-width="1.5"/>
      <rect x="18" y="21" width="10" height="5" rx="1" fill="#d8ae4e"/><circle cx="23" cy="40" r="16" fill="#cf3e50" stroke="#9d253d"/>
      <path d="M9 35Q23 46 37 35M10 46Q23 36 36 46" fill="none" stroke="#ffd394" stroke-width="2"/>
      <path d="M15 30L13 34" stroke="#ffafa5" stroke-width="3"/>
      <rect x="67" y="18" width="10" height="5" rx="1" fill="#d8ae4e"/>
      <path d="M72 22Q100 36 72 58Q44 36 72 22Z" fill="#308668" stroke="#1b5b4b"/>
      <path d="M60 38H84M63 46H81" stroke="#d8e6ab" stroke-width="2"/><circle cx="72" cy="32" r="3" fill="#f2d879"/>`,
  },
  {
    id: 'gingerbread', label: 'Gingerbread',
    art: `<path d="M21 26C3 17 2 31 16 34L9 48Q6 58 15 56L25 43L35 56Q44 58 41 48L34 34C49 31 48 17 30 26V21H21Z" fill="#b97943" stroke="#8b522f" stroke-width="1.5"/>
      <circle cx="25" cy="15" r="10" fill="#c98a50" stroke="#8b522f" stroke-width="1.5"/>
      <g fill="#fff1c8"><circle cx="22" cy="13" r="1.2"/><circle cx="28" cy="13" r="1.2"/><circle cx="25" cy="32" r="2"/><circle cx="25" cy="39" r="2"/></g>
      <path d="M21 18Q25 21 29 18M10 27L13 30M37 27L40 28M13 49L18 52M33 51L38 49" stroke="#fff1c8" stroke-width="2" fill="none"/>
      <use href="#star" transform="translate(72 29) scale(1.05)" fill="#bf8449"/>
      <path d="M72 15L76 25L87 25L78 31L82 42L72 35L62 42L66 31L57 25L68 25Z" fill="#c48b51" stroke="#fff0c8" stroke-width="2"/>`,
  },
  {
    id: 'gifts', label: 'Wrapped gifts',
    art: `<rect x="5" y="25" width="34" height="30" rx="3" fill="#cf3d50" stroke="#a8273c"/>
      <path d="M4 25H40V32H4Z" fill="#e25c65"/><path d="M19 25H25V55H19Z" fill="#f3cf75"/>
      <use href="#bow" transform="translate(22 24) scale(.55)" fill="#f3cf75"/>
      <rect x="55" y="20" width="35" height="35" rx="3" fill="#347d62" stroke="#215940"/>
      <path d="M54 20H91V27H54Z" fill="#59a17c"/><path d="M69 20H76V55H69Z" fill="#f4d786"/>
      <path d="M72 20Q51 2 58 17L72 20Q91 0 86 16Z" fill="#edbd57" stroke="#c59336"/>`,
  },
  {
    id: 'stars', label: 'Stars',
    art: `<use href="#star" transform="translate(25 31) rotate(-12)"/>
      <use href="#star" transform="translate(73 33) rotate(18) scale(.7)"/>
      <g stroke="#d5a23b" stroke-width="2"><path d="M48 9V21M42 15H54M48 44V56M42 50H54M93 9V17M89 13H97"/></g>
      <g fill="#f2ca65"><circle cx="5" cy="51" r="2"/><circle cx="92" cy="48" r="2"/></g>`,
  },
  {
    id: 'ribbon', label: 'Red ribbon',
    art: `<path d="M-4 36C12 5 31 5 48 32S82 60 100 29" fill="none" stroke="#8f2438" stroke-width="15"/>
      <path d="M-4 34C12 3 31 3 48 30S82 58 100 27" fill="none" stroke="url(#ribbon)" stroke-width="13"/>
      <path d="M-3 31C12 1 31 1 48 27S82 55 99 24" fill="none" stroke="#fa9b8e" stroke-width="1.5"/>
      <use href="#bow" transform="translate(49 30) scale(.72)"/>`,
  },
  {
    id: 'knit', label: 'Knitted Christmas pattern',
    art: `<defs><pattern id="stitches" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M1 1L3 4L5 1" stroke="#fff" stroke-opacity=".16" fill="none"/></pattern></defs>
      <path d="M0 9H96V55H0Z" fill="#a92c40"/><path d="M0 14H96M0 50H96" stroke="#f5e5bb" stroke-width="3"/>
      <use href="#tree" transform="translate(17 33) scale(.58)" fill="#f5e5bb"/>
      <g fill="none" stroke="#f5e5bb" stroke-width="2.5"><path d="M38 31H57V40H43V46M54 39L59 46M57 32L64 25L66 32M62 28L58 21M62 28L67 20M43 31L38 26"/></g>
      <use href="#snow" transform="translate(81 32) scale(.48)" stroke="#f5e5bb"/>
      <path d="M0 9H96V55H0Z" fill="url(#stitches)"/>`,
  },
  {
    id: 'village', label: 'Winter village',
    art: `<path d="M-2 55Q24 48 49 55T98 54" fill="none" stroke="#c6dfdf" stroke-width="5"/>
      <path d="M8 30H35V54H8Z" fill="#d07c66" stroke="#a8584b"/><path d="M4 31L22 12L40 31Z" fill="#fbf8e9" stroke="#c5dada"/>
      <path d="M26 13V6H31V20" fill="#a46e58"/><rect x="14" y="36" width="7" height="9" rx="1" fill="#ffe5a0"/><rect x="25" y="39" width="6" height="15" fill="#8a5648"/>
      <path d="M44 34H66V55H44Z" fill="#8eb1be" stroke="#5d8898"/><path d="M41 35L55 20L70 35Z" fill="#fff9e9" stroke="#c5dada"/>
      <rect x="50" y="40" width="8" height="8" fill="#ffe7a7"/>
      <use href="#tree" transform="translate(82 34) scale(.78)"/><path d="M82 16L76 25H79L72 36H77L70 45" fill="none" stroke="#f3f5e4" stroke-width="2"/>`,
  },
  {
    id: 'orange', label: 'Dried orange garland',
    art: `<path d="M-2 22Q23 41 48 23T98 23" fill="none" stroke="#9b784b" stroke-width="2"/>
      <use href="#orange" transform="translate(24 34)"/>
      <g transform="translate(66 35) rotate(-20)"><rect x="-7" y="-19" width="7" height="37" rx="3" fill="#a45b35" stroke="#804328"/><rect x="1" y="-17" width="7" height="37" rx="3" fill="#c17b44" stroke="#8d4c2b"/><path d="M-9-3H10M-9 1H10" stroke="#d5bd85" stroke-width="2"/></g>
      <path d="M85 10L87 17L94 15L90 21L96 26L89 26L89 34L84 28L78 32L80 25L73 21L81 20L79 13L84 17Z" fill="#8b5435" stroke="#623c29"/>`,
  },
].map(pattern => ({
  ...pattern,
  src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="256" viewBox="0 0 96 64" stroke-linecap="round" stroke-linejoin="round"><defs>${definitions}</defs>${pattern.art}</svg>`)}`,
}));

export async function loadPatternImages() {
  await Promise.all(patterns.map(async (pattern) => {
    const image = new Image();
    image.src = pattern.src;
    await image.decode();
    pattern.image = image;
  }));
}
