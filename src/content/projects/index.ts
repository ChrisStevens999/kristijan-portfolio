import type { Project } from "@/content/types";

import skateboardsThumbnail from "../../../assets/projects/skateboarding/hf_20260713_144648_eab4affd-b95c-405f-97cd-3f50bb56a7cd.png";
import neoTokyoCover from "../../../assets/featured projects/2 Fav.png";
import lxixFeaturedCover from "../../../assets/featured projects/3 Fav.png";
import hardcoreCover from "../../../assets/featured projects/4 Fav.png";
import boyzclubCover from "../../../assets/projects/boyzclub/BZC 1.png";
import boyzclubFeaturedCover from "../../../assets/featured projects/5 Fav.jpg";
import lxixCover from "../../../assets/projects/lxix/Cover Page.png";
import damagedGoodsCover from "../../../assets/projects/damaged goods/4 5.png";
import tagDesignsCover from "../../../assets/projects/tag designs/hero/Venom.png";
import tagDesignsThumbnail from "../../../assets/sub categories/DSC03342.jpg";
import stickerArchiveCover from "../../../assets/projects/Sticker Illustrations/Miami Vice Tiger C-Drip Sticker-Front.png";
import stickerArchiveThumbnail from "../../../assets/sub categories/Stickers Thumbnail.png";
import cyclopsSculptureCover from "../../../assets/lab/statue-cover.jpg";
import logofolioCover from "../../../assets/projects/boyzclub/logofolio/10-logo-black.png";

/**
 * One entry per project; each case study is bespoke (see
 * src/app/projects/[slug]/page.tsx). The five homepage Selected Works are, in order:
 * Skateboard Design (Drop In Skateboards), Hardcore Mentality, LXIX, The Nike Project and BoyzClub.
 */
