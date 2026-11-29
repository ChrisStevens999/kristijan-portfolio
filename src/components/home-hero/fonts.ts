import localFont from "next/font/local";

/**
 * The homepage hero's faces. Page-scoped: loaded only where the hero is.
 */

/** The big outline word behind the knight, and the "Chris Stevens" mark. The word is drawn on a canvas, so it waits for the face (display: block). */
export const cattedrale = localFont({
  src: "../../../assets/home-hero/Cattedrale-Demo-Regular.ttf",
  weight: "400",
  style: "normal",
  display: "block",
  adjustFontFallback: false,
});

/** The hero's menu and its Loading line. */
export const neueHaasDisplay = localFont({
  src: "../../../assets/home-hero/NeueHaasDisplay-Medium.ttf",
  weight: "500",
  style: "normal",
  display: "swap",
});
