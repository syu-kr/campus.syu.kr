import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const root = process.cwd();
const readJson = (relativePath) =>
  JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
const sourceKeys = ["source-2025", "full-source-2025", "source-2026"];
const localConfig = ".curriculum-sources.local.json";
const { requireSources, sourcePaths } = readSourceOptions();

const ocrData = readJson("data-source/curriculum/curriculum-courses-2025-ocr.json");
const verificationData = readJson(
  "data-source/curriculum/curriculum-course-verifications.json",
);
const verifiedData = readJson("public/data/curriculum-courses-2025-verified.json");
const auditData = readJson("data-source/curriculum/curriculum-courses-2025-audit.json");
const selectionRuleData = readJson(
  "public/data/curriculum-course-selection-rules.json",
);

const errors = [];
const warnings = [];
const coursesById = new Map(ocrData.courses.map((course) => [course.id, course]));
const recordsById = new Map();
const pageCourseIds = new Set(
  (verificationData.verifiedPages ?? []).flatMap((page) =>
    page.courses.map((course) => course.courseId),
  ),
);
const normalizedRecords = verificationData.records.filter(
  (record) => !pageCourseIds.has(record.courseId),
);
for (const page of verificationData.verifiedPages ?? []) {
  if (page.fullSourcePage !== page.sourcePage + 222) {
    errors.push(`전체 요람 페이지 매핑 오류: PAGE ${page.sourcePage}`);
  }
  for (const course of page.courses) {
    normalizedRecords.push({
      courseId: course.courseId,
      action: coursesById.has(course.courseId) ? undefined : "add",
      status: "humanVerified",
      sourcePage: page.sourcePage,
      fullSourcePage: page.fullSourcePage,
      corrections: {
        departmentId: page.departmentId,
        departmentName: page.departmentName,
        majorId: course.majorId ?? page.majorId ?? null,
        category: course.category,
        name: course.name,
        credits: course.credits,
        year: course.year,
        semester: course.semester,
      },
    });
  }
}

for (const record of normalizedRecords) {
  if (recordsById.has(record.courseId)) {
    errors.push(`중복 검증 기록: ${record.courseId}`);
  }
  recordsById.set(record.courseId, record);

  if (!coursesById.has(record.courseId) && record.action !== "add") {
    errors.push(`원본 OCR에 없는 검증 기록: ${record.courseId}`);
  }
  if (coursesById.has(record.courseId) && record.action === "add") {
    errors.push(`기존 OCR 과목을 추가 과목으로 표시함: ${record.courseId}`);
  }
  if (record.status !== "humanVerified") {
    errors.push(`허용되지 않은 검증 상태: ${record.courseId}`);
  }
  if (record.fullSourcePage !== record.sourcePage + 222) {
    errors.push(`전체 요람 페이지 매핑 오류: ${record.courseId}`);
  }
  const requiredFields =
    record.action === "add"
      ? [
          "departmentId",
          "departmentName",
          "category",
          "name",
          "credits",
          "year",
          "semester",
        ]
      : ["name", "credits", "year", "semester"];
  for (const field of requiredFields) {
    if (record.corrections[field] == null) {
      errors.push(`확정값 누락(${field}): ${record.courseId}`);
    }
  }
}

const verifiedIds = new Set(verifiedData.courses.map((course) => course.id));
if (verifiedIds.size !== verifiedData.courses.length) {
  errors.push("검증 완료 데이터에 중복 ID가 있습니다.");
}
for (const id of recordsById.keys()) {
  if (!verifiedIds.has(id)) errors.push(`검증 완료 데이터 누락: ${id}`);
}
for (const course of verifiedData.courses) {
  const record = recordsById.get(course.id);
  if (!record) {
    errors.push(`수동 검증 기록 없이 확정 데이터에 포함됨: ${course.id}`);
    continue;
  }
  if (course.verificationStatus !== "humanVerified") {
    errors.push(`확정 데이터 상태 오류: ${course.id}`);
  }
  for (const [key, value] of Object.entries(record.corrections)) {
    if (course[key] !== value) {
      errors.push(`확정값 병합 오류(${key}): ${course.id}`);
    }
  }
}

if (auditData.summary.totalCourses !== ocrData.courses.length) {
  errors.push("감사 보고서 전체 과목 수가 원본 OCR과 다릅니다.");
}
if (auditData.summary.humanVerified !== recordsById.size) {
  errors.push("감사 보고서 검증 완료 수가 검증 기록과 다릅니다.");
}
if (verifiedData.summary.totalVerifiedCourses !== recordsById.size) {
  errors.push("확정 데이터 요약 수가 검증 기록과 다릅니다.");
}