export const projects: Project[] = [
  {
    slug: "dropin-skateboards",
    title: "Skateboard Design",
    category: "illustration",
    summary: "Skateboard deck illustrations and campaign photography.",
    categoryTitle: "Skateboard Designs",
    // The samurai campaign photo: its deck sits dead centre, so a portrait
    // tile crop keeps the whole board in frame.
    categoryThumbnail: {
      src: skateboardsThumbnail,
      alt: "Figure holding the pink and blue samurai skateboard deck",
      desktopObjectPosition: "50% 50%",
      mobileObjectPosition: "50% 50%",
    },
    // Bypasses next/image entirely — the optimizer's WebP re-encode was
    // introducing real block-compression artifacts in this image's dark
    // areas (confirmed: source is clean, blockRatio 1.0 vs 16.3 optimized).
    // So it ships as its own WebP, encoded once at quality 94 with smart
    // subsampling (387 KB, where the PNG was 1.95 MB), checked clean.
    cover: {
      src: "/featured/1-fav.webp",
      alt: "Drop In Skateboards campaign photograph",
    },
    featured: true,
    order: 1,
  },
  {
    slug: "neo-tokyo",
    title: "Neo Tokyo",
    category: "apparel-design",
    summary: "Apparel campaign photography.",
    cover: { src: neoTokyoCover, alt: "Neo Tokyo — a model in a pink printed shirt among shipping containers" },
    // no case study of its own: it is one of the Pattern AOPs, so it opens
    // the Apparel display with it selected
    href: "/projects/graphic-tees?collection=pattern-aops&garment=neo-tokyo",
    // Taken out of the homepage Selected Works (Hardcore Mentality has its
    // place); kept, to bring back.
    featured: false,
    // Homepage Selected Works only — the Apparel listing shows just Graphic T's.
    listedInCategory: false,
    order: 2,
  },
  {
    slug: "hardcore-mentality",
    title: "Hardcore Mentality",
    category: "apparel-design",
    summary: "Apparel graphic design and campaign photography.",
    cover: { src: hardcoreCover, alt: "Hardcore Mentality campaign photograph" },
    // no case study of its own: it is one of the Graphic T's, so it opens
    // the Apparel display with it selected
    href: "/projects/graphic-tees?collection=graphic-tees&garment=hardcore-mentality",
    featured: true,
    // second of the homepage Selected Works, in Neo Tokyo's place (the Nike project has its old fourth)
    featuredOrder: 2,
    // Homepage Selected Works only — the Apparel listing shows just Graphic T's.
    listedInCategory: false,
    order: 4,
  },
  {
    slug: "nike",
    title: "The Nike Project",
    category: "creative-exploration",
    summary: "An Air Jordan 1 redesign in a loud Miami palette.",
    // the pair photo, the same file the project itself shows
    cover: { src: "/creative-exploration/nike/08-pair.webp", alt: "The redesigned Air Jordan 1 pair in hot pink, teal and black, on a dark ground streaked with pink and teal" },
    // its portrait tile in the Creative Exploration listing: the shoes on blue, cropped low so both stay in
    categoryThumbnail: {
      src: "/creative-exploration/nike/07-blue.webp",
      alt: "A leg kicked up in the redesigned Jordans against crumpled plastic lit pink and blue, the other shoe planted on the floor",
      desktopObjectPosition: "50% 75%",
      mobileObjectPosition: "50% 75%",
    },
    featured: true,
    // fourth of the homepage Selected Works
    featuredOrder: 4,
    // first in the Creative Exploration listing
    order: 13,
  },
  {
    slug: "illustration-process",
    title: "Illustration Process",
    category: "creative-exploration",
    summary: "Three illustrations, from first sketch to finished piece.",
    // the supplied cover (Cover.png: the Swimmin piece, portrait), shown whole or cropped by whatever shows it
    cover: {
      src: "/creative-exploration/illustration-process/cover.webp",
      alt: "Swimmin: a black-haired figure with a white halo looking over a shoulder, goldfish round the head, an orange graffiti tag above, on blue",
    },
    // its 3:4 tile in the listing: the same picture from near its top, so the tag and the face are both in
    categoryThumbnail: {
      src: "/creative-exploration/illustration-process/cover.webp",
      alt: "Swimmin: a black-haired figure with a white halo looking over a shoulder, goldfish round the head, an orange graffiti tag above, on blue",
      desktopObjectPosition: "50% 10%",
      mobileObjectPosition: "50% 10%",
    },
    featured: false,
    // second in the Creative Exploration listing
    order: 14,
  },
  {
    slug: "boyzclub",
    title: "BoyzClub",
    category: "brand-direction",
    summary:
      "A complete streetwear identity developed across apparel, packaging, digital and campaign culture.",
    introduction: "Camouflage was created to conceal. BoyzClub uses it to be seen.",
    services: [
      "Creative Direction",
      "Brand Identity",
      "Apparel",
      "Packaging",
      "Website Design",
      "Campaign Direction",
    ],
    cover: { src: boyzclubCover, alt: "Camouflaged sports car with the BoyzClub wordmark" },
    // Homepage Selected Works shows the BoyzClub cover art instead.
    featuredCover: { src: boyzclubFeaturedCover, alt: "BoyzClub — a figure in a blue balaclava over a grainy crowd" },
    // Fifth of the homepage Selected Works, and in the Brand Direction listing.
    featured: true,
    order: 5,
  },
  {
    slug: "lxix",
    title: "LXIX",
    category: "brand-direction",
    summary:
      "A luxury champagne identity where aristocracy collides with the attitude of rebellion.",
    introduction:
      "LXIX is a luxury champagne brand where aristocracy collides with the attitude of rebellion — rooted in art, rebellion, and provocative storytelling.",
    services: [
      "Creative Direction",
      "Brand Identity",
      "Packaging",
      "Icon & Symbol Design",
      "Campaign Direction",
    ],
    cover: { src: lxixCover, alt: "A champagne bottle held to a model's lips, LXIX wordmark below" },
    // Homepage Selected Works shows the LXIX sunglasses campaign shot instead.
    featuredCover: { src: lxixFeaturedCover, alt: "LXIX — a model in sunglasses" },
    featuredOrder: 3,
    // Third of the homepage Selected Works (see featuredCover/featuredOrder),
    // and the second Brand Direction project in that category's listing.
    featured: true,
    order: 6,
  },
  {
    slug: "logofolio",
    title: "Logofolio",
    category: "brand-direction",
    summary: "Five brand identities, each logo set in motion.",
    introduction:
      "Five logos — BoyzClub, mono, RC, LXIX and WARRIOR — each shown still, then cut into a short film of the brand around it.",
    services: ["Brand Identity", "Logo Design", "Motion"],
    // Provisional: no cover was supplied for the listing, so the BoyzClub
    // logo still (the first brand on the reference board) stands in until
    // one is. Swap this import when a dedicated cover arrives.
    cover: { src: logofolioCover, alt: "BoyzClub wordmark, white on black" },
    // Third Brand Direction project in that category's listing; not on the homepage.
    featured: false,
    order: 7,
  },
  {
    slug: "damaged-goods",
    title: "Damaged Goods",
    category: "illustration",
    summary: "Pop-up apparel design project.",
    introduction:
      "Damaged Goods is an illustration-led pop-up concept centered around mental wellbeing, self-love and human connection. Its visual language combines bold color, expressive artwork and imperfect textures to create memorable physical and digital experiences.",
    cover: { src: damagedGoodsCover, alt: "Damaged Goods branded skateboard deck" },
    // Same source photo as `cover`, cropped tighter to a portrait grid tile
    // — the category page needs a much taller crop than the wide hero shot.
    categoryThumbnail: {
      src: damagedGoodsCover,
      alt: "Damaged Goods branded skateboard deck, cropped portrait",
      desktopObjectPosition: "50% 15%",
      mobileObjectPosition: "50% 15%",
    },
    // Not part of the curated homepage Selected Works — reachable via the
    // Illustration category listing and its own project page.
    featured: false,
    order: 8,
  },
  {
    slug: "tag-designs",
    title: "Tag Designs",
    category: "illustration",
    categoryTitle: "Tag Design Illustrations",
    summary: "Apparel tag design illustration.",
    cover: { src: tagDesignsCover, alt: "The Symbiote tag illustration" },
    categoryThumbnail: {
      src: tagDesignsThumbnail,
      alt: "A pistol and game controller on a camo-print WARRIOR jacket, lit in red",
      desktopObjectPosition: "60% 50%",
      mobileObjectPosition: "60% 50%",
    },
    // Not part of the curated homepage Selected Works — reachable via the
    // Illustration category listing and its own project page.
    featured: false,
    order: 9,
  },
  {
    slug: "sticker-archive",
    title: "Sticker Archive",
    category: "illustration",
    categoryTitle: "Sticker Illustrations",
    summary: "Sticker illustrations done over the years.",
    introduction:
      "Selected graphic work presented as a rotating, sticker-covered street object.",
    cover: { src: stickerArchiveCover, alt: "Miami Vice tiger sticker" },
    categoryThumbnail: {
      src: stickerArchiveThumbnail,
      alt: "A cluster of die-cut sticker designs on black",
    },
    // Phase 1 interactive prototype — reachable at /projects/sticker-archive
    // and via the Illustration category listing.
    featured: false,
    order: 10,
  },
  {
    slug: "graphic-tees",
    title: "Graphic T's",
    category: "apparel-design",
    categoryTitle: "Graphic T's",
    summary: "Graphic T-shirt designs: illustration, photobashing and collage.",
    // Still of the animated APPAREL angel cover — on the Apparel listing it
    // expands full screen into the animated intro, then the project page.
    cover: { src: "/apparel/hero/cover.jpg", alt: "A red-lit angel statue rising in front of the word APPAREL" },
    featured: false,
    order: 11,
  },
  {
    slug: "cyclops-sculpture",
    title: "Cyclops Sculpture",
    category: "creative-exploration",
    summary: "An interactive 3D sculpture in the dark: the pointer is the light.",
    // a still of the showcase itself (captured from the page with ?still)
    cover: { src: cyclopsSculptureCover, alt: "A silver classical statue with a glowing red visor, lit from one side in the dark" },
    featured: false,
    // taken off the Creative Exploration listing for now, on request; its page is kept, to bring it back
    listedInCategory: false,
    order: 12,
  },
];
