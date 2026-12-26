# Environment Registration Guide

이 문서는 외부 호출 URL과 민감 값을 코드에서 빼고 어디에 등록해야 하는지 정리합니다. 실제 URL 값은 이 문서에 적지 않습니다.

셔틀 발행과 공지 푸시의 새 예약 설정 및 격리 검증은 [예약 작업 전환 가이드](ACTIONS_SCHEDULE_RECOVERY.md)를 참조합니다.

격리된 Cloud Run 수신기의 `DAILY_PUSH_SHADOW_SOURCE_SHA`에는 빌드에 사용한 Git 커밋 전체 40자(소문자)를 등록합니다. 미설정 시 `VERCEL_GIT_COMMIT_SHA`를 사용합니다. 유효한 SHA가 없으면 관찰기는 해당 수신을 전환 근거로 인정하지 않습니다.

2026-10-18 기준 `.env.example`, 설정을 읽는 코드와 `.github/workflows/`를 대조했습니다. 이 문서는 등록 계약이며 실제 Vercel·GitHub·Firebase 설정, 계정·요금제와 운영 배포의 확인 기록은 아닙니다. 민감 값이나 실제 `.env.local` 내용은 공개 문서에 넣지 않습니다.

## Vercel Project Environment Variables

등록 위치:

`Vercel Dashboard -> syu-campus Project -> Settings -> Environment Variables`

환경별 등록 원칙:

- 운영 데이터에 접근하는 민감 값은 `Production`에만 등록합니다.
- `Preview`, `Development`에는 별도 Firebase 프로젝트, 제한된 service account, 별도 `PUSH_API_KEY`, 별도 `RATE_LIMIT_SECRET`을 사용합니다.
- 공개 값과 외부 공개 API endpoint도 가능하면 환경별로 분리합니다. 같은 값을 써야 하는 경우에만 여러 환경에 체크합니다.
- Vercel Preview에 운영 `FIREBASE_SERVICE_ACCOUNT`를 등록하지 않습니다.

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `PUBLIC_DATA_SERVICE_KEY` | 필수 | 공공데이터포털 서비스 키. 서버 전용이므로 `NEXT_PUBLIC_`를 붙이지 않습니다. |
| `KMA_NCST_URL` | 필수 | 기상청 초단기 실황 endpoint |
| `KMA_FCST_URL` | 필수 | 기상청 초단기 예보 endpoint |
| `SEOUL_BUS_ARRIVAL_URL` | 필수 | 서울 버스 도착 endpoint |
| `GYEONGGI_BUS_ARRIVAL_URL` | 필수 | 경기도 버스 도착 endpoint |
| `SHUTTLE_LOCATION_URL` | 필수 | 셔틀 실시간 위치 POST endpoint. 레거시 HTTP source는 서버에서만 호출 |
| `SHUTTLE_PAGE_URL` | 필수 | 위치 요청용 challenge를 발급하는 페이지 URL |
| `SHUTTLE_REFERER` | 필수 | endpoint 및 page와 동일한 origin의 upstream 요청 Referer |
| `SHUTTLE_USER_AGENT` | 필수 | 셔틀 upstream 요청 User-Agent |
| `SHUTTLE_CHALLENGE_SALT` | 필수 | 공개 클라이언트 challenge 응답 계산값. 서버 환경변수로 관리 |
| `SHUTTLE_TRACE_HEADER_COMPAT_HOST` | 선택 | 자동 추적 헤더를 거부하는 셔틀 원본의 정확한 hostname. 비공개 서버 설정으로 관리하며 미설정 시 헤더 유지 |
| `LECTURE_TIMETABLE_URL` | 필수 | 강의 시간표 endpoint |
| `LIBRARY_READING_ROOMS_URL` | 필수 | 도서관 열람실 현황 endpoint |
| `FIREBASE_SERVICE_ACCOUNT` | 필수 | Firebase Admin service account JSON 문자열. 운영 값은 Production 전용 |
| `MANAGED_CONTENT_STORAGE_BUCKET` | 이미지 사용 시 | 관리자 이미지용 서버 버킷 이름. 미설정이면 기존 `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` 사용. 프로토콜 접두어 제외 |
| `SERVICE_NOTICES_SOURCE` | 이전 후 | 기본 `hybrid`. 공지 import·DB 단독 대조 후 `database`로 전환. 미설정 CI는 고정 원본을 사용 |
| `PUBLIC_DATA_BACKEND` | 이전 후 | 기본 `pages`, 이전 검증 후 `firebase`. build/runtime 같은 값으로 설정하고 재빌드. 기존 `/data` rewrite도 이 값에 따라 생성 |
| `PUBLIC_DATA_STORAGE_BUCKET` | Firebase 데이터 사용 시 | 공개 JSON 서버 버킷 이름. 미설정이면 관리자 버킷·기존 Firebase 버킷 순 fallback. 배포와 Actions에 같은 대상을 지정 |
| `GOOGLE_TRANSLATION_API_KEY` | 자동 영어 사용 시 | Cloud Translation Basic v2 전용 서버 키. 해당 API 사용 제한·할당량·예산 알림을 확인. UI에 공개하지 않음 |
| `CONTENT_TRANSLATION_DAILY_CHARACTERS` | 선택 | 신규 번역 실제 입력의 UTC 일일 예약 한도. 기본 25,000. 공급자 할당량과 별도 |
| `NAVER_SITE_VERIFICATION` | 선택 | 네이버 소유확인 메타태그의 `content` 값. Production에 등록하고 재배포. HTML에서 공개되며 미설정·공백이면 태그 생략 |
| `BING_SITE_VERIFICATION` | 선택 | Bing `msvalidate.01` 메타태그의 `content` 값. Production에 등록하고 재배포. GSC 가져오기·DNS 인증 사용 시 불필요 |
| `CRAWL_DATA_BASE_URL` | 선택 | Pages 모드의 일일 데이터 조회·발행 스크립트 base URL override. 기본 공식 URL 사용 시 등록하지 않으며 Firebase 정상 조회에는 사용하지 않음 |
| `PUSH_API_KEY` | 필수 | 내부 푸시 발송 API 인증 키. 환경별로 별도 값 사용 |
| `RATE_LIMIT_SECRET` | 운영 필수 | 서버리스 인스턴스 간 API rate limit 키를 HMAC 처리하는 32-byte 이상의 무작위 비밀 값. Production에서는 미등록 시 public write API가 실패함 |
| `ROOMMATES_OWNER_KEY_SECRET` | 룸메이트 활성화 시 필수 | 검증된 학교 이메일의 작성자 키를 만드는 독립적인 무작위 32-byte 이상 HMAC 비밀값. 환경별 분리. 미설정이면 룸메이트 인증과 게시판은 503으로 거부 |
| `ROOMMATES_ENABLED` | 선택 | 기본 `false`. 룸메이트 메뉴, 보호 페이지와 API, 사이트 메일 발송과 세션 발급의 전체 제어. 로그아웃과 admin 사고 대응은 유지 |
| `ROOMMATES_WRITES_ENABLED` | 선택 | 기본 `false`. 신규 글과 내용 수정만 제어. 본인 삭제, 모집 완료, 신고와 재인증은 유지 |
| `ROOMMATES_EMAIL_ENABLED` | 선택 | 기본 `false`. 사이트의 새 인증 메일 요청만 제어. 이미 받은 유효 링크의 세션 완료는 유지 |
| `ADMIN_UIDS` | 필수 | 서버 전용. 해당 Firebase 프로젝트에서 소유자를 확인한 관리자 UID를 쉼표로 구분하고 대소문자를 보존. Production·Preview·Development의 프로젝트와 UID를 분리. UID 검사 코드 배포 전에 등록하고 새 배포에 반영해야 하며 미설정 시 관리자 API는 503. 기존 이메일 변수는 권한 판정에 사용하지 않음 |
| `OPENAI_API_KEY` | AI 분류 사용 시 필수 | `/admin` 문의/제보 분류용 Vercel 전용 OpenAI Project 서비스 계정 키. GitHub Actions용 키와 분리 |
| `OPENAI_ADMIN_MODEL` | 선택 | 문의/제보 AI 분류 모델. 기본값 `gpt-5.6-luna` |
| `ADMIN_CLASSIFIER_AI_ENABLED` | 선택 | 문의/제보 AI 분류 중단 스위치. `false`이면 분류 API가 503 반환 |
| `ADMIN_CLASSIFIER_AI_TIMEOUT_MS` | 선택 | 문의/제보 AI 분류 timeout. 기본값 `15000` |
| `ADMIN_CLASSIFIER_AI_MAX_RETRIES` | 선택 | OpenAI SDK 재시도 횟수. 기본값 `2` |

