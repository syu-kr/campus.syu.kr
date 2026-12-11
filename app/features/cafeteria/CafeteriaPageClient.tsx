"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";

import { SourceAttribution } from "@/app/components/SourceAttribution";
import { Button } from "@/app/components/Button";
import { Container } from "@/app/components/Container";
import { useDictionary } from "@/app/components/LocaleProvider";
import { Skeleton } from "@/app/components/Skeleton";
import { StateCard } from "@/app/components/StateCard";
import { StudentRestaurantMenu } from "@/app/features/cafeteria/StudentRestaurantMenu";
import type { StudentRestaurantInitialData } from "@/app/features/cafeteria/useStudentRestaurantMenu";
import {
  CafeteriaClosedCard,
  CafeteriaInfoCards,
  CafeteriaNoticeCards,
  TodayMenuCard,
  WeeklyMenuCard,
} from "@/app/features/cafeteria/CafeteriaMenuCards";
import { fetchCafeteriaSnapshot } from "@/lib/api";
import { trackCampusAnalytics } from "@/lib/campus-analytics";
import {
  getCafeteriaWeekMenus,
  isCafeteriaClosedDay,
  isCafeteriaMenuDataStale,
  type CafeteriaSnapshot,
} from "@/lib/cafeteria";
import { getKoreaNow, getTodayInfo } from "@/lib/home";

interface CafeteriaPageClientProps {
  initialSnapshot: CafeteriaSnapshot;
  initialNowIso: string;
  firebaseDataEnabled?: boolean;
  initialStudentRestaurant?: StudentRestaurantInitialData;
}

