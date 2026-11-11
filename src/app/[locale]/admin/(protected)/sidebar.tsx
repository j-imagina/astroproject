"use client";

import { isAdminSpace, isPlatformSpace } from "@/lib/auth/access";
import Image from "next/image";
import { motion } from "motion/react";
import { Fragment } from "react";
import { useTranslations } from "next-intl";
import type { IconName } from "lucide-react/dynamic";
import { Link, usePathname } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { BuildingIllustration } from "@/components/ui/building-illustration";
import { cn } from "@/lib/cn";
import type { ActiveSpace, CondominiumSettings, CONDOMINIUM_MODULE_KEYS, SpaceRole } from "@/lib/auth/types";
import { useMobileNav } from "./mobile-nav";

export type SidebarItem = {
  key: string;
  icon: IconName;
  href: string;
  /** Whether this module has a real page to link to yet. Hidden from the nav when false. */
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
  /** Condominium setting that switches this module on/off (Settings page). Hidden from the nav when off. */
  module?: (typeof CONDOMINIUM_MODULE_KEYS)[number];
  /** Sub-pages listed under this item. Each one is filtered by its own roles and `available`; they follow the parent's module switch. */
  children?: SidebarItem[];
};

export type SidebarGroup = {
  key: string;
  items: SidebarItem[];
};

/**
 * Grouped by how an administrator thinks about their job, not by how the
 * backend's tables are split (see requisites.md #3) — condominium structure
 * and occupancy, day-to-day administration, community-facing tools, and
 * physical control/security are each their own mental bucket.
 */
export const GROUPS: SidebarGroup[] = [
  {
    key: "condominium",
    items: [
      {
        key: "structure",
        href: "/admin/structure",
        icon: "building-2",
        available: true,
        roles: [ "admin" ],
        children: [
          { key: "contracts", href: "/admin/contracts", icon: "file-text", available: true, roles: [ "admin" ] },
        ],
      },
      { key: "persons", href: "/admin/persons", icon: "users", available: true, roles: [ "admin" ] },
      {
        key: "pets",
        href: "/admin/pets",
        icon: "paw-print",
        available: true,
        roles: [ "admin", "owner", "resident" ],
        module: "petsEnabled",
        children: [
          { key: "petTypes", href: "/admin/pets/types", icon: "tag", available: true, roles: [ "admin" ] },
        ],
      },
      { key: "parking", href: "/admin/parking", icon: "square-parking", available: true, roles: [ "admin" ], module: "parkingEnabled" },
      { key: "commonAreas", href: "/admin/common-areas", icon: "trees", available: true, roles: [ "admin" ], module: "commonAreasEnabled" },
      { key: "reservations", href: "/admin/reservations", icon: "calendar-days", available: true, roles: [ "admin", "owner", "resident" ], module: "commonAreasEnabled" },
      { key: "charges", href: "/admin/charges", icon: "receipt", available: true, roles: [ "owner", "resident" ] },
    ],
  },
  {
    key: "administration",
    items: [
      {
        key: "billing",
        href: "/admin/billing",
        icon: "receipt",
        available: true,
        roles: [ "admin" ],
        children: [
          { key: "unitLabels", href: "/admin/tags", icon: "tags", available: true, roles: [ "admin" ] },
          { key: "paymentReports", href: "/admin/billing/reports", icon: "receipt", available: true, roles: [ "admin" ] },
          { key: "collection", href: "/admin/billing/collection", icon: "wallet", available: true, roles: [ "admin" ] },
          { key: "paymentAccounts", href: "/admin/billing/payments", icon: "wallet", available: true, roles: [ "admin" ] },
        ],
      },
      { key: "roles", href: "/admin/roles", icon: "shield", available: true, roles: [ "admin" ] },
      { key: "delinquency", href: "/admin/delinquency", icon: "trending-down", available: false, roles: [ "admin" ] },
      { key: "operations", href: "/admin/maintenance-requests", icon: "wrench", available: false, roles: [ "admin", "owner", "resident" ] },
      { key: "maintenance", href: "/admin/maintenance", icon: "wrench", available: false, roles: [ "admin" ] },
    ],
  },
  {
    key: "community",
    items: [
      { key: "announcements", href: "/admin/announcements", icon: "megaphone", available: false, roles: [ "admin", "owner", "resident", "guard" ] },
      { key: "pqrs", href: "/admin/support-tickets", icon: "message-circle-more", available: true, roles: [ "admin", "owner", "resident" ], module: "supportTicketsEnabled" },
      { key: "notifications", href: "/admin/notifications", icon: "bell", available: false, roles: [ "admin", "owner", "resident", "guard" ] },
    ],
  },
  {
    key: "control",
    items: [
      { key: "access", href: "/admin/access", icon: "door-open", available: false, roles: [ "admin", "guard" ], module: "vehicleAccessEnabled" },
      { key: "vehicles", href: "/admin/vehicles", icon: "car", available: true, roles: [ "admin", "guard" ], module: "vehiclesEnabled" },
      { key: "visitors", href: "/admin/visitors", icon: "contact-round", available: false, roles: [ "admin", "guard" ], module: "visitorsEnabled" },
      { key: "security", href: "/admin/guards", icon: "shield-check", available: true, roles: [ "admin", "guard" ] },
      { key: "schedules", href: "/admin/schedules", icon: "calendar-clock", available: true, roles: [ "admin", "guard" ] },
      { key: "logs", href: "/admin/logs", icon: "scroll-text", available: false, roles: [ "admin", "guard" ] },
      { key: "settings", href: "/admin/settings", icon: "settings", available: true, roles: [ "admin" ] },
    ],
  },
];

