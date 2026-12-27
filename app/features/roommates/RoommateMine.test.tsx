import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getRoommateText } from "@/lib/i18n/roommates";
import RoommateMine from "./RoommateMine";
import { HabitValues } from "./RoommateShared";

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({}),
  useQuery: () => ({ data: { post: {
    id: "mine", dorm: "eden", status: "recruiting", roomSize: 2, roommatesNeeded: 1,
    nickname: "student", stayStart: "2099-03-01", stayEnd: "2099-06-01", recruitUntil: "2099-03-01", habits: {},
  } } }),
}));

it.each(["ko", "en"] as const)("distinguishes deletion from completion and preserves cancellation (%s)", async locale => {
  const text = getRoommateText(locale);
  render(<LocaleProvider locale={locale}><RoommateMine /></LocaleProvider>);
  const trigger = screen.getByRole("button", { name: text.delete });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: text.deleteTitle });
  expect(within(dialog).getByText(text.deleteHelp)).toBeVisible();
  const confirm = within(dialog).getByRole("button", { name: text.deleteListing });
  expect(confirm).toHaveClass("ui-button-danger");
  expect(confirm).not.toHaveFocus();
  fireEvent.click(within(dialog).getByRole("button", { name: text.cancel }));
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
  expect(screen.getByText("코골이, 잠꼬대")).toBeVisible();
  expect(screen.queryByText(/미기재/)).toBeNull();
});
