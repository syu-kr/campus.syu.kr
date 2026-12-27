import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getRoommateText } from "@/lib/i18n/roommates";
import { DAY_MS, koreaDate } from "@/lib/roommates";
import type { RoommatePost } from "@/types/roommates";
import RoommateForm from "./RoommateForm";
import { RoommateApiError } from "./client";

function listing(): RoommatePost {
  const now = Date.now();
  return {
    id: "00000000000000000001", nickname: "학생님", dorm: "peniel", roomSize: 2,
    roommatesNeeded: 1, stayStart: koreaDate(now), stayEnd: koreaDate(now + 60 * DAY_MS),
    recruitUntil: koreaDate(now + 20 * DAY_MS), habits: {}, description: "함께 지낼 분",
    openChatUrl: "https://open.kakao.com/o/FormTest123", status: "recruiting", version: 1,
    createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 50 * DAY_MS).toISOString(),
  };
}

it.each(["ko", "en"] as const)("formats room and people labels without changing numeric choices (%s)", locale => {
  const text = getRoommateText(locale);
  const post = { ...listing(), dorm: "eden" as const, roomSize: 3 };
  render(<LocaleProvider locale={locale}><RoommateForm post={post} onSubmit={vi.fn()} /></LocaleProvider>);
  const room = screen.getByLabelText(text.roomSize);
  const people = screen.getByLabelText(text.people);
  expect(within(room).getByText(locale === "en" ? "3-person room" : "3인실")).toHaveValue("3");
  expect(within(people).getByText(locale === "en" ? "1 person" : "1명")).toHaveValue("1");
  expect(within(people).getByText(locale === "en" ? "2 people" : "2명")).toHaveValue("2");
  fireEvent.change(people, { target: { value: "2" } });
  expect(people).toHaveValue("2");
  fireEvent.change(room, { target: { value: "2" } });
  expect(people).toHaveValue("1");
  expect(screen.getByRole("link", { name: text.privacyPolicy })).toHaveClass("min-h-12", "items-center");
});

describe("roommate listing errors", () => {
  it.each(["ko", "en"] as const)("shows the nickname error below the focused input in %s", async (locale) => {
    const text = getRoommateText(locale);
    const submit = vi.fn();
    render(<LocaleProvider locale={locale}><RoommateForm post={listing()} onSubmit={submit} /></LocaleProvider>);
    const input = screen.getByLabelText(text.nickname);
    fireEvent.change(input, { target: { value: "A " } });
    fireEvent.click(screen.getByRole("checkbox", { name: text.disclosureAgree }));
    await act(async () => fireEvent.submit(input.closest("form")!));
    expect(submit).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleName(text.nickname);
    expect(input).toHaveAccessibleDescription(text.validation.nickname);
    expect(input.closest("label")?.nextElementSibling).toBe(screen.getByRole("alert"));
  });

  it("associates server validation with the relevant control and keeps unknown errors by submit", async () => {
    const text = getRoommateText("ko");
    const submit = vi.fn()
      .mockRejectedValueOnce(new RoommateApiError(400, "INVALID_INPUT", "openChatUrl"))
      .mockRejectedValueOnce(new RoommateApiError(400, "INVALID_INPUT", "habits.sleepHabits"))
      .mockRejectedValueOnce(new RoommateApiError(400, "INVALID_INPUT", "body"));
    render(<RoommateForm post={listing()} onSubmit={submit} />);
    const button = screen.getByRole("button", { name: text.save });
    const form = button.closest("form")!;
    fireEvent.click(screen.getByRole("checkbox", { name: text.disclosureAgree }));
    await act(async () => fireEvent.submit(form));
    const link = screen.getByLabelText(text.openChat);
    expect(link).toHaveFocus();
    expect(link).toHaveAccessibleDescription(`${text.contactHelp} ${text.validation.openChatUrl}`);
    await act(async () => fireEvent.submit(form));
    const habits = screen.getByRole("group", { name: text.habitLabels.sleepHabits });
    expect(within(habits).getAllByRole("checkbox")[0]).toHaveFocus();
    expect(within(habits).getByRole("alert")).toHaveTextContent(text.validation.habits);
    expect(link).toHaveAccessibleDescription(text.contactHelp);
    await act(async () => fireEvent.submit(form));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(text.invalid);
    expect(alert.nextElementSibling).toContainElement(button);
    expect(form.querySelector('[aria-invalid="true"]')).toBeNull();
  });
});