네이버·Bing 인증값 발급, 초기 HTML 확인과 사이트맵 제출은 [SEARCH_INDEXING_GUIDE.md](./SEARCH_INDEXING_GUIDE.md)를 따릅니다.

### RATE_LIMIT_SECRET 생성 및 등록

PowerShell에서 아래 명령을 한 번 실행하고 출력된 문자열 전체를 Vercel의 `RATE_LIMIT_SECRET` 값으로 등록합니다.

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

- 출력 예시는 문서에 남기지 않습니다. 실제로 생성된 값을 사용합니다.
- `PUSH_API_KEY`, Firebase 키, 비밀번호를 재사용하지 않습니다.
- Production, Preview, Development마다 별도 값을 생성합니다.
- 같은 환경 내에서는 모든 서버리스 인스턴스가 같은 값을 사용해야 하므로 Vercel 환경 변수로 고정합니다.
- 값을 교체하면 기존 rate limit 문서와 다른 HMAC 문서 ID가 생성됩니다. 긴급 상황이 아니라면 자주 회전하지 않습니다.
- Production에서는 `RATE_LIMIT_SECRET`이 없으면 요청 제한 공용 저장소를 쓰는 API가 503으로 실패합니다.
- 값을 새로 등록하거나 교체한 뒤에는 Vercel Production을 다시 배포해야 서버리스 런타임에 반영됩니다.

## 룸메이트 게시판 준비와 중지

인증 계약, 중지 범위와 배포 확인 절차는 [ROOMMATES.md](./ROOMMATES.md)를 기준으로 합니다.

