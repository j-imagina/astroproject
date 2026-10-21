"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import type { IconName } from "lucide-react/dynamic";
import { Link, usePathname } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import type { SpaceRole } from "@/lib/auth/types";
import { useMobileNav } from "./mobile-nav";

type SidebarItem = {
  key: string;
  icon: IconName;
  href: string;
  /** Whether this module has a real page to link to yet. Disabled + "Soon" pill when false. */
  available: boolean;
  /**
   * Which active-space roles this belongs in the nav for at all — independent
   * of the page's own read/write permission gating (buttons/data are already
   * scoped correctly by RLS + permissions.modules there). A role can have
   * broad *read* access to a module's data for legitimate reasons (e.g. a
   * resident can read their own vehicle row) without that module being a nav
   * destination for them — this is that separate "does this belong in their
   * menu" call, not an authorization check.
   */
  roles: SpaceRole[];
};

type SidebarGroup = {
  key: string;
  /** Accent used for the active item's text/icon and the open group's icon — kept as literal class pairs so Tailwind's scanner can see them. */
  accent: { text: string; bg: string };
  items: SidebarItem[];
};

/**
 * Grouped by how an administrator thinks about their job, not by how the
 * backend's tables are split (see requisites.md #3) — condominium structure
 * and occupancy, day-to-day administration, community-facing tools, and
 * physical control/security are each their own mental bucket.
 */
const GROUPS: SidebarGroup[] = [
  {
    key: "condominium",
    accent: { text: "text-brand-700", bg: "bg-brand-700" },
    items: [
      { key: "structure", href: "/admin/structure", icon: "building-2", available: true, roles: [ "admin" ] },
      { key: "persons", href: "/admin/persons", icon: "users", available: true, roles: [ "admin" ] },
      { key: "pets", href: "/admin/pets", icon: "paw-print", available: true, roles: [ "admin", "owner", "resident" ] },
      { key: "parking", href: "/admin/parking", icon: "square-parking", available: true, roles: [ "admin" ] },
      { key: "commonAreas", href: "/admin/common-areas", icon: "trees", available: true, roles: [ "admin" ] },
      { key: "reservations", href: "/admin/reservations", icon: "calendar-clock", available: true, roles: [ "admin", "owner", "resident" ] },
    ],
  },
  {
    key: "administration",
    accent: { text: "text-secondary-700", bg: "bg-secondary-700" },
    items: [
      { key: "billing", href: "/admin/invoices", icon: "credit-card", available: false, roles: [ "admin", "owner" ] },
      { key: "payments", href: "/admin/payments", icon: "wallet", available: false, roles: [ "admin", "owner" ] },
      { key: "delinquency", href: "/admin/delinquency", icon: "trending-down", available: false, roles: [ "admin" ] },
      { key: "operations", href: "/admin/maintenance-requests", icon: "wrench", available: false, roles: [ "admin", "owner", "resident" ] },
      { key: "maintenance", href: "/admin/maintenance", icon: "wrench", available: false, roles: [ "admin" ] },
    ],
  },
  {
    key: "community",
    accent: { text: "text-brand-700", bg: "bg-brand-700" },
    items: [
      { key: "announcements", href: "/admin/announcements", icon: "megaphone", available: false, roles: [ "admin", "owner", "resident", "guard" ] },
      { key: "pqrs", href: "/admin/support-tickets", icon: "message-square-warning", available: true, roles: [ "admin", "owner", "resident" ] },
      { key: "notifications", href: "/admin/notifications", icon: "bell", available: false, roles: [ "admin", "owner", "resident", "guard" ] },
    ],
  },
  {
    key: "control",
    accent: { text: "text-secondary-700", bg: "bg-secondary-700" },
    items: [
      { key: "access", href: "/admin/access", icon: "door-open", available: false, roles: [ "admin", "guard" ] },
      { key: "vehicles", href: "/admin/vehicles", icon: "car", available: true, roles: [ "admin", "guard" ] },
      { key: "visitors", href: "/admin/visitors", icon: "contact-round", available: false, roles: [ "admin", "guard" ] },
      { key: "security", href: "/admin/guards", icon: "shield-check", available: true, roles: [ "admin", "guard" ] },
      { key: "logs", href: "/admin/logs", icon: "scroll-text", available: false, roles: [ "admin", "guard" ] },
    ],
  },
];

/** Platform-operator tools — only ever shown to a super_admin, regardless of which (if any) condominium space they're currently in. */
const PLATFORM_GROUP: SidebarGroup = {
  key: "platform",
  accent: { text: "text-brand-700", bg: "bg-brand-700" },
  items: [
    { key: "condominiums", href: "/admin/condominiums", icon: "building", available: true, roles: [ "platform" ] },
    { key: "clients", href: "/admin/clients", icon: "user-round", available: true, roles: [ "platform" ] },
  ],
};

function findActiveGroupKey(pathname: string, groups: SidebarGroup[]): string | undefined {
  return groups.find((group) => group.items.some((item) => item.href === pathname))?.key;
}

