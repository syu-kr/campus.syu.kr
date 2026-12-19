# SYU CAMPUS

삼육대학교 학생들을 위한 통합 정보 플랫폼입니다. 공지사항, 학식, 학사 일정, 셔틀, 도서관, 장학금, 연락처, 캠퍼스 생활 자료를 한 곳에서 확인할 수 있습니다.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3-06B6D4?logo=tailwind-css)](https://tailwindcss.com/)

> 이 프로젝트는 삼육대학교 공식 서비스가 아닌 비공식 학생 편의 서비스입니다.

## 주요 기능

- 통합 검색: 공지사항, 학사 일정, 장학금, 연락처, 캠퍼스 생활 자료 검색
- 학사 정보: 학사·장학 공지, 학사 일정, 졸업 요건, 시간표
- 캠퍼스 생활: 학식, 셔틀버스, 대중교통, 도서관, 지도, 연락처, 체육관, 보건소, 꿀팁, 룸메이트
- [3D 캠퍼스 산책](app/campus/map/walk/DATA.md)은 캠퍼스 지도에서 건물 40곳 중 한 곳을 선택해 시작합니다. 기본 출발점은 정문이며 산책 화면에서 목적지를 바꿀 수 있습니다.
- 더보기: 일정 잡기, 서비스 공지, 알림·개인정보 설정
- PWA 및 푸시 알림: 앱 설치, 서비스 워커, Firebase Cloud Messaging
- 반응형 UI: 모바일과 데스크톱 모두 지원

## 빠른 시작

### 요구사항

- Node.js 24.24.0 이상, 25 미만 (24.x)
- npm 10.9.4 (`package.json`의 `packageManager`, CI 고정 버전)
- Python 3.11 이상: 크롤러 검사 및 실행 시 필요

### 설치 및 실행

```bash
git clone https://github.com/syu-kr/campus.syu.kr.git
cd campus.syu.kr
npm ci
cp .env.example .env.local
npm run dev
```

개발 서버는 [http://localhost:3000](http://localhost:3000)에서 실행됩니다.

### 검증

```bash
npm run check
```

## 문서

- [문서 색인](./docs/README.md): 기능별 개발·운영 문서와 측정 기록
- [DEVELOPMENT.md](./DEVELOPMENT.md): 개발 환경, 구조, API, 배포 가이드
- [CONTRIBUTING.md](./CONTRIBUTING.md): 기여 방법과 변경 전 확인사항
- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md): 커뮤니티 행동강령
- [SECURITY.md](./SECURITY.md): 보안 취약점 제보 방법
- [PERFORMANCE.md](./PERFORMANCE.md): 번들 및 성능 점검 가이드
- [NOTICE.md](./NOTICE.md): 로고, 상표, 크롤링 데이터 관련 고지
- [docs/I18N_POLICY.md](./docs/I18N_POLICY.md): `/en` 로케일 운영 정책과 번역 범위
- [docs/SEARCH_INDEXING_GUIDE.md](./docs/SEARCH_INDEXING_GUIDE.md): SEO/AEO/GEO 색인 및 Google Search Console 점검 절차
- [docs/FIRESTORE_RULES.md](./docs/FIRESTORE_RULES.md): Firestore 보안 규칙과 TTL 운영
- [docs/CRAWL_DATA_PAGES.md](./docs/CRAWL_DATA_PAGES.md): 무료 GitHub Pages 일일 데이터·롤백 운영
- [docs/STUDENT_RESTAURANT.md](./docs/STUDENT_RESTAURANT.md): 만나의집(기숙사 식당) 이미지 식단 자동화·Secrets·Pages 설정
- [docs/BUS_API_GUIDE.md](./docs/BUS_API_GUIDE.md): 공공데이터 버스 API 참고
- [docs/ROOMMATES.md](./docs/ROOMMATES.md): 룸메이트 기능, 인증·정책·운영 점검

## 기술 스택

- Next.js 16 App Router
- React 19, TypeScript
- Tailwind CSS 4.3
- TanStack Query 5
- Firebase, Firebase Admin SDK, Firebase Cloud Messaging
- Kakao Maps API
- 기상청 및 공공데이터포털 API
- Vercel, GitHub Actions

## 프로젝트 구조

```text
campus.syu.kr/
├── app/                    # Next.js App Router routes, UI, API
│   ├── api/                # API routes
│   ├── components/         # shared UI components
│   ├── academic/           # academic pages
│   ├── campus/             # campus pages
│   ├── more/               # additional tools
│   └── service/notices/    # service notice pages
├── lib/                    # data fetching, Firebase, utilities
├── types/                  # shared TypeScript types
├── public/
│   ├── data/               # bundled fallback and curated JSON datasets
│   ├── images/             # static images
│   ├── service-notices/    # service notice Markdown files
│   └── manifest.json
├── scripts/                # crawlers and scheduled maintenance scripts
├── firestore.rules         # Firestore client access deny rules
├── firebase.json           # Firebase rules deploy target
├── docs/                   # operational reference docs
└── .github/workflows/      # CI and scheduled crawlers
```

## 데이터 갱신

공개 데이터 backend는 `PUBLIC_DATA_BACKEND`로 선택합니다. 운영에서 사용하는 `firebase`는 Firebase Storage의 활성 스냅샷을 서버에서 읽으며, 미설정 또는 `pages`는 기존 GitHub Pages 스냅샷을 읽습니다. Firebase 모드에서는 `/data` 경로도 서버 API로 연결되므로 build와 runtime에 같은 값을 지정하고 재빌드해야 합니다. 일일 데이터의 원격 조회·무결성 검증이 실패하면 `public/data/`의 번들 fallback을 사용하며, Firebase 장애 때 Pages로 자동 전환하지 않습니다.

학사 일정·연락처 등 참조 데이터는 검토된 저장소 JSON을 Firebase 스냅샷에 발행합니다. 월간 크롤러는 변경 사항을 PR로 제안하고, 병합된 main의 CI 성공 뒤 참조 발행이 진행됩니다. Pages 모드와 복구 절차는 [공개 데이터 운영](docs/PUBLIC_DATA_FIREBASE.md)을 따릅니다.

```bash
pip install -r requirements.txt
python scripts/crawl_announcements.py
python scripts/crawl_scholarships.py
python scripts/crawl_campus.py
python scripts/crawl_cafeteria.py
python scripts/crawl_schedule.py
python scripts/crawl_phone.py
```

### 만나의집(기숙사 식당)

SU Lounge와 별도로, 만나의집은 이미지가 변경될 때 OpenAI로 날짜별 조식·중식·석식을 추출해 Pages JSON으로 게시합니다. 분석·배포 실패 시 마지막 정상본을 유지하며, 앱은 이번 주 메뉴만 표시합니다. 원본 주소는 공개 파일이나 Vercel 환경변수에 넣지 않습니다. Actions Secrets, 최초 게시, 앱 연결, 일일 확인 일정과 재실행 절차는 [설정·운영 문서](./docs/STUDENT_RESTAURANT.md)를 따릅니다.

## 배포

개발과 협업은 Organization 레포 `syu-kr/campus.syu.kr`에서 진행합니다. `main` 브랜치의 CI가 성공하면 GitHub Actions가 Vercel에 연결된 개인 레포 `singhic/syu-campus`로 소스 파일을 동기화하고, Vercel은 그 개인 레포의 변경을 감지해 배포합니다.

이는 워크플로에 정의된 흐름입니다. 실제 반영은 해당 커밋의 동기화·Vercel 배포 상태와 운영 화면을 별도로 확인합니다. 로컬 검사나 CI 성공만으로 운영 반영을 판정하지 않습니다.

## 라이선스와 데이터

소스 코드는 [MIT License](./LICENSE)로 배포합니다. 학교 로고·상표와 크롤링 또는 제3자 데이터에는 MIT License가 적용되지 않습니다. 출처, 비공식 서비스 고지, 삭제 요청 안내는 [NOTICE.md](./NOTICE.md)를 확인하세요.
