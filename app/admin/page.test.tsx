import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminSubmissionItem } from "@/types/submissions";
import AdminPage from "./page";
import { formatDateTime, SubmissionDetail } from "./AdminSubmissionDetail";

const authMock = vi.hoisted(() => ({
  auth: { currentUser: null as User | null },
  listener: null as ((user: User | null) => void) | null,
  unsubscribe: vi.fn(),
  roommateMounts: 0,
  loadError: false,
}));

vi.mock("@/lib/firebase", () => ({ get auth() {
  if (authMock.loadError) throw new Error("Firebase client config is incomplete");
  return authMock.auth;
} }));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: vi.fn(
    (_auth: unknown, listener: (user: User | null) => void) => {
      authMock.listener = listener;
      return authMock.unsubscribe;
    },
  ),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("./RoommateAdmin", () => ({ RoommateAdmin: () => {
  const [session] = useState(() => ++authMock.roommateMounts);
  return <span data-testid="roommate-session">{session}</span>;
} }));
// This suite isolates the existing session boundary; dashboard navigation has its own tests.
vi.mock("./AdminDashboard", () => ({ AdminDashboard: ({ children, roommates }: { children: ReactNode; roommates: ReactNode }) => <>{roommates}{children}</> }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function fixtureUser(uid: string, getIdToken = vi.fn(async () => uid)): User {
  return { uid, email: `${uid}@fixture.test`, emailVerified: true, getIdToken } as unknown as User;
}

function fixtureItem(account: string): AdminSubmissionItem {
  return {
    id: "same-submission-id",
    kind: "inquiry",
    status: "pending",
    title: `${account} private inquiry`,
    message: `${account} private message`,
    contact: `${account}-contact@fixture.test`,
    type: "bug",
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: null,
    userAgent: "fixture-agent",
  };
}

function pageResponse(item: AdminSubmissionItem) {
  return Response.json({
    submissions: [item],
    counts: { pending: 1, reviewing: 0, accepted: 0, rejected: 0, done: 0 },
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, nextCursor: null },
  });
}

function tokenFrom(init?: RequestInit) {
  return new Headers(init?.headers).get("Authorization")?.replace(/^Bearer /, "") || "";
}

function mockRequests(handler: (token: string, init: RequestInit | undefined, input: string) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).startsWith("/api/admin/submissions")) {
      throw new Error(`Unexpected fixture request: ${String(input)}`);
    }
    return handler(tokenFrom(init), init, String(input));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function emitAuth(...users: (User | null)[]) {
  await waitFor(() => expect(authMock.listener).not.toBeNull());
  act(() => {
    for (const user of users) {
      authMock.auth.currentUser = user;
      authMock.listener!(user);
    }
  });
}

function expectNoItem(item: AdminSubmissionItem) {
  expect(screen.queryAllByText(item.title)).toHaveLength(0);
  expect(screen.queryByText(item.contact)).not.toBeInTheDocument();
  const template = screen.queryByRole("textbox", { name: "답변 템플릿 내용" }) as HTMLTextAreaElement | null;
  expect(template?.value || "").not.toContain(item.title);
}

beforeEach(() => {
  authMock.auth.currentUser = null;
  authMock.listener = null;
  authMock.unsubscribe.mockClear();
  authMock.roommateMounts = 0;
  authMock.loadError = false;
});

