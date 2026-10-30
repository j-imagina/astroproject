import { isAdminSpace } from "@/lib/auth/access";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/data-panel";
import { BuildingIllustration } from "@/components/ui/building-illustration";
import {
  getActiveSpace,
  getCommonAreas,
  getCondominiumSettings,
  getCondominiumSummary,
  getCountries,
  getCurrentUser,
  getMySpaces,
  getParkingSpots,
  getPerson,
  getReservationsForCondominium,
  getSupportTicketsForCondominium,
  getTourCompleted,
  getTowers,
  getUnitAccountStatusForTower,
  getUnitOccupancyForTower,
  getUnitsForTower,
} from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { cn } from "@/lib/cn";
import { formatClockTime, formatTimeOfDay } from "@/lib/format-time";
import { WelcomeOnboarding } from "./welcome-onboarding";
import { DashboardTour } from "./dashboard-tour";
import { AreaChart, Donut, MiniBars, type ChartTone } from "./dashboard-charts";
import { WELCOME_TOUR_KEY, DASHBOARD_TOUR_KEY } from "@/lib/tour-keys";
import type { IconName } from "lucide-react/dynamic";
import type { Locale } from "@/i18n/routing";
import type { CommonAreaReservation } from "@/lib/auth/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "AdminPage" });

  return buildMetadata({
    locale,
    title: t("title"),
    description: t("title"),
    path: "/admin",
    noIndex: true,
  });
}

/** "HH:MM[:SS]" → minutes since midnight. */
function toMinutes(time?: string): number {
  if (!time) return 0;
  const [ hours, minutes ] = time.split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

function localDateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function CardTitle({ icon, title, tone = "brand" }: { icon: IconName; title: string; tone?: ChartTone }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          tone === "brand" ? "bg-brand-50 text-brand-700" : "bg-secondary-50 text-secondary-700"
        )}
      >
        <Icon name={icon} size={19} strokeWidth={1.75} />
      </span>
      <h2 className="font-sans text-[15px] font-semibold text-brand-900">{title}</h2>
    </div>
  );
}

function ViewAllLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-full border border-border/80 bg-surface-0 px-4 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:border-brand-200 hover:bg-brand-50"
    >
      {label}
    </Link>
  );
}

