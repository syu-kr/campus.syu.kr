import { Button } from "@/app/components/Button";
import { legacyShuttleOrigins, shuttleRegularOriginAllowed } from "@/lib/shuttle-regular";
import type { ShuttleAdminDraft, ShuttleAdminIssue, ShuttleAdminRouteId, ShuttleSpecialDraftRow } from "@/types/shuttle-admin";
import type { ShuttleRegularProfile } from "@/types/transit";

const routeNames = {
  "shuttle-0": "화랑대역",
  "shuttle-1": "석계역",
  "shuttle-2": "별내역",
} satisfies Record<ShuttleAdminRouteId, string>;

const originNames = {
  campus: "학교 출발",
  hwarangdae: "화랑대역 출발",
  seokgye: "석계역 출발",
  byeollae: "별내역 출발",
} satisfies Record<ShuttleRegularProfile["origin"], string>;

export const shuttleRouteOptions = Object.entries(routeNames).map(([value, label]) => ({ value, label }));

export function shuttleRouteName(routeId: string) {
  return routeNames[routeId as ShuttleAdminRouteId] ?? routeId;
}

export function shuttleOriginName(origin: ShuttleRegularProfile["origin"]) {
  return originNames[origin];
}

type Special = Extract<ShuttleAdminDraft, { kind: "special" }>;
type Regular = Extract<ShuttleAdminDraft, { kind: "regular" }>;
type TimesInput<T> = Omit<T, "times"> & { timeText: string };
type SpecialInput = Omit<Special, "rows"> & { rows: TimesInput<ShuttleSpecialDraftRow>[] };
type RegularInput = Omit<Regular, "profiles"> & { profiles: TimesInput<ShuttleRegularProfile>[] };
export type ShuttleDraftInput = SpecialInput | RegularInput;

export const seasonOptions = [{ value: "semester", label: "학기 중" }, { value: "vacation", label: "방학" }];
export const dayGroupOptions = [{ value: "mondayToThursday", label: "월~목" }, { value: "friday", label: "금요일" }];
export const modeOptions = [{ value: "add", label: "출발편 추가" }, { value: "replace", label: "시간표 교체" }, { value: "suspend", label: "운휴" }];

function newSpecialRow(): SpecialInput["rows"][number] {
  return { id: crypto.randomUUID(), routeId: "shuttle-0", dates: [""], mode: "add", timeText: "" };
}

function newRegularProfile(): RegularInput["profiles"][number] {
  return {
    id: crypto.randomUUID(), routeId: "shuttle-0", origin: "hwarangdae", season: "semester",
    dayGroup: "mondayToThursday", startDate: "", endDate: "", timeText: "",
  };
}

export function newShuttleDraft(kind: ShuttleDraftInput["kind"]): ShuttleDraftInput {
  const base = { id: crypto.randomUUID(), name: "" };
  return kind === "special"
    ? { ...base, kind, sourceUrl: "", rows: [newSpecialRow()] }
    : { ...base, kind, profiles: [newRegularProfile()] };
}

export function shuttleDraftInput(draft: ShuttleAdminDraft): ShuttleDraftInput {
  return draft.kind === "special"
    ? { ...draft, rows: draft.rows.map(({ times, ...row }) => ({ ...row, timeText: times.join("\n") })) }
    : { ...draft, profiles: draft.profiles.map(({ times, ...profile }) => ({ ...profile, timeText: times.join("\n") })) };
}

function departureTimes(text: string) {
  return text.trim().split(/[\s,]+/).filter(Boolean);
}

export function shuttleDraftFromInput(draft: ShuttleDraftInput): ShuttleAdminDraft {
  return draft.kind === "special"
    ? { ...draft, rows: draft.rows.map(({ timeText, ...row }) => ({ ...row, times: row.mode === "suspend" ? [] : departureTimes(timeText), dates: row.dates.filter(Boolean) })) }
    : { ...draft, profiles: draft.profiles.map(({ timeText, ...profile }) => ({ ...profile, times: departureTimes(timeText) })) };
}

