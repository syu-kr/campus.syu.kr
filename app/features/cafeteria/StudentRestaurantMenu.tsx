"use client";

import { Badge } from "@/app/components/Badge";
import { PublicContentTranslation } from "@/app/components/ContentTranslation";
import { Button } from "@/app/components/Button";
import { Card } from "@/app/components/Card";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import { Skeleton } from "@/app/components/Skeleton";
import { StateCard } from "@/app/components/StateCard";
import { CafeteriaInfoCards, MealItemCard, TodayMenuCardFrame } from "@/app/features/cafeteria/CafeteriaMenuCards";
import { useStudentRestaurantMenu, type StudentRestaurantInitialData } from "@/app/features/cafeteria/useStudentRestaurantMenu";
import { getCafeteriaWeekMenus } from "@/lib/cafeteria";
import { type StudentRestaurantMenu as StudentRestaurantData } from "@/lib/student-restaurant";

function StudentRestaurantMeals({ day }: { day: StudentRestaurantData["days"][number] }) {
  const text = useDictionary().pages.cafeteria;
  return (
    <PublicContentTranslation source={{ kind: "student-restaurant", id: day.date }} content={Object.fromEntries(
      (["breakfast", "lunch", "dinner"] as const).flatMap(meal => [
        ...(day[meal] ?? []).map((item, index) => [`${meal}.${index}`, item]),
        ...(day.ingredients?.[meal] ?? []).map((item, index) => [`ingredients.${meal}.${index}`, item]),
      ]),
    )}>{translation => <div className="space-y-4">
      {(["breakfast", "lunch", "dinner"] as const).map((meal, index) => (
        <div key={meal} className={index ? "border-t border-neutral-200 pt-4" : ""}>
          <Badge color={meal === "breakfast" ? "blue" : meal === "lunch" ? "green" : "red"} size="sm" className="mb-2">
            {text[meal]}
          </Badge>
          {day[meal] === null ? (
            <p className="text-sm text-neutral-600">{text.studentRestaurant.unknownMeal}</p>
          ) : day[meal].length === 0 ? (
            <p className="text-sm text-neutral-600">{text.closedMeal}</p>
          ) : (
            <ul className="grid grid-cols-2 gap-2 text-sm text-neutral-700 sm:grid-cols-3">
              {day[meal].map((item, itemIndex) => <li key={`${item}-${itemIndex}`}><MealItemCard item={{ name: item }} name={translation.text(`${meal}.${itemIndex}`, item)} lang={translation.lang} /></li>)}
            </ul>
          )}
          {day.ingredients && (
            <p className="mt-2 text-xs leading-5 text-neutral-500">
              <strong className="font-medium">{text.studentRestaurant.ingredientsTitle}</strong>{" "}
              {day.ingredients[meal] === null
                ? text.studentRestaurant.ingredientsUnavailable
                : day.ingredients[meal].length
                  ? day.ingredients[meal].map((item, index) => translation.text(`ingredients.${meal}.${index}`, item)).join(", ")
                  : text.studentRestaurant.ingredientsNotListed}
            </p>
          )}
        </div>
      ))}
    </div>}</PublicContentTranslation>
  );
}