- 처음에는 세 플래그를 모두 `false`로 둡니다. 내부 검증 환경에서 필요한 제어만 명시적으로 켭니다.
- `ROOMMATES_OWNER_KEY_SECRET`은 `RATE_LIMIT_SECRET`과 같은 생성 명령으로 독립적으로 생성하며 다른 키나 운영 값을 재사용하지 않습니다. 교체하면 작성자 연결이 달라지므로 기존 자료 이전이나 만료와 연결해 계획합니다.
- Firebase Console에서 Email/Password 제공자의 Email link 로그인, 운영 및 테스트 허용 도메인, 한국어·영어 템플릿을 확인합니다. 적용된 요금제와 발송 한도는 대상 프로젝트 콘솔에서 확인합니다. 실제 학교 메일 수신과 재전송 검증 전 운영 기능을 켜지 않습니다.
- 별도 SMTP, Resend, 숫자 OTP 설정은 필요하지 않습니다. 학생 허용 도메인은 정확히 `syuin.ac.kr`입니다.
- 위 플래그 변경은 Vercel 환경 변수 수정 후 재배포로 적용합니다. admin에서 환경값을 바꾸는 버튼은 제공하지 않습니다. 긴급 노출 대응은 admin 글 숨김·삭제와 작성 보류를 먼저 사용할 수 있습니다.
- 전체 중지 후에도 admin의 글·신고 처리와 작성 보류 해제는 가능합니다. 기능 중지나 발송 중지가 Firebase 공개 인증 API 직접 호출까지 전역 차단하지는 않습니다.
- Preview와 Development는 독립적인 테스트 Firebase 프로젝트·서비스 계정·HMAC 키를 사용합니다. 이 문서 작업은 콘솔 설정, 요금제 변경이나 실제 발송을 수행하지 않습니다.

## Vercel Runtime

Node.js 요구 조건은 `package.json`의 `engines.node`(`>=24.24.0 <25`)를 따릅니다. 저장소 Actions는 `24.24.0`을 사용하며 Vercel 프로젝트의 Node.js Version은 `24.x`를 유지합니다. Vercel의 minor/patch는 플랫폼이 관리하므로 이 설정이나 CI 성공만으로 운영 patch를 증명하지 않습니다. 실제 버전은 배포 설정·기존 빌드/runtime 로그에서 확인합니다.

Admin API는 Firebase ID token 검증을 위해 Firebase Admin SDK를 사용합니다. 현재 의존성 범위는 `firebase-admin: ^13.10.0`이며 실제 설치 버전은 `package-lock.json`을 따릅니다. 상위 메이저로 바꿀 때에는 함수 번들의 모듈 로딩과 ID token 검증을 다시 확인합니다.

## Vercel Public Variables

등록 위치:

`Vercel Dashboard -> syu-campus Project -> Settings -> Environment Variables`

이 값들은 브라우저에서 직접 사용하므로 숨길 수 없습니다.

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `NEXT_PUBLIC_KAKAO_MAP_KEY` | 필수 | Kakao Maps JavaScript SDK 키 |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | 필수 | Firebase Web App API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | 필수 | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | 필수 | Firebase project id |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | 필수 | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | 필수 | Firebase messaging sender id |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | 필수 | Firebase app id |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | 필수 | Web Push VAPID public key |
| `NEXT_PUBLIC_SENTRY_DSN` | 오류 수집 시 필수 | 브라우저·Node·Edge Sentry 초기화 DSN. 공개 값이며 미설정하면 이벤트 전송을 구성할 수 없음 |
| `NEXT_PUBLIC_CAFETERIA_JSON_URL` | Pages 모드 만나의집 사용 시 필수, Firebase 선택 | 검증된 공개 식단 JSON URL. Firebase 정상 조회에는 불필요하며, 조회 실패 후 로컬 식단·Firebase 전용 복구 사본도 없을 때 서버의 마지막 URL fallback으로 사용. Pages 모드에서는 공백이면 앱에 연결하지 않음. 비공개 수집 endpoint를 넣지 않음 |

### Sentry 빌드 설정

`NEXT_PUBLIC_SENTRY_DSN` 변경 후에는 앱을 다시 빌드·배포합니다. `SENTRY_AUTH_TOKEN`은 소스맵 업로드용 빌드 전용 비밀값으로 Vercel/CI에만 등록하고 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다. 이 키를 런타임 오류 전송이나 이슈 조회 키로 재사용하지 않습니다.

`SENTRY_ORG`, `SENTRY_PROJECT`는 `next.config.js`가 읽는 업로드 대상 설정입니다. 기본값은 `.env.example`과 `next.config.js`를 따르며, 다른 Sentry 프로젝트로 업로드할 때 명시합니다. DSN이 있다고 소스맵 업로드나 운영 이벤트 수집 성공이 확인된 것은 아닙니다. 배포 후 테스트 이벤트의 수신과 민감 정보 제거를 별도로 확인합니다.

### Kakao Maps SDK 도메인

