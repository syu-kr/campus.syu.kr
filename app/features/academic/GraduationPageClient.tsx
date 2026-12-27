"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import clsx from "clsx";

import { Badge } from "@/app/components/Badge";
import { buttonStyles } from "@/app/components/Button";
import { Card } from "@/app/components/Card";
import { Container } from "@/app/components/Container";
import { Icon } from "@/app/components/Icon";
import { ContactModal } from "@/app/components/ContactModal";
import { Modal } from "@/app/components/Modal";
import { useContentTranslation } from "@/app/components/ContentTranslation";
import { useDictionary, useLocale } from "@/app/components/LocaleProvider";
import {
  type ChecklistAnswer,
  type CompletedCreditInput,
  type CreditCategoryKey,
  type EvaluationStatus,
  type GraduationEvaluationResult,
  type GraduationSelection,
  type VerifiedCurriculumCourse,
  type GraduationReferenceData,
  createGraduationModel,
} from "@/lib/graduation-model";
import { localizePath, type Dictionary, type Locale } from "@/lib/i18n";
import { countLabel, formatAcademicCount } from "@/lib/i18n/academic-count";

import {
  buildGraduationShareUrl as buildShareUrl,
  createGraduationSavedState as createSavedState,
  EXPORT_FILE_VERSION,
  getCourseCategoryLabel,
  GRADUATION_STORAGE_KEY as STORAGE_KEY,
  INITIAL_GRADUATION_SELECTION as INITIAL_SELECTION,
  MOBILE_DESKTOP_NOTICE_KEY,
  parseGraduationSavedStateFromHash as parseSavedStateFromHash,
  parseGraduationSavedStatePayload as parseSavedStatePayload,
  SHARE_HASH_PREFIX,
  type ExportedGraduationSavedState as ExportedSavedState,
  type GraduationSavedState as SavedState,
} from "./graduation-persistence";