const metadata = verificationData.metadata;
if (verifiedData.metadata.sourceYear !== "2025") {
  errors.push("확정 교육과정 기준 학년도가 2025가 아닙니다.");
}
const fullyVerifiedDepartmentIds =
  verifiedData.metadata.fullyVerifiedDepartmentIds ?? [];
const expectedFullyVerifiedDepartments = new Map([
  ["nursing_nursing", 81],
  ["ff_computer", 94],
  ["theology_dept", 89],
  ["cf_socialwelfare", 85],
  ["cf_counseling", 90],
  ["cf_artdesign", 58],
  ["cf_english", 42],
  ["cf_earlychildhood", 77],
  ["cf_music", 109],
  ["cf_physical", 67],
  ["cf_aviation", 58],
  ["cf_business", 123],
  ["cf_korean", 63],
  ["ff_ai", 98],
  ["ff_architecture", 130],
  ["ff_animal", 76],
  ["ff_bioconvergence", 73],
  ["ff_chemistry", 110],
  ["ff_datacloud", 74],
  ["ff_foodnutrition", 84],
  ["ff_healthadmin", 70],
  ["pharmacy_pharm", 117],
  ["ff_envdesign", 196],
  ["ff_physicaltherapy", 70],
]);
if (new Set(fullyVerifiedDepartmentIds).size !== fullyVerifiedDepartmentIds.length) {
  errors.push("전체 검증 완료 학과 목록에 중복 ID가 있습니다.");
}
for (const departmentId of fullyVerifiedDepartmentIds) {
  const departmentCourses = verifiedData.courses.filter(
    (course) => course.departmentId === departmentId,
  );
  if (departmentCourses.length === 0) {
    errors.push(`전체 검증 완료 학과의 확정 과목이 없습니다: ${departmentId}`);
  }
  const expectedCount = expectedFullyVerifiedDepartments.get(departmentId);
  if (expectedCount == null) {
    errors.push(`예상하지 않은 전체 검증 완료 학과: ${departmentId}`);
  } else if (departmentCourses.length !== expectedCount) {
    errors.push(
      `전체 검증 완료 학과 과목 수 오류: ${departmentId} (${departmentCourses.length}/${expectedCount})`,
    );
  }
}
for (const departmentId of expectedFullyVerifiedDepartments.keys()) {
  if (!fullyVerifiedDepartmentIds.includes(departmentId)) {
    errors.push(`전체 검증 완료 학과 목록 누락: ${departmentId}`);
  }
}
const selectionGroupIds = new Set();
const groupedCourseIds = new Set();
for (const group of selectionRuleData.exclusiveGroups) {
  if (selectionGroupIds.has(group.id)) {
    errors.push(`중복 과목 선택 규칙 ID: ${group.id}`);
  }
  selectionGroupIds.add(group.id);
  if (!fullyVerifiedDepartmentIds.includes(group.departmentId)) {
    errors.push(`전체 검증 미완료 학과의 과목 선택 규칙: ${group.id}`);
  }
  if (group.courseIds.length < 2) {
    errors.push(`과목 선택 규칙의 과목 수 부족: ${group.id}`);
  }
  for (const courseId of group.courseIds) {
    if (!verifiedIds.has(courseId)) {
      errors.push(`과목 선택 규칙의 확정 과목 ID 오류: ${group.id} -> ${courseId}`);
    } else {
      const course = verifiedData.courses.find((item) => item.id === courseId);
      if (course.departmentId !== group.departmentId) {
        errors.push(`과목 선택 규칙의 학과 ID 불일치: ${group.id} -> ${courseId}`);
      }
    }
    if (groupedCourseIds.has(courseId)) {
      errors.push(`여러 과목 선택 규칙에 포함된 과목: ${courseId}`);
    }
    groupedCourseIds.add(courseId);
  }
}
if (selectionRuleData.exclusiveGroups.length !== 45) {
  errors.push("검증된 상호배타 과목 선택 규칙 수가 45개가 아닙니다.");
}
verifySourceHash(
  "source-2025",
  metadata.sourceFile,
  metadata.sourceSha256,
  "졸업요건 발췌 PDF",
);
verifySourceHash(
  "full-source-2025",
  metadata.fullSourceFile,
  metadata.fullSourceSha256,
  "전체 국문 요람 PDF",
);

