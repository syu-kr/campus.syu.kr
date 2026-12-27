# 개발 가이드

SYU CAMPUS 개발, 운영, 배포에 필요한 핵심 정보를 정리한 문서입니다.

## 빠른 시작

### 요구사항

- Node.js 24.24.0 이상, 25 미만 (`package.json`의 `engines`, CI는 24.24.0 사용)
- npm 10.9.4 (`package.json`의 `packageManager`, CI 고정 버전)
- Python 3.11 이상: 크롤러 실행 시 필요

### 설치

```bash
git clone https://github.com/syu-kr/campus.syu.kr.git
cd campus.syu.kr
npm ci
cp .env.example .env.local
npm run dev
```

### 주요 명령어

```bash
npm run dev                       # 개발 서버
npm run lint                      # ESLint
npm run type-check                # TypeScript 검사
npm run check:i18n                # 공개 UI 한국어 하드코딩 검사
npm run check:twa                 # Android TWA 공개 설정 검사
npm run check:unused              # 미사용 파일, export, 의존성 검사
npm run check:python              # Python 문법, 크롤러 유틸·월간 데이터·공휴일 검사
npm run check:graduation          # 졸업요건 데이터 계약 검사
npm run check:curriculum          # 교육과정 데이터 계약 검사
npm run check:curriculum:sources  # 교육과정 원본 PDF 3개 필수 대조 (별도 실행)
npm run check:crawl-data          # 일일 JSON과 manifest 계약 dry-run
npm run test:unit                 # Vitest 단위 테스트
npm run test:notice-recovery:integration # 공지 복구 Firestore·Storage 통합 테스트
npm run test:shuttle:benchmark     # 셔틀 저장 트랜잭션의 모의 읽기·쓰기 측정
npm run build                     # 프로덕션 빌드
npm run check                     # 아래에 설명한 전체 로컬 검사
npm run check:windows             # Windows 로컬 전체 검사, Vitest 워커 1개
npm run generate:announcement-ai  # 공지 AI 요약 메타데이터 생성
npm run pull:crawl-data           # 현재 Pages 일일 데이터 스냅샷 복원
npm run prepare:crawl-data-pages -- OUTPUT_DIR # 새 Pages 배포 아티팩트 준비
npm run rollback:crawl-data -- VERSION OUTPUT_DIR # 롤백 Pages 아티팩트 준비
npm audit --audit-level=moderate  # 의존성 보안 취약점 검사
npm run build:analyze             # 번들 분석
npm run send-daily-notification   # 일일 공지 알림
npm run cleanup-tokens            # 오래된 FCM 토큰 정리
npm run cleanup-expired-firestore # 만료된 Firestore 문서 정리
npm run backfill-meet-participant-expiry # 기존 일정 참여자 expires_at 일회성 보정
npm run notification-lock -- <dedupeKey> # 알림 dedupe lock 조회/복구
```

`npm run check`는 lint → type-check → i18n → TWA → unused → Python → graduation → curriculum → crawl-data → unit test → build 순서로 실행하며 앞 단계가 실패하면 중단합니다. `npm audit`, Python 의존성 감사, 룸메이트/서비스 흐름 Emulator 통합·브라우저 테스트, TWA release 검사는 별도입니다. CI의 설정과 필수 검사는 [`.github/workflows/ci.yml`](./.github/workflows/ci.yml), 기능별 추가 검증은 [문서 색인](./docs/README.md)을 확인합니다. 검사 통과 기록에는 실행한 커밋·도구 버전·명령과 생략한 외부 연동을 함께 남깁니다.

