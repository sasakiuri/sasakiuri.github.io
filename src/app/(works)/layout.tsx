import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { siteContract } from "@/config/site";

import "../globals.css";

const works = siteContract.routes.works;

export const metadata: Metadata = {
  alternates: {
    canonical: works.path,
  },
  description: works.description,
  metadataBase: new URL(siteContract.origin),
  robots: {
    follow: true,
    index: true,
  },
  title: works.title,
};

export const viewport: Viewport = {
  colorScheme: "light",
  initialScale: 1,
  themeColor: siteContract.pwa.manifest.themeColor,
  width: "device-width",
};

interface WorksLayoutProps {
  readonly children: ReactNode;
}

export default function WorksLayout({ children }: WorksLayoutProps) {
  return (
    <html lang={works.language}>
      <body>{children}</body>
    </html>
  );
}