const curriculum2026 = readJson("public/data/curriculum-courses-2026-verified.json");
const selectionRules2026 = readJson("public/data/curriculum-course-selection-rules-2026.json");
const requirements2026 = readJson("public/data/graduation-requirements-2026.json");
const departments2026 = new Map(
  requirements2026.departments.map((department) => [department.id, department]),
);
const courses2026 = new Map();
const fullyVerifiedDepartments2026 = curriculum2026.metadata.fullyVerifiedDepartmentIds;
const humanVerified2026 = curriculum2026.courses.filter(
  (course) => course.verificationStatus === "humanVerified",
);
if (
  curriculum2026.metadata.sourceYear !== "2026" ||
  selectionRules2026.metadata.sourceYear !== "2026" ||
  curriculum2026.metadata.sourceSha256 !== requirements2026.metadata.sourceSha256
) {
  errors.push("2026 교육과정 출처 메타데이터 오류");
}
for (const course of curriculum2026.courses) {
  if (!course.id || courses2026.has(course.id)) {
    errors.push(`2026 과목 ID 누락 또는 중복: ${course.id}`);
  }
  courses2026.set(course.id, course);
  const department = departments2026.get(course.departmentId);
  if (!department) {
    errors.push(`2026 과목 학과 ID 오류: ${course.id}`);
  } else if (
    course.majorId != null &&
    !(department.majors ?? []).some((major) => major.id === course.majorId)
  ) {
    errors.push(`2026 과목 세부전공 ID 오류: ${course.id} -> ${course.majorId}`);
  }
  if (!["humanVerified", "needsReview"].includes(course.verificationStatus)) {
    errors.push(`2026 과목 검증 상태 오류: ${course.id}`);
  }
  if (
    !Array.isArray(course.sourcePages) ||
    course.sourcePages.length === 0 ||
    course.sourcePages.some((page) => !Number.isInteger(page) || page < 1 || page > 428)
  ) {
    errors.push(`2026 과목 근거 페이지 오류: ${course.id}`);
  }
  if (course.verificationStatus !== "humanVerified") continue;
  if (
    !course.name?.trim() ||
    !course.category?.trim() ||
    !course.departmentName?.trim() ||
    !Number.isFinite(course.credits) || course.credits < 0 ||
    !Number.isInteger(course.year) || course.year < 1 || course.year > 6 ||
    !Number.isInteger(course.semester) || course.semester < 1 || course.semester > 2
  ) {
    errors.push(`2026 검증 완료 과목 필수값 오류: ${course.id}`);
  }
}
if (
  curriculum2026.summary.totalCourses !== curriculum2026.courses.length ||
  curriculum2026.summary.totalVerifiedCourses !== humanVerified2026.length
) {
  errors.push("2026 교육과정 과목 수 요약 오류");
}
if (new Set(fullyVerifiedDepartments2026).size !== fullyVerifiedDepartments2026.length) {
  errors.push("2026 전체 검증 학과 목록 중복");
}
for (const departmentId of fullyVerifiedDepartments2026) {
  const courses = curriculum2026.courses.filter((course) => course.departmentId === departmentId);
  if (
    !departments2026.has(departmentId) ||
    courses.length === 0 ||
    courses.some((course) => course.verificationStatus !== "humanVerified")
  ) {
    errors.push(`2026 전체 검증 학과의 과목 검증 상태 오류: ${departmentId}`);
  }
}
const reviewedDepartments2026 = curriculum2026.metadata.reviewedDepartmentIds ?? [];
if (new Set(reviewedDepartments2026).size !== reviewedDepartments2026.length) {
  errors.push("2026 전체 페이지 대조 학과 목록 중복");
}
for (const departmentId of reviewedDepartments2026) {
  if (
    !departments2026.has(departmentId) ||
    !curriculum2026.courses.some((course) => course.departmentId === departmentId)
  ) {
    errors.push(`2026 전체 페이지 대조 학과 ID 또는 과목 누락: ${departmentId}`);
  }
}
const groupIds2026 = new Set();
const groupedCourseIds2026 = new Set();
for (const group of selectionRules2026.exclusiveGroups) {
  if (!group.id || groupIds2026.has(group.id)) {
    errors.push(`2026 선택 규칙 ID 누락 또는 중복: ${group.id}`);
  }
  groupIds2026.add(group.id);
  if (!departments2026.has(group.departmentId) || group.courseIds.length < 2) {
    errors.push(`2026 선택 규칙 학과 또는 과목 수 오류: ${group.id}`);
  }
  for (const courseId of group.courseIds) {
    const course = courses2026.get(courseId);
    if (
      !course ||
      course.departmentId !== group.departmentId ||
      course.verificationStatus !== "humanVerified"
    ) {
      errors.push(`2026 선택 규칙의 검증 과목 참조 오류: ${group.id} -> ${courseId}`);
    }
    if (groupedCourseIds2026.has(courseId)) {
      errors.push(`2026 여러 선택 규칙에 포함된 과목: ${courseId}`);
    }
    groupedCourseIds2026.add(courseId);
  }
}
verifySourceHash(
  "source-2026",
  curriculum2026.metadata.sourceFile,
  curriculum2026.metadata.sourceSha256,
  "2026 학부 교육과정 PDF",
);

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exit(1);
}

