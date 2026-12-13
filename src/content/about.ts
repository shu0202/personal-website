// Text for the About page. Edit this file to change the page.
// A section with no lines does not show.

// download: true makes the browser save the file (for example your CV).
export type AboutLink = { label: string; href: string; download?: boolean };
export type AboutLine = string | AboutLink;
export type AboutSection = { heading: string; lines: AboutLine[] };

export const about = {
  // First block: your name and what you do.
  intro: ["Yan Chun Yeung", "Software Engineer"],

  // Second block: a short bio. One string = one line.
  bio: ["Graduated from University of Bath at 2024.", "Working as system and software engineer at Limbs and Things, Bristol.", "Outside of work I like to appreciate little moments in life using photography, hence this website."],

  // Sections with a heading, for example exhibitions or clients.
  sections: [
    // Example:
    // { heading: "Exhibition", lines: ["2026 “Title” Gallery, London"] },
    { 
      heading: "Experience",
      lines: [
        "Limbs and Things, System and Software Engineer, 2024 – present",
        "AIA, Compliance Intern, 2022",
      ]
    },
    {
      heading: "Contact",
      lines: [
        { label: "yeungyanchun02@gmail.com", href: "mailto:yeungyanchun02@gmail.com" },
        // The file is public/cv/Yan_Chun_Yeung_CV.pdf. Replace it to update your CV.
        { label: "Download CV (PDF)", href: "/cv/Yan_Chun_Yeung_CV.pdf", download: true },
      ],
    },
  ] satisfies AboutSection[],
};
