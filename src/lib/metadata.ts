import type { Metadata } from "next";

export const SITE_NAME = "Bitcoin je mrtvý";
export const SITE_URL = "https://www.bitcoinjemrtvy.cz";

// Statický sdílený OG/Twitter obrázek (route conventions /opengraph-image, /twitter-image).
// metadataBase (v layout.tsx) z relativní cesty vytvoří absolutní URL.
const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME };
const TWITTER_IMAGE = "/twitter-image";

/**
 * JSON-LD pro <script dangerouslySetInnerHTML>. Escapuje „<", jinak by text z cizích dat
 * (titulek, autor, médium z bitcoindeaths.com) obsahující „</script>" vložil HTML/skript (XSS).
 */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

interface SocialMetaInput {
  title: string;
  description: string;
  url: string;
  type?: "website" | "article";
}

/**
 * Sjednocený OG + Twitter blok pro všechny stránky. Garantuje og:image a
 * og:url === canonical (Ahrefs: „OG incomplete" a „OG URL not matching canonical").
 */
export function buildSocialMeta({
  title,
  description,
  url,
  type = "website",
}: SocialMetaInput): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type,
      locale: "cs_CZ",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [TWITTER_IMAGE],
    },
  };
}

// Autor je tatáž entita jako na adamkolek.com: sdílené @id, plný uzel žije tam. Tady jen kotva se jménem,
// webem a stejným sameAs ve stejném pořadí jako PERSON_PROFILES v adamkolek/src/lib/jsonld.ts (při změně upravit i tam).
export const AUTHOR_ID = "https://adamkolek.com/#person";
export const AUTHOR_NODE = {
  "@type": "Person",
  "@id": AUTHOR_ID,
  "name": "Adam Kolek",
  "url": "https://adamkolek.com/",
  "sameAs": [
    "https://partneri.shoptet.cz/profesionalove/kolek-adam/",
    "https://digispot.cz/freelanceri/adam-kolek",
    "https://navolnenoze.cz/prezentace/adam-kolek/",
    "https://www.linkedin.com/in/adamkolek/",
    "https://github.com/adamkolekcz",
  ],
} as const;
export const WEBSITE_ID = `${SITE_URL}/#website`;