export function CafeteriaPageClient({
  initialSnapshot,
  initialNowIso,
  firebaseDataEnabled = false,
  initialStudentRestaurant,
}: CafeteriaPageClientProps) {
  const dictionary = useDictionary();
  const text = dictionary.pages.cafeteria;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeRestaurant = searchParams.get("restaurant") === "manna" ? "manna" : "su-lounge";
  const setActiveRestaurant = (restaurant: "su-lounge" | "manna") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("restaurant", restaurant);
    window.history.replaceState(null, "", `${pathname}?${params}${window.location.hash}`);
    if (activeRestaurant !== restaurant) trackCampusAnalytics("cafeteria_restaurant_select", restaurant);
  };
  const [now, setNow] = useState(() => new Date(initialNowIso));

  const { data: snapshot, isLoading, isError, refetch } = useQuery({
    queryKey: ["cafeteria-weekly-snapshot"],
    queryFn: fetchCafeteriaSnapshot,
    initialData: initialSnapshot,
    enabled: activeRestaurant === "su-lounge",
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
  const menus = snapshot.menus;

  useEffect(() => {
    setNow(getKoreaNow());
    const timer = setInterval(() => setNow(getKoreaNow()), 60 * 1000);
    return () => clearInterval(timer);
  }, [snapshot]);

  const todayInfo = useMemo(() => getTodayInfo(now), [now]);
  const weeklyMenus = useMemo(
    () => getCafeteriaWeekMenus(menus, todayInfo.dateStringDash),
    [menus, todayInfo.dateStringDash],
  );
  const hasOtherWeekMenus = menus.length > 0 && weeklyMenus.length === 0;
  const hasStaleWeeklyMenuData = snapshot.stale || isError || hasOtherWeekMenus;
  const hasStaleMenuData = hasStaleWeeklyMenuData || isCafeteriaMenuDataStale(menus, todayInfo.dateStringDash);
  const todayMenu = !hasStaleMenuData && !todayInfo.isWeekend
    ? weeklyMenus.find((menu) => menu.date === todayInfo.dateStringDash)
    : undefined;

  return (
    <>
      <Container className="py-3 sm:py-4 bg-white border-b border-neutral-200 md:sticky md:top-[73px] md:z-30">
        <div className="m3-segmented" data-selected-index={activeRestaurant === "manna" ? 1 : 0} role="group" aria-label={text.restaurantPicker}>
          {([
            ["su-lounge", text.suLoungeTitle],
            ["manna", text.mannaTab],
          ] as const).map(([restaurant, label]) => (
            <button
              key={restaurant}
              type="button"
              aria-pressed={activeRestaurant === restaurant}
              aria-controls="cafeteria-panel"
              onClick={() => setActiveRestaurant(restaurant)}
              className="m3-segmented-option"
            >
              {label}
            </button>
          ))}
        </div>
      </Container>

      <Container className="py-6 sm:py-8">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 mb-2">{text.title}</h1>
          <p className="text-neutral-600">{text.description}</p>
        </div>

        <div id="cafeteria-panel" role="region" aria-label={activeRestaurant === "su-lounge" ? text.suLoungeTitle : text.mannaTab}>
          {activeRestaurant === "manna" ? (
            <StudentRestaurantMenu today={todayInfo.dateStringDash} firebaseDataEnabled={firebaseDataEnabled} initial={initialStudentRestaurant} />
          ) : (
            <>
              <section id="today-menu" className="scroll-mt-24 md:scroll-mt-40">
                {(!todayMenu || isCafeteriaClosedDay(todayMenu)) && (
                  <h2 className="mb-4 text-xl font-bold text-neutral-900">{text.todayMenu}</h2>
                )}
                {isLoading && <Skeleton count={1} height="200px" />}
                {isError && (
                  <StateCard
                    type="error"
                    className="mb-8"
                    title={dictionary.home.dashboard.loadFailedTitle}
                    message={dictionary.home.dashboard.loadFailedMessage}
                    action={<Button type="button" onClick={() => refetch()}>{dictionary.home.dashboard.retry}</Button>}
                  />
                )}
                {!isLoading && !todayMenu && todayInfo.isWeekend && (
                  <StateCard type="info" className="mb-8" message={text.weekendMessage} />
                )}
                {!isLoading && hasStaleMenuData && !todayInfo.isWeekend && (
                  <StateCard type="warning" className="mb-8" title={text.staleMenuTitle} message={text.staleMenuMessage} />
                )}
                {!isLoading && !isError && !todayMenu && !todayInfo.isWeekend && !hasStaleMenuData && (
                  <StateCard
                    type="warning"
                    className="mb-8"
                    title={todayInfo.dayOfWeek === 1 ? text.pendingTitle : undefined}
                    message={todayInfo.dayOfWeek === 1 ? text.pendingMessage : text.missingToday}
                  />
                )}
                {!isLoading && todayMenu && isCafeteriaClosedDay(todayMenu) && (
                  <CafeteriaClosedCard className="mb-8" title={text.closedTodayTitle} message={text.closedTodayMessage} />
                )}
                {!isLoading && todayMenu && !isCafeteriaClosedDay(todayMenu) && <TodayMenuCard menu={todayMenu} />}
              </section>

              <CafeteriaInfoCards today={todayInfo.dateStringDash} />

              <section className="mb-8" aria-labelledby="su-lounge-weekly-heading">
                <h2 id="su-lounge-weekly-heading" className="mb-4 text-lg font-bold text-neutral-900">{text.weeklyMenu}</h2>
                <div className="space-y-6">
                  {isLoading && <Skeleton count={3} height="200px" />}
                  {!isLoading && hasStaleWeeklyMenuData && (
                    <StateCard type="warning" title={text.staleMenuTitle} message={text.staleMenuMessage} />
                  )}
                  {!isLoading && !hasStaleWeeklyMenuData && weeklyMenus.length === 0 && (
                    <StateCard type="info" message={text.emptyWeekly} />
                  )}
                  {!isLoading && !hasStaleWeeklyMenuData && weeklyMenus.map((menu) => (
                    <WeeklyMenuCard key={menu.id} menu={menu} isToday={menu.date === todayInfo.dateStringDash && !todayInfo.isWeekend} />
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
        <CafeteriaNoticeCards />
        {activeRestaurant === "su-lounge" && (
          <SourceAttribution sources={[{
            name: text.answer.source,
            url: "https://www.syu.ac.kr/school-life/facility-information/cafeteria/",
          }]} />
        )}
      </Container>
    </>
  );
}