export function ShuttleFilterSelect({ label, value, onChange, options, id, invalid }: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  options: readonly { value: string; label: string }[];
  id?: string;
  invalid?: boolean;
}) {
  return <label className="admin-content-field">
    <span>{label}</span>
    <select id={id} aria-invalid={invalid || undefined} className="min-h-12 min-w-0 rounded-xl border border-[var(--sys-outline)] bg-[var(--sys-surface-lowest)] px-3" value={value} onChange={event => onChange(event.target.value)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}

function mainOrigin(routeId: ShuttleAdminRouteId): ShuttleRegularProfile["origin"] {
  return legacyShuttleOrigins[routeId];
}

function regularOrigins(routeId: ShuttleRegularProfile["routeId"], season: ShuttleRegularProfile["season"]): ShuttleRegularProfile["origin"][] {
  return (Object.keys(originNames) as ShuttleRegularProfile["origin"][]).filter(origin => shuttleRegularOriginAllowed({ routeId, season, origin }));
}

const draftFormId = "shuttle-admin-draft";

function fieldId(field: string, rowId?: string) {
  return rowId ? `${draftFormId}-${rowId}-${field}` : `${draftFormId}-${field}`;
}

export function shuttleIssueFocusId(issue: ShuttleAdminIssue, draft?: ShuttleDraftInput) {
  const field = issue.field?.split(/[.[\]]+/).filter(Boolean).at(-1);
  const normalized = field && /^\d+$/.test(field) ? "dates" : field;
  const date = issue.date;
  if (date && draft?.kind === "special" && (!normalized || normalized === "dates")) {
    const row = draft.rows.find(item => (!issue.rowId || item.id === issue.rowId) && item.dates.includes(date));
    if (row) return specialDateId(row.id, row.dates.indexOf(date));
  }
  return normalized ? fieldId(normalized, issue.rowId) : issue.rowId ? fieldId("row", issue.rowId) : fieldId("name");
}

function specialDateId(rowId: string, dateIndex: number) {
  return fieldId(dateIndex === 0 ? "dates" : `dates-${dateIndex}`, rowId);
}

function isInvalid(issues: ShuttleAdminIssue[], field: string, rowId?: string) {
  return issues.some(issue => issue.rowId === rowId && shuttleIssueFocusId(issue) === fieldId(field, rowId));
}

function DepartureInput({ rowId, value, onChange, invalid }: { rowId: string; value: string; onChange: (value: string) => void; invalid: boolean }) {
  const id = fieldId("times", rowId);
  return <div className="admin-content-field">
    <label htmlFor={id}>출발 시각</label>
    <textarea className="admin-shuttle-times" id={id} rows={3} value={value} onChange={event => onChange(event.target.value)} aria-invalid={invalid || undefined} aria-describedby={`${id}-help`} placeholder="18:40, 19:00" />
    <small id={`${id}-help`}>24시간제 HH:mm 형식으로 쉼표 또는 줄바꿈으로 구분하세요.</small>
  </div>;
}

function SpecialDraftRows({ rows, issues, onChange }: { rows: SpecialInput["rows"]; issues: ShuttleAdminIssue[]; onChange: (rows: SpecialInput["rows"]) => void }) {
  function replaceRow(index: number, update: Partial<SpecialInput["rows"][number]>) {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...update } : row));
  }

  return <div className="admin-shuttle-draft-rows">
    {rows.map((row, index) => <section key={row.id} id={fieldId("row", row.id)} tabIndex={-1} className="admin-shuttle-row">
      <div className="admin-shuttle-row-heading">
        <h4>특별운행 {index + 1}</h4>
        {rows.length > 1 && <Button variant="ghost" className="admin-shuttle-remove" aria-label={`특별운행 ${index + 1} 삭제`} onClick={() => onChange(rows.filter(item => item.id !== row.id))}>행 삭제</Button>}
      </div>
      <div className="admin-shuttle-fields">
        <ShuttleFilterSelect label="노선" id={fieldId("routeId", row.id)} invalid={isInvalid(issues, "routeId", row.id)} options={shuttleRouteOptions} value={row.routeId} onChange={value => replaceRow(index, { routeId: value as ShuttleAdminRouteId })} />
        <ShuttleFilterSelect label="변경 유형" id={fieldId("mode", row.id)} invalid={isInvalid(issues, "mode", row.id)} options={modeOptions} value={row.mode} onChange={value => replaceRow(index, { mode: value as ShuttleSpecialDraftRow["mode"] })} />
      </div>
      <p className="admin-shuttle-origin">출발지 · {shuttleOriginName(mainOrigin(row.routeId))}</p>
      <div className="admin-shuttle-date-group" role="group" aria-label="운행 날짜 (KST)">
        <p>운행 날짜 <small>(KST)</small></p>
        <div className="admin-shuttle-date-grid">
          {row.dates.map((date, dateIndex) => <div key={dateIndex} className="admin-shuttle-date-row">
            <input id={specialDateId(row.id, dateIndex)} aria-label={`운행 날짜 ${dateIndex + 1} (KST)`} type="date" value={date} aria-invalid={issues.some(issue => (!issue.rowId || issue.rowId === row.id) && (issue.date ? issue.date === date && (!issue.field || issue.field === "dates") : issue.field === "dates")) || undefined} onChange={event => replaceRow(index, { dates: row.dates.map((current, currentIndex) => currentIndex === dateIndex ? event.target.value : current) })} />
            {row.dates.length > 1 && <Button variant="ghost" className="admin-shuttle-remove" aria-label={`운행 날짜 ${dateIndex + 1} 삭제`} onClick={() => replaceRow(index, { dates: row.dates.filter((_, currentIndex) => currentIndex !== dateIndex) })}>삭제</Button>}
          </div>)}
        </div>
        <Button variant="ghost" onClick={() => {
          replaceRow(index, { dates: [...row.dates, ""] });
          requestAnimationFrame(() => document.getElementById(specialDateId(row.id, row.dates.length))?.focus());
        }}>운행 날짜 추가</Button>
      </div>
      {row.mode !== "suspend" && <DepartureInput rowId={row.id} value={row.timeText} invalid={isInvalid(issues, "times", row.id)} onChange={value => replaceRow(index, { timeText: value })} />}
      {row.mode === "suspend" && <p>선택한 날짜에 이 노선의 출발편을 운휴로 표시합니다.</p>}
    </section>)}
    <Button variant="secondary" onClick={() => {
      const row = newSpecialRow();
      onChange([...rows, row]);
      requestAnimationFrame(() => document.getElementById(fieldId("routeId", row.id))?.focus());
    }}>특별운행 행 추가</Button>
  </div>;
}