export function StudentRestaurantMenu({ today, firebaseDataEnabled = false, initial }: {
  today: string;
  firebaseDataEnabled?: boolean;
  initial?: StudentRestaurantInitialData;
}) {
  const dictionary = useDictionary();
  const cafeteriaText = dictionary.pages.cafeteria;
  const text = cafeteriaText.studentRestaurant;
  const locale = useLocale();
  const { data, isPending, isError, refetch, isFetching, isConfigured } = useStudentRestaurantMenu(today, firebaseDataEnabled, initial);
  const weeklyMenus = getCafeteriaWeekMenus(data?.days, today);
  const dayOfWeek = new Date(`${today}T00:00:00Z`).getUTCDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const todayMenu = !isWeekend ? data?.days.find((day) => day.date === today) : undefined;
  const hasOtherWeek = Boolean(data?.days.length && weeklyMenus.length === 0);
  const latestDate = data?.days.at(-1)?.date;
  const isPreviousWeek = Boolean(latestDate && latestDate < today);
  const recovery = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {isError && <p role="alert" className="w-full text-red-800">{text.errorMessage}</p>}
      {isPreviousWeek && (
        <p className="w-full text-neutral-700">{text.lastMenuDate} <time dateTime={latestDate}>{latestDate}</time></p>
      )}
      <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
        {isFetching ? dictionary.home.overview.status.loading : isError ? dictionary.home.dashboard.retry : dictionary.home.overview.refresh}
      </Button>
      <a className="inline-flex min-h-11 flex-wrap items-center gap-x-1 font-medium text-primary-800 underline" href="tel:0233993416">
        {text.contact} <span>02-3399-3416</span>
      </a>
    </div>
  );
  const weekNotice = hasOtherWeek ? (
    <StateCard
      type="warning"
      title={isPreviousWeek ? text.staleTitle : text.upcomingTitle}
      message={isPreviousWeek ? text.staleMessage : text.upcomingMessage}
      action={recovery}
    />
  ) : data?.days.length === 0 ? <StateCard type="info" message={text.empty} action={recovery} /> : null;
  const dateFormatter = new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", {
    weekday: "long", timeZone: "UTC",
  });

  return (
    <section aria-label={text.title}>
      <p className="mb-6 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm leading-6 text-neutral-600">{text.extractionNote}</p>
      <section id="today-menu" className="scroll-mt-24 md:scroll-mt-40" aria-labelledby="manna-today-heading">
        {!todayMenu && <h2 id="manna-today-heading" className="mb-4 text-xl font-bold text-neutral-900">{cafeteriaText.todayMenu}</h2>}
        {isWeekend && <StateCard type="info" className="mb-8" message={cafeteriaText.weekendMessage} />}
        {!isWeekend && !isConfigured && <StateCard type="info" className="mb-8" message={text.notConfigured} />}
        {!isWeekend && isConfigured && isPending && (
          <div role="status" aria-busy="true" aria-label={text.loading}>
            <Skeleton count={1} height="200px" />
            <p className="sr-only">{text.loading}</p>
          </div>
        )}
        {!isWeekend && isError && !weekNotice && (
          <StateCard
            type="error"
            className="mb-8"
            title={text.errorTitle}
            message={text.errorMessage}
            action={<Button onClick={() => refetch()} disabled={isFetching}>{dictionary.home.dashboard.retry}</Button>}
          />
        )}
        {!isWeekend && !todayMenu && weekNotice && <div className="mb-8">{weekNotice}</div>}
        {!isWeekend && !todayMenu && weeklyMenus.length > 0 && (
          <StateCard type="info" className="mb-8" message={cafeteriaText.missingToday} />
        )}
        {todayMenu && (
          <TodayMenuCardFrame date={todayMenu.date} location={text.title} headingId="manna-today-heading">
            <StudentRestaurantMeals day={todayMenu} />
          </TodayMenuCardFrame>
        )}
      </section>

      <CafeteriaInfoCards restaurant="manna" />

      <section hidden={!isWeekend && !!weekNotice} className="mb-8" aria-labelledby="manna-weekly-heading">
        <h2 id="manna-weekly-heading" className="mb-4 text-lg font-bold text-neutral-900">{cafeteriaText.weeklyMenu}</h2>
        {isWeekend && isError && !weekNotice && <StateCard type="error" message={text.errorMessage}
          action={<Button onClick={() => refetch()} disabled={isFetching}>{dictionary.home.dashboard.retry}</Button>} />}
        {isConfigured && isPending && <Skeleton count={3} height="200px" />}
        {isWeekend && weekNotice}
        <div className="space-y-6">
          {weeklyMenus.map((day) => (
            <Card key={day.date} hover={false} className={day.date === today ? "border border-neutral-200 bg-neutral-50" : ""}>
              <div className="mb-4">
                <h3 className="mb-2 text-lg font-bold text-neutral-900">
                  {dateFormatter.format(new Date(`${day.date}T00:00:00Z`))}{" "}
                  (<time dateTime={day.date}>{day.date}</time>)
                  {day.date === today && <span className="ml-2 text-base font-semibold text-primary-700">({cafeteriaText.todayMarker})</span>}
                </h3>
                <p className="text-sm text-neutral-600">{text.title}</p>
              </div>
              {day.date === today ? (
                <button
                  type="button"
                  className="text-left text-sm text-neutral-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  onClick={() => document.getElementById("today-menu")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                >
                  {cafeteriaText.todayMenuRedirect}
                </button>
              ) : <StudentRestaurantMeals day={day} />}
            </Card>
          ))}
        </div>
      </section>

    </section>
  );
}