/** Maps a hovered row's key (static rows or a group item key) to its i18n message key. */
function tooltipLabelKey(key: string): string {
  if (key === "dashboard") return "sidebar.dashboard";
  if (key === "activity") return "sidebar.activity";
  return `sidebar.items.${key}`;
}

const EXPANDED_WIDTH = 320;
const COLLAPSED_WIDTH = 76;

/**
 * Hover tooltip shown next to an icon-only row when the sidebar is collapsed.
 * Portaled to document.body — the sidebar nav clips overflow-x (for the
 * width-collapse animation) and each group wraps its items in an
 * overflow-hidden box (for the height-collapse animation), so an
 * absolutely-positioned tooltip anchored inside either would be clipped.
 */
type TooltipPosition = { top: number; left: number };

function SidebarTooltip({ label, position }: { label: string; position: TooltipPosition | null }) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {position && (
        <motion.span
          initial={{ opacity: 0, x: -6, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -6, scale: 0.96 }}
          transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
          style={{ top: position.top, left: position.left }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-element bg-text-primary px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-[0_8px_20px_rgba(43,43,41,0.22)]"
        >
          {label}
          <span className="absolute top-1/2 right-full -translate-y-1/2 border-4 border-transparent border-r-text-primary" />
        </motion.span>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function Sidebar({
  isSuperAdmin = false,
  activeSpaceRole,
}: {
  isSuperAdmin?: boolean;
  activeSpaceRole?: SpaceRole;
}) {
  const t = useTranslations("AdminPage");
  const pathname = usePathname();
  // A super_admin is either "in" a condominium (acting as admin/owner/
  // resident/guard there) or "in" the platform ("platform" is the only
  // non-condominium role) — never both at once, so the two navs are
  // mutually exclusive. Every other role's sidebar is unaffected.
  const isInPlatformSpace = activeSpaceRole === "platform";
  const groups = [
    ...(isSuperAdmin && isInPlatformSpace ? [ PLATFORM_GROUP ] : []),
    ...(isSuperAdmin && isInPlatformSpace ? [] : GROUPS),
  ];
  const [ openGroup, setOpenGroup ] = useState<string | undefined>(() =>
    findActiveGroupKey(pathname, groups)
  );
  const [ collapsed, setCollapsed ] = useState(false);
  const { open: mobileOpen, setOpen: setMobileOpen } = useMobileNav();
  const [ tooltip, setTooltip ] = useState<{ key: string; position: TooltipPosition } | null>(null);

  const toggleGroup = (key: string) => {
    setOpenGroup((prev) => (prev === key ? undefined : key));
  };

  const showTooltip = (key: string) => (event: React.MouseEvent<HTMLElement>) => {
    if (!collapsed) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({ key, position: { top: rect.top + rect.height / 2, left: rect.right + 12 } });
  };
  const hideTooltip = () => setTooltip(null);

  return (
    <aside
      style={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH, transition: "width 0.28s cubic-bezier(0.22,1,0.36,1)" }}
      className={cn(
        "h-[calc(100vh-2rem)] shrink-0 grow-0 flex-col rounded-card shadow-card ring-1 ring-white/70 transition-colors duration-200",
        mobileOpen
          ? "fixed top-4 left-4 z-40 flex lg:relative lg:top-auto lg:left-auto"
          : "relative hidden lg:flex",
        collapsed ? "bg-brand-500" : "bg-surface-0/85 backdrop-blur-xl"
      )}
    >
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        aria-label={t(collapsed ? "sidebar.expand" : "sidebar.collapse")}
        className="absolute top-1/2 right-0 z-10 flex h-16 w-5 -translate-y-1/2 translate-x-full items-center justify-center rounded-r-pill border-y border-r border-border bg-surface-0 text-text-secondary shadow-[2px_0_6px_rgba(43,43,41,0.08)] transition-colors hover:bg-brand-50 hover:text-brand-700"
      >
        <motion.span
          animate={{ rotate: collapsed ? 180 : 0 }}
          transition={{ duration: 0.28, ease: [ 0.22, 1, 0.36, 1 ] }}
          className="flex items-center justify-center"
        >
          <Icon name="chevron-left" size={16} strokeWidth={2.25} className="text-text-secondary right-0.5 relative" />
        </motion.span>
      </button>

      <div className={`flex h-20 items-center overflow-hidden ${collapsed ? "justify-center" : "px-6"}`}>
        {collapsed ? (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-element bg-surface-0">
            <Image
              src="/favicon.ico"
              alt="HabitApp"
              width={40}
              height={40}
              unoptimized
              className="h-10 w-10 object-contain"
            />
          </div>
        ) : (
          <Image
            src="/images/logo.png"
            alt="HabitApp"
            width={200}
            height={100}
            style={{ height: "3.5rem", width: "auto" }}
            className="object-contain"
          />
        )}
      </div>

      <nav className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-3">
        {!collapsed && (
          <p className="px-3 text-[11px] font-semibold tracking-wide whitespace-nowrap text-text-secondary uppercase">
            {t("sidebar.groups.main")}
          </p>
        )}
        <div className={cn("flex flex-col gap-0.5", collapsed ? "mt-0" : "mt-1.5")}>
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            aria-current={pathname === "/admin" ? "page" : undefined}
            onMouseEnter={showTooltip("dashboard")}
            onMouseLeave={hideTooltip}
            className={cn(
              "relative flex items-center gap-3 rounded-element px-3 py-2.5 text-sm transition-colors duration-200",
              collapsed && "justify-center",
              pathname === "/admin"
                ? cn("font-bold text-brand-700", !collapsed && "bg-brand-50")
                : collapsed
                  ? "font-medium text-white/70 hover:bg-white/10 hover:text-white"
                  : "font-medium text-text-primary hover:bg-surface-1"
            )}
          >
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-200",
                pathname === "/admin" &&
                  (collapsed
                    ? "bg-surface-0 text-brand-500 shadow-[0_4px_10px_rgba(10,34,41,0.18)]"
                    : "bg-brand-700 text-white shadow-[0_4px_10px_rgba(80,147,172,0.45)]")
              )}
            >
              <motion.span
                animate={pathname === "/admin" ? { scale: [ 1, 1.25, 1 ] } : { scale: 1 }}
                transition={{ duration: 0.35, ease: [ 0.22, 1, 0.36, 1 ] }}
                className="flex items-center justify-center"
              >
                <Icon name="house" size={21} strokeWidth={pathname === "/admin" ? 2 : 1.75} />
              </motion.span>
            </span>
            {!collapsed && <span className="truncate whitespace-nowrap">{t("sidebar.dashboard")}</span>}
            {!collapsed && pathname === "/admin" && (
              <motion.span
                layoutId="sidebar-active-dot"
                className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                transition={{ duration: 0.25, ease: [ 0.22, 1, 0.36, 1 ] }}
              />
            )}
          </Link>
        </div>

        {groups.map((group) => {
          const availableItems = group.items.filter(
            (item) => item.available && (!activeSpaceRole || item.roles.includes(activeSpaceRole))
          );
          if (availableItems.length === 0) return null;

          const isOpen = openGroup === group.key && !collapsed;

          return (
            <div key={group.key} className="mt-4">
              {collapsed ? (
                <div className="my-1 h-px bg-white/15" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-2 rounded-element px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-1"
                >
                  <span
                    className={cn(
                      "text-[11px] font-semibold tracking-wide whitespace-nowrap uppercase transition-colors duration-150",
                      isOpen ? group.accent.text : "text-text-secondary"
                    )}
                  >
                    {t(`sidebar.groups.${group.key}`)}
                  </span>
                  <motion.span
                    animate={{ rotate: isOpen ? 90 : 0 }}
                    transition={{ duration: 0.2 }}
                    className="text-text-secondary"
                  >
                    <Icon name="chevron-right" size={14} strokeWidth={2.25} />
                  </motion.span>
                </button>
              )}

              <AnimatePresence initial={false}>
                {(isOpen || collapsed) && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [ 0.22, 1, 0.36, 1 ] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-0.5 flex flex-col gap-0.5">
                      {availableItems.map((item) => (
                        <Link
                          key={item.key}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          aria-current={pathname === item.href ? "page" : undefined}
                          onMouseEnter={showTooltip(item.key)}
                          onMouseLeave={hideTooltip}
                          className={cn(
                            "relative flex w-full items-center gap-3 rounded-element px-3 py-2.5 text-left text-sm transition-colors duration-200",
                            collapsed && "justify-center",
                            pathname === item.href
                              ? cn("font-bold text-brand-700", !collapsed && "bg-brand-50")
                              : collapsed
                                ? "font-normal text-white/70 hover:bg-white/10 hover:text-white"
                                : "font-normal text-text-primary hover:bg-surface-1"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-200",
                              pathname === item.href &&
                                (collapsed
                                  ? cn("bg-surface-0 shadow-[0_4px_10px_rgba(10,34,41,0.18)]", group.accent.text)
                                  : cn("text-white shadow-[0_4px_10px_rgba(80,147,172,0.45)]", group.accent.bg))
                            )}
                          >
                            <motion.span
                              animate={pathname === item.href ? { scale: [ 1, 1.25, 1 ] } : { scale: 1 }}
                              transition={{ duration: 0.35, ease: [ 0.22, 1, 0.36, 1 ] }}
                              className="flex items-center justify-center"
                            >
                              <Icon
                                name={item.icon}
                                size={21}
                                strokeWidth={pathname === item.href ? 2 : 1.75}
                              />
                            </motion.span>
                          </span>
                          {!collapsed && (
                            <span className="flex-1 truncate whitespace-nowrap">{t(`sidebar.items.${item.key}`)}</span>
                          )}
                          {!collapsed && pathname === item.href && (
                            <motion.span
                              layoutId="sidebar-active-dot"
                              className={cn("ml-auto h-1.5 w-1.5 shrink-0 rounded-full", group.accent.bg)}
                              transition={{ duration: 0.25, ease: [ 0.22, 1, 0.36, 1 ] }}
                            />
                          )}
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      <SidebarTooltip
        label={tooltip ? t(tooltipLabelKey(tooltip.key)) : ""}
        position={tooltip?.position ?? null}
      />
    </aside>
  );
}