function RegularDraftProfiles({ profiles, issues, onChange }: { profiles: RegularInput["profiles"]; issues: ShuttleAdminIssue[]; onChange: (profiles: RegularInput["profiles"]) => void }) {
  function replaceProfile(id: string, update: Partial<RegularInput["profiles"][number]>) {
    onChange(profiles.map(profile => profile.id === id ? { ...profile, ...update } : profile));
  }

  return <div className="admin-shuttle-draft-rows">
    {profiles.map((profile, index) => <section key={profile.id} id={fieldId("row", profile.id)} tabIndex={-1} className="admin-shuttle-row">
      <div className="admin-shuttle-row-heading">
        <h4>정규 편성 {index + 1}</h4>
        {profiles.length > 1 && <Button variant="ghost" className="admin-shuttle-remove" aria-label={`정규 편성 ${index + 1} 삭제`} onClick={() => onChange(profiles.filter(item => item.id !== profile.id))}>편성 삭제</Button>}
      </div>
      <div className="admin-shuttle-fields">
        <ShuttleFilterSelect label="노선" id={fieldId("routeId", profile.id)} invalid={isInvalid(issues, "routeId", profile.id)} options={shuttleRouteOptions} value={profile.routeId} onChange={value => replaceProfile(profile.id, { routeId: value as ShuttleAdminRouteId, origin: mainOrigin(value as ShuttleAdminRouteId) })} />
        <ShuttleFilterSelect label="출발지" id={fieldId("origin", profile.id)} invalid={isInvalid(issues, "origin", profile.id)} options={regularOrigins(profile.routeId, profile.season).map(origin => ({ value: origin, label: shuttleOriginName(origin) }))} value={profile.origin} onChange={value => replaceProfile(profile.id, { origin: value as ShuttleRegularProfile["origin"] })} />
        <ShuttleFilterSelect label="운행 시즌" id={fieldId("season", profile.id)} invalid={isInvalid(issues, "season", profile.id)} options={seasonOptions} value={profile.season} onChange={value => {
          const season = value as ShuttleRegularProfile["season"];
          const origin = regularOrigins(profile.routeId, season).includes(profile.origin) ? profile.origin : mainOrigin(profile.routeId);
          replaceProfile(profile.id, { season, origin });
        }} />
        <ShuttleFilterSelect label="요일 분류" id={fieldId("dayGroup", profile.id)} invalid={isInvalid(issues, "dayGroup", profile.id)} options={dayGroupOptions} value={profile.dayGroup} onChange={value => replaceProfile(profile.id, { dayGroup: value as ShuttleRegularProfile["dayGroup"] })} />
        <label className="admin-content-field"><span>적용 시작일 (KST)</span><input id={fieldId("startDate", profile.id)} type="date" value={profile.startDate} aria-invalid={isInvalid(issues, "startDate", profile.id) || undefined} onChange={event => replaceProfile(profile.id, { startDate: event.target.value })} /></label>
        <label className="admin-content-field"><span>적용 종료일 (KST)</span><input id={fieldId("endDate", profile.id)} type="date" value={profile.endDate} aria-invalid={isInvalid(issues, "endDate", profile.id) || undefined} onChange={event => replaceProfile(profile.id, { endDate: event.target.value })} /></label>
      </div>
      <DepartureInput rowId={profile.id} value={profile.timeText} invalid={isInvalid(issues, "times", profile.id)} onChange={value => replaceProfile(profile.id, { timeText: value })} />
    </section>)}
    <Button variant="secondary" onClick={() => {
      const profile = newRegularProfile();
      onChange([...profiles, profile]);
      requestAnimationFrame(() => document.getElementById(fieldId("routeId", profile.id))?.focus());
    }}>정규 편성 추가</Button>
  </div>;
}

