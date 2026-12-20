# 공개 콘텐츠 영어 표시와 자동 번역

기본 UI 사전과 원본 데이터는 분리한다. `/en`에서는 검수한 서비스 공지 영문본과 고정 표시 별칭을 우선하고, 한국어가 남은 허용 공개 필드만 Google Translate로 번역한다. 원본 ID·선택값·검색 조건·검증·저장값은 유지한다. [i18n 정책](I18N_POLICY.md)과 [UI 가이드](UI_DESIGN_GUIDE.md)를 함께 따른다.

## 사용자 흐름과 허용 범위

- English 진입 시 표시된 한국어 공개 문구를 기존 제목·본문·목록 위치에 교체한다. 글별 버튼이나 번역문을 덧붙이는 박스는 사용하지 않는다. 한국어로 돌아가면 원문을 표시한다.
- 캠퍼스 지도는 `app/campus/map/data/buildings.json`에서 건물 40개와 시설 497건의 한국어 원문 `name`과 검토한 영문명 `nameEn`을 함께 관리한다. 과학관 90건과 기존 23개 건물 288건에 [11개 건물의 112건](#캠퍼스-지도-시설-보완-근거)과 [학교 부서·시설 안내에서 확인한 7건](#학교-부서와-시설-안내-대조)을 추가했다. 지도 핀, 인접 건물 목록, 검색 결과, 상세 패널은 영문명에 `lang="en"`을 적용하고 자동 번역 요청에서 제외한다. 건물명과 같은 이름의 시설도 해당 층을 검색할 수 있다. 변경 시 양쪽 이름과 호실·수량을 함께 검토한다.
- 전체 시설 중 층 번호가 확인된 487건은 숫자, 지하만 확인된 1건은 `basement`, 건물만 확인된 9건은 `unassigned`로 구분한다. 층 미확인 항목은 시설 수에만 포함한다. 외국인교수사택과 어린이집 두 동은 `floors`를 비워 두고 `guide`로 한영 안내를 선택한다. 건물 용도와 기관 전체 공시 자료는 층별 시설 집계와 검색 결과의 개별 시설에서 제외한다. 새 영문명이 없는 항목과 실제로 표시되는 별도 설명에는 기존 자동 번역을 유지한다.
- [국문 캠퍼스 지도](https://www.syu.ac.kr/about-sahmyook/college-guide/campusmap/)와 [영문 캠퍼스 지도](https://www.syu.ac.kr/eng/student-life/campus-map/)를 참고하고 백주년기념관, 제1실습관, 목공실습실 등은 3D 산책의 명칭을 따랐다. [박물관 자체 층별 안내](https://www.syu.ac.kr/museum/museum-introduction/floor-guide/)와 다른 5층 특별전시실 등은 앱에 수록된 원문을 기준으로 옮겼다. 현재 입주나 시설 운영 여부를 보증하지 않는다.
- 제1실습관 ‘전기저자기초실습실’은 전기·전자 기초 실습실, ‘마케트로닉스실험실’은 메카트로닉스 실험실, 디자인관 ‘컴퓨터크래픽디자인실’은 컴퓨터 그래픽 디자인실로 해석했다. 제1실습관 5층 일부 입주사와 드림케팅·프랜들리 등의 상호, 옛 연구소와 인명 기념 시설의 공식 영문을 확인하기 어려운 경우에는 음역이나 설명식 표기를 썼다.
- 명칭은 [학교 지도](https://www.syu.ac.kr/eng/student-life/campus-map/), [학교 연혁](https://www.syu.ac.kr/eng/about-sahmyook/history-of-sahmyook/), [의명신경과학연구소](https://www.syu.ac.kr/rnd/research-academic-department/research-institute/uimyung-research-institute-for-neuroscience/) 등을 참고했다. 지도 원문의 ‘식품여양학과’는 [식품영양학과](https://www.syu.ac.kr/eng/department-of-food-nutrition/)로, ‘역제학연구실’은 [약제학 수업 자료](https://www.syu.ac.kr/wp-content/uploads/2020/01/수강편람_2020-1학기_20200130일-기준.pdf#page=157)와 같은 층의 생물약제학연구실을 고려해 약제학연구실로 해석했다. `WithBio`와 `Myuboda Co., Ltd.`는 공식 영문 상호가 확인되지 않아 안내용으로 표기했다. 한국어 원문과 층·호실은 유지한다.
- 페이지 HTML·DOM·입력값을 외부로 보내지 않는다. 브라우저는 공개 출처 ID와 필드명만 보내고 서버가 허용된 원문을 조회한다. 실제 Google 입력은 한글이 있는 공개 문구이며 이미 영어인 문구·순수 숫자는 제외한다.
- 서버는 `announcement`, `competition`, `cafeteria`, `student-restaurant`, `schedule`, `tip`, `service-notice`, `phone`, `shuttle`, `library`, `map`, `course`, `graduation`, `banner`의 허용 공개 필드만 읽는다. 접힌 영역은 실제 렌더링할 때 처리한다.
- 문의·미승인 제안·이메일·룸메이트 글/신고·일정 방/참여자·개인 시간표 이름/메모·졸업 입력/진행·localStorage·공유 토큰·관리자 기록은 제외한다. 교수명·전화번호·좌표·학점·ID도 번역 필드에 넣지 않는다.
- Markdown은 일반 텍스트 노드만 분할하고 링크 주소·코드·문서 구조를 보존한다. 공지 이미지·첨부 PDF·외부 사이트 전체·법률 페이지를 번역하는 기능이 아니다. 합성 공휴일은 UI 영어명을 쓰고 재료·알레르기 정보는 추정하지 않는다.
- 번역문은 `lang="en-x-mtfrom-ko"`, 한국어 원문은 `lang="ko"`로 구분한다. React 텍스트로 교체하고 DOM을 직접 번역하거나 공급자 HTML을 실행하지 않는다. 검색은 한국어 원문을 기준으로 유지한다.
- 페이지에 Google Translate 귀속 배지·링크와 자동 번역 안내를 표시한다. 팝업은 자신의 loading/성공/오류만 표시하며 다른 공지의 실패를 팝업 실패로 안내하지 않는다.
- 공지 카드에서 대상·키워드와 홈 미리보기의 신청 방법은 사용자가 세부 정보를 펼칠 때 요청한다. 홈의 제목은 요약·마감일과 분리해 한쪽의 번역 한도 초과가 다른 쪽의 캐시 사용을 막지 않게 한다.

Google Translate가 이 기능의 번역을 제공한다. [Cloud Translation](https://cloud.google.com/translate) · [귀속 요구사항](https://docs.cloud.google.com/translate/attribution) · [배지 출처](../public/brand/google-translate/README.md).

## 캠퍼스 지도 시설 보완 근거

기존의 빈 1층 표시 13곳과 SAY 별동을 [학교 캠퍼스맵](https://www.syu.ac.kr/about-sahmyook/college-guide/campusmap/)과 [학교 안내도 26쪽](https://www.syu.ac.kr/wp-content/uploads/2024/06/삼육대학교_BR2024_국문-펼침.pdf#page=26)으로 구분한 뒤 아래 자료로 대조했다. 표의 건수는 지도에 표시하는 시설 행 수다. 같은 종류의 시설이 여러 층에 있으면 층마다 세고 같은 층의 연습실·객실 묶음은 한 건으로 센다. 영문 공식 명칭을 찾지 못한 경우 안내용 번역을 썼다.

| 건물 | 추가 | 층·호실과 근거 |
| --- | ---: | --- |
| [에덴관](https://www.syu.ac.kr/dorm/eden/) | 29 | 지하 체력단련실, 1·3층 패밀리룸, 1~5층 공용시설. 택배함의 층별 구분은 위치를 뜻하지 않아 택배보관실·독서실·그룹토의실·휴게실은 층 미확인으로 표시했다. |
| [시온관](https://www.syu.ac.kr/dorm/zion/) | 36 | [지하 1층 공사](https://www.syu.ac.kr/blog/입찰공고-제2025-20-01호-삼육대학교-시온관-지하-1층-환경개/)와 [생활교육원 안내](https://www.syu.ac.kr/dorm/2026-생활교육원-안내-책자/)의 숨터, 1층 독서실·그룹토의실·손님방, 2~5층 휴게실·세탁시설 등. 당구장·탁구장은 층 미확인이다. |
| [살렘관](https://www.syu.ac.kr/dorm/salem/) | 15 | 지하 1층 로비·손님방, 1~4층 독서실, 1·2·4층 휴게실, 지하와 5층 세탁실 등. 예배실은 층 미확인이다. |
| [브니엘관](https://www.syu.ac.kr/dorm/peniel/) | 16 | 지하 로비·예배실·공용시설과 층별 독서실·휴게실·세탁실. [입사 안내](https://www.syu.ac.kr/dorm/2026-2-생활교육원-입사-신청-안내/)에 따라 여학생생활관으로 표시하고 이전 명칭도 검색할 수 있게 했다. |
| 로뎀관, 식품영양학과 실습실 | 3씩 | [학교 손님방 안내](https://www.syu.ac.kr/school-life/accommodation-guide/)의 로뎀관 A동 101~104·201~204호, 식영실습관 103·201~204호. 공용 주방은 각 건물의 층 미확인 항목이다. 시온관 103~106호와 살렘관 B104~B106호도 같은 자료를 적용했다. |
| SAY 별동 | 1 | 음악학과 [공사](https://www.syu.ac.kr/music/음악학과-new-연습실-공사현장/)·[완공](https://www.syu.ac.kr/music/음악학과-신규-연습실-완공/) 안내에서 음악관 정문 앞 SAY 교회 지하 연습실 5실을 확인했다. 지하 층 번호는 특정하지 않았다. 다목적관 1층 SAY는 별개로 유지했다. |
| 온실 | 5 | [학교 연혁 자료 125~126쪽](https://www.syu.ac.kr/wp-content/uploads/2018/07/syu100years_06.pdf#page=125), [학과 사무실](https://www.syu.ac.kr/envdh/department-introduction/assistant/) 101-1호, [대학원 수강편람 32쪽](https://www.syu.ac.kr/wp-content/uploads/2025/07/대학원_수강편람_2025-2학기25.07.24기준.pdf#page=32) 204·301·302호. [전형고사장](https://www.syu.ac.kr/grad/2026학년도-후기-모집-삼육대학교-대학원-전형고사장-안/)의 204호 표기는 한 실로 합쳤다. |
| 실험동물실, 목공실습실 | 1씩 | 학교 안내도 20·21번과 단층 건물 자료에서 확인된 건물 용도만 1층에 표시했다. 메이커스페이스는 제1실습관에 별도로 표시한다. |
| [학생상담센터](https://www.syu.ac.kr/slcc/about/location/) | 2 | 후문 구 뉴스타트 B동의 [SU인권센터 양성평등팀 103호](https://www.syu.ac.kr/humanrights/consultation-and-reporting/reporting-and-case-handling-procedures/), [학교 공지](https://www.syu.ac.kr/blog/category/syu-board/notice-syu-board/campus-notice/page/34/)의 2층 [집단상담실](https://www.syu.ac.kr/slcc/2024/01/02/학생상담센터-방학-중-집단상담프로그램-운영-안내/). 공지 이후의 이전 여부는 확인되지 않았다. |
| 외국인교수사택 | 0 | [학교 VR 안내 8번](https://www.syu.ac.kr/eng/vr-campus-tour/)과 [사택관리 규정 제5조](https://law.syu.ac.kr/r/146)에 따라 외국인 교수용 주거시설로 안내한다. |
| 어린이집 아름동·다움동 | 0 | [어린이집정보공개포털의 삼육대학교부설어린이집 기본현황](https://info.childcare.go.kr/info/pnis/search/preview/BasisPresentConditionSlPu.jsp?CRNAMETITLE=%EC%82%BC%EC%9C%A1%EB%8C%80%ED%95%99%EA%B5%90%EB%B6%80%EC%84%A4%EC%96%B4%EB%A6%B0%EC%9D%B4%EC%A7%91&STCODE_POP=11350000647&flag=GH&loginFlag=)을 두 동에서 동일하게 안내한다. 보육실 5개 267㎡, 보건·위생 30㎡, 조리·급식 18㎡, 교사실 11㎡, 양호실·사무실·기타 20㎡는 기관 전체 수치다. 동별 배치와 층수는 표시하지 않는다. |

생활관은 [2026 생활교육원 책자 32~35쪽](https://syu.ac.kr/brochure/2026SU-MVPRC/)과 [시온관·에덴관 1층 학생 조리공간 도면](https://www.syu.ac.kr/blog/견적공고2026-02-01-삼육대학교-시온관-에덴관-1층-학생-조리/)도 대조했다. 공사 도면만으로 시설 운영이나 일반인 출입을 보장하지 않는다.

### 학교 부서와 시설 안내 대조

[학교 직속기구 안내](https://www.syu.ac.kr/about-sahmyook/organization-department/direct-organization/)와 각 시설의 안내를 대조했다. 기존 시설 2곳의 호실 표기는 시설 수에 중복해서 세지 않는다.

| 건물 | 추가 | 층·호실과 근거 |
| --- | ---: | --- |
| 백주년기념관 | 3 | [SU인권센터 인권지원팀](https://www.syu.ac.kr/humanrights/consultation-and-reporting/reporting-and-case-handling-procedures/) 207호, 브랜드전략본부 308호, 생명윤리위원회 402호. 학생상담센터 양성평등팀 103호는 유지하고 기존 산학협력단에 403호를 표기했다. |
| 바울관 | 2 | AI융합교육원 107호, 글로컬사회혁신원 111호. |
| 제1실습관 | 1 | [메이커스페이스 1층 101호](https://www.syu.ac.kr/makerspace/introduction/directions/). [시설 소개](https://www.syu.ac.kr/makerspace/introduction/greetings/)의 SU Makerspace 표기를 사용했다. |
| 신학관 | 1 | [신학대학원 준공 소식](https://www.syu.ac.kr/gtheology/신학관-지하층-이명준홀로-전면-리모델링/)에서 지하 1층 공간을 이명준홀로 명명할 계획을 밝혔다. 3D 산책 출입구와 같은 이름을 사용하고 영문은 Lee Myeong-jun Hall로 음역했다. |
| 학생회관 | 0 | 기존 예비군대대에 2층 208호를 표기했다. |

직속기구 영문명은 [학교법인 정관 제33조 비공식 영문본](https://law.syu.ac.kr/en/r/272)을 참고한 안내용 표기다.

## 검수 서비스 공지

`public/service-notices/en/<slug>.md`는 같은 공지의 영문 표시본이다. 슬러그·날짜·작성자·정렬·페이지 복귀를 유지하며 영어 원문 012는 그대로 사용한다. `sourceSha256`은 원문 전체의 CRLF를 LF로 정규화한 SHA256이다. 원문 변경 후에는 검수 전 영문본을 재사용하지 않고 원문으로 복귀한다. 검토 없이 해시만 갱신하지 않는다. DB 단독 모드에서도 같은 메타데이터·원문 hash 계약을 유지한다. [공지 이전](SERVICE_NOTICE_MIGRATION.md)

## 서버 설정

| 변수 | 용도 |
| --- | --- |
| `GOOGLE_TRANSLATION_API_KEY` | Cloud Translation Basic v2 서버 키. 해당 API로 사용 범위를 제한한다. |
| `FIREBASE_SERVICE_ACCOUNT` | 기존 Firebase Admin 캐시·사용량 저장 권한. 다른 변수 이름과 자동 호환된다고 가정하지 않는다. |
| `RATE_LIMIT_SECRET` | 영속 요청 제한용 HMAC 비밀값. |
| `CONTENT_TRANSLATION_DAILY_CHARACTERS` | UTC 하루 신규 번역 입력 한도. 기본 25,000, 허용 0–1,000,000. |

인증 설정이 모두 있어야 활성화된다. `GET /api/content-translation`의 `available`은 설정 존재 여부이며 공급자 성공 증거가 아니다. 같은 출처의 JSON `POST`만 받고 임의 텍스트·URL·비공개 자료는 거부한다. 미설정이면 원문 조회·Google 호출 전에 503으로 닫는다. API 활성화·키 제한·환경별 프로젝트와 권한은 운영에서 별도로 확인한다. [Google 키 보안](https://docs.cloud.google.com/docs/authentication/api-keys-best-practices)

## 숫자·날짜 검증과 복구

숫자가 있는 문구는 먼저 숫자 값이 보이는 HTML 보호 span과 `translate="no"`, `class="notranslate"`, 요청별 식별자를 사용한다. 공급자 결과의 보호 값·식별자·마크업이 정확히 한 번 남았는지 확인하고, 보호 영역 밖에 원문에 없는 숫자가 생기면 거부한다. raw·한 번 decode한 결과를 각각 검증하며 이중 decode하거나 `dangerouslySetInnerHTML`로 출력하지 않는다.

한국어 달력의 연·월·일은 보호 전에 결합된 표현으로 정리한다. 예를 들어 `2026년 01월 03일`은 `2026/01/03`, `10월 28일~11월 3일`은 `10/28~11/3`으로 값·순서·앞자리 0·범위를 유지한다. 학기·학점·실번호·시간 리터럴은 그대로 둔다. Date 객체로 재계산하거나 날짜를 추정하지 않으며 저장 원문도 바꾸지 않는다.

정상 HTML 응답 중 숫자 복원 검증에 실패한 필드만 불투명 text 토큰으로 한 번 재요청한다. 이미 성공한 필드는 보내지 않는다. 두 호출은 같은 12초 AbortSignal을 공유하며 공급자 HTTP 오류·형식 오류·timeout을 무조건 재시도하지 않는다. fallback에도 같은 숫자/날짜 검증·크기 제한·예산 예약을 적용한다. 실패하면 원문을 제공하고 실패 신규 캐시 lease를 정리한다. 공유 batch의 성공 캐시 저장은 전체 검증이 끝난 뒤 실행한다.

숫자 필드는 별도 처리 버전을 사용하므로 구버전 숫자 캐시·숫자가 든 legacy request cache를 새 결과로 승격하지 않는다. 숫자 없는 유효 캐시의 공유·남은 만료는 유지하고 구버전 문서를 임의로 삭제하지 않는다.

## 캐시·한도

- 클라이언트별 1분 15개 HTTP 요청, 한 요청 최대 12개 공개 출처 묶음, 서버 동시 처리 3개를 유지한다. 입력을 모두 검사한 뒤 처리하며 한 항목의 실패로 다른 출처의 성공을 없애지 않는다. 기존 단건 API도 유지한다.
- 공개 출처 하나는 최대 40필드·원문 6,000 Unicode 문자이며 확장된 공급자 입력은 최대 12,000자다. 브라우저는 분할·중복 병합하고 서버는 응답 형식·크기도 검증한다.
- HTML 보호 태그를 포함한 실제 입력을 매 provider 호출 전에 공유 일일 예산으로 예약한다. fallback도 별도 예약하며 잔여 한도를 넘지 못한다. provider/검증/캐시 저장 실패의 예약도 환불하지 않는다. 원문 길이만으로 비용을 추정하지 않는다.
- 같은 공개 문구·처리 버전·목표 언어는 30일 공유한다. 원문이 바뀌면 별도 항목이며 현재 화면 원문과 응답 원문이 맞을 때만 교체한다. 프로세스 내 요청 병합과 공유 lease로 중복 호출을 제한하되 정확히 한 번의 과금을 보장하지 않는다.
- `public_content_translation_fields`는 문구 캐시, `public_content_translations`는 기존 요청 캐시, `public_content_translation_usage`는 UTC 일별 예약량이다. 유효한 legacy 결과는 남은 만료만 승계하며 브라우저 직접 접근을 열지 않는다.
- 세 collection group의 `expires_at` Timestamp TTL과 추가 만료 지연 0을 확인한다. 앱은 물리 삭제 전에도 만료 캐시를 거부한다. 정책 활성·실제 삭제 시각·청구량은 별도의 운영 증거로 확인한다. [TTL 운영](FIRESTORE_RULES.md)
- 브라우저는 공개 번역을 30분 재사용하고 비활성 항목은 300개 기준으로 정리한다. 언어 전환·페이지 이탈 시 대기 요청을 취소하고 늦은 응답을 이전 화면에 적용하지 않는다. 이미 전송한 요청의 과금 취소는 보장하지 않는다.
- 공급자 성공 뒤 캐시 저장 실패도 원문으로 복귀한다. 이후 Retry의 중복 과금 가능성은 일일 예약 한도 안에서 제한한다. 캐시·예산 저장소를 못 쓰면 신규 번역을 실패로 닫고 내부 오류·키를 사용자에게 노출하지 않는다.

## 실패 안내와 운영 확인

일일 예산을 넘은 개별 항목은 한국어로 유지하고 한국 시간 오전 9시(UTC 자정) 초기화를 안내한다. 이미 성공한 항목은 유지하며 다음 묶음도 유효한 서버 캐시를 사용할 수 있다. 다음 날 재방문할 때 전날의 한도 오류를 재사용하지 않는다. HTTP 요청 자체가 429로 제한될 때는 남은 대기 요청을 중단한다.

설정 누락·연결 실패·한도·검증 거부에는 원문과 해당 언어 속성을 유지하고 페이지 공통 영역에서 안내한다. 원문이 바뀌면 페이지를 다시 열도록 안내한다. 팝업 Retry는 같은 source kind/id/category의 실패만, 페이지 Retry는 활성 실패를 재시도하며 지속 상태 문단으로 초점을 이동한다. 닫기·Escape·초점 제한과 언어 전환 후 늦은 응답 무시는 유지한다.

모의 회귀는 기존 위치 교체·원문 복귀·캐시 재사용·보호 숫자 거부·fallback·저장소 실패·개인 입력 제외를 확인한다. 실제 공개 문구의 소량 번역 성공·반복 요청의 추가 예약 0·오류 후 복구는 별도로 확인하며 과거 테스트 수나 `available:true`로 대신하지 않는다. 한도를 소진하거나 일반 사용자 입력을 보내 시험하지 않는다.

학사 용어·지원 조건·긴 본문 품질, 실제 청구·예산 알림·quota·TTL 물리 삭제는 운영 확인 대상이다. Google 일일 quota의 Pacific Time 초기화와 앱 UTC 예산은 다르며 예산 알림은 자동 과금 차단이 아니다. 브라우저 번역 교체는 초기 HTML·OG·검색 스니펫의 영어 출력을 보장하지 않으므로 서버 metadata·canonical·hreflang·본문 언어를 따로 검사한다. 데이터 연결 전환은 [전환 절차](FIREBASE_CUTOVER.md)를 따른다.