type GraduationText = Dictionary["pages"]["graduation"];
type PersistenceMessageKey = keyof GraduationText["sidebar"]["messages"];
type GraduationSourceList = ReturnType<ReturnType<typeof createGraduationModel>["getSourcesForSelection"]>;
type ResultItem = GraduationEvaluationResult["creditItems" | "checklistItems"][number];
export default function GraduationPageClient({ snapshot }: { snapshot: GraduationReferenceData }) {
  const model = useMemo(() => createGraduationModel(snapshot), [snapshot]);
  const { getGraduationMetadata, getColleges, getCollegeById, getAvailableDepartments, getDepartmentById, getAvailableMajors, getAvailableAdmissionTypes, getAvailableMajorTracks, getAvailableTransferYears, resolveRequirement, getInputCreditKeys, getChecklistItems, getSourcesForSelection, getVerifiedCurriculumAvailability, getVerifiedCurriculumCourses, summarizeSelectedCourses, getMutuallyExclusiveCourseIds, evaluateGraduation, isCompleteSelection } = model;
  const graduationReference = snapshot.requirements;
  const dictionary = useDictionary();
  const locale = useLocale();
  const text = dictionary.pages.graduation;
  const metadata = getGraduationMetadata();
  const colleges = getColleges();
  const [selection, setSelection] =
    useState<GraduationSelection>(INITIAL_SELECTION);
  const [admissionYearDraft, setAdmissionYearDraft] = useState("");
  const [completedCredits, setCompletedCredits] =
    useState<CompletedCreditInput>({});
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [checklistAnswers, setChecklistAnswers] = useState<
    Record<string, ChecklistAnswer>
  >({});
  const [plans, setPlans] = useState<Record<string, string>>({});
  const [restored, setRestored] = useState(false);
  const [showMobileNotice, setShowMobileNotice] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [pendingProgressAction, setPendingProgressAction] = useState<(() => void) | null>(null);
  const confirmationReturnFocusRef = useRef<HTMLElement | null>(null);
  const [persistenceMessage, setPersistenceMessage] =
    useState<PersistenceMessageKey | null>(null);
  const [shareFallbackUrl, setShareFallbackUrl] = useState("");
  const importFileInputRef = useRef<HTMLInputElement>(null);

  const departments = selection.collegeId
    ? getAvailableDepartments(selection.collegeId)
    : [];
  const majors = selection.departmentId
    ? getAvailableMajors(selection.departmentId)
    : [];
  const admissionTypes = selection.departmentId
    ? getAvailableAdmissionTypes(selection.departmentId, selection.majorId)
    : [];
  const transferYears = selection.admissionType === "departmentTransfer"
    ? getAvailableTransferYears(selection.departmentId, selection.majorId)
    : [];
  const majorTracks =
    selection.departmentId && selection.admissionType
      ? getAvailableMajorTracks(
          selection.departmentId,
          selection.majorId,
          selection.admissionType,
          selection.transferYear,
        )
      : [];
  const selectedCollege = getCollegeById(selection.collegeId);
  const selectedDepartment = getDepartmentById(selection.departmentId);
  const selectedMajor = majors.find((major) => major.id === selection.majorId);
  const requirement = useMemo(() => resolveRequirement(selection), [selection, resolveRequirement]);
  const creditKeys = requirement ? getInputCreditKeys(requirement) : [];
  const checklistItems = getChecklistItems(requirement, selection.departmentId);
  const sources = getSourcesForSelection(selection.departmentId);
  const curriculumAvailability = getVerifiedCurriculumAvailability(
    selection.departmentId,
    selection.admissionYear,
    locale,
    selection.majorId,
  );
  const verifiedCourses = getVerifiedCurriculumCourses(
    selection.departmentId,
    selection.admissionYear,
    selection.majorId,
  );
  const selectedCourseSummary = summarizeSelectedCourses(
    verifiedCourses,
    selectedCourseIds,
  );
  const evaluation = evaluateGraduation(
    requirement,
    completedCredits,
    checklistAnswers,
    selection,
    locale,
  );
  const selectionComplete = isCompleteSelection(selection);
  const publicReferenceContent = useMemo(() => {
    const content: Record<string, string> = { "metadata.sourceTitle": graduationReference.metadata.sourceTitle };
    graduationReference.colleges.forEach((college, index) => {
      content[`colleges.${index}.name`] = college.name;
    });
    graduationReference.departments.forEach((department, index) => {
      if (department.collegeId !== selection.collegeId) return;
      content[`departments.${index}.name`] = department.name;
      if ("warnings" in department) department.warnings?.forEach((warning, warningIndex) => { content[`departments.${index}.warnings.${warningIndex}`] = warning; });
      if ("majors" in department) department.majors?.forEach((major, majorIndex) => {
        content[`departments.${index}.majors.${majorIndex}.name`] = major.name;
      });
    });
    const profileIndex = graduationReference.requirementProfiles.findIndex(profile => profile.id === requirement?.id);
    if (profileIndex >= 0) {
      const profile = graduationReference.requirementProfiles[profileIndex];
      for (const field of ["graduationConditions", "requiredCourses", "warnings"] as const) {
        const values = profile[field];
        if (Array.isArray(values)) values.forEach((value, index) => {
          if (typeof value === "string") content[`requirementProfiles.${profileIndex}.${field}.${index}`] = value;
        });
      }
    }
    return content;
  }, [graduationReference, selection.collegeId, requirement?.id]);
  const referenceTranslation = useContentTranslation({ kind: "graduation", id: "2026" }, publicReferenceContent);
  const supportContent = Object.fromEntries([
    ...sources.flatMap(source => [[`sources.${source.id}.title`, source.title], [`sources.${source.id}.scope`, source.scope]]),
    ...checklistItems.filter(item => !item.id.startsWith("common-")).flatMap(item => [[`rules.${item.id}.label`, item.label], ...(item.description ? [[`rules.${item.id}.description`, item.description]] : [])]),
  ]);
  const supportTranslation = useContentTranslation({ kind: "graduation", id: "support-2026" }, supportContent);
  const publicText = (value: string) => {
    const reference = Object.entries(publicReferenceContent).find(([, original]) => original === value)?.[0];
    if (reference) return referenceTranslation.text(reference, value);
    const support = Object.entries(supportContent).find(([, original]) => original === value)?.[0];
    return support ? supportTranslation.text(support, value) : value;
  };
  const displaySources = sources.map(source => ({ ...source, title: publicText(source.title), scope: publicText(source.scope) }));
  const sharedEvidence = getSharedEvidence(evaluation, displaySources);
  const applySavedState = useCallback((saved: SavedState) => {
    setSelection(saved.selection);
    setAdmissionYearDraft(saved.selection.admissionYear);
    setCompletedCredits(saved.completedCredits);
    setSelectedCourseIds(saved.selectedCourseIds ?? []);
    setChecklistAnswers(saved.checklistAnswers);
    setPlans(saved.plans);
  }, []);

  useEffect(() => {
    let canPersist = true;
    try {
      const sharedState = parseSavedStateFromHash(window.location.hash);
      if (sharedState) {
        applySavedState(sharedState);
        setPersistenceMessage("shareLoaded");
        return;
      }

      let raw: string | null;
      try {
        raw = window.localStorage.getItem(STORAGE_KEY);
      } catch {
        canPersist = false;
        setPersistenceMessage("storageUnavailable");
        return;
      }
      if (raw) {
        applySavedState(parseSavedStatePayload(JSON.parse(raw)));
      }
    } catch {
      if (window.location.hash.includes(SHARE_HASH_PREFIX)) {
        canPersist = false;
        setPersistenceMessage("shareLoadFailed");
      } else {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          canPersist = false;
          setPersistenceMessage("storageUnavailable");
        }
      }
    } finally {
      setRestored(canPersist);
    }
  }, [applySavedState]);

  useEffect(() => {
    if (!restored) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(
          createSavedState(
            selection,
            completedCredits,
            selectedCourseIds,
            checklistAnswers,
            plans,
          ),
        ),
      );
    } catch {
      setPersistenceMessage("storageUnavailable");
    }
  }, [
    checklistAnswers,
    completedCredits,
    plans,
    restored,
    selectedCourseIds,
    selection,
  ]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    let dismissed = false;
    try {
      dismissed =
        window.sessionStorage.getItem(MOBILE_DESKTOP_NOTICE_KEY) === "dismissed";
    } catch {
      // The notice can still be dismissed when browser storage is unavailable.
    }

    if (mediaQuery.matches && !dismissed) {
      setShowMobileNotice(true);
    }
  }, []);

  const resetProgress = () => {
    setCompletedCredits({});
    setSelectedCourseIds([]);
    setChecklistAnswers({});
    setPlans({});
  };

  useEffect(() => {
    if (pendingProgressAction || !confirmationReturnFocusRef.current) return;
    if (confirmationReturnFocusRef.current.isConnected) {
      confirmationReturnFocusRef.current.focus({ preventScroll: true });
    }
    confirmationReturnFocusRef.current = null;
  }, [pendingProgressAction]);

  const confirmProgressReset = (action: () => void, trigger?: HTMLElement) => {
    if (pendingProgressAction) return false;
    const hasProgress =
      Object.values(completedCredits).some((credits) => credits !== undefined) ||
      selectedCourseIds.length > 0 ||
      Object.keys(checklistAnswers).length > 0 ||
      Object.values(plans).some((plan) => plan.trim());
    if (!hasProgress) {
      action();
      return true;
    }
    confirmationReturnFocusRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setPendingProgressAction(() => action);
    return false;
  };

  const updateSelection = (next: Partial<GraduationSelection>, trigger?: HTMLElement) => {
    if (
      Object.entries(next).every(
        ([key, value]) => selection[key as keyof GraduationSelection] === value,
      )
    ) {
      return true;
    }
    return confirmProgressReset(() => {
      setSelection({ ...selection, ...next });
      if (next.admissionYear !== undefined) setAdmissionYearDraft(next.admissionYear);
      resetProgress();
    }, trigger);
  };

  const handleCollegeSelect = (collegeId: string) => {
    if (collegeId === selection.collegeId) return;
    updateSelection({
      ...INITIAL_SELECTION,
      admissionYear: selection.admissionYear,
      collegeId,
      transferYear: undefined,
    });
  };

  const handleDepartmentSelect = (departmentId: string) => {
    if (departmentId === selection.departmentId) return;
    updateSelection({
      departmentId,
      majorId: undefined,
      admissionType: "",
      majorTrack: "",
      transferYear: undefined,
    });
  };

  const commitAdmissionYear = (trigger: HTMLInputElement) => {
    if (
      !/^\d{4}$/.test(admissionYearDraft) ||
      !updateSelection({ admissionYear: admissionYearDraft }, trigger)
    ) {
      setAdmissionYearDraft(selection.admissionYear);
    }
  };

  const handleMobileContinue = () => {
    try {
      window.sessionStorage.setItem(MOBILE_DESKTOP_NOTICE_KEY, "dismissed");
    } catch {
      // Closing the notice does not require browser storage.
    }
    setShowMobileNotice(false);
  };

  const handleMobileBack = () => {
    handleMobileContinue();

    if (window.history.length > 1) {
      window.history.back();
      return;
    }

    window.location.href = localizePath("/academic", locale);
  };

  const handleReset = () => {
    confirmProgressReset(() => {
      setSelection(INITIAL_SELECTION);
      setAdmissionYearDraft("");
      resetProgress();
      setPersistenceMessage(null);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        setPersistenceMessage("storageUnavailable");
      }
      setShareFallbackUrl("");
    });
  };

  const resolveProgressConfirmation = (confirmed: boolean) => {
    const action = pendingProgressAction;
    setPendingProgressAction(null);
    if (confirmed) action?.();
  };

  const getCurrentSavedState = () =>
    createSavedState(
      selection,
      completedCredits,
      selectedCourseIds,
      checklistAnswers,
      plans,
    );

  const handleExport = () => {
    const exported: ExportedSavedState = {
      app: "syu-campus",
      feature: "graduation-self-check",
      version: EXPORT_FILE_VERSION,
      exportedAt: new Date().toISOString(),
      state: getCurrentSavedState(),
    };
    const blob = new Blob([JSON.stringify(exported, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = `syu-campus-graduation-${date}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setShareFallbackUrl("");
    setPersistenceMessage("exported");
  };

  const handleImportFile = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const imported = parseSavedStatePayload(JSON.parse(await file.text()));
      applySavedState(imported);
      setShareFallbackUrl("");
      setPersistenceMessage("imported");
    } catch {
      setPersistenceMessage("importFailed");
    } finally {
      event.target.value = "";
    }
  };

  const handleShareProgress = async () => {
    const url = buildShareUrl(getCurrentSavedState());
    setShareFallbackUrl("");

    try {
      await navigator.clipboard.writeText(url);
      setPersistenceMessage("shareCopied");
    } catch {
      setShareFallbackUrl(url);
      setPersistenceMessage("shareCopyFailed");
    }
  };

  const handleCourseToggle = (courseId: string) => {
    const alreadySelected = selectedCourseIds.includes(courseId);
    const mutuallyExclusiveIds = getMutuallyExclusiveCourseIds(
      verifiedCourses,
      courseId,
    );
    const nextIds = alreadySelected
      ? selectedCourseIds.filter((id) => id !== courseId)
      : [
          ...selectedCourseIds.filter(
            (id) => !mutuallyExclusiveIds.includes(id),
          ),
          courseId,
        ];
    const summary = summarizeSelectedCourses(verifiedCourses, nextIds);

    setSelectedCourseIds(nextIds);
    setCompletedCredits((current) => ({
      ...current,
      ...summary.suggestedCredits,
    }));
  };

  const handleCourseSelectionReset = () => {
    setSelectedCourseIds([]);
    setCompletedCredits((current) => ({
      ...current,
      totalCredits: 0,
      requiredLiberal: 0,
      majorRequired: 0,
      majorElective: 0,
      majorTotal: 0,
    }));
  };

  return (
    <Container size="full" className="max-w-[88rem] pb-safe pt-6 md:pt-8">


      <header className="mb-8">
        <div className="mb-3 flex flex-wrap gap-2">
          <Badge color="yellow">{text.badges.referenceOnly}</Badge>
          <Badge color="gray">
            {text.badges.lastVerifiedPrefix} {metadata.lastVerifiedAt}
          </Badge>
        </div>
        <h1 className="text-3xl font-bold text-neutral-900 md:text-4xl">
          {text.title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-neutral-600 sm:text-base">
          {text.description}
        </p>
      </header>

      {showMobileNotice && (
        <details className="m3-graduation-mobile-notice">
          <summary className="m3-disclosure-trigger">{text.mobileGuidanceLabel}</summary>
          <div>
            <p className="font-semibold">{text.mobileTitle}</p>
            <p>{text.mobileDescription}</p>
            <div className="m3-graduation-notice-actions">
              <button type="button" onClick={(event) => {
                const yearInput = event.currentTarget.closest(".m3-graduation-mobile-notice")?.parentElement?.querySelector<HTMLInputElement>('input[inputmode="numeric"]');
                handleMobileContinue();
                yearInput?.focus({preventScroll:true});
              }} className={buttonStyles("secondary")}>
                {text.dismissGuidanceLabel}
              </button>
              <button type="button" onClick={handleMobileBack} className={buttonStyles("ghost")}>
                {text.mobileBack}
              </button>
            </div>
          </div>
        </details>
      )}
      <details className="m3-graduation-source-notice border text-sm leading-6">
        <summary className="m3-disclosure-trigger">{text.sourceGuidanceLabel}</summary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-5xl">
            {text.sourceNoticePrefix}
            <span lang={referenceTranslation.lang}>{publicText(metadata.sourceTitle)}</span>
            {text.sourceNoticeSuffix}
          </p>
          <button
            type="button"
            onClick={() => setIsContactOpen(true)}
            className={buttonStyles("secondary")}
          >
            {text.contactWrongInfo}
          </button>
        </div>
      </details>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-8">
        <div className="space-y-6">
          <Section
            title={text.sections.selectionTitle}
            description={text.sections.selectionDescription}
          >
            <FieldLabel label={text.labels.admissionYear}>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={admissionYearDraft}
                onChange={(event) =>
                  setAdmissionYearDraft(
                    event.target.value.replace(/\D/g, "").slice(0, 4),
                  )
                }
                onBlur={(event) => commitAdmissionYear(event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
                placeholder={text.placeholders.admissionYear}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
              <p className="mt-2 text-xs leading-5 text-neutral-500">
                {text.helps.admissionYear}
              </p>
            </FieldLabel>

            <ChoiceGroup
              label={text.labels.college}
              emptyMessage={text.empty.admissionYearFirst}
              disabled={!selection.admissionYear}
            >
              {colleges.map((college) => (
                <ChoiceButton
                  key={college.id}
                  selected={selection.collegeId === college.id}
                  title={publicText(college.name)}
                  onClick={() => handleCollegeSelect(college.id)}
                />
              ))}
            </ChoiceGroup>

            <ChoiceGroup
              label={text.labels.department}
              hidden={!selection.admissionYear}
              emptyMessage={text.empty.collegeFirst}
              disabled={departments.length === 0}
            >
              {departments.map((department) => (
                <ChoiceButton
                  key={department.id}
                  selected={selection.departmentId === department.id}
                  title={publicText(department.name)}
                  description={
                    department.majors?.length
                      ? text.helps.majorRequired
                      : undefined
                  }
                  onClick={() => handleDepartmentSelect(department.id)}
                />
              ))}
            </ChoiceGroup>

            {majors.length > 0 && (
              <ChoiceGroup label={text.labels.detailMajor}>
                {majors.map((major) => (
                  <ChoiceButton
                    key={major.id}
                    selected={selection.majorId === major.id}
                    title={publicText(major.name)}
                    onClick={() => {
                      if (major.id === selection.majorId) return;
                      updateSelection({
                        majorId: major.id,
                        admissionType: "",
                        majorTrack: "",
                        transferYear: undefined,
                      });
                    }}
                  />
                ))}
              </ChoiceGroup>
            )}

            <ChoiceGroup
              label={text.labels.admissionType}
              hidden={!selection.collegeId}
              emptyMessage={text.empty.departmentAndMajorFirst}
              disabled={
                !selection.departmentId ||
                (majors.length > 0 && !selection.majorId)
              }
            >
              {admissionTypes.map((type) => (
                <ChoiceButton
                  key={type}
                  selected={selection.admissionType === type}
                  title={text.admissionTypes[type]}
                  onClick={() => {
                    if (type === selection.admissionType) return;
                    updateSelection({
                      admissionType: type,
                      majorTrack: "",
                      transferYear: undefined,
                    });
                  }}
                />
              ))}
            </ChoiceGroup>

            {transferYears.length > 0 && (
              <ChoiceGroup label={text.labels.transferYear}>
                {transferYears.map((year) => (
                  <ChoiceButton
                    key={year}
                    selected={selection.transferYear === year}
                    title={text.labels.transferYearOption.replace("{year}", String(year))}
                    onClick={() => updateSelection({ transferYear: year, majorTrack: "" })}
                  />
                ))}
                <p className="text-xs leading-5 text-neutral-500">{text.helps.transferYear}</p>
              </ChoiceGroup>
            )}

            <ChoiceGroup
              label={text.labels.majorTrack}
              hidden={!selection.departmentId}
              emptyMessage={text.empty.admissionTypeFirst}
              disabled={!selection.admissionType || (transferYears.length > 0 && !selection.transferYear)}
            >
              {majorTracks.map((track) => (
                <ChoiceButton
                  key={track}
                  selected={selection.majorTrack === track}
                  title={text.majorTracks[track]}
                  onClick={() => updateSelection({ majorTrack: track })}
                />
              ))}
            </ChoiceGroup>
          </Section>

          <Section
            title={text.sections.coursesTitle}
            pending={!selection.departmentId || !selection.admissionYear}
            description={text.sections.coursesDescription.replace("{sourceYear}", curriculumAvailability.sourceYear)}
          >
            {!selection.departmentId || !selection.admissionYear ? (
              <EmptyState message={text.empty.courseAvailability} />
            ) : !curriculumAvailability.available ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                {curriculumAvailability.reason}
              </div>
            ) : (
              <div className="space-y-4">
                {curriculumAvailability.reason && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                    {curriculumAvailability.reason}
                  </p>
                )}
                <CurriculumCourseSelector
                  selectionRules={snapshot.selectionRules}
                  courses={verifiedCourses}
                  selectedCourseIds={selectedCourseIds}
                  summary={selectedCourseSummary}
                  text={text}
                  locale={locale}
                  onToggle={handleCourseToggle}
                  onReset={handleCourseSelectionReset}
                />
              </div>
            )}
          </Section>

          <Section
            title={text.sections.creditsTitle}
            pending={!requirement}
            description={text.sections.creditsDescription}
          >
            {!requirement ? (
              <EmptyState message={text.empty.credits} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {creditKeys.map((key) => (
                  <CreditInput
                    key={key}
                    creditKey={key}
                    required={
                      key === "totalCredits"
                        ? requirement.totalCredits
                        : Number(requirement.categories[key] ?? 0)
                    }
                    value={completedCredits[key]}
                    text={text}
                    onChange={(value) =>
                      setCompletedCredits((current) => ({
                        ...current,
                        [key]: value,
                      }))
                    }
                  />
                ))}
              </div>
            )}
          </Section>

          <Section
            title={text.sections.checklistTitle}
            pending={checklistItems.length === 0}
            description={text.sections.checklistDescription}
          >
            {checklistItems.length === 0 ? (
              <EmptyState message={text.empty.checklist} />
            ) : (
              <div className="divide-y divide-[var(--sys-outline-variant)]">
                {checklistItems.map((item) => (
                  <ChecklistField
                    key={item.id}
                    label={publicText(item.label)}
                    description={item.description ? publicText(item.description) : undefined}
                    answer={checklistAnswers[item.id]}
                    plan={plans[item.id] ?? ""}
                    text={text}
                    onAnswer={(answer) =>
                      setChecklistAnswers((current) => ({
                        ...current,
                        [item.id]: answer,
                      }))
                    }
                    onPlan={(plan) =>
                      setPlans((current) => ({ ...current, [item.id]: plan }))
                    }
                  />
                ))}
              </div>
            )}
          </Section>

          <Section
            title={text.sections.resultsTitle}
            pending={!selectionComplete || !requirement}
            description={text.sections.resultsDescription}
          >
            {!selectionComplete || !requirement ? (
              <EmptyState message={text.empty.results} />
            ) : (
              <div className="space-y-5">
                <ResultBanner status={evaluation.overallStatus} text={text} />
                <dl className="grid grid-cols-3 divide-x divide-[var(--sys-outline-variant)]">
                  <SummaryMetric
                    label={text.metrics.totalChecks}
                    value={evaluation.totalCheckCount}
                  />
                  <SummaryMetric
                    label={text.metrics.satisfied}
                    value={evaluation.satisfiedCount}
                    color="green"
                  />
                  <SummaryMetric
                    label={text.metrics.remaining}
                    value={
                      evaluation.totalCheckCount - evaluation.satisfiedCount
                    }
                    color="yellow"
                  />
                </dl>

                {sharedEvidence && (
                  <EvidenceLine
                    item={sharedEvidence}
                    sources={displaySources}
                    text={text}
                    shared
                  />
                )}
                <ul role="list" className="divide-y divide-[var(--sys-outline-variant)]">
                  {evaluation.creditItems.map((item) => (
                    <ResultRow
                      key={item.key}
                      item={item}
                      label={publicText(item.label)}
                      sources={displaySources}
                      sharedEvidence={sharedEvidence}
                      text={text}
                    />
                  ))}
                </ul>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-neutral-900">
                    {text.result.checklistResultTitle}
                  </h3>
                  <ul role="list" className="divide-y divide-[var(--sys-outline-variant)]">
                    {evaluation.checklistItems.map((item) => (
                      <ResultRow
                        key={item.id}
                        item={item}
                        label={publicText(item.label)}
                        sources={displaySources}
                        sharedEvidence={sharedEvidence}
                        text={text}
                      />
                    ))}
                  </ul>
                </div>

                {evaluation.warnings.length > 0 && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                    <p className="text-sm font-semibold text-blue-900">
                      {text.result.additionalCheckTitle}
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm leading-6 text-blue-800">
                      {evaluation.warnings.map((warning) => (
                        <li key={warning}>- {publicText(warning)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Section>

          <Section
            title={text.sections.sourcesTitle}
            description={text.sections.sourcesDescription}
          >
            <ul role="list" className="divide-y divide-[var(--sys-outline-variant)]">
              {displaySources.map((source) => (
                <li key={source.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-neutral-900">
                        {source.title}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-neutral-500">
                        {source.scope}
                      </p>
                    </div>
                    <Badge color="gray">
                      {source.verifiedAt} {text.sources.verifiedSuffix}
                    </Badge>
                  </div>
                  {source.url && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-sm font-semibold text-primary-700 hover:underline"
                    >
                      {text.sources.openOfficialPage}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card hover={false} className="border border-neutral-200">
            <h2 className="text-lg font-bold text-neutral-900">
              {text.sidebar.myConditions}
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <SummaryRow
                label={text.labels.admissionYear}
                value={
                  selection.admissionYear
                    ? `${selection.admissionYear}${text.units.year}`
                    : undefined
                }
              />
              <SummaryRow label={text.labels.college} value={selectedCollege?.name ? publicText(selectedCollege.name) : undefined} />
              <SummaryRow
                label={text.labels.department}
                value={selectedDepartment?.name ? publicText(selectedDepartment.name) : undefined}
              />
              <SummaryRow label={text.labels.major} value={selectedMajor?.name ? publicText(selectedMajor.name) : undefined} />
              <SummaryRow
                label={text.labels.admissionType}
                value={
                  selection.admissionType
                    ? text.admissionTypes[selection.admissionType]
                    : undefined
                }
              />
              <SummaryRow
                label={text.labels.majorTrack}
                value={
                  selection.majorTrack
                    ? text.majorTracks[selection.majorTrack]
                    : undefined
                }
              />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleReset}
                className={buttonStyles("secondary")}
              >
                {text.sidebar.reset}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!requirement}
                className={buttonStyles("secondary")}
              >
                {text.sidebar.print}
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className={buttonStyles("secondary")}
              >
                {text.sidebar.exportPlan}
              </button>
              <button
                type="button"
                onClick={() => importFileInputRef.current?.click()}
                className={buttonStyles("secondary")}
              >
                {text.sidebar.importPlan}
              </button>
            </div>
            <input
              ref={importFileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => void handleShareProgress()}
              disabled={!selectionComplete}
              className={buttonStyles("primary", "mt-2 w-full")}
            >
              {text.sidebar.shareProgress}
            </button>
            {persistenceMessage && (
              <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs leading-5 text-neutral-600">
                {text.sidebar.messages[persistenceMessage]}
              </p>
            )}
            {shareFallbackUrl && (
              <input
                type="text"
                readOnly
                value={shareFallbackUrl}
                aria-label={text.sidebar.shareProgress}
                onFocus={(event) => event.target.select()}
                className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-700"
              />
            )}
          </Card>

          <Card hover={false} className="border border-neutral-200">
            <h2 className="text-lg font-bold text-neutral-900">
              {text.sidebar.principlesTitle}
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
              {text.sidebar.principles.map((principle) => (
                <li key={principle}>- {principle}</li>
              ))}
            </ul>
          </Card>

          <Card
            hover={false}
            className="border border-primary-100 bg-primary-50"
          >
            <h2 className="text-lg font-bold text-neutral-900">
              {text.sidebar.contactTitle}
            </h2>
            <p className="mt-2 text-sm leading-6 text-neutral-600">
              {text.sidebar.contactDescription}
            </p>
            <button
              type="button"
              onClick={() => setIsContactOpen(true)}
              className={buttonStyles("primary", "mt-4 w-full")}
            >
              {text.contactWrongInfo}
            </button>
          </Card>
        </aside>
      </div>

      <Modal
        isOpen={pendingProgressAction !== null}
        onClose={() => resolveProgressConfirmation(false)}
        title={text.changeConfirmTitle}
        description={text.selectionChangeConfirm}
        size="sm"
      >
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className={buttonStyles("secondary")} onClick={() => resolveProgressConfirmation(false)}>{text.cancelChanges}</button>
          <button type="button" className={buttonStyles("danger")} onClick={() => resolveProgressConfirmation(true)}>{text.confirmChanges}</button>
        </div>
      </Modal>
      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
      />
    </Container>
  );
}

function Section({
  title,
  description,
  children,
  pending = false,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  pending?: boolean;
}) {
  if (pending) {
    return (
      <details className="m3-graduation-pending-step">
        <summary className="m3-disclosure-trigger"><h2>{title}</h2></summary>
        <div>
          <p className="text-sm leading-6">{description}</p>
          <div className="mt-4">{children}</div>
        </div>
      </details>
    );
  }
  return (
    <Card hover={false} className="border border-neutral-200">
      <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-neutral-500">{description}</p>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

function FieldLabel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-neutral-900">
        {label}
      </span>
      {children}
    </label>
  );
}

function ChoiceGroup({
  label,
  emptyMessage,
  disabled = false,
  hidden = false,
  children,
}: {
  label: string;
  emptyMessage?: string;
  disabled?: boolean;
  hidden?: boolean;
  children: React.ReactNode;
}) {
  if (hidden) return null;
  return (
    <div className="mt-5 border-t border-neutral-100 pt-5">
      <p className="mb-3 text-sm font-semibold text-neutral-900">{label}</p>
      {disabled ? (
        <p className="m3-graduation-next-condition text-sm">{emptyMessage ?? ""}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {children}
        </div>
      )}
    </div>
  );
}

function ChoiceButton({
  selected,
  title,
  description,
  onClick,
}: {
  selected: boolean;
  title: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={clsx(
        "grid grid-cols-[minmax(0,1fr)_auto] content-center rounded-lg border p-3 text-left transition",
        selected
          ? "border-primary-500 bg-primary-50 ring-2 ring-primary-100"
          : "border-neutral-200 hover:border-primary-300 hover:bg-primary-50/40",
      )}
    >
      <span lang={/\p{Script=Hangul}/u.test(title) ? "ko" : undefined} className="wrap-anywhere font-semibold text-neutral-900">{title}</span>
      {description && (
        <span lang={/\p{Script=Hangul}/u.test(description) ? "ko" : undefined} className="col-start-1 mt-1 wrap-anywhere text-xs text-neutral-500">
          {description}
        </span>
      )}
      {selected && <Icon name="check-circle" size={20} className="col-start-2 row-span-2 row-start-1 ml-2 self-center text-primary-700" />}
    </button>
  );
}

function CurriculumCourseSelector({
  selectionRules,
  courses,
  selectedCourseIds,
  summary,
  text,
  locale,
  onToggle,
  onReset,
}: {
  selectionRules: GraduationReferenceData["selectionRules"];
  courses: VerifiedCurriculumCourse[];
  selectedCourseIds: string[];
  summary: ReturnType<ReturnType<typeof createGraduationModel>["summarizeSelectedCourses"]>;
  text: GraduationText;
  locale: Locale;
  onToggle: (courseId: string) => void;
  onReset: () => void;
}) {
  const [query, setQuery] = useState("");
  const courseTranslation = useContentTranslation({ kind: "graduation", id: "curriculum-2026" }, Object.fromEntries(courses.map(course => [`courses.${course.id}.name`, course.name])));
  const conflictGroups = selectionRules.exclusiveGroups.filter(group => summary.conflicts.some(conflict => conflict.groupLabel === group.label));
  const groupTranslation = useContentTranslation({ kind: "graduation", id: "support-2026" }, Object.fromEntries(conflictGroups.map(group => [`selectionGroups.${group.id}.label`, group.label])));
  const searchLocale = locale === "ko" ? "ko" : "en-US";
  const normalizedQuery = query.trim().toLocaleLowerCase(searchLocale);
  const filteredCourses = courses.filter(
    (course) =>
      !normalizedQuery ||
      course.name.toLocaleLowerCase(searchLocale).includes(normalizedQuery) ||
      course.category.toLocaleLowerCase(searchLocale).includes(normalizedQuery),
  );
  const groupedCourses = new Map<string, VerifiedCurriculumCourse[]>();
  for (const course of filteredCourses) {
    const label = text.courses.groupLabel
      .replace("{year}", String(course.year))
      .replace("{semester}", String(course.semester));
    groupedCourses.set(label, [...(groupedCourses.get(label) ?? []), course]);
  }
  const groups = Array.from(groupedCourses);

  return (
    <div className="space-y-5">
      <FieldLabel label={text.placeholders.courseSearch}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
        />
      </FieldLabel>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold text-neutral-900">
            {text.courses.verifiedPrefix} {formatAcademicCount(courses.length, text.courses.countSuffix)}
          </p>
          <button
            type="button"
            onClick={onReset}
            disabled={selectedCourseIds.length === 0}
            className={buttonStyles("secondary")}
          >
            {text.courses.reset}
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-y-3 border-y border-[var(--sys-outline-variant)] py-3 sm:grid-cols-4">
          <CourseSummaryMetric
            label={text.courses.selectedCourses}
            value={summary.courseCount}
            unit={text.units.item}
          />
          <CourseSummaryMetric
            label={text.courses.selectedCredits}
            value={summary.totalCredits}
            unit={text.units.credit}
          />
          <CourseSummaryMetric
            label={text.creditCategories.requiredLiberal}
            value={summary.categoryCredits["교필"] ?? 0}
            unit={text.units.credit}
          />
          <CourseSummaryMetric
            label={text.creditCategories.majorTotal}
            value={
              (summary.categoryCredits["전필"] ?? 0) +
              (summary.categoryCredits["전선"] ?? 0)
            }
            unit={text.units.credit}
          />
        </dl>
        <div className="mt-3 space-y-1 text-xs leading-5 text-neutral-600">
          <p>{text.courses.description}</p>
          <p>{text.courses.autoApply}</p>
        </div>
      </div>

      {summary.conflicts.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">{text.courses.duplicateTitle}</p>
          <ul className="mt-2 space-y-1 text-xs leading-5">
            {summary.conflicts.map((conflict) => (
              <li key={conflict.groupLabel}>
                - {groupTranslation.text(`selectionGroups.${conflictGroups.find(group => group.label === conflict.groupLabel)?.id}.label`, conflict.groupLabel)}: {conflict.courseIds.map(id => { const course = courses.find(item => item.id === id); return course ? `${courseTranslation.text(`courses.${id}.name`, course.name)} (${course.year}-${course.semester})` : ""; }).filter(Boolean).join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {groups.length === 0 ? (
        <EmptyState message={text.empty.courseSearch} />
      ) : (
        <div className="space-y-5">
          {groups.map(([label, groupCourses]) => (
            <div key={label}>
              <p className="mb-2 text-sm font-semibold text-neutral-900">
                {label}
              </p>
              <div className="grid gap-x-4 sm:grid-cols-2 2xl:grid-cols-3">
                {groupCourses.map((course) => {
                  const selected = selectedCourseIds.includes(course.id);
                  return (
                    <button
                      key={course.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onToggle(course.id)}
                      className={clsx(
                        "flex items-center justify-between gap-2 border-t border-neutral-200 px-2 py-3 text-start transition-colors",
                        selected
                          ? "bg-[var(--sys-secondary-container)]"
                          : "hover:bg-[var(--sys-surface-low)]",
                      )}
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="block text-sm font-semibold text-neutral-900">
                          {courseTranslation.text(`courses.${course.id}.name`, course.name)}
                        </span>
                        <span className="mt-1 block text-xs text-neutral-500">
                          {getCourseCategoryLabel(text, course.category)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 whitespace-nowrap text-xs font-medium tabular-nums">
                        {selected && <Icon name="check-circle" size={20} className="text-primary-700" />}
                        {formatAcademicCount(course.credits, text.units.credit)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CourseSummaryMetric({
  label,
  value,
  unit,
}: {
  label: string;
  value: number;
  unit: GraduationText["units"]["credit" | "item"];
}) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1 border-[var(--sys-outline-variant)] px-2 text-center even:border-l sm:not-first:border-l">
      <dt className="text-xs text-balance text-neutral-600">{label}</dt>
      <dd className="font-bold text-neutral-900 tabular-nums">
        {formatAcademicCount(value, unit)}
      </dd>
    </div>
  );
}

function CreditInput({
  creditKey,
  required,
  value,
  text,
  onChange,
}: {
  creditKey: CreditCategoryKey | "totalCredits";
  required: number;
  value?: number;
  text: GraduationText;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col">
      <span className="block text-sm font-semibold text-neutral-900">
        {text.creditCategories[creditKey]}
      </span>
      <span className="mt-1 mb-2 text-xs text-neutral-500">
        {text.result.requiredCredits.replace("{required}", String(required))}
      </span>
      <span className="relative mt-auto">
        <input
          type="number"
          min="0"
          inputMode="decimal"
          value={value ?? ""}
          onChange={(event) =>
            onChange(
              event.target.value === ""
                ? undefined
                : Number(event.target.value),
            )
          }
          placeholder="0"
          className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 pr-12 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500">
          {countLabel(value, text.units.credit)}
        </span>
      </span>
    </label>
  );
}

function ChecklistField({
  label,
  description,
  answer,
  plan,
  text,
  onAnswer,
  onPlan,
}: {
  label: string;
  description?: string;
  answer?: ChecklistAnswer;
  plan: string;
  text: GraduationText;
  onAnswer: (answer: ChecklistAnswer) => void;
  onPlan: (plan: string) => void;
}) {
  const choices: Array<{ value: ChecklistAnswer; label: string }> = [
    { value: "satisfied", label: text.checklist.satisfied },
    { value: "incomplete", label: text.checklist.incomplete },
  ];

  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <p className="font-semibold text-neutral-900">{label}</p>
      {description && (
        <p className="mt-1 text-xs leading-5 text-neutral-500">{description}</p>
      )}
      <p className="mt-1 text-xs leading-5 text-neutral-500">{text.checklist.requiredHint}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            onClick={() => onAnswer(choice.value)}
            aria-pressed={answer === choice.value}
            className={clsx(
              "inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition",
              answer === choice.value
                ? "border-primary-500 bg-primary-50 text-primary-700"
                : "border-neutral-200 text-neutral-600 hover:bg-neutral-50",
            )}
          >
            {choice.label}
            {answer === choice.value && <Icon name="check-circle" size={18} />}
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block text-xs font-semibold text-neutral-700">
          <span className="sr-only">{label}: </span>
          {text.placeholders.checklistPlan}
        </span>
        <input
          type="text"
          translate="no"
          value={plan}
          onChange={(event) => onPlan(event.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
        />
      </label>
    </div>
  );
}

function ResultBanner({
  status,
  text,
}: {
  status: EvaluationStatus;
  text: GraduationText;
}) {
  const config =
    status === "short"
      ? {
          title: text.banners.shortTitle,
          description: text.banners.shortDescription,
          className: "border-red-200 bg-red-50 text-red-900",
        }
      : status === "checkRequired"
        ? {
            title: text.banners.checkRequiredTitle,
            description: text.banners.checkRequiredDescription,
            className: "border-amber-200 bg-amber-50 text-amber-900",
          }
        : {
            title: text.banners.satisfiedTitle,
            description: text.banners.satisfiedDescription,
            className: "border-green-200 bg-green-50 text-green-900",
          };

  return (
    <div className={clsx("rounded-lg border p-4", config.className)}>
      <p className="font-bold">{config.title}</p>
      <p className="mt-1 text-sm leading-6">{config.description}</p>
    </div>
  );
}

function SummaryMetric({
  label,
  value,
  color = "blue",
}: {
  label: string;
  value: number;
  color?: "blue" | "green" | "yellow";
}) {
  const colors = {
    blue: "text-primary-700",
    green: "text-green-700",
    yellow: "text-amber-700",
  };
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1 px-1 text-center">
      <dt className="text-xs text-balance text-neutral-600">{label}</dt>
      <dd className={clsx("text-xl font-bold tabular-nums", colors[color])}>
        {value}
      </dd>
    </div>
  );
}

function evidenceKey(item: ResultItem) {
  return JSON.stringify([item.sourceIds, item.sourcePages ?? []]);
}

function getSharedEvidence(evaluation: GraduationEvaluationResult, sources: GraduationSourceList) {
  const items = [...evaluation.creditItems, ...evaluation.checklistItems];
  const known = new Set(sources.map(source => source.id));
  // An item without a resolvable source must not inherit another item's evidence.
  if (items.some(item => !item.sourceIds.length || item.sourceIds.some(id => !known.has(id)))) return;

  const counts = new Map<string, number>();
  let shared: ResultItem | undefined;
  let max = 1;
  for (const item of items) {
    const key = evidenceKey(item);
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count > max) {
      shared = item;
      max = count;
    }
  }
  return shared;
}

function ResultRow({
  item,
  label,
  sources,
  sharedEvidence,
  text,
}: {
  item: ResultItem;
  label: string;
  sources: GraduationSourceList;
  sharedEvidence?: ResultItem;
  text: GraduationText;
}) {
  const statusLabel = "shortage" in item && item.status === "short"
    ? text.result.creditShortage.replace("{shortage}", formatAcademicCount(item.shortage, text.units.credit))
    : getEvaluationStatusLabel(item.status, text);
  const detail = "required" in item
    ? text.result.requiredInput
        .replace("{required}", String(item.required))
        .replace("{completed}", String(item.completed))
    : `${text.result.answerPrefix} ${formatChecklistAnswer(item.answer, text)}`;

  return (
    <li className="py-3 text-sm first:pt-0 last:pb-0">
      <div className="flex flex-col items-start gap-x-3 gap-y-1 sm:flex-row sm:justify-between">
        <p className="min-w-0 wrap-anywhere font-semibold text-neutral-900">{label}</p>
        <Badge color={getEvaluationBadgeColor(item.status)} className="shrink-0 sm:max-w-2/5">{statusLabel}</Badge>
      </div>
      <p className="mt-1 text-xs text-neutral-600">{detail}</p>
      {(!sharedEvidence || evidenceKey(item) !== evidenceKey(sharedEvidence)) && (
        <EvidenceLine item={item} sources={sources} text={text} />
      )}
    </li>
  );
}

function EvidenceLine({
  item: { sourceIds, sourcePages },
  sources,
  shared = false,
  text,
}: {
  item: ResultItem;
  sources: GraduationSourceList;
  shared?: boolean;
  text: GraduationText;
}) {
  const sourceMap = new Map(sources.map((source) => [source.id, source]));
  const matchedSources = sourceIds
    .map((id) => sourceMap.get(id))
    .filter((source): source is GraduationSourceList[number] => Boolean(source));

  if (matchedSources.length === 0) return null;

  return (
    <p className={clsx(!shared && "mt-1", "text-xs leading-5 text-neutral-500")}>
      {shared ? text.result.sharedEvidencePrefix : text.result.evidencePrefix}{" "}
      {matchedSources
        .map(
          (source) =>
            `${source.title} (${source.verifiedAt} ${text.sources.verifiedSuffix})`,
        )
        .join(", ")}
      {sourcePages?.length ? ` · ${text.sources.pagesPrefix}: ${sourcePages.join(", ")}` : ""}
    </p>
  );
}

function formatChecklistAnswer(
  answer: ChecklistAnswer | undefined,
  text: GraduationText,
) {
  if (!answer) return text.result.answerUnknown;

  return text.checklist[answer];
}

function getEvaluationStatusLabel(
  status: EvaluationStatus,
  text: GraduationText,
) {
  if (status === "satisfied") return text.result.satisfied;
  if (status === "short") return text.result.incomplete;
  return text.result.checkRequired;
}

function getEvaluationBadgeColor(status: EvaluationStatus) {
  if (status === "satisfied") return "green";
  if (status === "short") return "red";
  return "yellow";
}

function SummaryRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[var(--sys-on-surface-variant)]">{label}</span>
      <span lang={value && /\p{Script=Hangul}/u.test(value) ? "ko" : undefined} className="text-right font-semibold text-neutral-900">
        {value || "-"}
      </span>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-4 py-6 text-center text-sm text-[var(--sys-on-surface-variant)]">
      {message}
    </div>
  );
}
