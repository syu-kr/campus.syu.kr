import { bundledGraduationReference } from "@/lib/graduation";
import { createGraduationClientReference } from "@/lib/server/graduation-data";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientLocaleProvider } from "@/app/components/LocaleContext";
import * as translationClient from "@/lib/content-translation-client";
import { getDictionary } from "@/lib/i18n";
import GraduationPageClient from "./GraduationPageClient";
import publicReference from "@/public/data/graduation-requirements-2026.json";
import publicRules from "@/public/data/graduation-department-rules.json";
import publicSources from "@/public/data/graduation-sources.json";
import publicCurriculum from "@/public/data/curriculum-courses-2026-verified.json";
import publicSelectionRules from "@/public/data/curriculum-course-selection-rules-2026.json";
import {
  createGraduationSavedState,
  GRADUATION_STORAGE_KEY,
} from "./graduation-persistence";

const localWindowsGraduationTimeout = process.platform === "win32" && !process.env.CI ? 15_000 : undefined;
const clientReference = createGraduationClientReference(bundledGraduationReference);
const ffComputerCourses = clientReference.curriculum.courses.filter((course) => course.departmentId === "ff_computer");
// Keep representative shared, major-specific (matching search) and pending courses while full curriculum cases use clientReference.
const compactClientReference = {
  ...clientReference,
  curriculum: {
    ...clientReference.curriculum,
    courses: [
      ffComputerCourses.find((course) => !course.majorId && course.verificationStatus === "humanVerified")!,
      ffComputerCourses.find((course) => course.majorId === "cs_cs" && course.verificationStatus === "humanVerified" && course.name.includes("프로그래밍"))!,
      ffComputerCourses.find((course) => course.majorId === "cs_sw" && course.verificationStatus === "humanVerified")!,
      ...ffComputerCourses.filter((course) => course.verificationStatus !== "humanVerified"),
    ],
  },
};

const savedState = createGraduationSavedState(
  {
    admissionYear: "2024",
    collegeId: "future_fusion",
    departmentId: "ff_computer",
    majorId: "cs_cs",
    admissionType: "freshman",
    majorTrack: "single",
  },
  { totalCredits: 120 },
  ["COURSE-1"],
  { chapel: "satisfied" },
  { chapel: "남은 학기 계획" },
);

function readSavedState() {
  return JSON.parse(window.localStorage.getItem(GRADUATION_STORAGE_KEY)!);
}

function renderSavedProgress(initialState = savedState, snapshot = compactClientReference) {
  window.localStorage.setItem(
    GRADUATION_STORAGE_KEY,
    JSON.stringify(initialState),
  );
  render(<GraduationPageClient snapshot={snapshot} />);
  return screen.getByRole("textbox", { name: /입학년도/ });
}

