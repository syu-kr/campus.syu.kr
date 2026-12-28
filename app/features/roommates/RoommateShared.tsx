"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "@/app/components/LocaleProvider";
import { Badge } from "@/app/components/Badge";
import { buttonStyles } from "@/app/components/Button";
import { localizePath } from "@/lib/i18n";
import { getSitePresentationRoute } from "@/lib/site-presentation";
import { getRoommateText, type RoommateText } from "@/lib/i18n/roommates";
import type { RoommateHabits, RoommatePostSummary } from "@/types/roommates";
import { ROOMMATE_HABIT_OPTIONS } from "@/lib/roommates";

export const inputClass = "mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:bg-neutral-100";
export const primaryClass = buttonStyles("primary");
export const secondaryClass = buttonStyles("secondary");
export const standaloneLinkClass = "inline-flex min-h-12 items-center text-primary-700 underline";

export function RoommateRemember({ checked, onChange, disabled }: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const text = getRoommateText(useLocale());
  return <>
    <label className="mt-5 flex min-h-12 items-center gap-3">
      <input type="checkbox" disabled={disabled} checked={checked} onChange={event => onChange(event.target.checked)}
        className="h-4 w-4 accent-primary-600" aria-describedby="roommate-remember-help" />
      <span className="text-sm font-medium">{text.remember}</span>
    </label>
    <p id="roommate-remember-help" className="mb-5 text-sm text-neutral-500">{text.rememberHelp}</p>
  </>;
}

export function RoommateHeading({ children, navigationEnabled = true }: { children: ReactNode; navigationEnabled?: boolean }) {
  const locale = useLocale(); const text = getRoommateText(locale);
  const pathname = getSitePresentationRoute(usePathname());
  const title = pathname === "/campus/roommates/new" ? text.create : pathname === "/campus/roommates/me" ? text.mine : text.title;
  const links = [
    { href: "/campus/roommates", label: text.list },
    { href: "/campus/roommates/me", label: text.mine },
    { href: "/campus/roommates/new", label: text.create },
  ];
  return <header className="mb-6">
    <div className="flex items-center justify-between gap-2">
      <h1 className="min-w-0 break-keep text-2xl font-bold text-neutral-900 sm:text-3xl">{title}</h1>
      {children}
    </div>
    {pathname === "/campus/roommates" && <p className="mt-2 text-neutral-600">{text.description}</p>}
    <nav aria-label={text.title} className="mt-4 flex w-fit max-w-full flex-wrap gap-2">
      {links.map(({ href, label }) => {
        const isParent = pathname === "/campus/roommates/[postId]" && href === "/campus/roommates";
        const current = pathname === href ? "page" : isParent ? "location" : undefined;
        const className = buttonStyles(current ? "primary" : "ghost");
        return navigationEnabled ? <Link key={href} prefetch={false} href={localizePath(href, locale)} aria-current={current} className={className}>{label}</Link>
          : <span key={href} aria-disabled="true" className={className}>{label}</span>;
      })}
    </nav>
  </header>;
}

export function postTitle(post: Pick<RoommatePostSummary, "dorm" | "roomSize" | "roommatesNeeded">, text: RoommateText): string {
  return text.listingTitle(text.dorms[post.dorm], text.roomLabel(post.roomSize), post.roommatesNeeded);
}

export function RoommateStatusBadge({ status, text }: { status: RoommatePostSummary["status"]; text: RoommateText }) {
  return <Badge size="md" color={status === "recruiting" ? "blue" : "gray"} className="inline-flex items-center font-medium">
    {text.statuses[status]}
  </Badge>;
}

export function RoommatePostHeading({ post, text }: { post: RoommatePostSummary; text: RoommateText }) {
  return <>
    <RoommateStatusBadge status={post.status} text={text} />
    <h2 className="mt-2 break-keep text-xl font-bold">{postTitle(post, text)}</h2>
    <p className="mt-2 flex flex-wrap items-baseline gap-x-3 text-neutral-600">
      <span>{post.nickname}</span>
      <span><time className="whitespace-nowrap">{post.stayStart}</time> – <time className="whitespace-nowrap">{post.stayEnd}</time></span>
    </p>
    <p className="mt-2 text-sm text-neutral-500">{text.deadline}: <time className="whitespace-nowrap">{post.recruitUntil}</time></p>
  </>;
}

