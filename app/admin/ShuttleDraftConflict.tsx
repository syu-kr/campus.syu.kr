import { Button } from "@/app/components/Button";
import { Modal } from "@/app/components/Modal";
import { legacyShuttleOrigins } from "@/lib/shuttle-regular";
import { dayGroupOptions, modeOptions, seasonOptions, shuttleOriginName, shuttleRouteName, type ShuttleDraftInput } from "./ShuttleScheduleDraftForm";

function fieldList(fields: [string, string | undefined][]) {
  return <dl className="grid gap-2 text-sm">
    {fields.map(([label, value]) => <div key={label}>
      <dt className="font-semibold">{label}</dt>
      <dd className="whitespace-pre-wrap">{value || "—"}</dd>
    </div>)}
  </dl>;
}

function DraftSnapshot({ title, draft }: { title: string; draft: ShuttleDraftInput | null }) {
  return <section className="admin-shuttle-row">
    <h3>{title}</h3>
    {!draft ? <p>저장된 초안이 없습니다.</p> : <>
      {fieldList([
        ["한국어 제목", draft.name],
        ...(draft.kind === "special" ? [
          ["영문 제목", draft.nameEn],
          ["공개 안내", draft.description],
          ["공지 원문 URL", draft.sourceUrl],
        ] satisfies [string, string | undefined][] : []),
      ])}
      {draft.kind === "special" ? draft.rows.map((row, index) => <div className="grid gap-2 border-t border-[var(--sys-outline-variant)] pt-2" key={row.id}>
        <h4>특별운행 {index + 1}</h4>
        {fieldList([
          ["노선", shuttleRouteName(row.routeId)],
          ["출발지", shuttleOriginName(legacyShuttleOrigins[row.routeId])],
          ["변경 유형", modeOptions.find(option => option.value === row.mode)?.label],
          ["운행 날짜 (KST)", row.dates.filter(Boolean).join(" · ")],
          ["출발 시각", row.mode === "suspend" ? "운휴" : row.timeText],
        ])}
      </div>) : draft.profiles.map((profile, index) => <div className="grid gap-2 border-t border-[var(--sys-outline-variant)] pt-2" key={profile.id}>
        <h4>정규 편성 {index + 1}</h4>
        {fieldList([
          ["노선", shuttleRouteName(profile.routeId)],
          ["출발지", shuttleOriginName(profile.origin)],
          ["운행 시즌", seasonOptions.find(option => option.value === profile.season)?.label],
          ["요일 분류", dayGroupOptions.find(option => option.value === profile.dayGroup)?.label],
          ["적용 시작일 (KST)", profile.startDate],
          ["적용 종료일 (KST)", profile.endDate],
          ["출발 시각", profile.timeText],
        ])}
      </div>)}
    </>}
  </section>;
}

export function ShuttleDraftConflict({ latest, mine, trigger, onClose, onUseLatest, onKeepMine }: {
  latest: ShuttleDraftInput | null;
  mine: ShuttleDraftInput;
  trigger: HTMLButtonElement;
  onClose: () => void;
  onUseLatest: () => void;
  onKeepMine: () => void;
}) {
  return <Modal isOpen title="최신 초안과 내 작성본 비교" size="lg" returnFocusTo={trigger} onClose={onClose}>
    <div className="admin-shuttle-review">
      <div className="admin-shuttle-fields">
        <DraftSnapshot title="최신 저장 초안" draft={latest} />
        <DraftSnapshot title="내 작성본" draft={mine} />
      </div>
      <p>{latest
        ? "최신 초안을 불러오면 현재 작성 내용이 사라집니다. 내 작성본을 유지하면 검토한 버전을 기준으로 편집을 계속합니다."
        : "내 작성본을 새 초안으로 저장할 수 있습니다."}</p>
      <div className="admin-content-actions">
        <Button variant="ghost" onClick={onClose}>비교 닫기</Button>
        {latest && <Button variant="secondary" onClick={onUseLatest}>최신 초안 불러오기</Button>}
        <Button onClick={onKeepMine}>{latest ? "내 작성본 유지" : "새 초안으로 계속"}</Button>
      </div>
    </div>
  </Modal>;
}
