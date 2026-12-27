# 교육과정 제작·검증 자료

2025 OCR 입력, 수동 검증 기록, 감사 결과를 보관한다. 이 파일들은 앱의 런타임 데이터가 아니며 웹 정적 경로로 배포하지 않는다. 원본 PDF 경로·해시·페이지 매핑·검증 메타데이터는 기존 내용 그대로 유지한다.

- `curriculum-courses-2025-ocr.json`: OCR 입력
- `curriculum-course-verifications.json`: 수동 검증 기록
- `curriculum-courses-2025-audit.json`: 감사 결과

`scripts/audit_curriculum_courses.py`, `audit_verified_curriculum_quality.py`, `build_verified_curriculum.py`, `check_curriculum_data.mjs`가 이 위치를 사용한다. 앱에서 사용하는 verified 교육과정·졸업 규칙과 기존 fallback JSON은 계속 `public/data/`에 둔다.

위치 변경은 데이터의 재배포 허가를 확인했다는 뜻이 아니다. 권리·출처 범위는 [NOTICE](../../NOTICE.md)를 따른다.

## 원본 PDF 검증

원본은 비공개 Google Drive에 보관한다. 데스크톱용 Drive에서 파일을 열 수 있는지 확인한 뒤 각 파일의 로컬 경로를 사용한다. 공유 URL, 개인 경로, 원본 PDF는 커밋하거나 PR에 올리지 않는다.

저장소 루트에 Git에서 제외되는 `.curriculum-sources.local.json`을 만들고 아래 예시 경로를 실제 위치로 바꾼다. Windows에서도 `/`를 사용할 수 있다.

```json
{
  "source-2025": "G:/Drive/졸업요건/2025학년도-삼육대학교요람_졸업요건.pdf",
  "full-source-2025": "G:/Drive/졸업요건/★2025학년도-삼육대학교요람_국문수정.pdf",
  "source-2026": "G:/Drive/2026-삼육대학교-학부-교육과정_최종.pdf"
}
```

```sh
npm run check:curriculum:sources
```

이 명령은 교육과정 데이터 검사와 함께 2025년 졸업요건 발췌본·전체 국문 요람, 2026년 학부 교육과정의 SHA-256을 대조한다. 기준값은 각각 `curriculum-course-verifications.json`과 `public/data/curriculum-courses-2026-verified.json`의 메타데이터에 있다. 원본 하나라도 없거나 읽을 수 없거나 해시가 다르면 실패한다. 성공하면 `원본 PDF 3개 SHA-256 확인 완료`가 출력된다. 불일치하면 파일의 판본과 발췌 범위를 먼저 확인한다.

한 번만 검증할 때는 설정 파일 없이 다음과 같이 실행해도 된다. PowerShell에서는 npm에 인자 구분자가 전달되도록 `'--'`의 따옴표를 유지하거나 `npm.cmd`를 사용한다. `--silent`는 npm의 명령 출력에 경로가 표시되는 것을 막는다. 셸 기록에도 경로를 남기지 않으려면 로컬 설정 파일을 사용한다.

```sh
npm --silent run check:curriculum:sources '--' --source-2025 "../원본/발췌.pdf" --full-source-2025 "../원본/전체 요람.pdf" --source-2026 "../원본/교육과정.pdf"
```

파일별로 명령행 옵션, 로컬 설정, 메타데이터의 기본 경로 순으로 적용한다. 상대 경로는 저장소 루트를 기준으로 한다. 지정한 파일이 없을 때 다른 경로로 대체하지 않는다.

`npm run check:curriculum`과 이를 포함하는 `npm run check` 및 CI는 로컬 설정 파일을 읽지 않는다. 기본 경로에 원본이 없으면 해당 파일만 경고 후 건너뛴다. 기본 검사에서도 존재하는 파일의 해시 불일치나 `npm --silent run check:curriculum '--' --source-2026 "../원본/교육과정.pdf"`처럼 명시한 파일의 누락은 오류로 처리한다.
