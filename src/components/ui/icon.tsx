import { DynamicIcon, type IconName } from "lucide-react/dynamic";

export interface IconProps {
  /** Lucide icon name in kebab-case, e.g. "building-2", "chevron-right", "home". */
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Renders any Lucide icon by name, lazy-loaded per icon instead of importing
 * every icon component up front — pass the same kebab-case name shown on
 * https://lucide.dev/icons.
 */
export function Icon({ name, size = 18, strokeWidth = 1.75, className }: IconProps) {
  return <DynamicIcon name={name} size={size} strokeWidth={strokeWidth} className={className} />;
}