export function HabitValues({ habits, variant = "student" }: { habits: RoommateHabits; variant?: "student" | "admin" }) {
  const locale = useLocale();
  const admin = variant === "admin";
  const text = getRoommateText(admin ? "ko" : locale);
  const missing: string[] = [];
  const entries = [];
  for (const field of Object.keys(ROOMMATE_HABIT_OPTIONS) as (keyof RoommateHabits)[]) {
    const value = habits[field];
    if (!value?.length) {
      missing.push(text.habitLabels[field]);
      continue;
    }
    const options = Array.isArray(value) ? value : [value];
    entries.push(
      <div key={field} className={admin ? undefined : "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3 border-[var(--sys-outline-variant)] py-2 max-sm:not-first:border-t sm:nth-[n+3]:border-t"}>
        <dt className={admin ? "font-semibold" : "text-sm text-neutral-500"}>{text.habitLabels[field]}</dt>
        <dd className={admin ? "text-neutral-600" : "wrap-anywhere font-medium text-neutral-800"}>{options.map(option => text.options[option]).join(", ")}</dd>
      </div>,
    );
  }
  if (!entries.length && !admin) return <p className="text-sm text-neutral-600">{text.noHabits}</p>;
  return <>
    {entries.length > 0 && <dl className={admin ? "mt-2 grid gap-2 text-sm sm:grid-cols-2" : "grid gap-x-6 sm:grid-cols-2"}>{entries}</dl>}
    {missing.length > 0 && (
      <details className="mt-2 text-sm text-neutral-600">
        <summary className="min-h-12 cursor-pointer py-3 font-medium">
          {text.missingHabits.replace("{count}", String(missing.length))}
        </summary>
        <p>{missing.join(", ")}</p>
      </details>
    )}
  </>;
}

export function HabitSummary({ habits }: { habits: RoommateHabits }) {
  const text = getRoommateText(useLocale());
  const entries = Object.keys(ROOMMATE_HABIT_OPTIONS).flatMap((key) => {
    const field = key as keyof RoommateHabits; const value = habits[field];
    const values = value ? (Array.isArray(value) ? value : [value]) : [];
    return values.map((option) => ({ key: `${field}:${option}`, label: `${text.habitLabels[field]}: ${text.options[option as keyof typeof text.options]}` }));
  }).slice(0, 4);
  if (!entries.length) return null;
  return <ul aria-label={text.habits} className="mt-3 flex flex-wrap gap-2">{entries.map((entry) => <li key={entry.key} className="rounded-md bg-neutral-100 px-2 py-1 text-xs text-neutral-700">{entry.label}</li>)}</ul>;
}

export function HabitFields({ value, onChange, emptyLabel, error }: {
  value: RoommateHabits;
  onChange: (value: RoommateHabits) => void;
  emptyLabel?: string;
  error?: { field: string; alert: ReactNode };
}) {
  const text = getRoommateText(useLocale());
  return <div className="grid gap-4 sm:grid-cols-2">{Object.entries(ROOMMATE_HABIT_OPTIONS).map(([key, options]) => {
    const field = key as keyof RoommateHabits;
    const name = `habits.${field}`;
    const invalid = error?.field === name;
    const controlProps = { name, "aria-invalid": invalid, "aria-describedby": invalid ? "roommate-form-error" : undefined };
    if (field === "sleepHabits" || field === "temperature") {
      const selected = value[field] ?? [];
      return <fieldset key={field} className="rounded-lg border border-neutral-200 p-3"><legend className="px-1 text-sm font-medium">{text.habitLabels[field]}</legend><div className="flex flex-wrap gap-x-4 gap-y-2">{options.map((option) => <label key={option} className="inline-flex min-h-10 items-center gap-2 text-sm"><input {...controlProps} type="checkbox" checked={(selected as readonly string[]).includes(option)} onChange={(event) => {
        let next = (selected as readonly string[]).filter((item) => item !== option);
        if (event.target.checked) { next = field === "sleepHabits" && (option === "none" || option === "unknown") ? [option] : [...next.filter((item) => field !== "sleepHabits" || (item !== "none" && item !== "unknown")), option]; }
        onChange({ ...value, [field]: next });
      }} className="h-4 w-4 accent-primary-600" />{text.options[option]}</label>)}</div>
        {invalid && error.alert}
      </fieldset>;
    }
    return <div key={field} className="min-w-0">
      <label className="block text-sm font-medium">{text.habitLabels[field]}<select {...controlProps} value={value[field] ?? ""} className={inputClass} onChange={(event) => { const next = { ...value }; if (event.target.value) (next as Record<string, unknown>)[field] = event.target.value; else delete next[field]; onChange(next); }}><option value="">{emptyLabel ?? text.unspecified}</option>{options.map((option) => <option key={option} value={option}>{text.options[option]}</option>)}</select></label>
      {invalid && error.alert}
    </div>;
  })}</div>;
}
