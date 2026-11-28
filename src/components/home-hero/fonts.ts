import localFont from "next/font/local";

/**
 * The homepage hero's lettering (the big word behind the knight). Page-scoped:
 * loaded only where the hero is. It is drawn into the 3D scene, not set as
 * page text, so there is no fallback face to tune.
 */
export const cattedrale = localFont({
  src: "../../../assets/home-hero/Cattedrale-Demo-Regular.ttf",
  weight: "400",
  style: "normal",
  display: "block",
  adjustFontFallback: false,
});
