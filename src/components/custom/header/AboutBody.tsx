"use client";
import { ExternalLink, Package } from "lucide-react";
import products from "@/data/products.json";
import { LIST_ROW } from "@/lib/uiTokens";
import ResourcesSection from "../ResourcesSection";
import { ListRowText, ListShell, SectionHeader } from "../shared/primitives";
import { AboutSection } from "./AboutSection";

/** The four destinations the About page drills into. */
export type AboutSubpage = "main" | "hallOfFame" | "changelog" | "team";

/**
 * The About us page's body. `AboutTab` owns the page chrome and the subpages.
 * A new product only needs an entry in `src/data/products.json`.
 */
export default function AboutBody({ setActiveSubpage }: { setActiveSubpage: (page: AboutSubpage) => void }) {
  return (
    <div className="space-y-6">
      <AboutSection />
      <div className="space-y-3">
        <SectionHeader icon={Package} title="Our products" count={products.length} />
        <ListShell>
          {products.map((product) => (
            <a key={product.name} href={product.link} target="_blank" rel="noopener noreferrer" className={LIST_ROW}>
              <ListRowText title={product.name} subtitle={product.desc} />
              <ExternalLink className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
            </a>
          ))}
        </ListShell>
      </div>
      {/* ResourcesSection brings its own headings (Important links, Community,
          Links, Project); a "Resources" header above them doubled up. */}
      <ResourcesSection setActiveSubpage={setActiveSubpage} />
    </div>
  );
}
