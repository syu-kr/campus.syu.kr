import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, expect, it, vi } from "vitest";
import { RoommateAdmin } from "./RoommateAdmin";

afterEach(() => vi.unstubAllGlobals());

it("reviews report evidence and saves a versioned report change without mutating the original post", async () => {
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === "PATCH") return Response.json({ success: true });
    if (input.startsWith("/api/admin/roommate-reports")) return Response.json({
      items: [{ id: "report-fixture", postId: "post-fixture", reason: "spam", description: "스팸입니다", evidence: { postId: "post-fixture", nickname: "작성자", description: "신고 당시 소개", openChatUrl: "https://open.kakao.com/o/fixture", dorm: "eden", roomSize: 3, version: 1 }, status: "pending", version: 2, memo: "", createdAt: "2026-10-01T00:00:00Z", expiresAt: "2026-10-31T00:00:00Z" }],
      pendingCount: 1, nextCursor: null,
    });
    return Response.json({ items: [], holds: [], nextCursor: null, holdsNextCursor: null, recruitingCount: 0, mailRequests: { dateUtc: "2026-10-04", count: 2, partial: false } });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<RoommateAdmin user={{ uid: "admin-fixture", getIdToken: async () => "token-fixture" } as User} />);
  fireEvent.click(await screen.findByRole("button", { name: /작성자 · 광고/ }));
  expect(screen.getByRole("region", { name: "룸메이트 관리" })).not.toHaveClass("border");
  expect(screen.getByRole("heading", { name: "룸메이트 관리" }).closest(".admin-content-heading")).toBeInTheDocument();
  expect(screen.getByText("신고 당시 소개")).toBeVisible();
  const snapshot = screen.getByRole("heading", { name: /접수 당시 글 \(version/ }).parentElement!;
  expect(snapshot).toHaveClass("border-t");
  expect(snapshot).not.toHaveClass("border");
  const evidence = screen.getByRole("link", { name: "접수 당시 오픈채팅 링크" });
  expect(evidence).toHaveAttribute("href", "https://open.kakao.com/o/fixture");
  expect(evidence).toHaveClass("min-h-12", "items-center");
  expect(evidence).toHaveAttribute("target", "_blank");
  expect(evidence).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getByRole("button", { name: "현재 글 관리 열기" })).toHaveClass("ui-button-secondary");
  expect(screen.getByRole("button", { name: "신고 처리 저장" })).toHaveClass("ui-button-primary");
  fireEvent.change(screen.getByLabelText("신고 처리 상태"), { target: { value: "reviewing" } });
  fireEvent.change(screen.getByLabelText("처리 메모 (선택, 최대 300자)"), { target: { value: "검토 시작" } });
  fireEvent.click(screen.getByRole("button", { name: "신고 처리 저장" }));
  await screen.findByText("조치와 감사 기록을 저장했습니다.");
  await waitFor(() => {
    const mutations = fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH");
    expect(mutations).toHaveLength(1);
    expect(mutations[0][0]).toBe("/api/admin/roommate-reports");
    expect(JSON.parse(mutations[0][1]!.body as string)).toEqual({ id: "report-fixture", expectedVersion: 2, status: "reviewing", memo: "검토 시작" });
  });
});

const privateReport = { id: "private-report", postId: "private-post", reason: "spam", description: "비공개 신고 내용", evidence: { postId: "private-post", nickname: "비공개 작성자", description: "비공개 근거", openChatUrl: "https://open.kakao.com/o/fixture", dorm: "eden", roomSize: 3, version: 1 }, status: "pending", version: 1, memo: "", createdAt: "2026-10-01T00:00:00Z", expiresAt: "2026-10-31T00:00:00Z" };
const emptyPosts = { items: [], holds: [], nextCursor: null, holdsNextCursor: null, recruitingCount: 0, mailRequests: { dateUtc: "2026-10-04", count: 0, partial: false } };
const samplePost = { id: "test-post", status: "recruiting", nickname: "작성자", dorm: "eden", roomSize: 2, roommatesNeeded: 1, habits: {},
  openChatUrl: "https://open.kakao.com/o/current",
  createdAt: "2026-10-01T00:00:00Z", expiresAt: "2026-10-31T00:00:00Z", version: 1 };

