import type { Metadata } from "next";

import { GestionCookies } from "@/components/consent/GestionCookies";
import { LegalPageView } from "@/components/pages/legal/LegalPageView";
import { CHEMIN_PAGE_COOKIES, pageCookies } from "@/content/page-cookies";
import { content } from "@/lib/content";

export const metadata: Metadata = {
  title: { absolute: pageCookies.seo.title },
  description: pageCookies.seo.description,
  alternates: { canonical: CHEMIN_PAGE_COOKIES },
  openGraph: {
    title: pageCookies.seo.title,
    description: pageCookies.seo.description,
    type: "website",
    url: CHEMIN_PAGE_COOKIES,
  },
};

export default async function PageCookies() {
  const site = await content.getSiteConfig();
  return <LegalPageView document={pageCookies} site={site} avant={<GestionCookies />} />;
}
