"use client";

type LoaderArgs = { src: string; width: number; quality?: number };

// Adds Cloudinary transformations to a delivery URL:
// https://res.cloudinary.com/<cloud>/image/upload/v1/portfolio/a/b.jpg
// -> .../image/upload/f_auto,q_auto,c_limit,w_1080/v1/portfolio/a/b.jpg
export default function cloudinaryLoader({ src, width, quality }: LoaderArgs) {
  const marker = "/image/upload/";
  if (!src.includes("res.cloudinary.com") || !src.includes(marker)) return src;
  const q = quality ? `q_${quality}` : "q_auto";
  const transform = `f_auto,${q},c_limit,w_${width}`;
  return src.replace(marker, `${marker}${transform}/`);
}
