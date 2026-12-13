// Change these values to your own details.
export const site = {
  name: "Yan Chun Yeung",
  tagline: "Photographs from places I have been.",
  instagram: "https://www.instagram.com/yanchunyeung/",
  // Cloudinary tag that marks a photo as part of this site.
  // The upload script (scripts/photos.mts) also reads this value.
  photoTag: "portfolio",
};

export const nav = [
  { label: "Gallery", href: "/gallery" },
  { label: "Projects", href: "/projects" },
  { label: "About", href: "/about" },
] as const;