`NEXT_PUBLIC_KAKAO_MAP_KEY`에는 Kakao 앱의 **JavaScript 키**를 사용합니다. [Kakao Maps 가이드](https://apis.map.kakao.com/web/guide/)에 따라 `앱 설정 → 앱 → 플랫폼 키 → 해당 JavaScript 키 → JavaScript SDK 도메인`에 운영 주소 `https://campus.syu.kr`와 개발 주소 `http://localhost:3000`을 등록합니다.

개발 서버는 `npm run dev`로 실행하고 `http://localhost:3000`으로 접속합니다. SDK는 프로토콜·호스트·포트가 일치하는지 검사하므로 `http://127.0.0.1:3000`이나 별도 포트를 사용하려면 그 주소도 해당 키의 SDK 도메인에 등록해야 합니다. 미등록 주소의 SDK 요청은 `401`과 `domain mismatched` JSON을 반환하며, 브라우저에서는 이 응답이 `ERR_BLOCKED_BY_ORB`로 보일 수 있습니다.

HTTP 개발 페이지에서 Kakao SDK가 불러오는 지도 스크립트와 타일 이미지도 HTTP 주소를 사용합니다. `proxy.ts`는 개발 환경에서만 확인된 Kakao 지도 CDN의 HTTP 스크립트·이미지 호스트를 허용하며, 운영 환경에서는 HTTPS 허용 목록과 `upgrade-insecure-requests`를 적용합니다.

## GitHub Actions Secrets

등록 위치:

`GitHub Repository -> Settings -> Secrets and variables -> Actions -> Secrets`

대상 레포:

`syu-kr/campus.syu.kr`

| 이름 | 필수 | 사용 워크플로 | 설명 |
| --- | --- | --- | --- |
| `PUBLIC_DATA_SERVICE_KEY` | 공휴일 수집 시 필수 | `crawl-daily.yml` | 기존 시내버스와 같은 공공데이터포털 서비스 키. 특일 정보 활용신청 완료 후 동일 값을 Actions Secret에도 등록. 클라이언트에 공개하지 않음 |
| `OPENAI_API_KEY` | AI 사용 시 필수 | `crawl-daily.yml`, `daily-announcement-notification.yml`, `student-restaurant.yml` | Actions 전용 OpenAI Project 서비스 계정 키. Vercel용 키와 분리 |
| `HAKSIK_API_URL` | 만나의집 수집 시 필수 | `student-restaurant.yml` | 비공개 식단 이미지 수집 endpoint. Vercel·브라우저·공개 Pages에 등록하지 않음 |
| `API_URL` | 필수 | `daily-announcement-notification.yml` | 알림 발송 API 호출 대상 앱 URL. GitHub Actions에서는 운영 HTTPS URL만 사용하고 localhost를 쓰지 않음 |
| `PUSH_API_KEY` | 필수 | `daily-announcement-notification.yml` | `/api/notifications/send` 호출 인증 키 |
| `FIREBASE_SERVICE_ACCOUNT` | 필수 | 알림·정리, Firebase 모드의 일일/식단/참조 발행·복구·IndexNow | Firebase Admin service account JSON 문자열. 발행 step에만 주입하며 공개 변수로 등록하지 않음 |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | 필수 | `daily-announcement-notification.yml`, `cleanup-expired-firestore.yml` | Firebase Admin 초기화용 project id |
| `VERCEL_PERSONAL_ACCOUNT_TOKEN` | 필수 | `sync-to-vercel-repo.yml` | 개인 배포 레포에 push 가능한 GitHub token |
| `MONTHLY_PR_APP_PRIVATE_KEY` | 월간 자동 PR 사용 시 필수 | `crawl-monthly.yml` | 월간 자료 PR 전용 GitHub App의 PEM 개인 키 |

<a id="monthly-pr-app"></a>

### 월간 크롤러 권한

`crawl-monthly.yml`은 조직 저장소의 `main`에서 전화번호와 학사 일정 JSON 두 파일을 검증합니다. 변경이 없으면 토큰 발급을 생략합니다. 변경이 있으면 브랜치를 만들기 전에 전용 App의 등록과 권한을 확인합니다.

1. 저장소 관리자는 `syu-kr/campus.syu.kr`에만 월간 PR 전용 GitHub App을 설치하고 저장소 권한 `Pull requests: Read and write`와 `Contents: Read-only`를 부여합니다. 기본 Actions PR 생성·승인 설정과 기존 `main` Ruleset을 유지합니다.
2. App Client ID는 [Actions Variable](https://github.com/syu-kr/campus.syu.kr/settings/variables/actions) `MONTHLY_PR_APP_CLIENT_ID`에, PEM 개인 키는 [Actions Secret](https://github.com/syu-kr/campus.syu.kr/settings/secrets/actions) `MONTHLY_PR_APP_PRIVATE_KEY`에 등록합니다. 개인 키를 로그나 PR에 남기지 않습니다.
3. [월간 워크플로](https://github.com/syu-kr/campus.syu.kr/actions/workflows/crawl-monthly.yml)의 main 수동 실행에서 `check_app_only`를 선택합니다. 크롤링·브랜치 쓰기·PR 생성 없이 두 권한으로 한정한 단기 토큰 발급, main과 PR 목록 조회만 확인합니다. 미등록·발급 실패·조회 실패는 이 단계에서 중단됩니다. [App 설치 토큰](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation) · [PR API 권한](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request)

정상 실행에서는 위 확인을 통과한 뒤 기본 `GITHUB_TOKEN`으로 데이터 브랜치를 올립니다. 변경 해시와 파일이 같은 기존 브랜치와 열린 PR은 재사용합니다. 브랜치 준비 후 PR 조회·생성이 실패하면 워크플로가 기존 브랜치의 비교 링크를 요약에 남깁니다. 운영자는 해당 브랜치에서 PR을 열어 자료와 필수 검사를 검토합니다. 병합 후 `main` CI 및 참조 자료 발행을 확인합니다.

### Firebase 공개 데이터 발행 설정

데이터 복사·버전 전환·앱 대조를 마친 뒤 Actions Variable `PUBLIC_DATA_BACKEND=firebase`, `PUBLIC_DATA_STORAGE_BUCKET=<검증한 버킷 이름>`을 지정합니다. 버킷 이름은 공개 설정이지만 서버 인증은 위 Secret을 사용합니다. 기존 Firebase 버킷 변수를 fallback으로 쓰려면 실제 새 버킷과 같은 대상인지 먼저 확인합니다. 새 workflow 코드를 추가하는 것만으로 변수/Secret이 등록되거나 운영 데이터 발행이 시작되지는 않습니다.

`publish-reference-data.yml`은 검토된 main의 CI 성공 뒤 참조 13파일을 대조하고, 이전 내용과 같으면 발행하지 않습니다. 이전 SHA·실패한 CI·다른 저장소 결과는 거부합니다. 다른 Firebase publisher와 같은 동시성 그룹을 사용하고 활성 revision 충돌을 검사합니다. 상세 전환·복구 절차는 [공개 데이터 운영](PUBLIC_DATA_FIREBASE.md)을 따릅니다.

### 일일 크롤링 데이터 GitHub Pages 권한

아래는 `PUBLIC_DATA_BACKEND` 미설정/`pages`인 기존 경로입니다. GitHub Pages와 Actions 아티팩트를 사용하며 Firebase bucket이나 service account를 요구하지 않습니다. Firebase 모드는 위 설정과 별도 검증을 따릅니다.

1. `Settings -> Pages -> Build and deployment -> Source`를 `GitHub Actions`로 설정합니다.
2. Pages 배포에는 Actions의 기본 `GITHUB_TOKEN`을 사용합니다. 공휴일 원본 수집에는 위 표의 `PUBLIC_DATA_SERVICE_KEY` Secret을 별도로 연결합니다.
3. `crawl-daily.yml`의 준비 job은 `contents: read`, `pages: read`만 사용합니다.
4. 일일·롤백의 Pages 배포 job과 주간 식단 job에 `pages: write`, `id-token: write`, `github-pages` environment가 설정되어 있습니다. Pages 모드에서 실제 Pages 배포에 사용합니다.
5. Vercel에는 crawl data용 자격 증명이나 환경 변수를 등록하지 않습니다.

Firebase 모드에서는 Pages 준비·업로드·배포를 건너뛰지만 위 권한과 environment 설정은 아직 남아 있습니다. 첫 Firebase 생산자 주기·구앱·fallback·복구 경로와 [Pages 종료 조건](FIREBASE_CUTOVER.md#8-복구와-pages-종료)을 확인한 뒤 별도 정리하며, 모드 전환만으로 제거하지 않습니다.

상세 bootstrap과 롤백 절차는 [CRAWL_DATA_PAGES.md](./CRAWL_DATA_PAGES.md)를 따릅니다.

### 공휴일 데이터 활성화

공휴일은 한국천문연구원 특일 정보에서 한국 시간 기준 올해와 다음 해를 조회합니다. 일일 전체 수집에서 갱신하고 식단·AI 전용 실행은 이전 공휴일 데이터와 수집 상태를 보존합니다. 인증 실패나 불완전 응답이면 마지막 검증 파일을 유지합니다. API 키와 인증 URL은 출력하거나 Pages에 저장하지 않습니다.

1. 같은 시내버스 키를 Actions Secret `PUBLIC_DATA_SERVICE_KEY`에 등록합니다.
2. 공휴일 파일을 이해하는 앱과 선택한 데이터 publisher 변경을 먼저 배포합니다. 기존 앱은 새 공휴일 `sourceHealth` 키를 거부하므로 이 단계에서 수집은 비활성화 상태를 유지합니다.
3. 앱 배포가 확인되면 Actions Variable `PUBLIC_HOLIDAYS_ENABLED=true`를 설정합니다. 미설정 또는 `false`이면 기존 일일 소스만 수집하고 공휴일 health 키를 발행하지 않습니다.
4. `Daily Crawl`의 수동 실행에서 `crawl_scope=holidays`, `ai_limit=0`, `ai_refresh_generation=false`를 선택해 공휴일만 수집·발행합니다. AI 단계는 실행하지 않고 다른 자료는 선택된 backend의 최신 정상본을 보존합니다. 이후 일일 전체 수집에서 자동 갱신됩니다.
5. `/api/crawl-data/public-holidays.json`의 `X-Crawl-Data-Source`가 선택한 backend에 따라 `firebase-storage` 또는 `github-pages`인지 확인하고, 데이터의 `years`·`lastSuccessAt`·`stale`, 홈·달력·셔틀의 같은 날짜 표시를 확인합니다. snapshot의 `publishedAt`을 공휴일 수집 성공 시각으로 사용하지 않습니다.

공휴일 원본은 연결·읽기 시간 초과, 연결 오류(TLS 오류 제외), HTTP 408·500·502·503·504, API 업무코드 01·05·23만 같은 페이지에서 최대 3회 시도하며 1초·2초 뒤 재시도합니다. 인증·일일 한도·TLS·파싱·페이징·완전성 오류는 즉시 실패합니다. 로그에는 고정 `code`와 가능한 `year`·`page`·`attempt`·`httpStatus`·두 자리 `apiCode`만 남기며 키·인증 URL·응답 본문·원문 예외는 출력하지 않습니다. 최종 실패는 이전 파일과 마지막 성공 시각을 보존하고, 다음 성공은 `stale`과 오류 상태를 해제합니다.

3일 이상 성공한 갱신이 없거나 최신 수집에 실패하면 지연 상태를 표시합니다. 기존에 확인된 공휴일명은 유지하지만 데이터에 없는 날짜를 비공휴일로 확정하지 않습니다. 공휴일 파일이 없는 이전 Pages 버전도 복원·롤백 가능하며 공휴일 조회만 bundled fallback으로 처리합니다.

학교가 확인한 날짜별 운휴는 `shuttle-special-periods.json`의 `closedDates`, 특별운행은 `serviceExceptions`에 날짜·노선·시간·공식 근거 URL·확인 시각을 기록합니다. 기존 `add`/`replace` 기간만으로 공휴일 운행을 허용하지 않습니다. 미확인 공휴일은 운휴로 단정하지 않고 출발 예측과 현재 시간표 강조만 숨깁니다.

## GitHub Actions Variables

등록 위치:

`GitHub Repository -> Settings -> Secrets and variables -> Actions -> Variables`

대상 레포:

`syu-kr/campus.syu.kr`

URL은 비밀번호는 아니지만 공개 코드에서 감추기 위해 Variables에 둡니다.

`PUBLIC_HOLIDAYS_ENABLED`는 공휴일 수집·선택한 backend의 health 발행 활성화 변수입니다. 호환되는 앱 배포 후 `true`로 설정합니다.

| 이름 | 필수 | 사용 워크플로 | 설명 |
| --- | --- | --- | --- |
| `CRAWL_ACADEMIC_NOTICES_URL` | 필수 | `crawl-daily.yml` | 학사공지 목록 page base URL |
| `CRAWL_SCHOLARSHIP_NOTICES_URL` | 필수 | `crawl-daily.yml` | 장학공지 목록 page base URL |
| `CRAWL_CAMPUS_NOTICES_URL` | 필수 | `crawl-daily.yml` | 캠퍼스 생활공지 목록 page base URL |
| `CRAWL_SWUNIV_NOTICES_URL` | 필수 | `crawl-daily.yml` | SW중심대학 공지 목록 page base URL |
| `CRAWL_EVENT_NOTICES_URL` | 행사 수집 시 필수 | `crawl-daily.yml` | 행사·모집 공지 목록 page base URL |
| `CRAWL_DEPARTMENT_COURSE_GUIDE_URL` | 학과 안내 수집 시 필수 | `crawl-daily.yml` | 단과대·학과 안내 원본 URL |
| `CRAWL_DEPARTMENT_COLLEGE_EXCLUDE_URLS` | 선택 | `crawl-daily.yml` | 학과 수집에서 제외할 단과대 URL 목록 |
| `CRAWL_DEPARTMENT_NOTICE_QUERY_URLS` | 선택 | `crawl-daily.yml` | 학과 공지 중 query 기반 게시판 URL 목록 |
| `CRAWL_DEPARTMENT_NOTICE_MAX_PAGES` | 선택 | `crawl-daily.yml` | 학과별 공지 수집 최대 페이지. `.env.example` 기본값 `3` |
| `CRAWL_DEPARTMENT_NOTICE_SEARCH_TERMS` | 선택 | `crawl-daily.yml` | 학과 공지 검색어 목록. `.env.example` 참조 |
| `CRAWL_DEPARTMENT_NOTICE_SEARCH_MAX_PAGES` | 선택 | `crawl-daily.yml` | 검색어별 수집 최대 페이지. `.env.example` 기본값 `2` |
| `CRAWL_DEPARTMENT_NOTICE_DELAY_SECONDS` | 선택 | `crawl-daily.yml` | 학과 공지 요청 시작 간격(초). 일반 요청 후 최소 0.5초, 검색 요청 후 최소 2.6초를 적용하며 더 큰 설정값은 유지 |
| `CRAWL_CAFETERIA_URL` | 필수 | `crawl-daily.yml` | 학식 메뉴 URL |
| `CRAWL_PHONE_DIRECTORY_URL` | 필수 | `crawl-monthly.yml` | 전화번호 안내 URL |
| `CRAWL_ACADEMIC_SCHEDULE_URL` | 필수 | `crawl-monthly.yml` | 학사일정 URL |
| `MONTHLY_PR_APP_CLIENT_ID` | 월간 자동 PR 사용 시 필수 | `crawl-monthly.yml` | 월간 자료 PR 전용 GitHub App Client ID |
| `OPENAI_ANNOUNCEMENT_MODEL` | 선택 | `crawl-daily.yml` | 공지 요약 모델. 기본값 `gpt-5.6-luna` |
| `ANNOUNCEMENT_AI_ENABLED` | 선택 | `crawl-daily.yml` | 공지 AI 생성 중단 스위치. `false`이면 기존 요약만 보존 |
| `ANNOUNCEMENT_AI_LIMIT` | 선택 | `crawl-daily.yml` | 예약 실행의 공지 요약 최대 처리 건수. 기본 운영값 `25` |
| `ANNOUNCEMENT_AI_DELAY_MS` | 선택 | `crawl-daily.yml` | 공지 요약 요청 간 대기 시간(ms). 기본값 `2200` |
| `ANNOUNCEMENT_AI_TIMEOUT_MS` | 선택 | `crawl-daily.yml` | 공지 요약 요청 timeout(ms). 기본값 `30000` |
| `ANNOUNCEMENT_AI_CHECKPOINT_EVERY` | 선택 | `crawl-daily.yml` | 공지 요약 중간 저장 간격. 기본값 `5` |
| `ANNOUNCEMENT_AI_MAX_RETRIES` | 선택 | `crawl-daily.yml` | OpenAI SDK 재시도 횟수. 기본값 `3` |
| `ANNOUNCEMENT_DETAIL_FETCH_ENABLED` | 선택 | `crawl-daily.yml` | 공지 본문 조회. `false`이면 비활성화 |
| `ANNOUNCEMENT_DETAIL_FETCH_TIMEOUT_MS` | 선택 | `crawl-daily.yml` | 공지 본문 조회 timeout(ms). 기본값 `12000` |
| `ANNOUNCEMENT_DETAIL_CHANGE_CHECK_ENABLED` | 선택 | `crawl-daily.yml` | 기존 공지 본문 변경 확인. `false`이면 비활성화 |
| `ANNOUNCEMENT_DETAIL_CHANGE_CHECK_LIMIT` | 선택 | `crawl-daily.yml` | 실행당 기존 본문 변경 확인 최대 건수. 미설정 시 해당 실행의 `ANNOUNCEMENT_AI_LIMIT`을 사용 |
| `OPENAI_MODEL` | 선택 | `student-restaurant.yml` | 만나의집 이미지 분석 모델. 기본값 `gpt-5.4` |
| `OPENAI_PUSH_MODEL` | 선택 | `daily-announcement-notification.yml` | 일일 푸시 문구 모델. 기본값 `gpt-5.6-luna` |
| `PUSH_COPY_AI_ENABLED` | 선택 | `daily-announcement-notification.yml` | AI 푸시 중단 스위치. `false`이면 결정론적 기본 문구 사용 |
| `PUSH_COPY_AI_TIMEOUT_MS` | 선택 | `daily-announcement-notification.yml` | 일일 푸시 문구 요청 timeout. 기본값 `12000` |
| `PUSH_COPY_AI_MAX_RETRIES` | 선택 | `daily-announcement-notification.yml` | OpenAI SDK 재시도 횟수. 기본값 `2` |
| `TOKEN_CLEANUP_DAYS` | 선택 | `cleanup-expired-firestore.yml` | 마지막 갱신 후 FCM 토큰을 삭제할 기준 일수. 기본값 `90`, 허용 범위 `7~3650` |
| `VERCEL_DESTINATION_REPO` | 필수 | `sync-to-vercel-repo.yml` | 동기화 대상 개인 배포 레포. `owner/name` 형식 |

공지 요약의 `ANNOUNCEMENT_AI_REFRESH_GENERATION`, `ANNOUNCEMENT_AI_REFRESH_SINCE`는 현재 `crawl-daily.yml`의 수동 실행 입력(`ai_refresh_generation`, `ai_refresh_since`)에서 전달합니다. 저장소 Variable을 등록해도 이 워크플로에서 자동으로 읽지 않습니다. 로컬에서는 `.env.example`의 같은 이름을 사용합니다. `OFFICIAL_ACCOUNT_EMAIL`은 현재 동기화 워크플로에서 읽지 않습니다.

## Firebase Console Configuration

Firestore Rules는 저장소 루트의 `firestore.rules`를 기준으로 배포합니다. 복합 인덱스는 `firestore.indexes.json`을 기준으로 배포합니다. Firebase 콘솔에서 직접 반영해도 되고, Firebase CLI를 쓰는 경우에는 아래처럼 rules와 indexes를 함께 배포합니다.

`firebase deploy --only firestore`는 TTL 정책 등 콘솔 관리 항목을 의도치 않게 건드릴 수 있으므로 사용하지 않습니다.

```powershell
firebase deploy --only firestore:rules,firestore:indexes
```

새 컬렉션을 추가하면 먼저 rules 파일에서 client read/write가 차단되어 있는지 확인하고, 콘솔에 수동 반영한 내용도 repo 파일과 같은 상태로 유지합니다.

TTL 정책은 [FIRESTORE_RULES.md](./FIRESTORE_RULES.md)의 컬렉션 그룹 목록과 순서를 기준으로 등록합니다.

## Local Development

Next.js 로컬 서버는 `.env.local`을 읽습니다. Vercel Project Environment Variables 표의 값을 같은 이름으로 `.env.local`에 등록하세요. 로컬에서는 운영 Firebase service account 대신 개발용 프로젝트 또는 제한된 service account를 사용합니다.

Python 크롤러는 `.env.local`을 자동으로 읽지 않습니다. 로컬에서 크롤러를 직접 실행할 때는 PowerShell에서 필요한 값을 먼저 설정하세요.

Node 스크립트도 GitHub Actions와 같은 환경 변수를 사용합니다. 로컬에서 일일 공지 푸시 문구 AI를 확인하려면 `.env.local` 또는 현재 PowerShell 세션에 `OPENAI_API_KEY`를 등록하세요. `DRY_RUN=true`이면 공지 조회와 문구 생성까지만 수행하고 FCM 호출, dedupe 소비, Firestore 기록을 하지 않습니다. `/admin` 문의 분류는 Next.js 서버 런타임에서 실행되므로 `.env.local` 또는 Vercel Project Environment Variables에 Vercel 전용 `OPENAI_API_KEY`를 등록합니다.

`TOKEN_CLEANUP_DAYS`는 `cleanup-tokens` 스크립트의 설정이며 Vercel 페이지 설정이 아닙니다. `ANALYZE=true`는 번들 분석 빌드에만 사용합니다. 보통은 `npm run build:analyze`를 사용하고 운영 런타임 변수로 등록하지 않습니다.

```powershell
$env:CRAWL_ACADEMIC_NOTICES_URL="..."
python scripts/crawl_announcements.py
```

## Not Moved

아래 항목은 브라우저나 service worker가 직접 로드해야 하므로 URL 노출을 막을 수 없습니다.

| 항목 | 이유 |
| --- | --- |
| Kakao Maps SDK | 브라우저가 직접 script를 로드 |
| Google Analytics gtag script | 브라우저가 직접 script를 로드 |
| Firebase service worker CDN | service worker가 직접 `importScripts`로 로드 |
| Firebase Web App `NEXT_PUBLIC_*` config | 클라이언트 SDK 초기화에 필요 |

### GA4 수동 측정 전환

- 운영 웹 스트림에서 브라우저 방문 기록에 따른 페이지뷰와 자동 사이트 검색을 끕니다. 외부 클릭·다운로드·양식의 자동 수집 항목에 원문 ID나 임의 쿼리가 포함되면 해당 기능도 끕니다. Google 태그 초기화의 `send_page_view: false`는 스트림의 방문 기록 측정을 끄지 않습니다.
- `GA4_MANUAL_MEASUREMENT=true`로 전환하면 첫 공개 진입, 공개 경로 전환, 주요 기능 이용 이벤트를 앱에서 기록합니다. 기본 모드는 쿼리나 해시가 있는 주소와 비공개 경로에서 자동 측정을 차단합니다. 차단된 주소를 방문하면 Google 태그의 자동 방문 기록에 직전 주소가 포함되지 않도록 새 문서를 로드할 때까지 수집을 멈춥니다. 두 모드 모두 사용자의 분석 수집 거부를 적용합니다.
- `GA4_APPROVED_CAMPAIGNS`에는 승인된 캠페인을 JSON 배열로 설정합니다. 각 항목에는 `source`, `medium`, `name`을 지정합니다. 신규 세션의 수집 요청과 처리 보고서에서 캠페인 값을 확인합니다.
- 수동 측정 전환 후 서버 환경 변수 `GA4_WEB_VITALS=true`를 설정하면 홈, 식당, 셔틀, 공개 공지 상세 페이지 최초 방문의 10%에서 LCP, INP, CLS를 수집합니다. 이벤트에는 고정된 경로 그룹과 Vercel 빌드의 전체 커밋 SHA가 제공될 때 `deployment_revision`이 담깁니다.
- 운영 전환 전에 격리된 테스트 속성에서 최초 진입, 내부 이동, 뒤로가기, 쿼리 전환, 비공개 경로, 수정 키 클릭, 다른 탭의 수집 거부를 검증합니다. 설정과 빌드 전환을 한 단위로 진행하고 되돌릴 때도 두 상태를 함께 확인합니다.

## Build tools and private source maps

`vercel.json` pins install/build to the repository's existing `npm@10.9.4`, matching CI. It removes only unsupported `npm_config_cache_dir` / `NPM_CONFIG_CACHE_DIR` names from those subprocesses; npm's supported cache configuration is preserved. Review dependency lifecycle scripts through the lockfile and package source rather than granting a blanket `allowScripts` exception.

Sentry browser maps are generated only when `SENTRY_AUTH_TOKEN` is present. The SDK uploads and deletes them; `postbuild` rejects any `.map` left in `.next/static` before publication. Without a build token, artifact upload/release creation is explicitly disabled while runtime error capture remains available. Verify real artifact processing and stack symbolication after an approved deployment. Never add the build token to untrusted PR workflows or public environment variables.
