import type { DesignSystemId } from "@/lib/designSystem/types";

export type ShellExperienceId = "classic" | "anas" | "unicc";
export type ShellExperienceNavigationLayout = "sidebar-rounded" | "sidebar-modern" | "horizontal-tabs";
export type ShellExperienceCompanionLayout = "floating-bottom" | "inline-content";

export type ShellExperienceDescriptor =
  | {
      designSystemId: "classic";
      shellId: "classic";
      label: "Classic";
      navigationLayout: "sidebar-rounded";
      companionLayout: "floating-bottom";
      description: string;
    }
  | {
      designSystemId: "neobrutalism";
      shellId: "anas";
      label: "Anas Neobrutalism";
      navigationLayout: "sidebar-modern";
      companionLayout: "floating-bottom";
      description: string;
    }
  | {
      designSystemId: "minimalist";
      shellId: "unicc";
      label: "UniCC Minimalist / Nostalgic";
      navigationLayout: "horizontal-tabs";
      companionLayout: "inline-content";
      description: string;
    };

const SHELL_EXPERIENCES = {
  classic: {
    designSystemId: "classic",
    shellId: "classic",
    label: "Classic",
    navigationLayout: "sidebar-rounded",
    companionLayout: "floating-bottom",
    description: "Familiar rounded shell with a sidebar and floating bottom navigation.",
  },
  neobrutalism: {
    designSystemId: "neobrutalism",
    shellId: "anas",
    label: "Anas Neobrutalism",
    navigationLayout: "sidebar-modern",
    companionLayout: "floating-bottom",
    description: "Anas shell with a modern desktop sidebar and floating mobile navigation.",
  },
  minimalist: {
    designSystemId: "minimalist",
    shellId: "unicc",
    label: "UniCC Minimalist / Nostalgic",
    navigationLayout: "horizontal-tabs",
    companionLayout: "inline-content",
    description: "UniCC shell with horizontal primary tabs and inline dashboard statistics.",
  },
} satisfies { [Id in DesignSystemId]: Extract<ShellExperienceDescriptor, { designSystemId: Id }> };

const SHELL_EXPERIENCE_ORDER = ["classic", "neobrutalism", "minimalist"] as const satisfies readonly DesignSystemId[];

/** Resolve a shell identity from the existing persisted design-system selection. */
export function getShellExperience(id: DesignSystemId): ShellExperienceDescriptor {
  return SHELL_EXPERIENCES[id];
}

/** Return all shell experiences in persisted design-system order. */
export function listShellExperiences(): ShellExperienceDescriptor[] {
  return SHELL_EXPERIENCE_ORDER.map((id) => SHELL_EXPERIENCES[id]);
}