교육과정 원본을 대조할 때는 [Google Drive 경로 설정 방법](./data-source/curriculum/README.md#원본-pdf-검증)에 따라 `npm run check:curriculum:sources`를 별도로 실행합니다. 전체 검사와 CI에서는 기본 경로에 없는 원본의 해시 검사를 건너뜁니다.

Windows 로컬에서는 Git Bash와 ESLint를 함께 실행할 때 발생하는 시간 초과를 줄이기 위해 Vitest 단위 테스트의 동시 작업 수를 가용 논리 프로세서 수의 절반으로 제한합니다(최소 1개, 최대 4개). CI와 별도 통합 테스트에는 이 제한을 적용하지 않습니다.

다른 작업으로 PC 부하가 높을 때는 `npm run check:windows`를 사용합니다. 기존 `npm run check`의 모든 단계를 실행하면서 Windows 로컬의 단위 테스트만 워커 1개로 실행합니다. 이 설정은 해당 명령에서만 적용되며 CI와 다른 운영체제의 워커 수는 바뀌지 않습니다.

### 공지 복구와 셔틀 저장량 별도 검사

기본 `npm run check`에서는 공지 복구 7건과 셔틀 벤치마크 1건을 건너뛴다. 관련 파일을 변경한 PR에서는 [별도 워크플로](./.github/workflows/recovery-shuttle-tests.yml)가 두 명령을 실행한다. Actions에서 수동 실행도 가능하다. 각 명령은 대상 테스트가 생략되면 실패하며 결과를 `output/tests/`에 남긴다.

- `npm run test:notice-recovery:integration`은 Java 21 이상이 필요하다. 첫 실행 시 npm 실행 캐시에 Firebase CLI 15.30.2를 받고 필요한 에뮬레이터를 내려받는다. `demo-syu-notice-recovery` 전용 Firestore와 Storage를 시작해 검사한 뒤 종료한다. 로컬 포트 8351, 9151, 9195, 4515, 4516은 비워 둔다. 운영 프로젝트와 서비스 계정은 전달하지 않으며 학교 수집과 푸시 발송은 모의 처리한다. 이 명령에만 테스트와 준비·정리 단계별 40초 제한을 적용한다. 복구 CLI를 다섯 번 실행하는 테스트에는 자식 프로세스당 최대 60초를 추가로 허용한다.
- `npm run test:shuttle:benchmark`는 가상 차량을 10시간 동안 7.5초 간격으로 관측하고 60초 간격으로 저장하는 상황을 모의 실행한다. 결과는 `output/shuttle-cost.json`에 기록하며 `SHUTTLE_BENCHMARK_OUTPUT`으로 경로를 바꿀 수 있다. `reads`는 저장 트랜잭션이 재시도하거나 실패할 때도 시도마다 수행하는 시간표 버전 조회(`revisionReads`)를 포함한다. 저장 함수 밖의 조회와 실제 Firebase 청구량은 측정 범위에서 제외한다.

## 프로젝트 구조

```text
campus.syu.kr/
├── app/
│   ├── api/                    # Next.js API routes
│   ├── components/             # shared UI components
│   ├── features/               # feature-scoped components and helpers
│   ├── academic/               # 학사
│   ├── campus/                 # 캠퍼스 생활
│   ├── more/                   # 더보기
│   ├── service/notices/        # 서비스 공지 화면
│   ├── layout.tsx
│   ├── page.tsx
│   ├── providers.tsx
│   ├── sw.js/route.ts          # Firebase Messaging service worker
│   └── globals.css
├── lib/
│   ├── api.ts                  # JSON/API fetch helpers
│   ├── crawl-data-contract.ts  # 일일 데이터 manifest 계약
│   ├── fetch-json.ts           # shared JSON fetch utility
│   ├── firebase.ts             # client Firebase Messaging
│   ├── firebaseAdmin.ts        # server Firebase Admin
│   ├── public-transit.ts       # public bus arrival adapter
│   ├── serviceNotices.ts       # service notice parser
│   └── weather.ts              # weather transform helpers
├── public/
│   ├── data/                   # bundled fallback and curated JSON datasets
│   ├── images/
│   ├── service-notices/        # service notice Markdown data
│   └── manifest.json
├── scripts/                    # crawlers and maintenance scripts
├── types/                      # shared TypeScript types
├── firestore.rules             # Firestore client access deny rules
├── firebase.json               # Firebase rules deploy target
├── docs/                       # operational reference docs
└── .github/workflows/          # CI and scheduled data jobs
```

## 아키텍처

- Next.js App Router가 페이지와 API Route를 담당합니다.
- 화면 데이터는 `lib/api.ts`, feature helper, API Route를 통해 가져옵니다.
- 공개 데이터는 `PUBLIC_DATA_BACKEND=firebase`이면 Firebase Storage의 활성 스냅샷, 미설정/`pages`이면 기존 GitHub Pages 스냅샷을 서버에서 읽습니다. 일일 데이터의 원격 조회 실패는 `public/data/*.json` 번들로 복구하며 Firebase에서 Pages로 자동 전환하지 않습니다.
- Firebase 모드의 `/data` rewrite는 build 때 결정되므로 runtime과 같은 backend 값을 지정해 재빌드합니다. 학사 일정·연락처 등 참조 JSON도 검토된 main의 CI 성공 뒤 Firebase에 발행합니다. backend 선택·발행·복구는 [공개 데이터 운영](docs/PUBLIC_DATA_FIREBASE.md)을 따릅니다.
- 외부 API 키가 필요한 요청은 API Route에서 프록시/정규화합니다.
- Firebase Admin은 서버 전용 코드에서만 사용합니다.
- FCM 클라이언트 초기화와 포그라운드 알림은 브라우저에서만 실행합니다.
- 다국어 경로·로케일 함수는 `lib/i18n/routing.ts`, 공통 문구는 `lib/i18n/ko.ts`·`en.ts`에서 관리합니다. 서버 `LocaleProvider`가 영어 사전을 전달하고 클라이언트는 `LocaleContext`의 훅을 사용합니다. [다국어 정책](./docs/I18N_POLICY.md)을 따릅니다.
- 시간표의 공개 데이터 preload·캐시, 모바일 전용 폰트, Sentry 초기화 비용은 [성능 가이드](./PERFORMANCE.md)를 기준으로 점검합니다.

```text
Client UI
  -> TanStack Query
  -> lib/api.ts or app/api/*
  -> Firebase Storage or GitHub Pages snapshot, public/data fallback, Firebase Admin, external APIs
```

## 환경 변수

`.env.example`을 기준으로 `.env.local`을 구성합니다. `NEXT_PUBLIC_*` 값은 브라우저에 노출됩니다. 서비스 계정, 푸시 API 키, 관리자 키는 서버 환경 변수로만 설정하세요. 운영 Firebase Admin 권한은 Vercel Production과 필요한 GitHub Actions secret에만 등록하고, Preview/Development는 별도 프로젝트 또는 제한된 service account를 사용합니다.

### Local/Vercel Runtime Variables

Vercel Project Settings와 로컬 `.env.local`에 필요한 값입니다.

| 이름 | 필수 | 사용처 | 설명 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_KAKAO_MAP_KEY` | 필수 | campus map | Kakao Maps JavaScript SDK 키 |
| `PUBLIC_DATA_SERVICE_KEY` | 필수 | weather, public transit | 공공데이터포털 서비스 키. 서버 전용이므로 `NEXT_PUBLIC_` 접두사를 붙이지 않음 |
| `KMA_NCST_URL` | 필수 | weather | 기상청 초단기 실황 endpoint |
| `KMA_FCST_URL` | 필수 | weather | 기상청 초단기 예보 endpoint |
| `SEOUL_BUS_ARRIVAL_URL` | 필수 | public transit | 서울 버스 도착 endpoint |
| `GYEONGGI_BUS_ARRIVAL_URL` | 필수 | public transit | 경기도 버스 도착 endpoint |
| `SHUTTLE_LOCATION_URL` | 필수 | shuttle | 셔틀 실시간 위치 endpoint |
| `SHUTTLE_PAGE_URL` | 필수 | shuttle | 셔틀 challenge 발급 page |
| `SHUTTLE_REFERER` | 필수 | shuttle | 셔틀 upstream 요청 Referer |
| `SHUTTLE_USER_AGENT` | 필수 | shuttle | 셔틀 upstream 요청 User-Agent |
| `SHUTTLE_CHALLENGE_SALT` | 필수 | shuttle | 공개 challenge 응답 계산값 |
| `LECTURE_TIMETABLE_URL` | 필수 | lecture timetable | 강의 시간표 endpoint |
| `LIBRARY_READING_ROOMS_URL` | 필수 | library | 도서관 열람실 현황 endpoint |
| `OPENAI_API_KEY` | AI 사용 시 필수 | AI server/scripts | OpenAI Project 서비스 계정 키. GitHub Actions와 Vercel은 별도 서비스 계정 키를 사용하고 브라우저에 노출하지 않음 |
| `OPENAI_ANNOUNCEMENT_MODEL` | 선택 | announcement AI summary script | 공지 요약 모델. 기본값 `gpt-5.6-luna` |
| `ANNOUNCEMENT_AI_ENABLED` | 선택 | announcement AI summary script | `false`이면 공지 AI 생성을 명시적으로 중단하고 기존 요약만 보존 |
| `ANNOUNCEMENT_AI_LIMIT` | 선택 | announcement AI summary script | 한 번에 새로 생성할 공지 요약 수, 기본값 `25` |
| `ANNOUNCEMENT_AI_DELAY_MS` | 선택 | announcement AI summary script | API rate limit 보호용 요청 간 대기 시간(ms), 기본값 `2200` |
| `ANNOUNCEMENT_AI_TIMEOUT_MS` | 선택 | announcement AI summary script | OpenAI 요청 timeout(ms), 기본값 `30000` |
| `ANNOUNCEMENT_AI_CHECKPOINT_EVERY` | 선택 | announcement AI summary script | 장시간 백필 중 메타데이터 중간 저장 주기, 기본값 `5` |
| `ANNOUNCEMENT_AI_MAX_RETRIES` | 선택 | announcement AI summary script | OpenAI SDK 재시도 횟수, 기본값 `3` |
| `ANNOUNCEMENT_AI_REFRESH_GENERATION` | 선택 | announcement AI summary script | `true`일 때만 모델/프롬프트 generation fingerprint가 다른 기존 요약을 선택 백필 |
| `ANNOUNCEMENT_AI_REFRESH_SINCE` | 선택 백필 시 필수 | announcement AI summary script | 선택 백필의 최소 공지일. `YYYY-MM-DD` 형식이며 limit과 함께 범위를 제한 |
| `ANNOUNCEMENT_DETAIL_FETCH_ENABLED` | 선택 | announcement AI summary script | 공지 URL 상세 페이지 본문 추출 여부. 기본값 `true`, `false`면 JSON의 기존 본문/메타데이터만 사용 |
| `ANNOUNCEMENT_DETAIL_FETCH_TIMEOUT_MS` | 선택 | announcement AI summary script | 공지 URL 상세 페이지 요청 timeout(ms), 기본값 `12000` |
| `ANNOUNCEMENT_DETAIL_CHANGE_CHECK_ENABLED` | 선택 | announcement AI summary script | 기존 상세 본문 기반 요약의 본문 변경 감지 여부, 기본값 `true` |
| `ANNOUNCEMENT_DETAIL_CHANGE_CHECK_LIMIT` | 선택 | announcement AI summary script | 실행마다 상세 본문 변경을 확인할 기존 요약 수. 기본값은 `ANNOUNCEMENT_AI_LIMIT` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | 필수 | Firebase client | Firebase Web App API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | 필수 | Firebase client | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | 필수 | Firebase client/admin scripts | Firebase project id |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | 필수 | Firebase client | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | 필수 | Firebase client/FCM | Firebase messaging sender id |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | 필수 | Firebase client | Firebase app id |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | 필수 | FCM web push | Web Push VAPID public key |
| `FIREBASE_SERVICE_ACCOUNT` | 필수 | Firebase Admin, notifications, admin APIs | Firebase service account JSON 문자열 |
| `CRAWL_DATA_BASE_URL` | 선택 | Pages 모드 runtime/scripts | Pages 데이터 base URL override. 기본값은 공식 저장소의 GitHub Pages URL이며 Firebase 정상 조회에는 사용하지 않음 |
| `PUSH_API_KEY` | 필수 | `/api/notifications/send`, daily notification | 내부 푸시 발송 API 인증 키 |
| `OPENAI_PUSH_MODEL` | 선택 | daily notification script | 일일 푸시 문구 모델. 기본값 `gpt-5.6-luna` |
| `PUSH_COPY_AI_ENABLED` | 선택 | daily notification script | `false`이면 OpenAI를 호출하지 않고 결정론적 기본 문구 사용 |
| `PUSH_COPY_AI_TIMEOUT_MS` | 선택 | daily notification script | OpenAI 요청 timeout(ms), 기본값 `12000` |
| `PUSH_COPY_AI_MAX_RETRIES` | 선택 | daily notification script | OpenAI SDK 재시도 횟수, 기본값 `2` |
| `OPENAI_ADMIN_MODEL` | 선택 | `/api/admin/submissions/classify` | 관리자 문의 분류 모델. 기본값 `gpt-5.6-luna` |
| `ADMIN_CLASSIFIER_AI_ENABLED` | 선택 | `/api/admin/submissions/classify` | `false`이면 관리자 문의 분류 API가 503 반환 |
| `ADMIN_CLASSIFIER_AI_TIMEOUT_MS` | 선택 | `/api/admin/submissions/classify` | OpenAI 요청 timeout(ms), 기본값 `15000` |
| `ADMIN_CLASSIFIER_AI_MAX_RETRIES` | 선택 | `/api/admin/submissions/classify` | OpenAI SDK 재시도 횟수, 기본값 `2` |
| `RATE_LIMIT_SECRET` | 운영 필수 | public write APIs | 서버리스 공용 rate limit 문서 ID를 HMAC 처리하는 무작위 비밀 값. Production에서는 미등록 시 public write API가 503으로 실패하며, 로컬 개발에서만 `PUSH_API_KEY` fallback을 허용 |
| `ADMIN_UIDS` | 필수 | `/api/admin/*` | 서버 전용. 해당 Firebase 프로젝트의 허용 UID를 쉼표로 구분하며 대소문자를 보존. 비어 있으면 503, 미등록 UID는 403. 이메일 목록은 사용하지 않으며 UID 검사 코드 배포 전에 등록 필요 |
| `API_URL` | Actions 필수, 로컬 선택 | daily notification script | 알림 발송 대상 앱 URL |
| `TOKEN_CLEANUP_DAYS` | 선택 | cleanup tokens script | 오래된 FCM 토큰 삭제 기준 일수, 기본값 `90` |
| `ANALYZE` | 선택 | bundle analyzer | `true`일 때 bundle analyzer 활성화 |

검색 소유권 확인용 `NAVER_SITE_VERIFICATION`·`BING_SITE_VERIFICATION`은 값이 있을 때만 초기 HTML head에 태그를 추가합니다. 등록·검증 절차는 [검색 색인 가이드](./docs/SEARCH_INDEXING_GUIDE.md)를 따릅니다. Sentry는 `NEXT_PUBLIC_SENTRY_DSN`으로 오류 수집 대상을 구성하며, `SENTRY_ORG`·`SENTRY_PROJECT`·`SENTRY_AUTH_TOKEN`은 빌드 업로드 설정입니다. 토큰은 서버/CI secret으로만 관리합니다. 룸메이트의 별도 인증·메일·운영 설정은 [룸메이트 운영 문서](./docs/ROOMMATES.md)를 확인합니다.

### GitHub Actions Secrets

Organization 레포 `syu-kr/campus.syu.kr`의 `Settings -> Secrets and variables -> Actions`에 등록할 값입니다. `GITHUB_TOKEN`은 GitHub가 자동 제공하므로 직접 만들지 않습니다.

| 이름 | 필수 | 사용 워크플로 | 설명 |
| --- | --- | --- | --- |
| `VERCEL_PERSONAL_ACCOUNT_TOKEN` | 필수 | `sync-to-vercel-repo.yml` | 개인 배포 레포 `singhic/syu-campus`에 push 가능한 GitHub fine-grained token. 권한은 해당 repo `Contents: Read and write` |
| `API_URL` | 필수 | `daily-announcement-notification.yml` | 알림 발송 API 호출 대상 URL. 운영 HTTPS 도메인 또는 Vercel production URL이며 GitHub Actions에서 localhost 사용 금지 |
| `FIREBASE_SERVICE_ACCOUNT` | 필수 | `daily-announcement-notification.yml`, `cleanup-expired-firestore.yml` | Firebase Admin service account JSON 문자열 |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | 필수 | `daily-announcement-notification.yml`, `cleanup-expired-firestore.yml` | Firebase Admin 초기화용 project id |
| `PUSH_API_KEY` | 필수 | `daily-announcement-notification.yml` | `/api/notifications/send` 호출 인증 키 |
| `OPENAI_API_KEY` | AI 사용 시 필수 | `crawl-daily.yml`, `daily-announcement-notification.yml`, `student-restaurant.yml` | Actions 전용 OpenAI Project 서비스 계정 키. 공지 요약은 누락 시 degraded, 푸시는 결정론적 기본 문구로 fallback. 만나의집 설정은 [환경 등록 안내](./docs/ENVIRONMENT_REGISTRATION.md)를 따름 |

### GitHub Actions Variables

Organization 레포 `syu-kr/campus.syu.kr`의 `Settings -> Secrets and variables -> Actions -> Variables`에 등록할 값입니다.

| 이름 | 필수 | 사용 워크플로 | 설명 |
| --- | --- | --- | --- |
| `CRAWL_ACADEMIC_NOTICES_URL` | 필수 | `crawl-daily.yml` | 학사공지 목록 page base URL |
| `CRAWL_SCHOLARSHIP_NOTICES_URL` | 필수 | `crawl-daily.yml` | 장학공지 목록 page base URL |
| `CRAWL_CAMPUS_NOTICES_URL` | 필수 | `crawl-daily.yml` | 캠퍼스 생활공지 목록 page base URL |
| `CRAWL_SWUNIV_NOTICES_URL` | 필수 | `crawl-daily.yml` | SW중심대학 공지 목록 page base URL |
| `CRAWL_EVENT_NOTICES_URL` | 필수 | `crawl-daily.yml` | 행사공지 목록 page base URL |
| `CRAWL_DEPARTMENT_COURSE_GUIDE_URL` | 필수 | `crawl-daily.yml` | 수집 대상 학과명을 확인할 공식 교육과정 URL |
| `CRAWL_DEPARTMENT_COLLEGE_EXCLUDE_URLS` | 선택 | `crawl-daily.yml` | 제외할 단과대학 공식 URL. 여러 개는 쉼표로 구분 |
| `CRAWL_DEPARTMENT_NOTICE_QUERY_URLS` | 선택 | `crawl-daily.yml` | `var_page`와 `K` 쿼리를 사용하는 공지판 공식 URL. 여러 개는 쉼표로 구분 |
| `CRAWL_DEPARTMENT_NOTICE_MAX_PAGES` | 선택 | `crawl-daily.yml` | 학과별 공지사항 탐색 페이지 수, 기본값 `3` |
| `CRAWL_DEPARTMENT_NOTICE_SEARCH_TERMS` | 선택 | `crawl-daily.yml` | 학과별 공지사항 내부 검색 키워드. 쉼표로 구분하며 비워두면 `.env.example`에 기재된 8개 검색어 사용 |
| `CRAWL_DEPARTMENT_NOTICE_SEARCH_MAX_PAGES` | 선택 | `crawl-daily.yml` | 학과별 공지사항 검색 결과 탐색 페이지 수, 기본값 `2` |
| `CRAWL_DEPARTMENT_NOTICE_DELAY_SECONDS` | 선택 | `crawl-daily.yml` | 요청 시작 간격(초). 일반 요청 후 최소 0.5초, 검색 요청 후 최소 2.6초를 적용하며 더 큰 설정값은 유지 |
| `CRAWL_CAFETERIA_URL` | 필수 | `crawl-daily.yml` | 학식 메뉴 URL |
| `CRAWL_PHONE_DIRECTORY_URL` | 필수 | `crawl-monthly.yml` | 전화번호 안내 URL |
| `CRAWL_ACADEMIC_SCHEDULE_URL` | 필수 | `crawl-monthly.yml` | 학사일정 URL |
| `VERCEL_DESTINATION_REPO` | 필수 | `sync-to-vercel-repo.yml` | 개인 배포 레포의 `owner/name` |
| `OPENAI_ANNOUNCEMENT_MODEL` | 선택 | `crawl-daily.yml` | 공지 요약 모델. 기본값 `gpt-5.6-luna` |
| `ANNOUNCEMENT_AI_ENABLED` | 선택 | `crawl-daily.yml` | 공지 AI 생성 중단 스위치. `false`이면 기존 요약만 보존 |
| `ANNOUNCEMENT_AI_LIMIT` | 선택 | `crawl-daily.yml` | daily crawl 후 새로 생성할 공지 요약 수 |
| `ANNOUNCEMENT_AI_DELAY_MS` | 선택 | `crawl-daily.yml` | AI API 요청 간 대기 시간(ms) |
| `ANNOUNCEMENT_AI_TIMEOUT_MS` | 선택 | `crawl-daily.yml` | OpenAI 요청 timeout(ms), 기본값 `30000` |
| `ANNOUNCEMENT_AI_CHECKPOINT_EVERY` | 선택 | `crawl-daily.yml` | 장시간 생성 중 중간 저장 주기 |
| `ANNOUNCEMENT_AI_MAX_RETRIES` | 선택 | `crawl-daily.yml` | OpenAI SDK 일시 오류 재시도 횟수 |
| `ANNOUNCEMENT_AI_REFRESH_GENERATION` | 수동 선택 | `crawl-daily.yml` | 선택 백필 활성화. workflow dispatch 입력으로만 사용 |
| `ANNOUNCEMENT_AI_REFRESH_SINCE` | 수동 선택 | `crawl-daily.yml` | 선택 백필 최소 공지일. workflow dispatch 입력으로만 사용 |
| `ANNOUNCEMENT_DETAIL_FETCH_ENABLED` | 선택 | `crawl-daily.yml` | 공지 URL 상세 페이지 본문 추출 여부 |
| `ANNOUNCEMENT_DETAIL_FETCH_TIMEOUT_MS` | 선택 | `crawl-daily.yml` | 공지 URL 상세 페이지 요청 timeout(ms) |
| `ANNOUNCEMENT_DETAIL_CHANGE_CHECK_ENABLED` | 선택 | `crawl-daily.yml` | 기존 상세 본문 기반 요약의 본문 변경 감지 여부 |
| `ANNOUNCEMENT_DETAIL_CHANGE_CHECK_LIMIT` | 선택 | `crawl-daily.yml` | 실행마다 상세 본문 변경을 확인할 기존 요약 수 |

Vercel 런타임 환경 변수는 GitHub Actions Secrets와 별개로 Vercel Project Settings에서 관리합니다.

## 데이터와 API

### 정적 JSON

공지·행사·학과 공지·학식·AI 메타데이터는 GitHub Pages의 `crawl-data/current.json` manifest가 가리키는 동일 버전 파일을 서버에서 조회합니다. 각 파일의 크기와 SHA-256을 검증하고, Pages 조회나 무결성 검증이 실패하면 `public/data/`의 번들 JSON으로 내려갑니다. 브라우저는 `/api/crawl-data/[fileName]`처럼 허용 목록이 적용된 API만 호출합니다.

학사 일정·전화번호·셔틀처럼 일일 크롤링 대상이 아닌 JSON은 기존처럼 `public/data/`에서 조회합니다. `fetchJson`을 사용할 때 `cache: "no-store"`와 `next.revalidate`를 동시에 지정하지 마세요.

`public/data/announcement-ai-metadata.json`은 공지 원문 JSON을 수정하지 않고 AI 요약만 별도 저장합니다. `scripts/generate_announcement_ai_summaries.mjs`는 `.env.local`과 `.env`를 읽고 OpenAI Responses API로 신규·변경 공지만 처리합니다. `OPENAI_API_KEY`가 없거나 개별 호출이 실패하면 source hash가 유효한 기존 요약을 보존하며, 크롤 데이터 배포는 계속됩니다. 공지 JSON 본문이 비어 있으면 `syu.ac.kr` 상세 URL에 접속해 본문 영역을 추출한 뒤 AI 입력으로 사용하며, 상세 페이지를 읽지 못하면 제목/작성자/날짜/URL만으로 낮은 confidence 요약을 생성합니다. 기존 요약은 `id`가 아니라 query/hash를 제거한 공지 상세 URL을 우선 키로 사용하고, 공지 제목/작성자/날짜/본문/canonical URL 해시가 일치할 때만 화면에 병합됩니다. `inputHash`는 공지 내용 변경만 추적하며 모델·프롬프트 변경은 자동 재생성 조건이 아닙니다. 기존 결과의 선택 백필은 `ANNOUNCEMENT_AI_REFRESH_GENERATION=true`, `ANNOUNCEMENT_AI_REFRESH_SINCE`, 실행 limit을 함께 지정한 경우에만 수행합니다.

### 크롤러

GitHub Actions에서 공지, 장학금, 캠퍼스 공지, 학식, 학사 일정, 전화번호 데이터를 갱신합니다. 일일 크롤러는 더 이상 `main`에 데이터 커밋을 push하지 않습니다.

```bash
pip install -r requirements.txt
python scripts/crawl_announcements.py
python scripts/crawl_scholarships.py
python scripts/crawl_campus.py
python scripts/crawl_events.py
python scripts/crawl_department_notices.py
python scripts/crawl_cafeteria.py
python scripts/crawl_schedule.py
python scripts/crawl_phone.py
```

`PUBLIC_DATA_BACKEND=firebase`인 일일 워크플로는 활성 Firebase 스냅샷을 복원하고 아래 2번의 수집·검증·원복을 수행한 뒤 일일 범위만 Firebase에 발행합니다. 다른 범위는 보존하며 내용·상태가 같으면 재발행하지 않습니다. 복구에는 검증된 보존 버전과 `expected_current`가 필요합니다. 상세 절차는 [공개 데이터 운영](docs/PUBLIC_DATA_FIREBASE.md)을 따릅니다.

다음은 `PUBLIC_DATA_BACKEND` 미설정/`pages`인 기존 Pages 모드의 순서입니다.

1. `current.json`이 있으면 현재 스냅샷을 작업 디렉터리로 복원합니다.
2. `npm run crawl:daily`와 `npm run crawl:daily -- --ai-only`로 출처별 실행·검증·원복을 수행합니다. 실패·불완전 경고가 있는 출처는 전체를 이전 검증본으로 복원하며 성공 출처의 갱신은 유지합니다. AI 생성 실패 경고도 기존 AI 파일 전체 보존으로 처리합니다. 기준본 검증·원복·상태 저장 실패는 게시를 중단합니다.
3. 새 버전과 직전 최대 6개 버전을 포함한 Pages 아티팩트를 만들고 각 파일의 크기·SHA-256·출처 상태를 manifest에 기록합니다. 자료가 같아도 실패·회복 상태가 달라지면 게시합니다.
4. 모든 준비가 성공한 아티팩트만 GitHub Pages에 원자적으로 배포합니다.

최초 실행은 `current.json`이 없어도 저장소의 번들 fallback에서 시작합니다. 게시 실패 시 기존 Pages 배포는 바뀌지 않습니다. 문제가 있는 버전으로 전환된 경우 Actions의 `Rollback Crawl Data` 워크플로에 `current.json`의 `retainedVersions` 중 하나를 입력합니다.

```bash
npm run rollback:crawl-data -- 20260724T010203-123456789.1 /tmp/crawl-data-pages
```

Pages 활성화, 최초 게시, 보존·롤백 검증 절차는 [docs/CRAWL_DATA_PAGES.md](./docs/CRAWL_DATA_PAGES.md)를 따릅니다.

### 외부 API

- 날씨: 기상청 단기예보/초단기예보 API
- 대중교통: 서울/경기도 공공데이터 버스 API
- 셔틀 위치: `/bus/shuttle` rewrites를 통해 challenge를 발급받은 뒤 서버 전용 `SHUTTLE_LOCATION_URL` 호출
- 지도: Kakao Maps JavaScript SDK

버스 API 상세는 [docs/BUS_API_GUIDE.md](./docs/BUS_API_GUIDE.md)를 참고하세요.

### Firestore

클라이언트에서 Firestore를 직접 읽거나 쓰지 않습니다. API Route와 Firebase Admin SDK를 통해 접근하며, 보안 규칙은 [docs/FIRESTORE_RULES.md](./docs/FIRESTORE_RULES.md)를 기준으로 유지합니다.

일정·문의·푸시·시간표 공유·룸메이트·rate limit에 사용하는 컬렉션과 만료 정책은 [Firestore 운영 문서](./docs/FIRESTORE_RULES.md)에서 관리합니다. 룸메이트 인증·메일·관리자 접근 계약은 [룸메이트 문서](./docs/ROOMMATES.md)를 함께 따릅니다.

Firestore rules는 저장소 루트의 `firestore.rules`가 기준입니다. 복합 인덱스는 `firestore.indexes.json`에서 관리합니다. 운영 반영 시 rules와 indexes를 함께 배포합니다.

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

## 운영 가용성 점검

운영 주소의 `GET /api/health`는 배포된 Next.js 런타임이 요청에 응답하는지 확인합니다. 정상 응답은 HTTP 200과 `{"status":"ok"}`이며 CDN에 캐시하지 않습니다. 이 엔드포인트는 Firebase나 외부 API를 호출하지 않습니다. 홈 렌더링은 별도 `GET /` 모니터로 확인합니다.

## 배포

개발 원본은 Organization 레포 `syu-kr/campus.syu.kr`입니다. Vercel 연결을 유지하기 위해 배포는 개인 레포 `singhic/syu-campus`를 통해 진행합니다.

배포 흐름:

```text
syu-kr/campus.syu.kr main push
  -> CI: dependency audit, npm run check
  -> Sync to Vercel Repository
  -> singhic/syu-campus main 동기화
  -> Vercel 배포
```

PR에서는 CI만 실행되며 개인 레포 동기화와 Vercel 배포는 실행하지 않습니다.
일일 크롤러는 선택한 backend의 데이터만 갱신하므로 앱 CI·개인 레포 동기화·Vercel 배포를 유발하지 않습니다. Firebase 모드는 Firebase 스냅샷을, 기존 Pages 모드는 Pages 데이터 아티팩트를 발행합니다. 월간 크롤러의 저빈도 정적 데이터 변경은 자동 PR로 제안하고 검토·CI 후 병합합니다.
`sync-to-vercel-repo`의 수동 실행은 `main`만 허용하며, workflow_dispatch/workflow_call 경로는 dependency audit과 `npm run check`를 통과해야 개인 Vercel 레포에 push합니다.

일일·월간 크롤러는 `main` 직접 push나 Ruleset bypass가 필요하지 않도록 구성합니다. GitHub의 실제 Ruleset, Secrets, Pages·Vercel 연결은 저장소 파일 밖의 설정이므로 변경 시 운영자가 별도로 확인합니다.

이 흐름은 워크플로 정의를 설명합니다. 배포 완료 판단에는 동일 커밋의 CI·동기화·Vercel 배포 기록과 운영 기능 점검이 필요합니다. 로컬 빌드, CI 또는 동기화 성공이 운영 배포 성공을 대신하지 않습니다.

배포 전 확인:

```bash
npm audit --audit-level=moderate
npm run check
```

GitHub Actions는 다음 용도로 사용합니다.

- CI: dependency audit, npm run check
- sync-to-vercel-repo: CI 성공 후 개인 Vercel 연결 레포 동기화. 수동/재사용 호출은 dependency audit과 `npm run check` 필수
- daily crawl: 학사공지, 장학공지, 캠퍼스 공지, 학식 갱신 후 변경 시 선택한 backend에 데이터 발행
- monthly crawl: 학사 일정, 전화번호 검증 후 변경 시 PR 생성
- daily notification: 선택한 backend의 학사/장학 공지를 기준일별로 집계하고, 조회 실패 시 번들 fallback으로 일일 공지 푸시 발송. `daily-summary:YYYY-MM-DD` dedupe key로 같은 날 재발송을 차단

알림 발송이 일시 오류로 실패하면 같은 dedupe key의 lock이 `failed` 상태로 남아 재발송을 막습니다. 먼저 상태를 조회한 뒤, 재시도해도 중복 발송이 아닌지 확인하고 실패 lock만 삭제합니다.

```bash
npm run notification-lock -- daily-summary:YYYY-MM-DD
npm run notification-lock -- daily-summary:YYYY-MM-DD --delete-failed
```

## 개발 규칙

- TypeScript strict 모드를 기준으로 작성합니다.
- 라우트별 UI는 해당 route 또는 `app/features/`에 둡니다.
- 여러 화면에서 재사용하는 UI는 `app/components/`에 둡니다.
- 공유 로직은 `lib/`, 공유 타입은 `types/`에 둡니다.
- 운영 데이터에 더미/mock 데이터를 넣지 않습니다.
- 외부 API 실패 시 화면이 빈 상태나 안내 상태로 안전하게 내려가야 합니다.
- 변경 후 `npm audit --audit-level=moderate`와 `npm run check`를 실행합니다.

## 문제 해결

### Firebase 초기화 오류

- `.env.local`의 Firebase 환경 변수를 확인합니다.
- 서버 전용 키가 클라이언트 번들에 들어가지 않도록 확인합니다.
- 환경 변수 변경 후 개발 서버를 재시작합니다.

### 날씨/버스 API 오류

- 공공데이터포털 서비스 키와 API 활용 신청 상태를 확인합니다.
- 서울 버스 API는 XML 응답을 사용합니다.
- 일부 공공 API는 인코딩된 서비스 키가 필요합니다.

### Service Worker 문제

- `/sw.js`가 JavaScript 응답으로 배포되고 Firebase 공개 설정이 주입되는지 확인합니다.
- localhost 또는 HTTPS 환경에서 테스트합니다.
- 브라우저 Application 탭에서 기존 service worker/cache를 정리한 뒤 재시도합니다.

## 최종 업데이트

2026-10-18 — 저장소 코드·package.json·워크플로 기준. 외부 서비스의 현재 설정이나 배포 상태를 검증한 기록은 아닙니다.

## 서비스 흐름 통합 회귀

`npm run test:service-flows:integration`은 문의→관리자 상태 변경, 시간표 공유, Meet 참여, 알림 token/발송 handler, 관리 공지 저장을 실제 Firebase Auth/Firestore Emulator로 검증합니다. FCM transport만 모의 처리하므로 실제 메일·푸시 수신·운영 인덱스·IAM 검증은 아닙니다.

[로컬 demo Emulator 준비](docs/ROOMMATES.md#재현-가능한-검증)를 따라 `demo-syu-roommates`의 Auth 127.0.0.1:9098·Firestore 127.0.0.1:8188을 사용합니다. 운영 환경/서비스 계정을 주입하지 않습니다. 각 테스트가 demo 계정·문서를 초기화하므로 다른 로컬 작업의 Emulator와도 공유하지 않습니다. 기본 `npm run check`에는 포함되지 않는 별도 검사입니다.