it.each(["신고", "모집글"])("marks only the open %s row with a check and its pressed state", async (view) => {
  const names = ["첫번째", "두번째"];
  vi.stubGlobal("fetch", vi.fn(async (input: string) => Response.json(input.startsWith("/api/admin/roommate-reports")
    ? {
        items: names.map(nickname => ({ ...privateReport, id: nickname, evidence: { ...privateReport.evidence, nickname } })),
        pendingCount: 2, nextCursor: null,
      }
    : { ...emptyPosts, items: names.map(nickname => ({ ...samplePost, id: nickname, nickname })) })));
  render(<RoommateAdmin user={{ uid: "admin", getIdToken: async () => "fixture-token" } as User} />);
  fireEvent.click(screen.getByRole("button", { name: view }));
  const first = await screen.findByRole("button", { name: /첫번째/, pressed: false });
  const second = screen.getByRole("button", { name: /두번째/, pressed: false });
  fireEvent.click(first);
  expect(first).toHaveAttribute("aria-pressed", "true");
  expect(first.querySelector("svg")).toBeInTheDocument();
  fireEvent.click(second);
  expect(first).toHaveAttribute("aria-pressed", "false");
  expect(first.querySelector("svg")).toBeNull();
  expect(second).toHaveAttribute("aria-pressed", "true");
  expect(second.querySelector("svg")).toBeInTheDocument();
  expect(second).not.toHaveClass("border");
});

it("keeps every missing habit inspectable and separates explicit choices from omissions", async () => {
  const partial = { ...samplePost, id: "partial-post", nickname: "두번째", habits: { sleepHabits: ["none"], smoking: "nonsmoker", temperature: [] } };
  vi.stubGlobal("fetch", vi.fn(async (input: string) => Response.json(input.startsWith("/api/admin/roommate-reports")
    ? { items: [], pendingCount: 0, nextCursor: null }
    : { ...emptyPosts, items: [samplePost, partial] })));
  render(<RoommateAdmin user={{ uid: "admin", getIdToken: async () => "fixture-token" } as User} />);
  fireEvent.click(screen.getByRole("button", { name: "모집글" }));
  fireEvent.click(await screen.findByRole("button", { name: /작성자/ }));
  const detail = () => within(screen.getByRole("region", { name: "룸메이트 글 상세" }));
  const current = detail().getByRole("link", { name: "현재 글 오픈채팅 링크" });
  expect(current).toHaveAttribute("href", samplePost.openChatUrl);
  expect(current).toHaveClass("min-h-12", "items-center");
  expect(current).toHaveAttribute("target", "_blank");
  expect(current).toHaveAttribute("rel", "noopener noreferrer");
  expect(detail().queryByRole("definition")).toBeNull();
  const labels = detail().getByText("취침, 기상, 청소, 실내 통화, 잠버릇, 흡연, 냉난방, 물건 공유");
  expect(labels).not.toBeVisible();
  fireEvent.click(detail().getByText("미기재 8개"));
  expect(labels).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /두번째/ }));
  expect(detail().getAllByRole("definition").map(dd => dd.textContent)).toEqual(["없음", "비흡연"]);
  fireEvent.click(detail().getByText("미기재 6개"));
  expect(detail().getByText("취침, 기상, 청소, 실내 통화, 냉난방, 물건 공유")).toBeVisible();
});

it("keeps counts read-only, preserves partial totals and switches the selected management view", async () => {
  vi.stubGlobal("fetch", vi.fn(async (input: string) => Response.json(input.startsWith("/api/admin/roommate-reports")
    ? { items: [], pendingCount: 3, nextCursor: null }
    : { ...emptyPosts, mailRequests: { ...emptyPosts.mailRequests, count: 12, partial: true } })));
  render(<RoommateAdmin user={{ uid: "admin", getIdToken: async () => "fixture-token" } as User} />);
  await screen.findByText("12+");
  expect(screen.getByRole("button", { name: "룸메이트 새로고침" })).toHaveClass("ui-button-ghost");
  expect(screen.getAllByRole("definition").map(dd => dd.textContent)).toEqual(["3", "0", "12+"]);
  expect(screen.getByText(/UTC 기준/)).toBeVisible();
  const switcher = screen.getByRole("group", { name: "룸메이트 관리 항목" });
  expect(switcher).toHaveClass("admin-view-switcher");
  const group = within(switcher);
  for (const name of ["신고", "모집글", "작성 보류"]) {
    fireEvent.click(group.getByRole("button", { name }));
    const selected = group.getByRole("button", { pressed: true });
    expect(selected).toHaveTextContent(name);
    expect(selected.querySelector("svg")).toBeInTheDocument();
    expect(switcher.querySelectorAll("svg")).toHaveLength(1);
  }
});