/** Platform-operator tools — only ever shown to a super_admin, regardless of which (if any) condominium space they're currently in. */
export const PLATFORM_GROUP: SidebarGroup = {
  key: "platform",
  items: [
    { key: "condominiums", href: "/admin/condominiums", icon: "building", available: true, roles: [ "platform" ] },
    { key: "clients", href: "/admin/clients", icon: "user-round", available: true, roles: [ "platform" ] },
  ],
};

/** The groups (with only their visible items) the current user should see in the nav. */
export function getVisibleGroups(
  isSuperAdmin: boolean,
  activeSpaceRole?: SpaceRole,
  settings?: CondominiumSettings | null
): SidebarGroup[] {
  // A super_admin is either "in" a condominium (acting as admin/owner/
  // resident/guard there) or "in" the platform ("platform" is the only
  // non-condominium role) — never both at once, so the two navs are
  // mutually exclusive. Every other role's sidebar is unaffected.
  const isInPlatformSpace = activeSpaceRole === "platform";
  const groups = isSuperAdmin && isInPlatformSpace ? [ PLATFORM_GROUP ] : GROUPS;

  const isVisibleFor = (item: SidebarItem) =>
    item.available && (!activeSpaceRole || item.roles.includes(activeSpaceRole));

  return groups
    .map((group) => ({
      ...group,
      items: group.items
        .filter(
          (item) =>
            isVisibleFor(item) &&
            // A missing settings row means every module is on (backend default).
            (!item.module || settings?.[ item.module ] !== false)
        )
        .map((item) =>
          item.children ? { ...item, children: item.children.filter(isVisibleFor) } : item
        ),
    }))
    .filter((group) => group.items.length > 0);
}

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  href,
  icon,
  label,
  active,
  nested = false,
  onNavigate,
}: {
  href: string;
  icon: IconName;
  label: string;
  active: boolean;
  /** Sub-page under a parent item: smaller, indented. */
  nested?: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3.5 rounded-element px-4 py-2.5 text-[15px] transition-colors duration-200",
        nested && "ml-6 gap-2.5 py-2 text-sm",
        active
          ? "font-semibold text-brand-900"
          : "font-medium text-text-primary/85 hover:bg-white/70 hover:text-brand-900"
      )}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-0 rounded-element bg-brand-50 shadow-[inset_0_0_0_1px_rgba(185,217,225,0.6)]"
          transition={{ duration: 0.28, ease: [ 0.22, 1, 0.36, 1 ] }}
        >
          <span className="absolute top-1/2 left-0 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-500" />
        </motion.span>
      )}
      <span className={cn("relative flex shrink-0", active ? "text-brand-700" : "text-brand-900/80")}>
        <Icon name={icon} size={nested ? 18 : 22} strokeWidth={active ? 2 : 1.6} />
      </span>
      <span className="relative flex-1 truncate">{label}</span>
      {active && (
        <span className="relative text-brand-700">
          <Icon name="chevron-right" size={16} strokeWidth={2} />
        </span>
      )}
    </Link>
  );
}

