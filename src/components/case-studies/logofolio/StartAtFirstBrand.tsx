"use client";

import { useLayoutEffect } from "react";

/**
 * The logofolio always opens on its first brand. Without this, the browser
 * puts a reloaded (or revisited) page back where it was left — on LXIX, say
 * — so the films start mid-way through the set. Here the browser's own scroll
 * restoration is turned off while the page is open (so a reload no longer
 * restores, and no jump shows) and the page starts from the top; leaving it
 * hands restoration back to the browser for the rest of the site.
 */
export function StartAtFirstBrand() {
  useLayoutEffect(() => {
    history.scrollRestoration = "manual";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return () => {
      // "auto", not whatever it was on arrival: after a reload of this page it was already "manual"
      history.scrollRestoration = "auto";
    };
  }, []);
  return null;
}
