/* Everything you will want to edit lives here.

   Each project is one sticker on the sign and one level in the player.
     x, y   centre of the sticker, in % of the sign
     w      sticker width, in % of the sign
     r      tilt in degrees
     float  true = the sticker drifts around its spot
     spin   full turns it makes on the way down to the TV
     extra  a small second sticker stuck onto the first one; it goes everywhere with it
            (its x, y, w are in % of the first sticker: x 0, y 0 is the top left corner)
   Order here = playing order, the biggest project first. Levels count down: the first one gets
   the highest number (8 projects = LEVEL 8) and the last one is LEVEL 1.                       */
window.PROJECTS = [
  { id: "awge-dvd",     name: "AWGE DVD",      sticker: "awge-dvd",     film: "awge-dvd",     x: 20,   y: 42,   w: 22,   r: -5, float: true, spin: 2 },
  { id: "coldhours",    name: "COLDHOURS",     sticker: "coldhours",    film: "coldhours",    x: 60,   y: 71,   w: 33,   r: -6,
    extra: { sticker: "snowflake", x: -5, y: 6, w: 21, r: 0 } },
  { id: "doom",         name: "DOOM",          sticker: "mf-doom",      film: "doom",         x: 50,   y: 46,   w: 31.5, r: 3 },
  { id: "dont-be-dumb", name: "DON'T BE DUMB", sticker: "dont-be-dumb", film: "dont-be-dumb", x: 65,   y: 17.5, w: 23.5, r: 8 },
  { id: "ballerina",    name: "BALLERINA",     sticker: "batman",       film: "ballerina",    x: 37,   y: 19.5, w: 17,   r: -7 },
  { id: "the-crib",     name: "THE CRIB",      sticker: "the-crib",     film: "the-crib",     x: 76.5, y: 41,   w: 28.5, r: -4 },
  { id: "long-la",      name: "LONG LA",       sticker: "flag",         film: "long-la",      x: 86,   y: 60.5, w: 18.5, r: 7 },
  { id: "vamp",         name: "VAMP",          sticker: "vamp",         film: "vamp",         x: 25.5, y: 67.5, w: 21,   r: -4 }
];

/* The song that plays whenever no film is playing. Put the mp3 in assets/audio; volume goes from 0 to 1. */
window.MUSIC = { file: "playa.mp3", volume: 0.6 };

/* The REACH OUT sticker opens the match screen. These are the cards player 2 gets after joining (two fit best):
     { label: "SITE", handle: "EXAMPLE.COM", href: "https://example.com" }                                          */
window.CONTACT = {
  player: "CELIM",
  sticker: { id: "reach-out", name: "REACH OUT", sticker: "reach", x: 56,   y: 88.5, w: 37,   r: -4 },
  links: [
    { label: "INSTAGRAM", handle: "@PRODBYCELIM", href: "https://www.instagram.com/prodbycelim/" },
    { label: "EMAIL",     handle: "OMARCELIM23@GMAIL.COM", href: "mailto:omarcelim23@gmail.com" }
  ]
};