export function ShuttleScheduleDraftForm({ draft, issues, onChange }: { draft: ShuttleDraftInput; issues: ShuttleAdminIssue[]; onChange: (draft: ShuttleDraftInput) => void }) {
  return <>
    <div className="admin-shuttle-fields">
      <label className={`admin-content-field${draft.kind === "regular" ? " admin-shuttle-full-field" : ""}`}><span>한국어 제목</span><input id={fieldId("name")} value={draft.name} required maxLength={100} aria-invalid={isInvalid(issues, "name") || undefined} onChange={event => onChange({ ...draft, name: event.target.value })} /></label>
      {draft.kind === "special" && <>
        <label className="admin-content-field"><span>영문 제목 (선택)</span><input id={fieldId("nameEn")} value={draft.nameEn ?? ""} maxLength={120} aria-invalid={isInvalid(issues, "nameEn") || undefined} onChange={event => onChange({ ...draft, nameEn: event.target.value })} /></label>
        <label className="admin-content-field admin-shuttle-full-field"><span>공지 원문 URL</span><input id={fieldId("sourceUrl")} type="url" required maxLength={2048} value={draft.sourceUrl} aria-invalid={isInvalid(issues, "sourceUrl") || undefined} onChange={event => onChange({ ...draft, sourceUrl: event.target.value })} /></label>
        <label className="admin-content-field admin-shuttle-full-field"><span>공개 안내 (선택)</span><textarea id={fieldId("description")} rows={2} value={draft.description ?? ""} maxLength={500} aria-invalid={isInvalid(issues, "description") || undefined} onChange={event => onChange({ ...draft, description: event.target.value })} /></label>
      </>}
    </div>
    {draft.kind === "special"
      ? <SpecialDraftRows rows={draft.rows} issues={issues} onChange={rows => onChange({ ...draft, rows })} />
      : <RegularDraftProfiles profiles={draft.profiles} issues={issues} onChange={profiles => onChange({ ...draft, profiles })} />}
  </>;
}
