import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export const CATEGORY_BOX = "overflow-hidden rounded-[16px] border-2 !border-border-ink bg-surface shadow-brutal-sm";

/** One category: a plain title above a box. No colour in the title (testers, 2026-12-26). Used by Tools, Settings, Profile and About. */
export default function CategoryBox({
  name,
  icon: Icon,
  as: Heading = "h2",
  children,
}: {
  name: string;
  icon: LucideIcon;
  /** Unused: titles have no colour. Kept so callers can still name their group's tone. */
  tone?: string;
  as?: "h2" | "h3";
  children: ReactNode;
}) {
  return (
    <section aria-label={name}>
      <div className="flex min-h-8 items-center gap-2 px-1 pb-1.5 text-text-muted">
        <Icon className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden />
        <Heading className="font-title text-base font-bold leading-none text-text-heading">{name}</Heading>
      </div>
      <div className={CATEGORY_BOX}>{children}</div>
    </section>
  );
}