it("keeps the checkbox label targets separate from opening a submission", async () => {
  const first = fixtureItem("first");
  const second = { ...fixtureItem("second"), id: "second-id" };
  const requests = mockRequests(() => Response.json({
    submissions: [first, second],
    counts: { pending: 2, reviewing: 0, accepted: 0, rejected: 0, done: 0 },
    pagination: { page: 1, limit: 20, total: 2, totalPages: 1, hasNext: false, nextCursor: null },
  }));
  render(<AdminPage />);
  await emitAuth(fixtureUser("operator"));
  await screen.findByText(first.contact);
  const all = screen.getByRole("checkbox", { name: "현재 페이지 항목 전체 선택" });
  const row = screen.getByRole("checkbox", { name: `${second.title} 선택` });
  const open = screen.getByRole("button", { name: /second private inquiry/ });
  expect(all.closest("label")).toHaveClass("size-12");
  expect(row.closest("label")).toHaveClass("size-12");
  expect(row.closest("label")).not.toContainElement(open);
  fireEvent.click(row.closest("label")!);
  expect(row).toBeChecked();
  expect(all).not.toBeChecked();
  expect(screen.getByText(first.contact)).toBeVisible();
  fireEvent.click(all.closest("label")!);
  expect(all).toBeChecked();
  expect(screen.getByRole("checkbox", { name: `${first.title} 선택` })).toBeChecked();
  fireEvent.click(open);
  expect(screen.getByText(second.contact)).toBeVisible();
  expect(all).toBeChecked();
  expect(requests.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(false);
});

it("keeps only the urgency badge outlined among read-only classification values", () => {
  const item: AdminSubmissionItem = { ...fixtureItem("example"), aiClassification: {
    category: "bug", urgency: "high", confidence: "medium", handlingHint: "오류 재현 확인",
    generatedAt: "2026-10-01T00:00:00Z", sourceHash: "fixture",
  } };
  const classify = vi.fn();
  render(<SubmissionDetail item={item} isSaving={false} isClassifying={false} onStatusChange={vi.fn()} onClassify={classify} />);
  const section = screen.getByRole("heading", { name: "AI 분류" }).closest("section")!;
  expect(section).toHaveClass("border-b");
  expect(section).not.toHaveClass("border");
  const panel = within(section);
  expect(panel.getByText("긴급도 높음")).toHaveClass("ring-1");
  for (const value of ["오류", "신뢰도 중간", "오류 재현 확인"]) {
    expect(panel.getByText(value)).not.toHaveClass("ring-1");
    expect(panel.getByText(value)).not.toHaveClass("bg-white");
  }
  fireEvent.click(panel.getByRole("button", { name: "분류 확인" }));
  expect(classify).toHaveBeenCalledWith(item);
});

it("keeps the template editor and choices together without an inner card", () => {
  render(<SubmissionDetail item={fixtureItem("example")} isSaving={false} isClassifying={false} onStatusChange={vi.fn()} onClassify={vi.fn()} />);
  const editor = screen.getByRole("textbox", { name: "답변 템플릿 내용" });
  const panel = editor.closest("section")!;
  expect(panel).toHaveClass("border-b");
  expect(panel).not.toHaveClass("border");
  const choice = within(panel).getByRole("button", { name: "추가 정보 요청" });
  const group = within(panel).getByRole("group", { name: "답변 템플릿" });
  expect(group).toHaveClass("admin-view-switcher");
  expect(choice).toHaveClass("text-sm", "min-h-12");
  expect(choice.querySelector("svg")).toBeNull();
  fireEvent.click(choice);
  expect(choice).toHaveAttribute("aria-pressed", "true");
  expect(choice.querySelector("svg")).toBeInTheDocument();
  expect(group.querySelectorAll("svg")).toHaveLength(1);
  expect(editor).toHaveDisplayValue(/추가 정보가 필요합니다/);
  expect(within(panel).getByRole("button", { name: "템플릿 복사" })).toBeEnabled();
});

describe("admin submission page counts", () => {
  function paginatedResponse(input: string, item: AdminSubmissionItem, pending = 41) {
    const params = new URL(input, "https://campus.test").searchParams;
    const page = Number(params.get("page"));
    return Response.json({
      submissions: [{ ...item, status: params.get("status") === "accepted" ? "accepted" : "pending" }],
      ...(params.get("includeCounts") === "false" ? {} : { counts: { pending, reviewing: 2, accepted: 0, rejected: 0, done: 0 } }),
      pagination: { page, limit: 20, total: 41, totalPages: 3, hasNext: page < 3, nextCursor: page < 3 ? `fixture-cursor-${page}` : null },
    });
  }

  it.each([1, 3])("shows one empty message and keeps navigation only when needed (%i pages)", async (pages) => {
    const item = fixtureItem("sample");
    mockRequests((_, __, input) => pages === 1 ? pageResponse(item) : paginatedResponse(input, item));
    render(<AdminPage />);
    await emitAuth(fixtureUser("operator"));
    await screen.findByText(item.contact);
    const search = screen.getByRole("searchbox", { name: "현재 페이지 접수 내역 검색" });
    fireEvent.change(search, { target: { value: "없는 항목" } });
    expect(screen.getByText("조건에 맞는 접수 내역이 없습니다.")).toBeVisible();
    expect(screen.queryByText(/접수 항목을 선택하세요/)).toBeNull();
    expect(screen.queryByRole("article")).toBeNull();
    if (pages === 1) {
      expect(screen.queryByRole("button", { name: "이전" })).toBeNull();
      expect(screen.queryByRole("button", { name: "다음" })).toBeNull();
    } else {
      fireEvent.click(screen.getByRole("button", { name: "다음" }));
      expect(await screen.findByText("2 / 3")).toBeVisible();
    }
    fireEvent.change(search, { target: { value: "" } });
    expect(await screen.findByText(item.contact)).toBeVisible();
  });

  it("retains counts while paging and refreshes them for manual reload, filter and session changes", async () => {
    let pending = 41;
    const fetchMock = mockRequests((token, _init, input) => paginatedResponse(input, fixtureItem(token), pending));
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a"));
    const group = await screen.findByRole("group", { name: "접수 상태" });
    expect(group).toHaveClass("admin-view-switcher");
    const filters = within(group);
    expect(filters.getAllByRole("button")).toHaveLength(6);
    expect(await filters.findByRole("button", { name: /^대기\s*41$/, pressed: true })).toBeVisible();
    expect(filters.getByRole("button", { name: /^전체 상태\s*43$/, pressed: false })).toBeVisible();
    expect(screen.getByRole("button", { name: "새로고침" })).toHaveClass("ui-button-secondary");
    expect(screen.getByRole("button", { name: "로그아웃" })).toHaveClass("ui-button-ghost");
    const heading = screen.getByRole("heading", { name: /접수 목록/ });
    expect(heading).toHaveClass("text-lg");
    expect(within(heading).getByText("1 / 41")).toHaveClass("text-sm", "tabular-nums");
    expect(screen.queryByRole("option", { name: "전체 상태" })).not.toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0][0])).not.toContain("includeCounts=false");

    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    await screen.findByText("2 / 3");
    expect(String(fetchMock.mock.calls.at(-1)![0])).toContain("includeCounts=false");
    expect(screen.getByRole("button", { name: /^대기\s*41$/ })).toBeVisible();

    pending = 43;
    fireEvent.click(screen.getByRole("button", { name: "새로고침" }));
    expect(await screen.findByRole("button", { name: /^대기\s*43$/ })).toBeVisible();
    expect(String(fetchMock.mock.calls.at(-1)![0])).not.toContain("includeCounts=false");

    fireEvent.click(filters.getByRole("button", { name: /^반영예정\s*0$/, pressed: false }));
    expect(filters.getByRole("button", { pressed: true })).toHaveTextContent("반영예정");
    expect(filters.getByRole("button", { pressed: true }).querySelector("svg")).toBeInTheDocument();
    expect(group.querySelectorAll("svg")).toHaveLength(1);
    await waitFor(() => expect(String(fetchMock.mock.calls.at(-1)![0])).toContain("status=accepted&page=1"));
    expect(String(fetchMock.mock.calls.at(-1)![0])).not.toContain("includeCounts=false");

    pending = 7;
    await emitAuth(null, fixtureUser("admin-b"));
    expect(await screen.findByRole("button", { name: /^대기\s*7$/ })).toBeVisible();
    expect(tokenFrom(fetchMock.mock.calls.at(-1)![1])).toBe("admin-b");
    expect(String(fetchMock.mock.calls.at(-1)![0])).not.toContain("includeCounts=false");
  });

  it.each(["single", "bulk"] as const)("refreshes counts on the next read after a %s status change", async operation => {
    const item = fixtureItem("A");
    let changed = false;
    const fetchMock = mockRequests((_token, init, input) => {
      if (init?.method === "PATCH") {
        changed = true;
        return Response.json({ success: true, updatedSubmissions: [{ id: item.id, kind: item.kind, status: "reviewing", updatedAt: "2026-10-04T00:00:00Z", closedAt: null }] });
      }
      return paginatedResponse(input, item, changed ? 40 : 41);
    });
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a"));
    await screen.findByText(item.contact);
    if (operation === "single") {
      fireEvent.click(screen.getByRole("button", { name: "검토중" }));
      await screen.findByText("처리 상태를 변경했습니다.");
      fireEvent.click(screen.getByRole("button", { name: "다음" }));
    } else {
      fireEvent.click(screen.getByRole("checkbox", { name: `${item.title} 선택` }));
      fireEvent.click(screen.getByRole("button", { name: "일괄 상태 변경" }));
      await screen.findByText("1개 항목의 상태를 변경했습니다.");
    }
    await waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => !init?.method)).toHaveLength(2));
    expect(String(fetchMock.mock.calls.at(-1)![0])).not.toContain("includeCounts=false");
    expect(screen.getByRole("button", { name: /^대기\s*40$/ })).toBeVisible();
  });
});

