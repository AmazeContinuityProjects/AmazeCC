import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { Button as BaseButton } from "@/components/ui/button";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success" | "default" | "destructive" | "outline" | "link";
  size?: "sm" | "md" | "lg" | "default" | "icon";
  loading?: boolean;
  icon?: React.ReactNode;
  asChild?: boolean;
}

const VARIANT_MAP = {
  primary: "default",
  danger: "destructive",
  success: "default",
} as const;

export default function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  disabled,
  ...props
}: ButtonProps) {
  const mappedSize = size === "md" ? "default" : size;
  const mappedVariant = VARIANT_MAP[variant as keyof typeof VARIANT_MAP] ?? variant;

  return (
    <BaseButton
      className={cn(
        "gap-2 font-semibold",
        variant === "success" && "bg-emerald-600 text-white hover:bg-emerald-700",
        className,
      )}
      variant={mappedVariant as any}
      size={mappedSize as any}
      disabled={disabled || loading}
      {...(props as any)}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : icon}
      {children}
    </BaseButton>
  );
}