if (warnings.length > 0) {
  console.warn(warnings.map((warning) => `- ${warning}`).join("\n"));
}

if (requireSources) {
  console.log(`원본 PDF ${sourceKeys.length}개 SHA-256 확인 완료`);
} else {
  for (const key of sourceKeys) {
    if (sourcePaths[key]) console.log(`--${key} 원본 PDF SHA-256 확인 완료`);
  }
}
console.log(
  `교육과정 검증 데이터 확인 완료: 원본 ${ocrData.courses.length}개, 수동 검증 ${recordsById.size}개, 검토 대기 ${auditData.summary.unreviewed}개`,
);
console.log(
  `2026 교육과정 데이터 확인 완료: 전체 ${curriculum2026.courses.length}개, 확정 ${humanVerified2026.length}개, 전체 페이지 대조 학과 ${reviewedDepartments2026.length}개, 전체 검증 학과 ${fullyVerifiedDepartments2026.length}개`,
);

function readSourceOptions() {
  let parsed;
  try {
    parsed = parseArgs({
      options: {
        ...Object.fromEntries(sourceKeys.map((key) => [key, { type: "string" }])),
        "require-sources": { type: "boolean" },
      },
      tokens: true,
    });
  } catch {
    console.error(`원본 PDF 옵션과 경로를 확인하세요. 사용 가능 옵션: --${sourceKeys.join(", --")}, --require-sources`);
    process.exit(1);
  }
  const flags = parsed.tokens.filter((token) => token.kind === "option").map((token) => token.name);
  if (new Set(flags).size !== flags.length) {
    console.error("원본 PDF 옵션은 각각 한 번만 지정하세요.");
    process.exit(1);
  }
  const { "require-sources": requireSources = false, ...overrides } = parsed.values;
  for (const [key, value] of Object.entries(overrides)) {
    if (!value.trim()) {
      console.error(`--${key} 다음에 원본 PDF 경로를 지정하세요.`);
      process.exit(1);
    }
  }
  const local = requireSources ? readLocalSourcePaths() : {};
  return { requireSources, sourcePaths: { ...local, ...overrides } };
}

function readLocalSourcePaths() {
  let local;
  try {
    local = readJson(localConfig);
  } catch (error) {
    if (error.code === "ENOENT") return {};
    console.error(`${localConfig} 파일을 JSON으로 읽을 수 없습니다.`);
    process.exit(1);
  }
  if (
    !local || typeof local !== "object" || Array.isArray(local) ||
    Object.entries(local).some(([key, value]) =>
      !sourceKeys.includes(key) || typeof value !== "string" || !value.trim())
  ) {
    console.error(`${localConfig}의 원본 PDF 설정 키와 경로를 확인하세요.`);
    process.exit(1);
  }
  return local;
}

function verifySourceHash(key, defaultPath, expectedHash, label) {
  if (!defaultPath || !expectedHash) {
    errors.push(`${label} 해시 검증 메타데이터가 누락되었습니다.`);
    return;
  }

  const override = sourcePaths[key];
  const file = path.resolve(root, override ?? defaultPath);
  try {
    if (!fs.statSync(file).isFile()) {
      errors.push(`${label} 파일 경로를 확인하세요 (--${key}).`);
      return;
    }
    const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").toUpperCase();
    if (hash !== expectedHash) {
      errors.push(`${label} 해시가 검증 당시와 다릅니다.`);
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      errors.push(`${label} 원본 파일을 읽을 수 없습니다 (--${key}).`);
    } else if (requireSources || override) {
      errors.push(`${label} 지정한 원본 파일이 없습니다 (--${key}).`);
    } else {
      warnings.push(`${label} 원본 파일이 없어 해시 검사를 건너뜁니다: ${defaultPath}`);
    }
  }
}