describe("admin submission completion date", () => {
  it.each(["done", "rejected"] as const)("shows missing completion evidence honestly for a legacy %s item", (status) => {
    render(<SubmissionDetail item={{ ...fixtureItem("legacy"), status }} isSaving={false} isClassifying={false} onStatusChange={vi.fn()} onClassify={vi.fn()} />);
    const row = screen.getByText("완료·기각일").closest("div")!;
    expect(within(row).getByText("기록 없음 · 처리 기록 확인 필요")).toBeVisible();
  });

  it("uses server completion/reopen dates while preserving other selections and the current filter", async () => {
    const item = fixtureItem("A");
    const other = { ...fixtureItem("B"), id: "another-submission" };
    const completedAt = "2026-10-04T03:04:00Z";
    const fetchMock = mockRequests((_token, init) => {
      if (init?.method === "PATCH") {
        const { status } = JSON.parse(init.body as string);
        return Response.json({ success: true, updatedSubmissions: [{ id: item.id, kind: item.kind, status, updatedAt: completedAt, closedAt: status === "done" ? completedAt : null }] });
      }
      return Response.json({ submissions: [item, other], counts: { pending: 2, reviewing: 0, accepted: 0, rejected: 0, done: 0 }, pagination: { page: 1, limit: 20, total: 2, totalPages: 1, hasNext: false, nextCursor: null } });
    });
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a"));
    await screen.findByText(item.contact);
    fireEvent.click(screen.getByRole("button", { name: /^전체 상태\s*2$/, pressed: false }));
    await waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => !init?.method)).toHaveLength(2));
    fireEvent.click(screen.getByRole("checkbox", { name: `${item.title} 선택` }));
    fireEvent.click(screen.getByRole("checkbox", { name: `${other.title} 선택` }));
    fireEvent.click(screen.getByRole("button", { name: "완료" }));
    await screen.findByText("처리 상태를 변경했습니다.");
    const choices = screen.getByRole("heading", { name: "처리 상태" }).parentElement!;
    const current = within(choices).getByRole("button", { name: "완료", pressed: true });
    expect(choices.querySelectorAll("svg")).toHaveLength(1);
    expect(current.querySelector("svg")).toBeInTheDocument();
    for (const button of within(choices).getAllByRole("button")) {
      expect(button).toHaveClass("min-h-12", "border-t");
      expect(button).not.toHaveClass("border");
    }
    expect(within(screen.getByText("완료·기각일").closest("div")!).getByText(formatDateTime(completedAt))).toBeVisible();
    expect(within(screen.getByText("수정일").closest("div")!).getByText(formatDateTime(completedAt))).toBeVisible();
    expect(screen.getByRole("checkbox", { name: `${other.title} 선택` })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: `${item.title} 선택` })).not.toBeChecked();
    expect(screen.getByRole("button", { name: /^전체 상태\s*2$/, pressed: true })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "검토중" }));
    await waitFor(() => expect(within(screen.getByText("완료·기각일").closest("div")!).getByText("미완료")).toBeVisible());
    expect(screen.getByRole("checkbox", { name: `${other.title} 선택` })).toBeChecked();
    expect(fetchMock.mock.calls.filter(([, init]) => !init?.method)).toHaveLength(2);
  });

  it("requests a list refresh when a successful mutation omits the server dates", async () => {
    const item = fixtureItem("A");
    mockRequests((_token, init) => init?.method === "PATCH" ? Response.json({ success: true }) : pageResponse(item));
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a"));
    await screen.findByText(item.contact);
    fireEvent.click(screen.getByRole("button", { name: "완료" }));
    expect(await screen.findByText("변경 결과를 확인하지 못했습니다. 목록을 다시 불러와 처리 상태를 확인해주세요.")).toBeVisible();
    expect(screen.getByRole("button", { name: "대기" })).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByText("완료·기각일").closest("div")!).getByText("미완료")).toBeVisible();
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("admin submission authentication boundary", () => {
  it("recovers from Firebase startup errors without exposing data or sending admin requests", async () => {
    authMock.loadError = true;
    const fetchMock = mockRequests(() => { throw new Error("Admin request before authentication"); });
    render(<AdminPage />);
    expect(await screen.findByRole("heading", { name: "관리자 세션 확인 실패" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("관리자 인증을 시작하지 못했습니다");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(authMock.listener).toBeNull();
    authMock.loadError = false;
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    await emitAuth(null);
    expect(screen.getByRole("button", { name: "로그인" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("clears loaded contact, detail and selection when the next account is denied", async () => {
    const oldItem = fixtureItem("A");
    mockRequests((token) => token === "admin-a"
      ? pageResponse(oldItem)
      : Response.json({ error: "B access denied" }, { status: 403 }));
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a"));
    expect(await screen.findByText(oldItem.contact)).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: `${oldItem.title} 선택` }));
    expect(screen.getByText("1개 항목 선택됨")).toBeVisible();

    await emitAuth(null);
    expect(screen.getByRole("button", { name: "로그인" })).toBeVisible();
    await emitAuth(fixtureUser("admin-b"));
    expect(await screen.findByRole("alert")).toHaveTextContent("다시 로그인해 주세요");

    expectNoItem(oldItem);
    expect(screen.queryByText("1개 항목 선택됨")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "현재 페이지 항목 전체 선택" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "로그인" })).toBeVisible();
  });

  it("ignores an old account's list response after the new account has loaded", async () => {
    const oldItem = fixtureItem("A");
    const currentItem = fixtureItem("B");
    const oldResponse = deferred<Response>();
    const fetchMock = mockRequests((token) => token === "admin-a" ? oldResponse.promise : pageResponse(currentItem));
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    await emitAuth(null, fixtureUser("admin-b"));
    expect(await screen.findByText(currentItem.contact)).toBeVisible();
    await act(async () => oldResponse.resolve(pageResponse(oldItem)));

    expect(screen.getByText(currentItem.contact)).toBeVisible();
    expectNoItem(oldItem);
  });

  it("does not dispatch a list request when the old account's token arrives after a switch", async () => {
    const oldToken = deferred<string>();
    const getOldToken = vi.fn(() => oldToken.promise);
    const currentItem = fixtureItem("B");
    const fetchMock = mockRequests(() => pageResponse(currentItem));
    render(<AdminPage />);
    await emitAuth(fixtureUser("admin-a", getOldToken));
    await waitFor(() => expect(getOldToken).toHaveBeenCalled());

    await emitAuth(null, fixtureUser("admin-b"));
    expect(await screen.findByText(currentItem.contact)).toBeVisible();
    await act(async () => oldToken.resolve("admin-a"));

    expect(fetchMock.mock.calls.filter(([, init]) => tokenFrom(init) === "admin-a")).toHaveLength(0);
    expect(screen.getByText(currentItem.contact)).toBeVisible();
  });

  it.each(["single", "bulk", "classify"] as const)(
    "isolates a delayed %s mutation from a new account with the same submission ID",
    async (operation) => {
      const oldItem = fixtureItem("A");
      const currentItem = fixtureItem("B");
      const mutationResponse = deferred<Response>();
      const method = operation === "classify" ? "POST" : "PATCH";
      const fetchMock = mockRequests((token, init) => {
        if (init?.method === method) return mutationResponse.promise;
        return pageResponse(token === "admin-a" ? oldItem : currentItem);
      });
      render(<AdminPage />);
      await emitAuth(fixtureUser("admin-a"));
      await screen.findByText(oldItem.contact);
      if (operation === "bulk") {
        fireEvent.click(screen.getByRole("checkbox", { name: `${oldItem.title} 선택` }));
        fireEvent.click(screen.getByRole("button", { name: "일괄 상태 변경" }));
      } else {
        fireEvent.click(screen.getByRole("button", { name: operation === "single" ? "검토중" : "분류" }));
      }
      await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === method)).toBe(true));

      await emitAuth(null, fixtureUser("admin-b"));
      expect(await screen.findByText(currentItem.contact)).toBeVisible();
      expect(screen.getByRole("button", { name: operation === "classify" ? "분류" : "대기" })).toBeEnabled();
      await act(async () => mutationResponse.resolve(Response.json(operation === "classify" ? {
        classification: {
          category: "bug", urgency: "high", confidence: "high",
          handlingHint: "A private handling hint", generatedAt: "2026-10-01T00:00:00Z", sourceHash: "fixture-hash",
        },
      } : { success: true })));

      expect(screen.getByText(currentItem.contact)).toBeVisible();
      expectNoItem(oldItem);
      expect(screen.getByRole("button", { name: "대기" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByText("A private handling hint")).not.toBeInTheDocument();
      expect(screen.queryByText("처리 상태를 변경했습니다.")).not.toBeInTheDocument();
      expect(screen.queryByText("1개 항목의 상태를 변경했습니다.")).not.toBeInTheDocument();
      expect(fetchMock.mock.calls.filter(([, init]) => !init?.method && tokenFrom(init) === "admin-a")).toHaveLength(1);
    },
  );

  it("does not reuse the previous session when the same UID signs in again before React renders", async () => {
    const oldItem = fixtureItem("A previous session");
    const currentItem = fixtureItem("A new session");
    const oldResponse = deferred<Response>();
    const sameUser = fixtureUser("admin-a");
    let loads = 0;
    const fetchMock = mockRequests(() => ++loads === 1 ? oldResponse.promise : pageResponse(currentItem));
    render(<AdminPage />);
    await emitAuth(sameUser);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const previousRoommateSession = screen.getByTestId("roommate-session").textContent;

    await emitAuth(null, sameUser);
    expect(await screen.findByText(currentItem.contact)).toBeVisible();
    expect(screen.getByTestId("roommate-session").textContent).not.toBe(previousRoommateSession);
    await act(async () => oldResponse.resolve(pageResponse(oldItem)));

    expect(screen.getByText(currentItem.contact)).toBeVisible();
    expectNoItem(oldItem);
  });
});
