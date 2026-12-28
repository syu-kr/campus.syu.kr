import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getRoommateText } from "@/lib/i18n/roommates";
import RoommateMine from "./RoommateMine";
import { HabitValues } from "./RoommateShared";

const mineQuery = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({}),
  useQuery: mineQuery,
}));

it.each(["ko", "en"] as const)("aligns the empty listing with the hold and prevents creating while held (%s)", locale => {
  const text = getRoommateText(locale);
  mineQuery.mockReturnValue({ data: { post: null, holdUntil: "2099-03-01T00:00:00Z", holdReason: "작성 제한 사유" } });
  const ui = () => <LocaleProvider locale={locale}><RoommateMine /></LocaleProvider>;
  const { rerender } = render(ui());
  expect(screen.getByRole("complementary")).toHaveClass("rounded-card", "p-5", "bg-amber-50");
  expect(screen.getByText(text.noMine).parentElement).toHaveClass("rounded-card", "p-5", "bg-white");
  expect(screen.getByRole("button", { name: text.inquiry })).toBeEnabled();
  expect(screen.queryByRole("link", { name: text.create })).toBeNull();
  mineQuery.mockReturnValue({ data: { post: null, holdUntil: null, holdReason: null } });
  rerender(ui());
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(screen.getByRole("link", { name: text.create })).toHaveAttribute("href", locale === "en" ? "/en/campus/roommates/new" : "/campus/roommates/new");
});

it.each(["recruiting", "completed", "expired", "hidden", "deleted"] as const)("labels the %s listing without suggesting that closed listings are active", status => {
  mineQuery.mockReturnValue({ data: { post: {
    id: "mine", dorm: "eden", status, roomSize: 2, roommatesNeeded: 1,
    nickname: "student", stayStart: "2099-03-01", stayEnd: "2099-06-01", recruitUntil: "2099-03-01", habits: {},
  } } });
  render(<RoommateMine />);
  expect(screen.getByText(getRoommateText("ko").statuses[status])).toHaveClass(
    "inline-flex", "text-sm", status === "recruiting" ? "bg-primary-50" : "bg-neutral-100",
  );
});

it.each(["ko", "en"] as const)("distinguishes deletion from completion and preserves cancellation (%s)", async locale => {
  mineQuery.mockReturnValue({ data: { post: {
    id: "mine", dorm: "eden", status: "recruiting", roomSize: 2, roommatesNeeded: 1,
    nickname: "student", stayStart: "2099-03-01", stayEnd: "2099-06-01", recruitUntil: "2099-03-01", habits: {},
  } } });
  const text = getRoommateText(locale);
  render(<LocaleProvider locale={locale}><RoommateMine /></LocaleProvider>);
  const trigger = screen.getByRole("button", { name: text.delete });
  expect(trigger).toHaveClass("ui-button-ghost", "ui-delete-trigger");
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: text.deleteTitle });
  expect(within(dialog).getByText(text.deleteHelp)).toBeVisible();
  const confirm = within(dialog).getByRole("button", { name: text.deleteListing });
  expect(confirm).toHaveClass("ui-button-danger");
  expect(confirm).not.toHaveFocus();
  const cancel = within(dialog).getByRole("button", { name: text.cancel });
  expect(cancel.nextElementSibling).toBe(confirm);
  fireEvent.click(cancel);
  expect(trigger).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: text.complete }));
  const complete = await screen.findByRole("dialog", { name: text.completeTitle });
  expect(within(complete).getByRole("button", { name: text.complete })).toHaveClass("ui-button-primary");
});

it("keeps explicit none, groups missing fields, and shows a single line when all are empty", () => {
  const { rerender } = render(<HabitValues habits={{ sleepHabits: ["none"], smoking: "nonsmoker", temperature: [] }} />);
  expect(screen.getAllByRole("definition")).toHaveLength(2);
  expect(screen.getByText("없음")).toBeVisible();
  const missing = screen.getByText("미기재 6개");
  const labels = screen.getByText(/취침, 기상/);
  expect(labels).not.toBeVisible();
  fireEvent.click(missing);
  expect(labels).toBeVisible();
  expect(labels).toHaveTextContent("냉난방");
  expect(labels).not.toHaveTextContent("잠버릇");
  rerender(<HabitValues habits={{}} />);
  expect(screen.getByText("생활습관 미기재")).toBeVisible();
  expect(screen.queryByRole("definition")).toBeNull();
});

it("shows every provided field and all choices without a missing group", () => {
  render(<HabitValues habits={{
    bedtime: "22to24", wakeTime: "6to8", cleaning: "often", calls: "outside",
    sleepHabits: ["snoring", "talking"], smoking: "nonsmoker", temperature: ["discuss"], sharing: "permission",
  }} />);
  expect(screen.getAllByRole("definition")).toHaveLength(8);
  for (const definition of screen.getAllByRole("definition")) {
    expect(definition.parentElement).toHaveClass("grid");
    expect(definition.parentElement).not.toHaveClass("rounded-lg");
    expect(definition.previousElementSibling?.tagName).toBe("DT");
  }
  expect(screen.getByText("코골이, 잠꼬대")).toBeVisible();
  expect(screen.queryByText(/미기재/)).toBeNull();
});
