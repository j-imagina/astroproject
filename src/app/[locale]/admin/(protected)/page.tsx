import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { getCurrentUser, getMySpaces, getTourCompleted } from "@/lib/auth/dal";
import { buildMetadata } from "@/lib/seo/build-metadata";
import { IndicatorsRow, type Indicator } from "./indicators-row";
import { RecentActivity } from "./recent-activity";
import { PendingTasks } from "./pending-tasks";
import { QuickActions } from "./quick-actions";
import { WelcomeOnboarding } from "./welcome-onboarding";
import { DashboardTour } from "./dashboard-tour";
import { WELCOME_TOUR_KEY, DASHBOARD_TOUR_KEY } from "@/lib/tour-keys";
import type { Locale } from "@/i18n/routing";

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

function getGreetingPeriod(): "morning" | "afternoon" | "evening" {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 19) return "afternoon";
  return "evening";
}

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("AdminPage");
  const user = await getCurrentUser();
  const firstName = user?.person?.firstName;
  const greetingPeriod = getGreetingPeriod();

  const spaces = await getMySpaces();
  if (spaces.adminOf.length === 0) {
    // A pure platform operator has no condominium of their own to onboard
    // into — send them straight to the platform tools instead.
    if (user?.isSuperAdmin) {
      redirect({ href: "/admin/condominiums", locale });
      return null;
    }

    const welcomeTourCompleted = await getTourCompleted(WELCOME_TOUR_KEY);
    return <WelcomeOnboarding locale={locale} firstName={firstName} tourCompleted={welcomeTourCompleted} />;
  }

  const tourCompleted = await getTourCompleted(DASHBOARD_TOUR_KEY);

  const indicators: Indicator[] = [
    {
      icon: <Icon name="building-2" size={18} strokeWidth={1.75} />,
      label: t("indicators.units"),
      value: "—",
    },
    {
      icon: <Icon name="users" size={18} strokeWidth={1.75} />,
      label: t("indicators.residents"),
      value: "—",
    },
    {
      icon: <Icon name="trending-down" size={18} strokeWidth={1.75} />,
      label: t("indicators.delinquency"),
      value: "—",
      state: "attention",
      stateLabel: t("states.attention"),
    },
    {
      icon: <Icon name="message-square-warning" size={18} strokeWidth={1.75} />,
      label: t("indicators.pendingPqrs"),
      value: "—",
      state: "urgent",
      stateLabel: t("states.urgent"),
    },
    {
      icon: <Icon name="calendar-check" size={18} strokeWidth={1.75} />,
      label: t("indicators.reservations"),
      value: "—",
      state: "normal",
      stateLabel: t("states.normal"),
    },
    {
      icon: <Icon name="user-round" size={18} strokeWidth={1.75} />,
      label: t("indicators.incidents"),
      value: "—",
      state: "normal",
      stateLabel: t("states.normal"),
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-6 pb-8">
      <div className="px-6 pt-8 lg:px-10">
        <div className="relative overflow-hidden rounded-card bg-gradient-to-r from-brand-900 via-brand-700 to-brand-500 p-8 text-white shadow-elevated">
          <div aria-hidden className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 right-32 h-56 w-56 rounded-full bg-secondary-500/40 blur-3xl" />
          <div className="relative">
            <h1 className="font-heading text-3xl font-bold tracking-tight">
              {t(`greeting.${greetingPeriod}`, { name: firstName ? `, ${firstName}` : "" })}
            </h1>
            <p className="mt-1.5 text-sm font-normal text-white/80">{t("welcomeDescription")}</p>
          </div>
        </div>
      </div>

      <DashboardTour initiallyCompleted={tourCompleted} />

      <div className="flex flex-col gap-6 px-6 lg:px-10">
        <div data-tour="dashboard-indicators">
          <IndicatorsRow indicators={indicators} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2" data-tour="dashboard-activity">
            <RecentActivity />
          </div>
          <div data-tour="dashboard-tasks">
            <PendingTasks />
          </div>
        </div>

        <div data-tour="dashboard-quick-actions">
          <QuickActions />
        </div>
      </div>
    </div>
  );
}