describe("roommate listing disclosure consent", () => {
  it("shows the disclosure notice and blocks new submissions until the writer explicitly agrees", async () => {
    const text = getRoommateText("ko"); const submit = vi.fn().mockResolvedValue(undefined);
    render(<RoommateForm onSubmit={submit} />);
    for (const copy of [text.disclosureRecipients, text.disclosurePurpose, text.disclosureItems, text.disclosurePeriod, text.disclosureRefusal, text.disclosureWithdrawal]) {
      expect(screen.getByText(copy)).toBeVisible();
    }
    const disclosure = screen.getByRole("group", { name: `${text.disclosureTitle} (${text.required})` });
    for (const label of Object.values(text.disclosureLabels)) expect(within(disclosure).getByText(label)).toBeVisible();
    expect(disclosure.querySelector("details")).toBeNull();
    expect(screen.getByRole("link", { name: text.privacyPolicy })).toHaveAttribute("href", "/privacy");
    const consent = screen.getByRole("checkbox", { name: text.disclosureAgree });
    expect(consent).not.toBeChecked();
    const form = screen.getByRole("button", { name: text.create }).closest("form")!;
    await act(async () => fireEvent.submit(form));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(text.validation.disclosureConsent);
    expect(consent).toHaveFocus(); expect(consent).toHaveAttribute("aria-invalid", "true");
    const post = listing();
    for (const name of ["nickname", "stayStart", "stayEnd", "recruitUntil", "openChatUrl"] as const) {
      fireEvent.change(form.querySelector(`[name="${name}"]`)!, { target: { value: post[name] } });
    }
    fireEvent.click(consent);
    await act(async () => fireEvent.submit(form));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ disclosureConsent: true, habits: {}, nickname: post.nickname }));
  });

  it("requires a fresh unchecked consent when editing and localizes the privacy policy link", async () => {
    const text = getRoommateText("en"); const submit = vi.fn().mockResolvedValue(undefined); const post = listing();
    render(<LocaleProvider locale="en"><RoommateForm post={post} onSubmit={submit} /></LocaleProvider>);
    expect(screen.getByRole("link", { name: text.privacyPolicy })).toHaveAttribute("href", "/en/privacy");
    const consent = screen.getByRole("checkbox", { name: text.disclosureAgree });
    expect(consent).not.toBeChecked();
    const form = screen.getByRole("button", { name: text.save }).closest("form")!;
    await act(async () => fireEvent.submit(form));
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(consent);
    await act(async () => fireEvent.submit(form));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ disclosureConsent: true, nickname: post.nickname, openChatUrl: post.openChatUrl }));
  });

  it("keeps room capacity and recruitment dates consistent while editing the grouped fields", () => {
    const text = getRoommateText("ko"); const post = { ...listing(), dorm: "eden" as const, roomSize: 4, roommatesNeeded: 3 };
    render(<RoommateForm post={post} onSubmit={vi.fn()} />);
    fireEvent.change(screen.getByRole("combobox", { name: text.dorm }), { target: { value: "peniel" } });
    expect(screen.getByRole("combobox", { name: text.roomSize })).toHaveValue("2");
    expect(screen.getByRole("combobox", { name: text.people })).toHaveValue("1");
    const earlierEnd = koreaDate(Date.now() + 5 * DAY_MS);
    fireEvent.change(screen.getByLabelText(text.stayEnd), { target: { value: earlierEnd } });
    expect(screen.getByLabelText(text.recruitUntil)).toHaveValue(earlierEnd);
    expect(screen.getByLabelText(text.recruitUntil)).toHaveAttribute("max", earlierEnd);
    expect(screen.getByLabelText(text.openChat)).toHaveAccessibleDescription(text.contactHelp);
  });
});
