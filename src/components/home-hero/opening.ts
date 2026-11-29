/**
 * Whether the homepage's opening (the loading screen, the word's neon
 * flicker, the knight's lights coming up) has played since the site was
 * loaded. It plays on the first visit and on every reload, which start this
 * module afresh; coming back to the homepage from another page of the site
 * keeps it, and the hero is simply there.
 */
let played = false;

export const openingPlayed = () => played;
export const markOpeningPlayed = () => {
  played = true;
};