function KpiCard({
  icon,
  label,
  value,
  context,
  tone,
  fill,
  trend,
}: {
  icon: IconName;
  label: string;
  value: string | number;
  context: string;
  tone: ChartTone;
  fill: number;
  trend?: boolean;
}) {
  return (
    <div className="dash-card flex items-start gap-4 rounded-[22px] p-5 transition-shadow duration-200 hover:shadow-elevated">
      <span
        className={cn(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
          tone === "brand" ? "bg-brand-50 text-brand-700" : "bg-secondary-50 text-secondary-700"
        )}
      >
        <Icon name={icon} size={22} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-brand-900">{label}</p>
        <div className="mt-1 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="font-heading text-[28px] leading-none font-bold text-brand-900">{value}</p>
            <p className={cn("mt-2 flex items-center gap-1 truncate text-xs", trend ? "text-state-normal-text" : "text-text-secondary")}>
              {trend && <Icon name="arrow-up" size={12} strokeWidth={2.25} />}
              {context}
            </p>
          </div>
          <MiniBars tone={tone} fill={fill} />
        </div>
      </div>
    </div>
  );
}

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("AdminPage");
  const tTickets = await getTranslations("SupportTicketsPage");
  const format = await getFormatter();
  const user = await getCurrentUser();
  const firstName = user?.person?.firstName;

  const spaces = await getMySpaces();
  if (spaces.adminOf.length === 0) {
    // A pure platform operator has no condominium of their own to onboard
    // into — send them straight to the platform tools instead.
    if (user?.isSuperAdmin) {
      redirect({ href: "/admin/condominiums", locale });
      return null;
    }

    const [ welcomeTourCompleted, countries ] = await Promise.all([
      getTourCompleted(WELCOME_TOUR_KEY),
      getCountries(),
    ]);
    return (
      <WelcomeOnboarding
        locale={locale}
        firstName={firstName}
        tourCompleted={welcomeTourCompleted}
        countries={countries}
      />
    );
  }

  const activeSpace = await getActiveSpace();
  const condominiumId =
    isAdminSpace(activeSpace) ? activeSpace.condominiumId : spaces.adminOf[ 0 ].condominiumId;

  const [ tourCompleted, summary, towers, parkingSpots, commonAreas, reservations, tickets, settings ] = await Promise.all([
    getTourCompleted(DASHBOARD_TOUR_KEY),
    getCondominiumSummary(condominiumId),
    getTowers(condominiumId),
    getParkingSpots(condominiumId),
    getCommonAreas(condominiumId),
    getReservationsForCondominium(condominiumId),
    getSupportTicketsForCondominium(condominiumId),
    getCondominiumSettings(condominiumId),
  ]);

  // Modules turned off in Settings drop out of the dashboard too (missing row = all on).
  const parkingOn = settings?.parkingEnabled !== false;
  const petsOn = settings?.petsEnabled !== false;
  const commonAreasOn = settings?.commonAreasEnabled !== false;
  const supportTicketsOn = settings?.supportTicketsEnabled !== false;

  const perTower = await Promise.all(
    towers.map(async (tower) => {
      const [ units, occupancy, accounts ] = await Promise.all([
        getUnitsForTower(tower.id),
        getUnitOccupancyForTower(tower.id),
        getUnitAccountStatusForTower(tower.id),
      ]);
      return { tower, units, occupancy, accounts };
    })
  );

  const now = new Date();
  const todayKey = localDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // ── Units & occupancy ───────────────────────────────────────────────
  const allUnits = perTower.flatMap(({ tower, units }) => units.map((unit) => ({ unit, tower })));
  const occupancyByUnit = new Map(perTower.flatMap(({ occupancy }) => occupancy.map((row) => [ row.unitId, row ] as const)));
  const totalUnits = allUnits.length || summary?.unitCount || 0;
  const unitsThisMonth = allUnits.filter(({ unit }) => {
    const created = new Date(unit.createdAt);
    return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
  }).length;
  const occupiedUnits = allUnits.filter(({ unit }) => occupancyByUnit.get(unit.id)?.isVacant === false).length;
  const occupancyPct = percent(occupiedUnits, totalUnits);

  const assignedParking = parkingSpots.filter((spot) => spot.unitId).length;
  const parkingPct = percent(assignedParking, parkingSpots.length);
  const petCount = summary?.petCount ?? 0;

  // ── Billing (per tower so the charts have a shape) ─────────────────
  const billingByTower = perTower.map(({ accounts }) => {
    const invoiced = accounts.reduce((sum, row) => sum + (row.totalInvoiced || 0), 0);
    const paid = accounts.reduce((sum, row) => sum + (row.totalPaid || 0), 0);
    return { invoiced, paid, outstanding: Math.max(0, invoiced - paid) };
  });
  const totalInvoiced = billingByTower.reduce((sum, row) => sum + row.invoiced, 0);
  const totalPaid = billingByTower.reduce((sum, row) => sum + row.paid, 0);
  const totalOutstanding = billingByTower.reduce((sum, row) => sum + row.outstanding, 0);
  const overdueUnits = perTower.reduce(
    (sum, { accounts }) => sum + accounts.filter((row) => row.accountStatus === "overdue").length,
    0
  );
  const money = (value: number) => format.number(value, { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  // ── Latest units ────────────────────────────────────────────────────
  const latestUnits = [ ...allUnits ]
    .sort((a, b) => new Date(b.unit.createdAt).getTime() - new Date(a.unit.createdAt).getTime())
    .slice(0, 5);

  // ── Common areas: today's load ──────────────────────────────────────
  const activeReservations = reservations.filter((r) => r.status === "reserved" || r.status === "completed");
  const areaRows = commonAreas.slice(0, 4).map((area) => {
    const today = activeReservations.filter((r) => r.commonAreaId === area.id && r.reservationDate.slice(0, 10) === todayKey);
    const openMinutes = Math.max(60, toMinutes(area.closesAt ?? "22:00") - toMinutes(area.opensAt ?? "06:00"));
    const bookedMinutes = today.reduce((sum, r) => sum + Math.max(0, toMinutes(r.endTime) - toMinutes(r.startTime)), 0);
    const inUse = today.some((r) => toMinutes(r.startTime) <= nowMinutes && nowMinutes < toMinutes(r.endTime));
    return { area, todayCount: today.length, load: Math.min(1, bookedMinutes / openMinutes), inUse };
  });
  const areaIcons: IconName[] = [ "users", "waves", "dumbbell", "flame", "trees" ];
  const areaNames = new Map(commonAreas.map((area) => [ area.id, area.name ]));

  // ── Upcoming events = upcoming reservations ─────────────────────────
  const upcoming: CommonAreaReservation[] = reservations
    .filter((r) => r.status === "reserved")
    .filter((r) => {
      const day = r.reservationDate.slice(0, 10);
      return day > todayKey || (day === todayKey && toMinutes(r.endTime) > nowMinutes);
    })
    .sort((a, b) => `${a.reservationDate.slice(0, 10)} ${a.startTime}`.localeCompare(`${b.reservationDate.slice(0, 10)} ${b.startTime}`))
    .slice(0, 3);

  // ── Recent PQRS ─────────────────────────────────────────────────────
  const recentTickets = await Promise.all(
    [ ...tickets ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 3)
      .map(async (ticket) => ({ ticket, person: await getPerson(ticket.personId) }))
  );

  const formatClock = settings?.formatClock ?? 12;
  const formatTime = (time: string) => formatTimeOfDay(time, formatClock, locale);
  const formatStamp = (iso: string) => {
    const date = new Date(iso);
    return localDateKey(date) === todayKey
      ? formatClockTime(date, formatClock, locale)
      : format.dateTime(date, { day: "numeric", month: "short" });
  };

  return (
    <div className="grid flex-1 grid-cols-1 gap-5 pt-2 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-5">
        {/* Hero */}
        <div className="flex flex-wrap items-center gap-6 px-2 sm:px-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[15px] text-text-secondary">
              {firstName ? t.rich("dashboard.welcome", { name: firstName, b: (chunks) => <strong className="font-semibold text-brand-900">{chunks}</strong> }) : t("dashboard.welcomeNoName")}
              <span aria-hidden>👋</span>
            </p>
            <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight text-brand-900 sm:text-[34px]">{t("title")}</h1>
            <p className="mt-1 text-[15px] text-text-secondary">{t("dashboard.subtitle")}</p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <span className="dash-card flex items-center gap-2.5 rounded-element px-4 py-2.5 text-[13px] text-text-primary">
              <Icon name="calendar-days" size={17} strokeWidth={1.75} className="text-brand-700" />
              {t("dashboard.today", { date: format.dateTime(now, { day: "numeric", month: "short", year: "numeric" }) })}
            </span>
            <DashboardTour initiallyCompleted={tourCompleted} />
          </div>
          <BuildingIllustration className="hidden h-32 w-52 shrink-0 drop-shadow-[0_12px_20px_rgba(46,94,112,0.18)] lg:block" />
        </div>

        <div className="glass-panel flex flex-col gap-4 rounded-[28px] p-3 sm:p-4">
          {/* KPIs */}
          <div data-tour="dashboard-indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <KpiCard
              icon="house"
              label={t("dashboard.kpis.units")}
              value={totalUnits}
              context={t("dashboard.kpis.unitsContext", { count: unitsThisMonth })}
              tone="brand"
              fill={1}
              trend={unitsThisMonth > 0}
            />
            <KpiCard
              icon="users"
              label={t("dashboard.kpis.occupancy")}
              value={`${occupancyPct}%`}
              context={t("dashboard.kpis.occupancyContext", { occupied: occupiedUnits, total: totalUnits })}
              tone="secondary"
              fill={occupancyPct / 100}
            />
            {parkingOn && (
            <KpiCard
              icon="car"
              label={t("dashboard.kpis.parking")}
              value={parkingSpots.length}
              context={t("dashboard.kpis.parkingContext", { pct: parkingPct })}
              tone="brand"
              fill={parkingPct / 100}
            />
            )}
            {petsOn && (
            <KpiCard
              icon="paw-print"
              label={t("dashboard.kpis.pets")}
              value={petCount}
              context={t("dashboard.kpis.petsContext", { count: petCount })}
              tone="secondary"
              fill={0.9}
            />
            )}
          </div>

          {/* Occupancy + billing */}
          <div data-tour="dashboard-activity" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="dash-card rounded-[22px] p-5">
              <CardTitle icon="house-plus" title={t("dashboard.occupancy.title")} />
              <div className="mt-5 flex flex-wrap items-center justify-center gap-6 sm:justify-start">
                <Donut value={occupancyPct} label={t("dashboard.occupancy.label")} />
                <ul className="flex flex-col gap-4 text-[13px]">
                  <li className="flex items-center gap-2.5 text-text-primary">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3f86a0]" />
                    {t("dashboard.occupancy.occupied")}
                    <span className="ml-4 font-semibold text-brand-900">{occupiedUnits}</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-text-primary">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#cfe3ec]" />
                    {t("dashboard.occupancy.available")}
                    <span className="ml-4 font-semibold text-brand-900">{Math.max(0, totalUnits - occupiedUnits)}</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="dash-card flex flex-col rounded-[22px] p-5">
              <CardTitle icon="circle-dollar-sign" title={t("dashboard.income.title")} />
              <p className="mt-4 font-heading text-[26px] leading-none font-bold text-brand-900">{money(totalPaid)}</p>
              <p className="mt-2 text-xs text-text-secondary">
                <span className="mr-1 inline-flex items-center gap-0.5 font-semibold text-state-normal-text">
                  <Icon name="arrow-up" size={12} strokeWidth={2.25} />
                  {percent(totalPaid, totalInvoiced)}%
                </span>
                {t("dashboard.income.context", { amount: money(totalInvoiced) })}
              </p>
              <div className="mt-auto pt-3">
                <AreaChart values={billingByTower.map((row) => row.paid)} tone="brand" />
              </div>
            </div>

            <div className="dash-card flex flex-col rounded-[22px] p-5">
              <CardTitle icon="receipt-text" title={t("dashboard.portfolio.title")} tone="secondary" />
              <p className="mt-4 font-heading text-[26px] leading-none font-bold text-brand-900">{money(totalOutstanding)}</p>
              <p className="mt-2 text-xs text-text-secondary">
                <span
                  className={cn(
                    "mr-1 inline-flex items-center gap-0.5 font-semibold",
                    overdueUnits > 0 ? "text-state-attention-text" : "text-state-normal-text"
                  )}
                >
                  <Icon name={overdueUnits > 0 ? "circle-alert" : "check"} size={12} strokeWidth={2.25} />
                </span>
                {t("dashboard.portfolio.context", { count: overdueUnits })}
              </p>
              <div className="mt-auto pt-3">
                <AreaChart values={billingByTower.map((row) => row.outstanding)} tone="secondary" />
              </div>
            </div>
          </div>

          {/* Latest units + common areas */}
          <div className={cn("grid grid-cols-1 gap-4", commonAreasOn && "lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]")}>
            <div className="dash-card rounded-[22px] p-5">
              <div className="flex items-center justify-between gap-3">
                <CardTitle icon="building" title={t("dashboard.latestUnits.title")} />
                <ViewAllLink href="/admin/structure" label={t("dashboard.viewAll")} />
              </div>

              {latestUnits.length === 0 ? (
                <p className="mt-6 rounded-element bg-surface-1 px-4 py-8 text-center text-sm text-text-secondary">
                  {t("dashboard.latestUnits.empty")}
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-[13px]">
                    <thead>
                      <tr className="bg-surface-1 text-left text-xs text-text-secondary">
                        <th className="rounded-l-element px-4 py-3 font-medium">{t("dashboard.latestUnits.unit")}</th>
                        <th className="px-4 py-3 font-medium">{t("dashboard.latestUnits.floor")}</th>
                        <th className="px-4 py-3 font-medium">{t("dashboard.latestUnits.occupant")}</th>
                        <th className="px-4 py-3 font-medium">{t("dashboard.latestUnits.status")}</th>
                        <th className="rounded-r-element px-4 py-3 text-center font-medium">{t("dashboard.latestUnits.actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latestUnits.map(({ unit, tower }) => {
                        const occupancy = occupancyByUnit.get(unit.id);
                        const occupied = occupancy?.isVacant === false;
                        const occupant = [ occupancy?.firstName, occupancy?.lastName ].filter(Boolean).join(" ");
                        return (
                          <tr key={unit.id} className="border-b border-border/60 last:border-b-0">
                            <td className="px-4 py-3.5">
                              <span className="font-semibold text-brand-900">{unit.number}</span>
                              <span className="ml-2 text-xs text-text-secondary">{tower.name}</span>
                            </td>
                            <td className="px-4 py-3.5 text-text-secondary">{unit.floor}</td>
                            <td className="px-4 py-3.5 text-text-primary">{occupant || "—"}</td>
                            <td className="px-4 py-3.5">
                              <span
                                className={cn(
                                  "rounded-full px-3 py-1 text-xs font-medium",
                                  occupied ? "bg-state-normal-bg text-state-normal-text" : "bg-brand-50 text-brand-700"
                                )}
                              >
                                {occupied ? t("dashboard.latestUnits.occupied") : t("dashboard.latestUnits.available")}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Link
                                href={`/admin/structure/${tower.id}/${unit.id}`}
                                aria-label={t("dashboard.latestUnits.open")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-brand-900 transition-colors hover:bg-brand-50"
                              >
                                <Icon name="ellipsis-vertical" size={17} strokeWidth={2} />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {commonAreasOn && (
            <div className="dash-card rounded-[22px] p-5">
              <div className="flex items-center justify-between gap-3">
                <CardTitle icon="house" title={t("dashboard.commonAreas.title")} />
                <ViewAllLink href="/admin/common-areas" label={t("dashboard.viewAll")} />
              </div>

              {areaRows.length === 0 ? (
                <p className="mt-6 rounded-element bg-surface-1 px-4 py-8 text-center text-sm text-text-secondary">
                  {t("dashboard.commonAreas.empty")}
                </p>
              ) : (
                <ul className="mt-4 flex flex-col gap-4">
                  {areaRows.map(({ area, todayCount, load, inUse }, index) => (
                    <li key={area.id}>
                      <Link href={`/admin/common-areas/${area.id}`} className="group flex items-center gap-3.5">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition-transform group-hover:scale-105">
                          <Icon name={areaIcons[ index % areaIcons.length ]} size={20} strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[13px] font-semibold text-brand-900">{area.name}</p>
                            <span className="flex shrink-0 items-center gap-1 text-[11px] text-text-secondary">
                              <Icon name="users" size={12} strokeWidth={1.75} />
                              {t("dashboard.commonAreas.reservationsToday", { count: todayCount })}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-3">
                            <span
                              className={cn(
                                "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium",
                                inUse ? "bg-secondary-50 text-secondary-700" : "bg-brand-50 text-brand-700"
                              )}
                            >
                              {inUse ? t("dashboard.commonAreas.inUse") : t("dashboard.commonAreas.available")}
                            </span>
                            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e3eef3]">
                              <span
                                className="block h-full rounded-full bg-gradient-to-r from-[#6aaac2] to-[#2f7d9c]"
                                style={{ width: `${Math.max(6, Math.round(load * 100))}%` }}
                              />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            )}
          </div>
        </div>
      </div>

      {/* Right rail */}
      <aside className="glass-panel flex flex-col gap-4 self-start rounded-[28px] p-4">
        <Link
          href="/admin/structure"
          data-tour="dashboard-quick-actions"
          className="btn-gradient flex h-14 items-center justify-center gap-2.5 rounded-full text-[15px] font-semibold text-white transition-transform hover:-translate-y-0.5"
        >
          <Icon name="plus" size={20} strokeWidth={2} />
          {t("dashboard.addUnit")}
        </Link>

        {commonAreasOn && (
        <div data-tour="dashboard-tasks" className="dash-card rounded-[22px] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Icon name="calendar-days" size={17} strokeWidth={1.75} />
              </span>
              <h2 className="font-sans text-sm font-semibold text-brand-900">{t("dashboard.events.title")}</h2>
            </div>
            <Link href="/admin/reservations" className="text-xs font-medium text-brand-500 hover:text-brand-700">
              {t("dashboard.viewAllMasc")}
            </Link>
          </div>

          {upcoming.length === 0 ? (
            <p className="mt-4 rounded-element bg-surface-1 px-3 py-6 text-center text-xs text-text-secondary">
              {t("dashboard.events.empty")}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {upcoming.map((reservation) => {
                const date = new Date(`${reservation.reservationDate.slice(0, 10)}T00:00:00`);
                return (
                  <li key={reservation.id} className="flex items-center gap-3 border-b border-border/60 py-3 last:border-b-0">
                    <span className="flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-element bg-brand-50 text-brand-900">
                      <span className="font-heading text-base leading-none font-bold">{date.getDate()}</span>
                      <span className="mt-0.5 text-[10px] capitalize text-brand-700">
                        {format.dateTime(date, { month: "short" }).replace(".", "")}
                      </span>
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-brand-900">
                        {areaNames.get(reservation.commonAreaId) ?? "—"}
                      </p>
                      <p className="truncate text-xs text-text-secondary">
                        {formatTime(reservation.startTime)} – {formatTime(reservation.endTime)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        )}

        {supportTicketsOn && (
        <div className="dash-card rounded-[22px] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Icon name="message-circle-more" size={17} strokeWidth={1.75} />
              </span>
              <h2 className="font-sans text-sm font-semibold text-brand-900">{t("dashboard.messages.title")}</h2>
            </div>
            <Link href="/admin/support-tickets" className="text-xs font-medium text-brand-500 hover:text-brand-700">
              {t("dashboard.viewAllMasc")}
            </Link>
          </div>

          {recentTickets.length === 0 ? (
            <p className="mt-4 rounded-element bg-surface-1 px-3 py-6 text-center text-xs text-text-secondary">
              {t("dashboard.messages.empty")}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {recentTickets.map(({ ticket, person }) => {
                const name = person ? `${person.firstName} ${person.lastName}` : tTickets("unknownPerson");
                const open = ticket.status === "open" || ticket.status === "in_progress";
                return (
                  <li key={ticket.id} className="border-b border-border/60 last:border-b-0">
                    <Link href={`/admin/support-tickets/${ticket.id}`} className="flex gap-3 py-3">
                      <span className="relative">
                        <Avatar name={name} size={40} className="ring-2" />
                        <span
                          className={cn(
                            "absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-surface-0",
                            open ? "bg-secondary-500" : "bg-state-normal-text"
                          )}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-[13px] font-semibold text-brand-900">{name}</p>
                          <span className="shrink-0 text-[10px] text-text-secondary">{formatStamp(ticket.createdAt)}</span>
                        </div>
                        <p className="truncate text-[11px] text-text-secondary">
                          {tTickets(`type.${ticket.ticketType}`)} · {tTickets(`status.${ticket.status}`)}
                        </p>
                        <p className="truncate text-xs text-text-primary/80">{ticket.subject}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        )}
      </aside>
    </div>
  );
}