export function Sidebar({
  isSuperAdmin = false,
  activeSpace,
  settings,
}: {
  isSuperAdmin?: boolean;
  activeSpace: ActiveSpace | null;
  settings: CondominiumSettings | null;
}) {
  const t = useTranslations("AdminPage");
  const pathname = usePathname();
  const { open: mobileOpen, setOpen: setMobileOpen } = useMobileNav();
  const groups = getVisibleGroups(isSuperAdmin, activeSpace?.role, settings);
  const closeMobile = () => setMobileOpen(false);

  return (
    <aside
      className={cn(
        "glass-panel fixed top-4 bottom-4 left-4 z-40 w-[250px] flex-col overflow-hidden rounded-[28px] lg:z-30",
        mobileOpen ? "flex" : "hidden lg:flex"
      )}
    >
      <div className="flex h-24 shrink-0 items-center px-7">
        <Link href="/admin" onClick={closeMobile} aria-label="HabitApp">
          <Image
            src="/images/logo.png"
            alt="HabitApp"
            width={200}
            height={100}
            priority
            style={{ height: "3.25rem", width: "auto" }}
            className="object-contain"
          />
        </Link>
      </div>

      <nav className="thin-scroll relative z-10 flex-1 overflow-y-auto px-3 pb-4">
        <p className="px-4 text-[11px] font-bold tracking-[0.08em] text-brand-900 uppercase">
          {t("sidebar.groups.main")}
        </p>
        <div className="mt-2 flex flex-col gap-1">
          <NavLink
            href="/admin"
            icon="house"
            label={t("sidebar.dashboard")}
            active={isActive(pathname, "/admin")}
            onNavigate={closeMobile}
          />
        </div>

        {groups.map((group) => (
          <div key={group.key} className="mt-6">
            <p className="px-4 text-[11px] font-bold tracking-[0.08em] text-brand-900 uppercase">
              {t(`sidebar.groups.${group.key}`)}
            </p>
            <div className="mt-2 flex flex-col gap-1">
              {group.items.map((item) => {
                // A sub-page owns the highlight, so the parent isn't lit up at the same time.
                const childActive = item.children?.some((child) => isActive(pathname, child.href)) ?? false;
                return (
                  <Fragment key={item.key}>
                    <NavLink
                      href={item.href}
                      icon={item.icon}
                      label={t(`sidebar.items.${item.key}`)}
                      active={!childActive && isActive(pathname, item.href)}
                      onNavigate={closeMobile}
                    />
                    {item.children?.map((child) => (
                      <NavLink
                        key={child.key}
                        href={child.href}
                        icon={child.icon}
                        label={t(`sidebar.items.${child.key}`)}
                        active={isActive(pathname, child.href)}
                        nested
                        onNavigate={closeMobile}
                      />
                    ))}
                  </Fragment>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {activeSpace && !isPlatformSpace(activeSpace) && (
        <div className="relative z-10 shrink-0 px-4 pt-2 pb-5">
          <Link
            href={isAdminSpace(activeSpace) ? "/admin/settings" : "/admin"}
            onClick={closeMobile}
            className="dash-card group flex items-center gap-3 rounded-element p-3 transition-shadow hover:shadow-elevated"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-50 ring-2 ring-white">
              <BuildingIllustration className="h-14 w-20 max-w-none" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] text-text-secondary">{t("sidebar.condominiumLabel")}</span>
              <span className="block truncate text-sm font-semibold text-brand-900">{activeSpace.label}</span>
              <span className="mt-0.5 flex items-center justify-between text-xs font-medium text-brand-500">
                {t("sidebar.viewInfo")}
                <Icon name="arrow-right" size={14} strokeWidth={2} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </Link>
        </div>
      )}

      {/* Decorative leaves, bottom-left — as in the reference design */}
      <svg
        aria-hidden
        viewBox="0 0 160 160"
        className="pointer-events-none absolute -bottom-6 -left-8 h-44 w-44 text-[#7fb0a8] opacity-40"
      >
        <g fill="currentColor">
          <path d="M40 150C30 110 40 70 80 40c-4 40-14 80-40 110Z" />
          <path d="M60 155c10-40 40-70 85-80-20 34-46 64-85 80Z" opacity="0.7" />
          <path d="M20 150C4 124 2 96 14 70c14 26 16 54 6 80Z" opacity="0.8" />
          <path d="M70 120c4-30 22-54 50-64-8 28-24 50-50 64Z" opacity="0.55" />
        </g>
      </svg>
    </aside>
  );
}