describe("graduation selection preserves progress", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    window.history.replaceState(null, "", "/academic/graduation");
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => ({ matches: false })),
    });
  });

  it("starts with the next available condition and keeps pending steps compact without dropping their guidance", () => {
    render(<GraduationPageClient snapshot={compactClientReference} />);
    const handbook = publicSources.sources.find(source => source.id === "syu-2026-handbook")!;
    const source = screen.getByText(handbook.title, { selector: "li p" }).closest("li");
    expect(source).toHaveTextContent(handbook.scope);
    expect(source).toHaveTextContent(handbook.verifiedAt);
    expect(screen.getByText("입학년도를 먼저 선택하세요.")).toBeVisible();
    expect(screen.queryByText("대학을 먼저 선택하세요.")).not.toBeInTheDocument();
    const pending = screen.getByText("3. 학점 입력").closest("details")!;
    expect(pending).not.toHaveAttribute("open");
    expect(screen.getByText("내 조건을 모두 선택하면 입력할 학점 항목이 표시됩니다.")).not.toBeVisible();
    pending.open = true;
    expect(screen.getByText("내 조건을 모두 선택하면 입력할 학점 항목이 표시됩니다.")).toBeVisible();

    const conditions = within(screen.getByRole("heading", { name: "1. 내 조건 선택" }).parentElement!);
    const year = conditions.getByRole("textbox", { name: /입학년도/ });
    fireEvent.change(year, { target: { value: "2024" } });
    fireEvent.blur(year);
    const college = conditions.getByRole("button", { name: "미래융합대학" });
    expect(college).toBeVisible();
    expect(conditions.getByText("대학을 먼저 선택하세요.")).toBeVisible();
    fireEvent.click(college);
    expect(conditions.getByRole("button", { name: /^컴퓨터공학부/ })).toBeVisible();
  }, localWindowsGraduationTimeout);

  async function renderTranslatedProgress(snapshot = clientReference) {
    // Use a fresh queue so a cached translation cannot skip the next test's request.
    vi.resetModules();
    const freshClient = await import("@/lib/content-translation-client");
    vi.spyOn(translationClient, "watchContentTranslation").mockImplementation(freshClient.watchContentTranslation);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const fetch = vi.fn(async (_url: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      const results = body.requests.map((request: { source: { id: string }; fields: string[] }) => {
        const read = (field: string) => {
          if (request.source.id === "2026") return field.split(".").reduce<unknown>((value, part) => (value as Record<string, unknown>)[part], publicReference);
          const [section, id, key] = field.split(".");
          const rows = request.source.id === "curriculum-2026" ? publicCurriculum.courses : section === "rules" ? publicRules.rules : section === "sources" ? publicSources.sources : publicSelectionRules.exclusiveGroups;
          return (rows.find(item => item.id === id) as unknown as Record<string, unknown>)?.[key];
        };
        return { ok: true, result: { target: "en", provider: "google", originals: Object.fromEntries(request.fields.map(field => [field, read(field)])), translations: Object.fromEntries(request.fields.map(field => [field, `English ${field}`])) } };
      });
      return { ok: true, json: async () => ({ results }) };
    });
    vi.stubGlobal("fetch", fetch);
    const dictionary = getDictionary("en");
    localStorage.setItem(GRADUATION_STORAGE_KEY, JSON.stringify(savedState));
    render(<ClientLocaleProvider locale="en" dictionary={dictionary}><GraduationPageClient snapshot={snapshot} /></ClientLocaleProvider>);
    return fetch;
  }

  it("requests only published graduation fields without sending private progress", async () => {
    const fetch = await renderTranslatedProgress(clientReference);
    await act(async () => { await vi.runAllTimersAsync(); });
    const requests = fetch.mock.calls.flatMap(([, init]) => JSON.parse(init.body as string).requests);
    const request = requests.find(item => item.source.id === "2026" && item.fields.includes("metadata.sourceTitle"));
    expect(request.source).toEqual({ kind: "graduation", id: "2026" });
    expect(request.fields.length).toBeLessThanOrEqual(40);
    expect(request.fields).toContain("metadata.sourceTitle");
    expect(request.fields.some((field: string) => /requirementProfiles\.\d+\.graduationConditions\.\d+/.test(field))).toBe(true);
    const payload = JSON.stringify(requests);
    expect(payload).not.toContain("COURSE-1");
    expect(payload).not.toContain("남은 학기 계획");
    expect(payload).not.toContain("completedCredits");
  }, localWindowsGraduationTimeout);

  it("replaces the Korean college label in place without changing saved progress", async () => {
    await renderTranslatedProgress(compactClientReference);
    const original = localStorage.getItem(GRADUATION_STORAGE_KEY);
    const label = screen.getByText("미래융합대학", { selector: "button > span" });
    expect(label).toHaveAttribute("lang", "ko");
    const button = label.closest("button");
    expect(button).toHaveAccessibleName("미래융합대학");
    await act(async () => { await vi.runAllTimersAsync(); });
    expect(button).toBeVisible();
    expect(button).toHaveAccessibleName("English colleges.4.name");
    expect(document.querySelector(".m3-content-translation")).toBeNull();
    expect(localStorage.getItem(GRADUATION_STORAGE_KEY)).toBe(original);
  });

  it("keeps saved records while editing and rejects an incomplete year on blur", () => {
    const year = renderSavedProgress();

    fireEvent.change(year, { target: { value: "202" } });
    expect(year).toHaveValue("202");
    expect(readSavedState()).toEqual(savedState);

    fireEvent.blur(year);
    expect(year).toHaveValue("2024");
    expect(readSavedState()).toEqual(savedState);
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it("offers nonblocking mobile guidance and preserves progress when dismissed", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    const year = renderSavedProgress();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const guidance = screen.getByText("모바일 이용 안내").closest("details")!;
    expect(guidance).not.toHaveAttribute("open");
    guidance.open = true;
    fireEvent.click(screen.getByRole("button", { name: "안내 닫기" }));
    expect(screen.queryByText("모바일 이용 안내")).not.toBeInTheDocument();
    expect(year).toHaveFocus();
    expect(readSavedState()).toEqual(savedState);
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it("moves the visible completion check with the pressed choice", () => {
    renderSavedProgress();
    const completed = screen.getAllByRole("button", { name: "이수" })[0];
    const incomplete = screen.getAllByRole("button", { name: "미이수" })[0];
    expect(completed.parentElement).toHaveClass("grid", "grid-cols-2");
    expect(completed.parentElement).toContainElement(incomplete);
    for (const [selected, other] of [[incomplete, completed], [completed, incomplete]]) {
      fireEvent.click(selected);
      expect(selected).toHaveAttribute("aria-pressed", "true");
      expect(selected.querySelector("svg")).toBeInTheDocument();
      expect(other).toHaveAttribute("aria-pressed", "false");
      expect(other.querySelector("svg")).toBeNull();
    }
  });

  it("keeps course search and checklist notes labeled after typing", () => {
    renderSavedProgress();
    const courseSearch = screen.getByRole("searchbox", {
      name: "과목명 또는 이수구분 검색",
    });
    const plan = screen.getAllByRole("textbox", {
      name: /.+:\s*확인 방법이나 이수 계획을 메모하세요/,
    })[0];

    expect(courseSearch).not.toHaveAttribute("placeholder");
    expect(plan).not.toHaveAttribute("placeholder");
    fireEvent.change(courseSearch, { target: { value: "프로그래밍" } });
    fireEvent.change(plan, { target: { value: "담당 부서에 확인" } });

    expect(courseSearch).toHaveAccessibleName("과목명 또는 이수구분 검색");
    expect(screen.getByText(/프로그래밍/)).toBeVisible();
    expect(plan).toHaveAccessibleName(
      /.+:\s*확인 방법이나 이수 계획을 메모하세요/,
    );
  });

  it("pairs the four course totals with their labels and inflects the selected course's credits", () => {
    const dictionary = getDictionary("en");
    const text = dictionary.pages.graduation;
    localStorage.setItem(GRADUATION_STORAGE_KEY, JSON.stringify({ ...savedState, selectedCourseIds: [] }));
    render(<ClientLocaleProvider locale="en" dictionary={dictionary}><GraduationPageClient snapshot={clientReference} /></ClientLocaleProvider>);
    const section = within(screen.getByRole("heading", { name: text.sections.coursesTitle }).parentElement!);
    const totals = section.getAllByRole("definition");
    expect(totals).toHaveLength(4);
    const search = section.getByRole("searchbox", { name: text.placeholders.courseSearch });
    expect(search.compareDocumentPosition(totals[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const summary = totals[0].closest("dl")!.parentElement!;
    expect(summary).not.toHaveClass("border");
    expect(within(summary).getByText(text.courses.description)).toBeVisible();
    expect(within(summary).getByText(text.courses.autoApply)).toBeVisible();
    expect(totals[0]).toHaveTextContent(/^0 items$/);
    expect(totals[1]).toHaveTextContent(/^0 credits$/);
    const badge = section.getAllByText("1 credit")[0];
    expect(badge).toHaveClass("shrink-0", "whitespace-nowrap");
    const course = badge.closest("button")!;
    expect(course).not.toHaveClass("border");
    expect(course.querySelector("svg")).toBeNull();
    fireEvent.click(badge);
    expect(course).toHaveAttribute("aria-pressed", "true");
    expect(course.querySelector("svg")).toBeInTheDocument();
    expect(totals[0]).toHaveTextContent(/^1 item$/);
    expect(totals[1]).toHaveTextContent(/^1 credit$/);
    expect(readSavedState().completedCredits.totalCredits).toBe(1);
    fireEvent.click(section.getByRole("button", { name: text.courses.reset }));
    expect(course).toHaveAttribute("aria-pressed", "false");
    expect(course.querySelector("svg")).toBeNull();
    expect(totals[0]).toHaveTextContent(/^0 items$/);
  }, localWindowsGraduationTimeout);

  it("keeps credits, status counts and evidence together as progress changes", () => {
    renderSavedProgress();
    const total = screen.getByRole("spinbutton", { name: /총 취득학점.*참고 요구학점 140/ });
    expect(total).toHaveValue(120);
    expect(total.closest("label")).not.toHaveClass("border");
    const results = within(screen.getByRole("heading", { name: "5. 진단 결과" }).parentElement!);
    const [credits, checklist] = results.getAllByRole("list");
    const creditRows = within(credits).getAllByRole("listitem");
    const checklistRows = within(checklist).getAllByRole("listitem");
    for (const row of [...creditRows, ...checklistRows]) {
      expect(row.firstElementChild).toHaveClass("flex-col", "sm:flex-row");
    }
    const counts = results.getAllByRole("definition");
    expect(counts).toHaveLength(3);
    expect(counts[0]).toHaveTextContent(String(creditRows.length + checklistRows.length));
    const satisfied = Number(counts[1].textContent);
    const remaining = Number(counts[2].textContent);
    expect(creditRows[0]).toHaveTextContent("20학점 부족");
    expect(creditRows[0]).toHaveTextContent("요구 140 / 입력 120");
    const evidence = results.getByText(/근거 쪽/);
    expect(evidence).toHaveTextContent(/2026학년도.*2026-10-04.*근거 쪽: 7, 362, 363, 365/);
    expect(evidence.closest("li")).toBeNull();
    expect(checklistRows[0]).toHaveTextContent("입력");
    expect(checklistRows[0]).not.toHaveTextContent("근거");

    fireEvent.change(total, { target: { value: "140" } });
    expect(creditRows[0]).toHaveTextContent("충족");
    expect(creditRows[0]).toHaveTextContent("요구 140 / 입력 140");
    expect(counts[1]).toHaveTextContent(String(satisfied + 1));
    expect(counts[2]).toHaveTextContent(String(remaining - 1));
    expect(readSavedState().completedCredits.totalCredits).toBe(140);
  });

  it("keeps different pages and department sources on their own rows", () => {
    const rule = {
      id: "other-page", departmentId: "ff_computer", sourceYear: clientReference.requirements.metadata.sourceYear,
      label: "별도 쪽 확인", description: "", sourceIds: ["syu-2026-handbook"], sourcePages: [99],
      verificationStatus: "verified" as const,
    };
    const source = { ...compactClientReference.sources.sources[0], id: "department", title: "학과별 자료" };
    const rules = [rule, { ...rule, id: "other-source", label: "학과별 확인", sourceIds: [source.id] }];
    localStorage.setItem(GRADUATION_STORAGE_KEY, JSON.stringify(savedState));
    render(<GraduationPageClient snapshot={{
      ...compactClientReference, departmentRules: { rules }, sources: { sources: [...compactClientReference.sources.sources, source] },
    }} />);
    const results = within(screen.getByRole("heading", { name: "5. 진단 결과" }).parentElement!);
    expect(results.getByText(/별도 표시가 없는 항목의 근거/)).toHaveTextContent("근거 쪽: 7, 362, 363, 365");
    expect(results.getByText("별도 쪽 확인").closest("li")).toHaveTextContent(/요람.*근거 쪽: 99/);
    expect(results.getByText("학과별 확인").closest("li")).toHaveTextContent(/학과별 자료.*근거 쪽: 99/);
  });

  it("does not imply shared evidence when a department reference is unavailable", () => {
    localStorage.setItem(GRADUATION_STORAGE_KEY, JSON.stringify(savedState));
    render(<GraduationPageClient snapshot={{ ...compactClientReference, departmentRules: { rules: [{
      id: "unknown", departmentId: "ff_computer", sourceYear: compactClientReference.requirements.metadata.sourceYear,
      label: "확인 중인 자료", description: "", sourceIds: ["unavailable"], verificationStatus: "needsReview",
    }] } }} />);
    const results = within(screen.getByRole("heading", { name: "5. 진단 결과" }).parentElement!);
    expect(results.queryByText(/별도 표시가 없는 항목의 근거/)).toBeNull();
    expect(results.getByText("확인 중인 자료").closest("li")).not.toHaveTextContent("근거 쪽");
    expect(results.getByText("총 취득학점").closest("li")).toHaveTextContent("근거 쪽");
  });

  it.each(["ko", "en"] as const)("labels and selects the fallback share link after clipboard failure in %s", async (locale) => {
    const writeText = vi.fn().mockRejectedValue(new Error("Clipboard denied"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const dictionary = getDictionary(locale);
    window.history.replaceState(null, "", `${locale === "en" ? "/en" : ""}/academic/graduation`);
    window.localStorage.setItem(GRADUATION_STORAGE_KEY, JSON.stringify(savedState));
    render(
      <ClientLocaleProvider locale={locale} dictionary={dictionary}>
        <GraduationPageClient snapshot={compactClientReference} />
      </ClientLocaleProvider>,
    );

    const { sidebar } = dictionary.pages.graduation;
    expect(screen.getByRole("button", { name: sidebar.print })).toHaveClass("ui-button-secondary");
    const share = screen.getByRole("button", { name: sidebar.shareProgress });
    expect(share).toHaveClass("ui-button-primary");
    fireEvent.click(share);
    const input = await screen.findByRole("textbox", { name: dictionary.pages.graduation.sidebar.shareProgress }) as HTMLInputElement;
    expect(input).toHaveAttribute("readonly");
    expect(input.value).toBe(writeText.mock.calls[0][0]);
    expect(input.value).toContain("#graduation-progress=");
    input.focus();
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(input.value.length);
    expect(readSavedState()).toEqual(savedState);
  });

  it("restores the previous year and all records when its change is canceled", () => {
    const year = renderSavedProgress();

    fireEvent.change(year, { target: { value: "2025" } });
    expect(readSavedState()).toEqual(savedState);
    fireEvent.blur(year);

    expect(screen.getByRole("dialog", { name: "입력한 이수 현황을 초기화할까요?" })).toBeInTheDocument();
    expect(readSavedState()).toEqual(savedState);
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(year).toHaveValue("2024");
    expect(year).toHaveFocus();
    expect(readSavedState()).toEqual(savedState);
  });

  it("keeps every record when the current conditions are selected again", () => {
    const year = renderSavedProgress();
    fireEvent.change(year, { target: { value: "202" } });
    fireEvent.change(year, { target: { value: "2024" } });
    fireEvent.blur(year);
    for (const name of [
      "미래융합대학",
      "컴퓨터공학부",
      "컴퓨터공학전공",
      "신입생",
      "단일전공",
    ]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
      expect(readSavedState()).toEqual(savedState);
    }
    expect(window.confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("cancels a full reset with Escape and clears progress only after approval", () => {
    const year = renderSavedProgress();
    const reset = screen.getByRole("button", { name: getDictionary("ko").pages.graduation.sidebar.reset });
    reset.focus();
    fireEvent.click(reset);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(reset).toHaveFocus();
    expect(readSavedState()).toEqual(savedState);
    fireEvent.click(reset);
    fireEvent.click(screen.getByRole("button", { name: "초기화하고 변경" }));
    expect(year).toHaveValue("");
    expect(readSavedState().completedCredits).toEqual({});
    expect(readSavedState().selectedCourseIds).toEqual([]);
    expect(readSavedState().checklistAnswers).toEqual({});
    expect(readSavedState().plans).toEqual({});
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it("leaves the selected conditions unchanged when another major is canceled", () => {
    renderSavedProgress();
    const conditions = within(screen.getByRole("heading", { name: "1. 내 조건 선택" }).parentElement!);
    const selected = conditions.getAllByRole("button", { pressed: true });
    expect(selected).toHaveLength(5);
    for (const choice of selected) {
      expect(choice.querySelector('[aria-hidden="true"] svg')).toBeInTheDocument();
    }
    const trigger = conditions.getByRole("button", { name: "소프트웨어전공", pressed: false });
    trigger.focus();
    fireEvent.click(trigger);

    expect(screen.getByRole("dialog", { name: "입력한 이수 현황을 초기화할까요?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-pressed", "false");
    expect(conditions.getByRole("button", { name: "컴퓨터공학전공", pressed: true })).toBeVisible();
    expect(readSavedState()).toEqual(savedState);
  });

  it("commits a confirmed year on Enter and clears records only then", () => {
    const year = renderSavedProgress();
    year.focus();
    fireEvent.change(year, { target: { value: "2025" } });
    expect(readSavedState()).toEqual(savedState);
    fireEvent.keyDown(year, { key: "Enter" });

    expect(readSavedState()).toEqual(savedState);
    fireEvent.click(screen.getByRole("button", { name: "초기화하고 변경" }));
    expect(year).toHaveValue("2025");
    expect(readSavedState()).toEqual({
      selection: { ...savedState.selection, admissionYear: "2025" },
      completedCredits: {},
      selectedCourseIds: [],
      checklistAnswers: {},
      plans: {},
    });
  });

  it("resets dependent selections and records only after confirming a new major", () => {
    renderSavedProgress();
    fireEvent.click(screen.getByRole("button", { name: "소프트웨어전공" }));

    expect(readSavedState()).toEqual(savedState);
    fireEvent.click(screen.getByRole("button", { name: "초기화하고 변경" }));
    expect(screen.getByRole("button", { name: "소프트웨어전공", pressed: true })).toBeVisible();
    expect(screen.getByRole("button", { name: "컴퓨터공학전공", pressed: false })).toBeVisible();
    expect(readSavedState()).toEqual({
      selection: {
        ...savedState.selection,
        majorId: "cs_sw",
        admissionType: "",
        majorTrack: "",
      },
      completedCredits: {},
      selectedCourseIds: [],
      checklistAnswers: {},
      plans: {},
    });
  });

  it("keeps editing available when automatic storage writes fail", () => {
    window.localStorage.setItem(
      GRADUATION_STORAGE_KEY,
      JSON.stringify(savedState),
    );
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage unavailable", "SecurityError");
    });

    render(<GraduationPageClient snapshot={compactClientReference} />);

    expect(screen.getByRole("textbox", { name: /입학년도/ })).toHaveValue("2024");
    expect(screen.getByText(/자동 저장할 수 없습니다/)).toBeInTheDocument();
    const conditions = within(screen.getByRole("heading", { name: "1. 내 조건 선택" }).parentElement!);
    fireEvent.click(conditions.getByRole("button", { name: "소프트웨어전공" }));
    expect(screen.getByRole("dialog", { name: "입력한 이수 현황을 초기화할까요?" })).toBeInTheDocument();
  });

  it("never overwrites an unread saved record after storage restoration fails", () => {
    window.localStorage.setItem(
      GRADUATION_STORAGE_KEY,
      JSON.stringify(savedState),
    );
    const write = vi.spyOn(Storage.prototype, "setItem");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage unavailable", "SecurityError");
    });

    render(<GraduationPageClient snapshot={compactClientReference} />);

    expect(screen.getByText(/자동 저장할 수 없습니다/)).toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
  });

  it("preserves existing stored records when a shared progress link is invalid", () => {
    window.history.replaceState(
      null,
      "",
      "/academic/graduation#graduation-progress=invalid",
    );
    window.localStorage.setItem(
      GRADUATION_STORAGE_KEY,
      JSON.stringify(savedState),
    );
    const write = vi.spyOn(Storage.prototype, "setItem");

    render(<GraduationPageClient snapshot={compactClientReference} />);

    expect(readSavedState()).toEqual(savedState);
    expect(write).not.toHaveBeenCalled();
  });

  it("shows the 2026 nursing reference and removes the not-applicable shortcut", () => {
    renderSavedProgress({
      ...savedState,
      selection: { ...savedState.selection, admissionYear: "2026", collegeId: "nursing", departmentId: "nursing_nursing", majorId: undefined },
    }, clientReference);
    expect(screen.getByText(/^2026학년도 요람 기준으로 업데이트했습니다/)).toBeInTheDocument();
    expect(screen.getByText("참고 요구학점 130")).toBeInTheDocument();
    expect(screen.queryByText("참고 요구학점 150")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "해당 없음" })).not.toBeInTheDocument();
    expect(screen.getAllByText(/근거 쪽:.*56.*58/).length).toBeGreaterThan(0);
  });

  it("selects and persists the department-transfer year before showing its major credits", () => {
    renderSavedProgress({
      selection: { ...savedState.selection, admissionType: "departmentTransfer", majorTrack: "" },
      completedCredits: {}, selectedCourseIds: [], checklistAnswers: {}, plans: {},
    });
    expect(screen.queryByRole("button", { name: "단일전공" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "2학년 전과" }));
    fireEvent.click(screen.getByRole("button", { name: "단일전공" }));
    expect(screen.getByText("참고 요구학점 73")).toBeInTheDocument();
    expect(readSavedState().selection.transferYear).toBe(2);
  });
});
