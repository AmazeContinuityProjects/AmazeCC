import type { DesignSystemDef, PrimitiveVariantMap } from "./types";

const SHARED_BADGE_VARIANTS = {
  default: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  outline: "border border-input bg-background",
};

const SHARED_BUTTON_VARIANTS = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  link: "text-primary underline-offset-4 hover:underline",
};

export const CLASSIC_VARIANTS: PrimitiveVariantMap = {
  badge: {
    ...SHARED_BADGE_VARIANTS,
    destructive: "bg-red-500 text-red-50",
  },
  button: {
    ...SHARED_BUTTON_VARIANTS,
    destructive: "bg-red-500 text-red-50 hover:bg-red-500/90 focus-visible:ring-red-500/20",
  },
};

export const NEOBRUTALISM_VARIANTS: PrimitiveVariantMap = {
  badge: {
    ...SHARED_BADGE_VARIANTS,
    destructive: "bg-coral text-danger-foreground",
  },
  button: {
    ...SHARED_BUTTON_VARIANTS,
    destructive: "bg-coral text-danger-foreground hover:bg-danger-surface focus-visible:ring-coral",
  },
};

export const DESIGN_SYSTEMS: DesignSystemDef[] = [
  { id: "classic", label: "Classic (flat + glassmorphism)", variants: CLASSIC_VARIANTS },
  { id: "neobrutalism", label: "Neobrutalism (Friendly Brutalist)", variants: NEOBRUTALISM_VARIANTS },
];