it.each([
  ["recruiting", "글 삭제", "글 삭제", "danger"],
  ["recruiting", "글 숨김 · 작성 30일 보류", "글 숨김", "primary"],
  ["hidden", "숨김 글 복구", "글 복구", "primary"],
])("names the final action for a %s post when opening %s", async (status, trigger, confirm, variant) => {
  const post = { ...samplePost, status };
  const fetcher = vi.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === "PATCH") return Response.json({ success: true });
    return Response.json(input.startsWith("/api/admin/roommate-reports")
      ? { items: [], pendingCount: 0, nextCursor: null }
      : { ...emptyPosts, items: [post] });
  });
  vi.stubGlobal("fetch", fetcher);
  render(<RoommateAdmin user={{ uid: "admin", getIdToken: async () => "fixture-token" } as User} />);
  fireEvent.click(screen.getByRole("button", { name: "모집글" }));
  fireEvent.click(await screen.findByRole("button", { name: /작성자/ }));
  fireEvent.change(screen.getByLabelText(/조치 사유/), { target: { value: "확인 사유" } });
  const opener = screen.getByRole("button", { name: trigger });
  if (variant === "danger") expect(opener).toHaveClass("ui-button-ghost", "ui-delete-trigger");
  else expect(opener).toHaveClass("ui-button-secondary");
  fireEvent.click(opener);
  const dialog = within(await screen.findByRole("dialog"));
  const action = dialog.getByRole("button", { name: confirm });
  expect(action).toHaveClass(`ui-button-${variant}`);
  expect(action).not.toHaveFocus();
  if (variant === "danger") expect(dialog.getByText(/복구할 수 없습니다/)).toBeVisible();
  const cancel = dialog.getByRole("button", { name: "취소" });
  expect(cancel).toHaveClass("ui-button-secondary");
  fireEvent.click(cancel);
  expect(screen.getByLabelText(/조치 사유/)).toHaveValue("확인 사유");
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(false);
});

it.each(["refresh", "mutation"])("clears private roommate data when permission is revoked during %s", async mode => {
  let denied = false;
  const onAccessLost = vi.fn();
  const fetcher = vi.fn(async (input: string, init?: RequestInit) => {
    if (denied && (mode === "refresh" || init?.method === "PATCH")) return Response.json({ error: "forbidden" }, { status: mode === "refresh" ? 401 : 403 });
    return Response.json(input.startsWith("/api/admin/roommate-reports") ? { items: [privateReport], pendingCount: 1, nextCursor: null } : emptyPosts);
  });
  vi.stubGlobal("fetch", fetcher);
  render(<RoommateAdmin user={{ uid: "operator", getIdToken: async () => "fixture-token" } as User} onAccessLost={onAccessLost} />);
  fireEvent.click(await screen.findByRole("button", { name: /비공개 작성자/ }));expect(screen.getByText("비공개 근거")).toBeVisible();
  denied = true;
  fireEvent.click(screen.getByRole("button", { name: mode === "refresh" ? "룸메이트 새로고침" : "신고 처리 저장" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("다시 로그인해 주세요");
  expect(onAccessLost).toHaveBeenCalledOnce();expect(screen.queryByText("비공개 근거")).not.toBeInTheDocument();expect(screen.queryByText("비공개 신고 내용")).not.toBeInTheDocument();expect(screen.queryByRole("heading", { name: "룸메이트 관리" })).not.toBeInTheDocument();
});

it("ignores a forbidden response from an account that has already been replaced", async () => {
  let finish!: (response: Response) => void;
  const oldResponse = new Promise<Response>(resolve => { finish = resolve; });
  const fetcher = vi.fn().mockImplementationOnce(() => oldResponse).mockImplementation(async (input: string) => Response.json(input.startsWith("/api/admin/roommate-reports") ? { items: [], pendingCount: 0, nextCursor: null } : emptyPosts));
  vi.stubGlobal("fetch", fetcher);const denied = vi.fn();
  const old = { uid: "old", getIdToken: async () => "old-token" } as User, current = { uid: "current", getIdToken: async () => "current-token" } as User;
  const { rerender } = render(<RoommateAdmin user={old} onAccessLost={denied} />);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  rerender(<RoommateAdmin user={current} onAccessLost={denied} />);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(4));
  await act(async () => finish(Response.json({ error: "forbidden" }, { status: 403 })));
  expect(denied).not.toHaveBeenCalled();expect(screen.getByRole("heading", { name: "룸메이트 관리" })).toBeVisible();expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
