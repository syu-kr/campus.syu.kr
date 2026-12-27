import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimetableBuilderClient } from "./TimetableBuilderClient";
import { LocaleProvider } from "@/app/components/LocaleProvider";
import { getDictionary } from "@/lib/i18n";
import { TIMETABLE_DRAFT_STORAGE_KEY } from "@/lib/timetable-draft";
import { TimetableShareError } from "@/lib/timetable-share-query";

const responses = vi.hoisted(() => ({
  search: "",
  timetable: {} as Record<string, unknown>,
  share: {} as Record<string, unknown>,
  shareError: null as Error | null,
  shareFetching: false,
  refetchTimetable: vi.fn(),
  refetchShare: vi.fn(),
  loading: false,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/academic/timetable",
  useSearchParams: () => new URLSearchParams(responses.search),
}));
vi.mock("html-to-image", () => ({
  toPng: vi.fn(async () => "data:image/png;base64,AA=="),
}));
vi.mock("@tanstack/react-query", async importOriginal => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    data: queryKey[0] === "lecture-timetable" ? responses.timetable : responses.share,
    isLoading: queryKey[0] === "lecture-timetable" && responses.loading,
    isFetching: queryKey[0] === "lecture-timetable-share" && responses.shareFetching,
    isError: false,
    error: queryKey[0] === "lecture-timetable-share" ? responses.shareError : null,
    refetch: queryKey[0] === "lecture-timetable-share" ? responses.refetchShare : responses.refetchTimetable,
  }),
}));

let viewportWidth = 390;
const mediaListeners = new Set<() => void>();

function resizeViewport(width: number) {
  viewportWidth = width;
  act(() => mediaListeners.forEach((listener) => listener()));
}

const manyCourseNumbers = Array.from({ length: 320 }, (_, index) => index);

function setCourses(courseNumbers: readonly number[]) {
  responses.timetable = {
    success: true,
    data: {
      year: "2026", semester: "2",
      courses: courseNumbers.map(index => ({
        id: `course-${index}`,
        courseName: `테스트 강의 ${index}`,
        normalizedName: `테스트 강의 ${index}`,
        credits: 3,
        timeSlots: [],
      })),
    },
  };
}

