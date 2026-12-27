"@vitest-environment jsdom";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationModal, setNotificationHandler } from "./NotificationModal";

const message = { title: "수강 신청", body: "신청 일정을 확인하세요." };

describe("NotificationModal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(<NotificationModal />);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the close action outside the notification link", () => {
    act(() => setNotificationHandler({ ...message, url: "/announcements" }));
    const link = screen.getByRole("link", { name: message.title });
    const close = screen.getByRole("button", { name: "닫기" });
    expect(link).toHaveAttribute("href", "/announcements");
    expect(link).toContainElement(screen.getByText(message.body));
    expect(link).not.toContainElement(close);
    fireEvent.click(close);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("supports Escape and automatic dismissal without a destination", () => {
    act(() => setNotificationHandler(message));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    act(() => setNotificationHandler(message));
    act(() => vi.advanceTimersByTime(4999));
    expect(screen.getByRole("status")).toHaveTextContent(message.body);
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
