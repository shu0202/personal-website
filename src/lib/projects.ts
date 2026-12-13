export type Project = {
  slug: string;
  title: string;
  url: string;
  /** Path under /public. */
  icon: string;
  /** Small icons (for example a 48 px .ico) scale up with hard pixel edges. */
  pixelated?: boolean;
};

export const projects: Project[] = [
  {
    slug: "maya",
    title: "Maya",
    url: "https://limbsandthings.com/uk/products/maya-lst",
    icon: "/projects/maya.png",
  },
  {
    slug: "darkroom",
    title: "Dark Room",
    url: "https://github.com/shu0202/darkroom",
    icon: "/projects/darkroom.png",
  },
  {
    slug: "lightmeter",
    title: "Lightmeter",
    url: "https://github.com/shu0202/Lightmeter",
    icon: "/projects/lightmeter.png",
  },
  {
    slug: "bloom",
    title: "Bloom",
    url: "https://github.com/dfoshidero/bloom",
    icon: "/projects/bloom.png",
  },
  {
    slug: "adventure-of-chi-hang",
    title: "Adventure of Chi Hang",
    url: "https://github.com/shu0202/Adventure-of-Chi-Hang-final-",
    icon: "/projects/chi-hang.png",
  },
];