describe("timetable recovery and mobile editing", () => {
  beforeEach(() => {
    viewportWidth = 390;
    mediaListeners.clear();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: viewportWidth >= Number(query.match(/\d+/)![0]),
      addEventListener: (_event: string, listener: () => void) => mediaListeners.add(listener),
      removeEventListener: (_event: string, listener: () => void) => mediaListeners.delete(listener),
    }));
    localStorage.clear();
    responses.search = "";
    responses.loading = false;
    responses.share = { success: false };
    responses.shareError = null;
    responses.shareFetching = false;
    responses.refetchShare.mockReset();
    responses.refetchTimetable.mockReset();
    responses.timetable = {
      success: true,
      data: {
        year: "2026", semester: "2", updatedAt: "2026-09-10",
        courses: [{ id: "same-id", courseName: "테스트 시간 미정 강의", normalizedName: "테스트 시간 미정 강의", credits: 3, timeSlots: [] }],
      },
    };
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([1024, 1279, 1440])("switches sidebar views without losing the course search at %ipx", (width) => {
    resizeViewport(width);
    render(<TimetableBuilderClient />);
    const text = getDictionary("ko").pages.timetable;
    const track = screen.getByRole("group", { name: text.desktopPanelLabel });
    expect(screen.getByRole("complementary")).toContainElement(screen.getByRole("searchbox"));
    const add = within(track).getByRole("button", { name: text.addCourse });
    const selected = within(track).getByRole("button", { name: text.selectedCourses });
    const marker = track.querySelector(".m3-sliding-indicator");
    for (const [index, button] of [add, selected].entries()) {
      Object.defineProperties(button, {
        offsetLeft: { value: 4 + index * 160 }, offsetTop: { value: 4 },
        offsetWidth: { value: 160 }, offsetHeight: { value: 48 }, offsetParent: { value: track },
      });
    }
    fireEvent(window, new Event("resize"));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "테스트" } });
    fireEvent.click(selected);
    expect(marker).toHaveAttribute("data-animate", "true");
    expect(marker).toHaveStyle({ transform: "translate(164px, 4px)" });
    expect(selected).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(add);
    expect(track.querySelector(".m3-sliding-indicator")).toBe(marker);
    expect(marker).toHaveStyle({ transform: "translate(4px, 4px)" });
    expect(screen.getByRole("searchbox")).toHaveValue("테스트");
  });

  it.each(["ko", "en"] as const)("announces loading instead of leaving an unexplained empty surface in %s", (locale) => {
    responses.loading = true;
    responses.timetable = { success: true, data: { courses: [] } };
    render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    const status = screen.getByText(getDictionary(locale).errorBoundary.loading).closest('[role="status"]');
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it.each(["ko", "en"] as const)("distinguishes empty results and server failures without raw diagnostics in %s", (locale) => {
    const text = getDictionary(locale).pages.timetable;
    responses.timetable = { success: false, error: "Internal provider traceback", data: { courses: [] } };
    const view = render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    expect(screen.getByText(text.loadFailedMessage)).toBeInTheDocument();
    expect(screen.queryByText("Internal provider traceback")).not.toBeInTheDocument();
    const retry = screen.getByRole("button", { name: text.retry });
    expect(retry).toHaveClass("ui-button-secondary");
    fireEvent.click(retry);
    expect(responses.refetchTimetable).toHaveBeenCalledOnce();
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [] } };
    view.rerender(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    expect(screen.getByText(text.emptyCoursesTitle)).toBeInTheDocument();
    expect(screen.queryByText(text.loadFailedTitle)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: text.retry })).toHaveClass("ui-button-secondary");
  });

  it.each(["ko", "en"] as const)("uses localized share recovery copy in %s", (locale) => {
    responses.search = "share=test-share";
    responses.share = { success: false, error: "Internal share diagnostic" };
    const text = getDictionary(locale).pages.timetable;
    render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    expect(screen.getByText(text.shareLoadFailed)).toBeInTheDocument();
    expect(screen.queryByText("Internal share diagnostic")).not.toBeInTheDocument();
  });

  it.each(["ko", "en"] as const)("retries only the share and preserves the saved draft in %s", locale => {
    responses.search = "share=test-share";
    responses.shareError = new TimetableShareError(503);
    localStorage.setItem(TIMETABLE_DRAFT_STORAGE_KEY, "saved local draft");
    const text = getDictionary(locale).pages.timetable;
    const view = render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    fireEvent.click(screen.getByRole("button", { name: text.retryShare }));
    expect(responses.refetchShare).toHaveBeenCalledTimes(1);
    expect(responses.refetchTimetable).not.toHaveBeenCalled();
    expect(localStorage.getItem(TIMETABLE_DRAFT_STORAGE_KEY)).toBe("saved local draft");
    responses.shareFetching = true;
    view.rerender(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    expect(screen.getByRole("button", { name: text.retryShare })).toBeDisabled();
    expect(screen.getByText(text.shareLoading).closest('[role="status"]')).toHaveAttribute("aria-busy", "true");
  });

  it.each([400, 404])("distinguishes an unavailable share (%i) from a temporary failure", status => {
    responses.search = "share=deleted-share";
    responses.shareError = new TimetableShareError(status);
    const text = getDictionary("ko").pages.timetable;
    render(<TimetableBuilderClient />);
    expect(screen.getByText(text.shareUnavailable)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: text.retryShare })).not.toBeInTheDocument();
  });

  it("explains a share rate limit without leaking the server response", () => {
    responses.search = "share=limited-share";
    responses.shareError = new TimetableShareError(429);
    render(<TimetableBuilderClient />);
    expect(screen.getByText(getDictionary("ko").pages.timetable.shareRateLimited)).toBeInTheDocument();
  });

  it("automatically replaces public course fields inline without changing the draft", async () => {
    const fetch = vi.fn(async (_url: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      return { ok: true, json: async () => ({ results: body.requests.map((request: { fields: string[] }) => ({ ok: true, result: { target: "en", provider: "google", originals: { courseName: "테스트 시간 미정 강의" }, translations: Object.fromEntries(request.fields.map(field => [field, "English course"])) } })) }) };
    });
    vi.stubGlobal("fetch", fetch);
    render(<LocaleProvider locale="en"><TimetableBuilderClient /></LocaleProvider>);
    fireEvent.click(screen.getAllByRole("button", { name: getDictionary("en").pages.timetable.addCourse }).at(-1)!);
    const originalDraft = localStorage.getItem(TIMETABLE_DRAFT_STORAGE_KEY);
    const article = screen.getByRole("article");
    expect(await within(article).findByText("English course")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toEqual({ requests: [{ source: { kind: "course", id: "same-id" }, fields: ["courseName"], target: "en" }] });
    expect(within(article).getByRole("heading", { name: "English course" })).toBeInTheDocument();
    expect(within(article).queryByRole("heading", { name: "테스트 시간 미정 강의" })).not.toBeInTheDocument();
    expect(article.querySelector(".m3-content-translation")).toBeNull();
    expect(localStorage.getItem(TIMETABLE_DRAFT_STORAGE_KEY)).toBe(originalDraft);
  });

  it("translates department option labels while retaining their raw filter values", async () => {
    const department = "컴퓨터공학부";
    responses.timetable = { success: true, data: { courses: [{ id: "department-fixture", courseName: "Public course", normalizedName: "Public course", departmentName: department, professor: "교수 이름", grade: 0, credits: 3, timeSlots: [] }] } };
    const fetch = vi.fn(async (_url: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      return { ok: true, json: async () => ({ results: body.requests.map((request: { fields: string[] }) => ({ ok: true, result: { target: "en", provider: "google", originals: Object.fromEntries(request.fields.map(field => [field, department])), translations: Object.fromEntries(request.fields.map(field => [field, "Computer Science"])) } })) }) };
    });vi.stubGlobal("fetch", fetch);
    render(<LocaleProvider locale="en"><TimetableBuilderClient /></LocaleProvider>);
    fireEvent.click(screen.getAllByRole("button", { name: getDictionary("en").pages.timetable.addCourse }).at(-1)!);
    const dialog = screen.getByRole("dialog"), combo = within(dialog).getByRole("combobox", { name: getDictionary("en").pages.timetable.department });
    await within(dialog).findByText("Computer Science");fireEvent.click(combo);
    expect(within(dialog).getByRole("heading", { name: "Public course" }).nextElementSibling).not.toHaveTextContent("0");
    const option = await screen.findByRole("option", { name: "Computer Science" });fireEvent.pointerDown(option);fireEvent.click(option);
    expect(combo).toHaveAttribute("data-value", department);
    const requests = fetch.mock.calls.flatMap(([, init]) => JSON.parse(String(init.body)).requests);
    expect(requests.some(request => request.source.id === "__departments__" && request.fields.includes("departments.0"))).toBe(true);
    expect(JSON.stringify(requests)).not.toContain("교수 이름");
    expect(requests.every(request => !request.fields.includes("professor"))).toBe(true);
  });

  it.each([1023, 1024, 1279, 1280, 1440])("mounts only the usable course picker at %ipx", (width) => {
    viewportWidth = width;
    setCourses(manyCourseNumbers);
    const { container } = render(<TimetableBuilderClient />);
    expect(container.querySelectorAll("article")).toHaveLength(width < 1024 ? 0 : 300);
    expect(screen.queryAllByRole("searchbox")).toHaveLength(width < 1024 ? 0 : 1);
  });

  it.each(["ko", "en"] as const)("omits the semester note when the term is unknown (%s)", locale => {
    responses.timetable = { success: false, data: { year: "", semester: "", courses: [] } };
    render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    expect(screen.queryByText(getDictionary(locale).pages.timetable.semesterBase)).not.toBeInTheDocument();
  });

  it("formats the public semester label without displaying the source update date", () => {
    const data = { year: "2026", semester: "2학기 정규", updatedAt: "'26.09.10.(목)", courses: [] };
    responses.timetable = { success: true, data };
    render(<LocaleProvider locale="en"><TimetableBuilderClient /></LocaleProvider>);
    expect(screen.getAllByText("Based on 2026 Semester 2 (regular) timetable data.").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Course source updated/)).not.toBeInTheDocument();
    expect(data.semester).toBe("2학기 정규");expect(data.updatedAt).toBe("'26.09.10.(목)");
  });

  it("limits the mobile course picker to 300 rendered results", () => {
    setCourses(manyCourseNumbers);
    render(<TimetableBuilderClient />);
    fireEvent.click(screen.getByRole("button", { name: "강의 추가" }));
    expect(screen.getByRole("dialog").querySelectorAll("article")).toHaveLength(300);
  });

  it("mounts mobile results only while the sheet is open and keeps detailed filters collapsed", () => {
    setCourses([0]);
    render(<TimetableBuilderClient />);
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    const add = screen.getByRole("button", { name: "강의 추가" });
    expect(add).toHaveAttribute("aria-haspopup", "dialog");
    expect(add).not.toHaveClass("fixed");
    fireEvent.click(add);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByRole("article")).toHaveLength(1);
    const course = within(dialog).getByText("course-0").closest("article")!;
    expect(course).not.toHaveClass("border");
    expect(course.parentElement).toHaveClass("divide-y");
    expect(within(course).getByText("course-0")).not.toHaveClass("border");
    expect(within(course).getByText("3학점")).not.toHaveClass("border");
    const filters = dialog.querySelector("details")!;
    expect(filters.querySelector("summary")).toHaveClass("m3-disclosure-trigger");
    expect(filters).not.toHaveAttribute("open");
    expect(within(dialog).getByRole("searchbox")).toBeInTheDocument();
    const department = within(dialog).getByRole("combobox", { name: "학과" });
    expect(department).toHaveTextContent("전체 학과");
    expect(department.closest("details")).toBeNull();
    filters.open = true;
    const monday = within(dialog).getByRole("checkbox", { name: "월" });
    const tuesday = within(dialog).getByRole("checkbox", { name: "화" });
    fireEvent.click(monday);
    fireEvent.click(tuesday);
    expect(filters).toHaveAttribute("open");
    expect(monday).toBeChecked();
    expect(tuesday).toBeChecked();
    expect(monday.closest("label")?.querySelector('[aria-hidden="true"] svg')).toBeInTheDocument();
    fireEvent.click(monday);
    expect(monday.closest("label")?.querySelector("svg")).toBeNull();
    expect(tuesday).toBeChecked();
    fireEvent.click(within(dialog).getByRole("button", { name: "모달 닫기" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });

  it("keeps search and selected courses when the picker moves between layouts", () => {
    viewportWidth = 1024;
    setCourses([0, 29, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299]);
    render(<TimetableBuilderClient />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "강의 29" } });
    const selectedCard = screen.getByRole("heading", { name: "테스트 강의 29" }).closest("article")!;
    fireEvent.click(within(selectedCard).getByRole("button", { name: "추가" }));

    for (const width of [1280, 390, 1279, 1440]) {
      resizeViewport(width);
      if (width < 1024) {
        expect(screen.queryAllByRole("article")).toHaveLength(0);
        fireEvent.click(screen.getAllByRole("button", { name: "강의 추가" }).at(-1)!);
      }
      expect(screen.getByRole("searchbox")).toHaveValue("강의 29");
      expect(screen.getAllByRole("article")).toHaveLength(11);
      const card = screen.getByRole("heading", { name: "테스트 강의 29" }).closest("article")!;
      expect(within(card).getByRole("button", { name: "삭제" })).toBeInTheDocument();
      if (width >= 1024) expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    }
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("hydrates the server layout before mounting the desktop picker", async () => {
    viewportWidth = 1440;
    const container = document.createElement("div");
    container.innerHTML = renderToString(<TimetableBuilderClient />);
    document.body.append(container);
    expect(container.querySelector('input[type="search"]')).toBeNull();
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, <TimetableBuilderClient />, { onRecoverableError });
    });
    expect(container.querySelectorAll('input[type="search"]')).toHaveLength(1);
    expect(onRecoverableError).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });

  it("keeps the search input focused while typing multiple characters", () => {
    render(<TimetableBuilderClient />);
    fireEvent.click(screen.getAllByRole("button", { name: "강의 추가" }).at(-1)!);
    const input = screen.getByRole("dialog").querySelector<HTMLInputElement>('input[type="search"]')!;
    input.focus();
    fireEvent.change(input, { target: { value: "테" } });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: "테스트" } });
    expect(input).toHaveFocus();
    expect(input).toHaveValue("테스트");
  });

  it("does not promise automatic saving in comparison mode when storage is unavailable", () => {
    const text = getDictionary("ko").pages.timetable;
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => { throw new Error("Storage blocked"); });
    try {
      render(<TimetableBuilderClient />);
      fireEvent.click(screen.getAllByRole("button", { name: text.enterCompareMode })[0]);
      expect(screen.getByText(text.draftStorageUnavailable)).toBeVisible();
      expect(screen.getByText(text.presentation.compareDescription)).not.toHaveTextContent("저장");
      expect(screen.queryByText(text.draftAutoSaveNotice)).not.toBeInTheDocument();
    } finally {
      read.mockRestore();
    }
  });

  it.each([
    ["ko", "6학점 · 2과목 · 충돌 0건", "0학점 · 0과목 · 충돌 0건"],
    ["en", "6 credits · 2 courses · Conflicts 0 cases", "0 credits · 0 courses · Conflicts 0 cases"],
  ] as const)("uses the same localized counts in comparison and image export (%s)", async (locale, filled, empty) => {
    const text = getDictionary(locale).pages.timetable;
    setCourses(manyCourseNumbers);
    responses.search = "share=current";
    responses.share = { success: true, data: { year: "2026", semester: "2", courseIds: ["course-0", "course-1"] } };
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
      fireEvent.click(screen.getAllByRole("button", { name: text.enterCompareMode })[0]);
      expect(screen.getByText(filled)).toBeVisible();
      expect(screen.getByText(empty)).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: text.downloadImage }));
      const exported = screen.getByRole("heading", { name: text.weeklyTimetable, level: 1, hidden: true })
        .closest<HTMLElement>('[aria-hidden="true"]')!;
      expect(within(exported).getByText(filled)).toBeInTheDocument();
      expect(within(exported).getByText(empty)).toBeInTheDocument();
      const [first, second] = exported.querySelectorAll("section");
      expect(within(first).getByRole("heading", { name: text.timeMissing, hidden: true })).toBeInTheDocument();
      expect(within(first).getAllByRole("listitem", { hidden: true })).toHaveLength(2);
      for (const title of ["테스트 강의 0", "테스트 강의 1"]) {
        expect(within(first).getByText(title)).toBeInTheDocument();
      }
      expect(second).not.toHaveTextContent(text.timeMissing);
      expect(await screen.findByText(text.imageDownloaded)).toBeVisible();
      expect(download).toHaveBeenCalledOnce();
      expect(exported).not.toBeInTheDocument();
    } finally {
      download.mockRestore();
    }
  });

  it("exports scheduled and time-missing classes with their details and keeps conflict counts readable", async () => {
    const sunday = { day: "일", startPeriod: 1, endPeriod: 1 };
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "lab", courseName: "Lab", normalizedName: "Lab", professor: "Lee", place: "A101", credits: 4, timeSlots: [sunday] },
      { id: "art", courseName: "Art", normalizedName: "Art", credits: 4, timeSlots: [sunday] },
      { id: "field", courseName: "Fieldwork", normalizedName: "Fieldwork", professor: "Kim", place: "B104", credits: 2, timeSlots: [] },
    ] } };
    responses.search = "share=current";
    responses.share = { success: true, data: { year: "2026", semester: "2", courseIds: ["lab", "art", "field"] } };
    const text = getDictionary("en").pages.timetable;
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      const { container } = render(<LocaleProvider locale="en"><TimetableBuilderClient /></LocaleProvider>);
      const summary = within(container.querySelector<HTMLElement>(".m3-timetable-summary")!);
      const credits = summary.getByText(text.totalCredits).nextElementSibling!;
      const conflicts = summary.getByText(text.conflicts).nextElementSibling!;
      expect(credits).toHaveTextContent("10 credits");
      expect(credits.querySelector("span")).toHaveTextContent("credits");
      expect(conflicts).toHaveTextContent("1 case");
      expect(conflicts.parentElement).toHaveClass("bg-red-50");

      fireEvent.click(screen.getByRole("button", { name: text.downloadImage }));
      const exported = container.querySelector<HTMLElement>(".m3-timetable-export")!;
      const scheduled = within(exported).getByText("Lab").parentElement!;
      expect(scheduled).toHaveTextContent("Lee · A101");
      expect(scheduled.querySelector(".hidden")).toBeNull();
      const unscheduled = within(exported).getByText("Fieldwork").closest("li");
      expect(unscheduled).toHaveTextContent("Kim · B104 · 2 credits");
      expect(within(exported).getAllByRole("listitem", { hidden: true })).toHaveLength(1);
      expect(await screen.findByText(text.imageDownloaded)).toBeVisible();
      expect(download).toHaveBeenCalledOnce();
    } finally {
      download.mockRestore();
    }
  });

  it.each(["ko", "en"] as const)("keeps the separator and grade together without locking the department width in %s", locale => {
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "grade", courseName: "Chapel", normalizedName: "Chapel", professor: "Kim", departmentName: "Nursing", grade: 1, credits: 0, timeSlots: [] },
    ] } };
    render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    fireEvent.click(screen.getAllByRole("button", { name: locale === "ko" ? "강의 추가" : "Add Course" }).at(-1)!);
    const article = within(screen.getByRole("article"));
    expect(article.getByText(locale === "ko" ? "· 1학년" : "· Year 1")).toHaveClass("whitespace-nowrap");
    expect(article.getByText("Nursing").closest(".whitespace-nowrap")).toBeNull();
  });

  it("keeps selected-course totals in sync and distinguishes clearing the list from removing one row", () => {
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "lab", courseName: "Lab", normalizedName: "Lab", credits: 1, timeSlots: [{ day: "월", startPeriod: 1, endPeriod: 1 }] },
      { id: "arts", courseName: "Arts", normalizedName: "Arts", credits: 1, timeSlots: [{ day: "월", startPeriod: 1, endPeriod: 1 }] },
    ] } };
    responses.search = "share=current";
    responses.share = { success: true, data: { year: "2026", semester: "2", courseIds: ["lab", "arts"] } };
    render(<LocaleProvider locale="en"><TimetableBuilderClient /></LocaleProvider>);
    const clear = screen.getByRole("button", { name: "Clear All" });
    expect(clear).toHaveClass("ui-button-danger");
    expect(clear).toHaveAccessibleDescription("Selected Courses");
    const panel = within(clear.parentElement!.parentElement!);
    expect(panel.getAllByRole("definition")[0]).toHaveTextContent("2 credits / 2 courses");
    const rows = panel.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    const remove = within(rows[0]).getByRole("button", { name: "Remove" });
    expect(remove).toHaveClass("ui-button-secondary");
    fireEvent.click(remove);
    expect(panel.getAllByRole("definition")[0]).toHaveTextContent("1 credit / 1 course");
    expect(panel.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(clear);
    expect(panel.queryByRole("list")).toBeNull();
    expect(panel.getByText("No courses selected.")).toBeVisible();
  });

  it("uses singular English course, credit, item and class labels for a single class", () => {
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "unit", courseName: "Lab", normalizedName: "Lab", credits: 1, timeSlots: [{ day: "월", startPeriod: 1, endPeriod: 1 }] },
    ] } };
    responses.search = "share=current";
    responses.share = { success: true, data: { year: "2026", semester: "2", courseIds: ["unit"] } };
    const { container } = render(<LocaleProvider locale="en"><TimetableBuilderClient /></LocaleProvider>);
    const summary = within(container.querySelector<HTMLElement>(".m3-timetable-summary")!);
    const counts = summary.getByRole("definition");
    expect(counts).toHaveTextContent("1 credit / 1 course");
    expect(counts.parentElement).not.toHaveClass("border");
    expect(within(counts).getByText("1 course")).toHaveClass("whitespace-nowrap");
    expect(container).toHaveTextContent("1 item");
    expect(container.querySelector(".m3-academic-agenda-summary")).toHaveTextContent(/1 class$/);
    expect(container).not.toHaveTextContent(/1 (items|credits|courses|classes)\b/);
    fireEvent.click(screen.getAllByRole("button", { name: "Use Multiple Timetables" })[0]);
    expect(screen.getByText("1 credit · 1 course · Conflicts 0 cases")).toBeVisible();
  });

  it("compares up to four plans on mobile and keeps courses in their chosen plan", () => {
    const { container } = render(<TimetableBuilderClient />);
    fireEvent.click(screen.getAllByRole("button", { name: "여러 시간표로" })[0]);
    expect(container.querySelectorAll(".m3-timetable-comparison-card")).toHaveLength(2);
    const addPlan = screen.getByRole("button", { name: "시간표 추가" });
    fireEvent.click(addPlan);
    fireEvent.click(addPlan);
    expect(container.querySelectorAll(".m3-timetable-comparison-card")).toHaveLength(4);
    expect(addPlan).toBeDisabled();
    const thirdPlan = container.querySelectorAll<HTMLElement>(".m3-timetable-comparison-card")[2];
    const select = within(thirdPlan).getByRole("button", { name: "선택" });
    const duplicate = within(thirdPlan).getByRole("button", { name: /복제$/ });
    expect(select).toHaveClass("ui-button-primary");
    expect(duplicate).toHaveClass("ui-button-secondary");
    expect(duplicate).toBeDisabled();
    expect(within(thirdPlan).getByRole("button", { name: /삭제$/ })).toHaveClass("ui-button-danger");
    fireEvent.click(select);
    fireEvent.click(screen.getAllByRole("button", { name: "강의 추가" }).at(-1)!);
    const picker = screen.getByRole("dialog");
    fireEvent.click(within(picker).getByRole("button", { name: "추가" }));
    expect(within(picker).getByRole("button", { name: "삭제" })).toBeInTheDocument();
    fireEvent.click(within(picker).getByRole("button", { name: "시간표 보기" }));
    const plans = container.querySelectorAll<HTMLElement>(".m3-timetable-comparison-card");
    expect(plans[0].querySelector(".m3-academic-print-surface")).not.toHaveTextContent("테스트 시간 미정 강의");
    expect(plans[2].querySelector(".m3-academic-print-surface")).toHaveTextContent("테스트 시간 미정 강의");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([390, 1440])("preserves department options and filtering through the M3 Select at %ipx", async (width) => {
    viewportWidth = width;
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "computer", courseName: "컴퓨터 강의", normalizedName: "컴퓨터 강의", departmentName: "컴퓨터공학부", credits: 3, timeSlots: [] },
      { id: "nursing", courseName: "간호 강의", normalizedName: "간호 강의", departmentName: "간호학과", credits: 3, timeSlots: [] },
    ] } };
    render(<TimetableBuilderClient />);
    if (width < 1024) {
      fireEvent.click(screen.getAllByRole("button", { name: "강의 추가" }).at(-1)!);
      screen.getByRole("dialog").querySelector("details")!.open = true;
    }
    fireEvent.click(screen.getByRole("combobox", { name: "학과" }));
    const computer = await screen.findByRole("option", { name: "컴퓨터공학부" });
    expect(screen.getByRole("option", { name: "간호학과" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "전체 학과" })).toBeInTheDocument();
    fireEvent.pointerDown(computer);
    fireEvent.click(computer);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "컴퓨터 강의" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "초기화" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it.each([390, 1440])("filters through the latest valid cached course period at %ipx", (width) => {
    viewportWidth = width;
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "regular", courseName: "일반 강의", normalizedName: "일반 강의", timeSlots: [{ day: "목", startPeriod: 9, endPeriod: 10 }] },
      { id: "late", courseName: "주말 특강", normalizedName: "주말 특강", timeSlots: [
        { day: "월", startPeriod: 3, endPeriod: 4294967296 },
        { day: "일", startPeriod: 15, endPeriod: 16 },
      ] },
    ] } };
    render(<TimetableBuilderClient />);
    if (width < 1024) {
      fireEvent.click(screen.getAllByRole("button", { name: "강의 추가" }).at(-1)!);
      screen.getByRole("dialog").querySelector("details")!.open = true;
    }
    for (const name of ["시작", "종료"]) {
      const select = screen.getByRole("combobox", { name });
      expect(within(select).getByRole("option", { name: "16교시" })).toBeInTheDocument();
      expect(within(select).queryByRole("option", { name: "17교시" })).not.toBeInTheDocument();
      fireEvent.change(select, { target: { value: "16" } });
      expect(select).toHaveValue("16");
    }
    expect(screen.getByRole("heading", { name: "주말 특강" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "일반 강의" })).not.toBeInTheDocument();
  });

  it("filters by period zero and shows its weekly row only while an early course is selected", () => {
    viewportWidth = 1440;
    const regular = {
      id: "regular", courseName: "일반 강의", normalizedName: "일반 강의",
      timeSlots: [{ day: "월", startPeriod: 1, endPeriod: 2 }],
    };
    const early = {
      id: "early", courseName: "이른 강의", normalizedName: "이른 강의",
      classTime: "월0~1", timeSlots: [{ day: "월", startPeriod: 0, endPeriod: 1 }],
    };
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [regular] } };
    const view = render(<TimetableBuilderClient />);
    const start = screen.getByRole("combobox", { name: "시작" });
    const end = screen.getByRole("combobox", { name: "종료" });
    const week = screen.getByRole("region", { name: "주간 시간표" });
    expect(within(start).queryByRole("option", { name: "0교시" })).not.toBeInTheDocument();
    expect(within(end).queryByRole("option", { name: "0교시" })).not.toBeInTheDocument();
    expect(week.querySelector('[data-timetable-period="0"]')).not.toBeInTheDocument();

    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [regular, early] } };
    view.rerender(<TimetableBuilderClient />);
    for (const select of [start, end]) {
      expect(within(select).getByRole("option", { name: "0교시" })).toBeInTheDocument();
      fireEvent.change(select, { target: { value: "0" } });
      expect(select).toHaveValue("0");
    }
    expect(screen.queryByRole("heading", { name: "일반 강의" })).not.toBeInTheDocument();
    const card = screen.getByRole("heading", { name: "이른 강의" }).closest("article")!;
    fireEvent.click(within(card).getByRole("button", { name: "추가" }));
    const zeroRow = week.querySelector('[data-timetable-period="0"]');
    expect(zeroRow).toHaveTextContent("0교시");
    expect(zeroRow).toHaveTextContent("이른 강의");
    fireEvent.click(within(card).getByRole("button", { name: "삭제" }));
    expect(week.querySelector('[data-timetable-period="0"]')).not.toBeInTheDocument();

    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [regular] } };
    view.rerender(<TimetableBuilderClient />);
    for (const select of [start, end]) expect(select).toHaveValue("0");
    for (const select of [start, end]) fireEvent.change(select, { target: { value: "" } });
    for (const select of [start, end]) {
      expect(within(select).queryByRole("option", { name: "0교시" })).not.toBeInTheDocument();
    }
  });

  it("shows confirmed clock times and preserves later periods across timetable views", () => {
    viewportWidth = 1440;
    responses.timetable = { success: true, data: { year: "2026", semester: "2", courses: [
      { id: "regular", courseName: "일반 강의", normalizedName: "일반 강의", classTime: "월9~11", timeSlots: [{ day: "월", startPeriod: 9, endPeriod: 11 }] },
      { id: "late", courseName: "주말 특강", normalizedName: "주말 특강", classTime: "일15~16", timeSlots: [{ day: "일", startPeriod: 15, endPeriod: 16 }] },
    ] } };
    const { container } = render(<TimetableBuilderClient />);
    for (const courseName of ["일반 강의", "주말 특강"]) {
      const card = screen.getByRole("heading", { name: courseName }).closest("article")!;
      fireEvent.click(within(card).getByRole("button", { name: "추가" }));
    }

    const week = screen.getByRole("region", { name: "주간 시간표" });
    expect(week.querySelector('[data-timetable-period="9"]')).toHaveTextContent("17:00-17:50");
    expect(week.querySelector('[data-timetable-period="11"]')).toHaveTextContent("19:00-19:50");
    expect(week.querySelector('[data-timetable-period="16"]')).toHaveTextContent("16교시");
    expect(week).not.toHaveTextContent(/24:00|25:00/);

    const agenda = within(screen.getByRole("region", { name: "요일별 시간표" }));
    expect(agenda.getByRole("button", { name: "일반 강의 상세 보기" })).toHaveTextContent("17:00–19:50");
    fireEvent.click(agenda.getByRole("button", { name: "일요일" }));
    const lateCourse = agenda.getByRole("button", { name: "주말 특강 상세 보기" });
    expect(lateCourse).toHaveTextContent("15교시–16교시");
    expect(container.querySelector(".m3-academic-print-surface")).toHaveTextContent("15교시–16교시");
    fireEvent.click(lateCourse);
    expect(screen.getByRole("dialog", { name: "주말 특강" })).toHaveTextContent("일15~16");
    expect(document.body).not.toHaveTextContent(/24:00|25:00/);
  });

  it("does not map a previous semester's shared course ID to the current course", () => {
    responses.search = "share=previous";
    responses.share = { success: true, data: { year: "2026", semester: "1", courseIds: ["same-id"] } };
    render(<TimetableBuilderClient />);
    expect(screen.getByText(/학기가 현재 강의 정보와 다르거나/)).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "삭제" })).toHaveLength(0);
  });

  it("reports missing courses and allows removing a restored time-missing course", () => {
    responses.search = "share=current";
    responses.share = { success: true, data: { year: "2026", semester: "2", courseIds: ["same-id", "missing"] } };
    render(<TimetableBuilderClient />);
    expect(screen.getByText(/현재 강의 정보에 없는 1개 과목/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "삭제" })[0]);
    expect(screen.queryAllByRole("button", { name: "삭제" })).toHaveLength(0);
  });

  it.each(["ko", "en"] as const)("keeps course recovery guidance without showing collection dates (%s)", (locale) => {
    responses.timetable.stale = true;
    responses.timetable.timestamp = "2026-10-01T00:00:00Z";
    responses.timetable.data = { ...(responses.timetable.data as object), updatedAt: "2026-09-10" };
    render(<LocaleProvider locale={locale}><TimetableBuilderClient /></LocaleProvider>);
    const text = getDictionary(locale).pages.timetable;
    expect(screen.getByText(text.staleDataNotice)).toBeInTheDocument();
    expect(screen.queryByText(/강의 원본 갱신일|마지막 정상 조회|Course source updated|Last successful fetch/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: text.retry })).toHaveClass("ui-button-secondary");
  });

  it("retries a rejected share after the current semester data recovers", () => {
    responses.search = "share=current";
    responses.share = { success: true, data: { year: "2026", semester: "2", courseIds: ["same-id"] } };
    responses.timetable = { ...responses.timetable, data: { ...(responses.timetable.data as object), semester: "1" } };
    const view = render(<TimetableBuilderClient />);
    expect(screen.queryAllByRole("button", { name: "삭제" })).toHaveLength(0);
    responses.timetable = { ...responses.timetable, data: { ...(responses.timetable.data as object), semester: "2" } };
    view.rerender(<TimetableBuilderClient />);
    expect(screen.getAllByRole("button", { name: "삭제" }).length).toBeGreaterThan(0);
    expect(screen.getByText("공유 시간표를 불러왔습니다.")).toBeInTheDocument();
  });
});
