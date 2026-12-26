# 공개 콘텐츠 영어 표시와 자동 번역

기본 UI 사전과 원본 데이터는 분리한다. `/en`에서는 검수한 서비스 공지 영문본과 고정 표시 별칭을 우선하고, 한국어가 남은 허용 공개 필드만 Google Translate로 번역한다. 원본 ID·선택값·검색 조건·검증·저장값은 유지한다. [i18n 정책](I18N_POLICY.md)과 [UI 가이드](UI_DESIGN_GUIDE.md)를 함께 따른다.

## 사용자 흐름과 허용 범위

- English 진입 시 표시된 한국어 공개 문구를 기존 제목·본문·목록 위치에 교체한다. 글별 버튼이나 번역문을 덧붙이는 박스는 사용하지 않는다. 한국어로 돌아가면 원문을 표시한다.
- 캠퍼스 지도는 `app/campus/map/data/buildings.json`에서 건물 40개와 시설 498건의 한국어 표시명 `name`과 검토한 영문명 `nameEn`을 함께 관리한다. 과학관 90건과 기존 23개 건물 288건에 [11개 건물의 112건](#캠퍼스-지도-시설-보완-근거)과 [학교 부서·시설 안내에서 확인한 7건](#학교-부서와-시설-안내-대조)을 추가한 뒤 [중앙도서관의 옛 박물관 1건](#p2-학교-자료별-위치-대조)을 제외했다. 이후 [학과 사무실과 조교실 2건](#호실-검색과-학교-자료-5건-재대조)을 추가했다. 지도 핀, 인접 건물 목록, 검색 결과, 상세 패널은 영문명에 `lang="en"`을 적용하고 자동 번역 요청에서 제외한다. 건물명과 같은 이름의 시설도 해당 층을 검색할 수 있다. 변경 시 양쪽 이름과 호실·수량을 함께 검토한다.
- 전체 시설 중 층 번호가 확인된 488건은 숫자, 지하만 확인된 1건은 `basement`, 건물만 확인된 9건은 `unassigned`로 구분한다. 층 미확인 항목은 시설 수에만 포함한다. 외국인교수사택과 어린이집 두 동은 `floors`를 비워 두고 `guide`로 한영 안내를 선택한다. 건물 용도와 기관 전체 공시 자료는 층별 시설 집계와 검색 결과의 개별 시설에서 제외한다. 새 영문명이 없는 항목과 실제로 표시되는 별도 설명에는 기존 자동 번역을 유지한다.
- [국문 캠퍼스 지도](https://www.syu.ac.kr/about-sahmyook/college-guide/campusmap/)와 [영문 캠퍼스 지도](https://www.syu.ac.kr/eng/student-life/campus-map/)를 참고하고 백주년기념관, 제1실습관, 목공실습실 등은 3D 산책의 명칭을 따랐다. [박물관 자체 층별 안내](https://www.syu.ac.kr/museum/museum-introduction/floor-guide/)와 다른 5층 특별전시실 등은 앱에 수록된 원문을 기준으로 옮겼다. 현재 입주나 시설 운영 여부를 보증하지 않는다.
- [학교 지도에서 잘못 표기한 시설명 5건](#지도-표시명과-원문-검색)은 한국어 표기를 바로잡고 기존 표기를 `aliases`로 보존했다. 지도 검색과 시설 상세는 같은 행의 표시명을 사용한다. 제1실습관 5층 일부 입주사와 드림케팅·프랜들리 등 공식 영문 상호가 불분명한 경우 음역이나 설명식 표기를 썼다.
- [학교 연혁](https://www.syu.ac.kr/eng/about-sahmyook/history-of-sahmyook/)과 [의명신경과학연구소](https://www.syu.ac.kr/rnd/research-academic-department/research-institute/uimyung-research-institute-for-neuroscience/) 등도 명칭 검토에 참고했다. `WithBio`와 `Myuboda Co., Ltd.`는 공식 영문 상호가 확인되지 않아 안내용으로 표기했다.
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

### 지도에서 야외 장소 찾기

한글·영문 명칭과 별칭으로 25곳을 찾을 수 있다. 정확히 일치하는 야외 장소, 건물·시설, 일부가 일치하는 야외 장소 순으로 표시한다. 예를 들어 ‘동문’은 후문과 동문회 사무실을 모두 보여 준다. 결과의 산책 링크는 현재 언어를 유지하며 정문은 기본 시점, 나머지는 `?from=`에 지정된 지점에서 시작한다.

| 구분 | 야외 검색 대상 |
| --- | --- |
| 기존 시점 13곳 | 정문 소나무길, 후문(동문), 솔로몬광장, 셔틀 승차장, 대강당 분수대, 제명호 동쪽 산책로, 교직원 테니스장 남쪽 길, 농구장, 풋살장 옆 운동장 계단, 어린이집·상담센터 앞길, 제1과학관 안뜰, 다니엘관·요한관 선큰, 다니엘관 주차장 진입구 |
| 새 시점 12곳 | 학생 테니스장 서쪽 길, 제명호 서쪽 정자, 중앙도서관·음악관·체육관 맞은편·제3과학관 주차장 접근로, 사무엘관 숲길과 SAY 연결길, 중앙도서관–로터리 사선 보도, 디자인관 서쪽 지름길, 실험동물실 옆길, 다니엘관·요한관 광장 |

제3과학관 지하 주차장 시설 검색도 진입로로 연결한다. 운동시설과 주차장은 바깥 보행로를 기준으로 하고 울타리 안이나 주차장 내부의 통행 범위는 변경하지 않는다. 산책 중 외국인교수사택과 어린이집 두 동은 ‘건물 안내 보기’(View building information), 층별 목록이 있는 건물은 ‘층별 시설 보기’(View floor directory)를 표시한다.

### P2 학교 자료별 위치 대조

학교 지도와 부서별 안내가 다르면 이전 기록, 방문할 부서의 주소, 최근 근로지 공고를 함께 확인했다. 아래 다섯 곳은 한국어와 영어에서 같은 위치를 가리키도록 수정했다. 이전한 박물관의 옛 위치 한 건만 삭제했다. 야외 장소는 건물별 시설 수에서 제외하며 층 미확인 9건과 기존 현장 확인 항목은 유지한다.

| 시설 | 기존 지도 → 반영 위치 | 판단 근거 |
| --- | --- | --- |
| 대학원 교학팀 | 신학관 → 백주년기념관 1층 101호 | [대학원 안내](https://www.syu.ac.kr/admissions-education/graduate-school/)의 일반대학원과 신학대학원이 같은 호실을 안내한다. [2026학년도 2학기 국가근로](https://www.syu.ac.kr/blog/국가근로-2026학년도-2학기-국가근로-정기모집-안내희/) 8번의 건물과 층도 일치한다. |
| 취업진로지원센터 | 바울관 1층 → 학생회관 2층 | [2019년 학생회관 리모델링 기사](https://www.syu.ac.kr/blog/학생회관부터-도서관까지학내-곳곳-새로고침/)의 입주 층과 위 국가근로 16번의 근로지가 일치한다. |
| 학생처(구 학생지원처) | 바울관 1층 → 학생회관 3층 301호 | [학생처 담당업무](https://www.syu.ac.kr/about-sahmyook/organization-department/administrative-organizations/student-affairs-jobs-in-charge/)의 학생복지팀 위치와 위 리모델링 기사, [2026학년도 2학기 교내근로](https://www.syu.ac.kr/blog/교내근로-2026학년도-2학기-교내근로-정기모집-안내/)를 대조했다. |
| 사무처 | 백주년기념관 2층 → 1층 106호 | [행정기구](https://www.syu.ac.kr/about-sahmyook/organization-department/administrative-organizations/)와 [사무처 담당업무](https://www.syu.ac.kr/about-sahmyook/organization-department/administrative-organizations/business-affairs-jobs-in-charge/)의 대표 위치를 적용했다. 시설관리팀과 건축·안전관리팀은 사무실이 따로 있다. |
| 상담심리학과 사무실 | 국제교육관 102호 → 122호 | [학과 오시는 길](https://www.syu.ac.kr/couns/department-introduction/directions/), [창의융합대학](https://www.syu.ac.kr/admissions-education/college/creativity-and-convergence/), [캠퍼스투어 조교실 연락처](https://www.syu.ac.kr/about-sahmyook/college-guide/campus-tour-application/)에서 122호를 확인했다. |
| 박물관 | 중앙도서관 지하 1층 항목 삭제, 별도 박물관 유지 | [박물관 연혁](https://www.syu.ac.kr/museum/museum-introduction/history/)에 따르면 박물관은 2000년 10월 10일 도서관 안에서 문을 열었고 2013년 5월 30일 신축 건물로 이전했다. |

우체국과 손님방은 자료마다 층 표기가 달라 한영 안내에 차이를 표시한다. 같은 시설을 두 층에 중복 등록하지 않는다.

| 시설 | 유지한 위치와 근거 | 다른 표기 |
| --- | --- | --- |
| 우체국 / Post Office | 제3과학관 지하 1층. [우체국 개별 안내](https://www.syu.ac.kr/school-life/facility-information/post-office/)의 위치란과 [영문 캠퍼스 지도](https://www.syu.ac.kr/eng/student-life/campus-map/)가 일치한다. | [편의시설 종합 안내](https://www.syu.ac.kr/school-life/facility-information/facility-information-all/)에는 1층으로 나온다. 개별 안내의 1층 표기는 현금인출기 위치다. |
| 살렘관 손님방 / Guest Rooms | 지하 1층 B104~B106호. [학교 손님방 안내](https://www.syu.ac.kr/school-life/accommodation-guide/)는 층과 호실을 함께 명시하며 [예약 사이트 요금표](https://syuguest.com/pricing)에도 같은 호실이 나온다. | [예약 사이트 객실 소개](https://syuguest.com/rooms)에는 1층으로 나온다. |

그 밖의 대조 결과는 다음과 같다. 학과 주소와 조교실이 다를 수 있어 호실이 엇갈리는 자료만으로 시설을 옮기거나 통합하지 않았다.

| 대상 | 대조 결과와 유지 근거 |
| --- | --- |
| 학생회관 편의시설 | [편의시설 종합 안내](https://www.syu.ac.kr/school-life/facility-information/facility-information-all/)와 [학생식당 안내](https://www.syu.ac.kr/school-life/facility-information/cafeteria/)에 따라 CU와 SU Lounge는 1층을 유지했다. 영문 캠퍼스 지도에는 식당이 파인하우스로 남아 있다. 종합 안내의 안경점은 바울관 2층이나 [안경점 개별 안내](https://www.syu.ac.kr/school-life/facility-information/optician/)와 영문 캠퍼스 지도가 학생회관 2층으로 일치한다. |
| 박물관 5층 | 영문 캠퍼스 지도의 특별전시실과 [박물관 층별 안내](https://www.syu.ac.kr/museum/museum-introduction/floor-guide/)의 창조과학실이 다르다. 현재 전시실 명칭 변경은 유보했다. |
| 보건관리학과 | [미래융합대학](https://www.syu.ac.kr/admissions-education/college/future-convergence/)과 [학과 오시는 길](https://www.syu.ac.kr/syuhealth/department-introduction/directions/)은 에스라관 307호로 안내한다. 사무실은 [캠퍼스투어 조교실 연락처](https://www.syu.ac.kr/about-sahmyook/college-guide/campus-tour-application/)와 일치하는 304호를 유지했다. |
| 컴퓨터학부 | 미래융합대학의 컴퓨터공학부 주소는 제1실습관 405호다. [컴퓨터공학부](https://cse.syu.ac.kr/)와 조교실 연락처가 일치하는 401호를 유지했다. 연락처 표에서 405호는 빅데이터클라우드공학과다. |
| 생명과학과 | [화학생명과학과 사무실](https://www.syu.ac.kr/chem/department-introduction/assistant/)은 제1과학관 204호, 조교실 연락처는 제1과학관 407·206호다. 기존 제2과학관 407호 생명과학과 사무실과 같은 시설인지 확인되지 않아 유지했다. |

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

일일 예산을 넘거나 요청이 일시적으로 제한되면 화면에는 일부 콘텐츠가 한국어로만 제공된다는 안내를 표시한다. 한도와 초기화 시각은 표시하지 않는다. 이미 번역한 항목은 유지한다. 일일 예산을 넘은 개별 항목은 한국어로 남고 다음 묶음도 유효한 서버 캐시를 사용할 수 있다. 예산은 한국 시간 오전 9시(UTC 자정)에 초기화되며, 다음 날 재방문할 때 전날의 한도 오류를 재사용하지 않는다. HTTP 요청 자체가 429로 제한될 때는 남은 대기 요청을 중단한다.

설정 누락·연결 실패·한도·검증 거부에는 원문과 해당 언어 속성을 유지하고 페이지 공통 영역에서 안내한다. 원문이 바뀌면 페이지를 다시 열도록 안내한다. 팝업 Retry는 같은 source kind/id/category의 실패만, 페이지 Retry는 활성 실패를 재시도하며 지속 상태 문단으로 초점을 이동한다. 닫기·Escape·초점 제한과 언어 전환 후 늦은 응답 무시는 유지한다.

모의 회귀는 기존 위치 교체·원문 복귀·캐시 재사용·보호 숫자 거부·fallback·저장소 실패·개인 입력 제외를 확인한다. 실제 공개 문구의 소량 번역 성공·반복 요청의 추가 예약 0·오류 후 복구는 별도로 확인하며 과거 테스트 수나 `available:true`로 대신하지 않는다. 한도를 소진하거나 일반 사용자 입력을 보내 시험하지 않는다.

학사 용어·지원 조건·긴 본문 품질, 실제 청구·예산 알림·quota·TTL 물리 삭제는 운영 확인 대상이다. Google 일일 quota의 Pacific Time 초기화와 앱 UTC 예산은 다르며 예산 알림은 자동 과금 차단이 아니다. 브라우저 번역 교체는 초기 HTML·OG·검색 스니펫의 영어 출력을 보장하지 않으므로 서버 metadata·canonical·hreflang·본문 언어를 따로 검사한다. 데이터 연결 전환은 [전환 절차](FIREBASE_CUTOVER.md)를 따른다.

## P3 시설 정보 최신성 대조

2026년 12월 20일에 [P2 반영본](https://github.com/syu-kr/campus.syu.kr/blob/ff569b48bbd2a743ad27b42eccc71df822803d10/app/campus/map/data/buildings.json)과 학교 자료를 대조했다. 기존 496건 중 부서·학과 12건과 제1실습관 5층 18건의 한영 표기를 갱신했다. 층 미확인 9건과 현장 확인 목록은 유지했다.

### 부서와 학과 사무실

| 검토 대상 | 이전 안내 | 이번 안내와 근거 |
| --- | --- | --- |
| 백주년기념관 부서 3곳 | 입학처·재무처 1층, 기획처 2층 | [행정본부](https://www.syu.ac.kr/about-sahmyook/organization-department/administrative-organizations/)에서 입학처 107호, 재무처 102호, 기획처 201호를 확인했다. |
| 사무처 소속 3개 팀 | 백주년기념관 총무과에 건축·구매와 인사를 함께 표시하고 제1실습관에 안전관리팀과 영선팀을 표시했다. | [사무처 담당업무](https://www.syu.ac.kr/about-sahmyook/organization-department/administrative-organizations/business-affairs-jobs-in-charge/)의 2026년 4월 15일 자료에 따라 총무인사팀은 백주년기념관 106호, 건축·안전관리팀은 같은 건물 103호, 영선 업무를 맡는 시설관리팀은 제1실습관 205호에 표시했다. |
| 바울관 학사지원 | 학사지원실 1층 | 행정본부 안내와 [2026학년도 2학기 성적 공지](https://www.syu.ac.kr/blog/성적-2026년-2학기-k-mooc-이수증-제출-안내/)의 서류 제출처가 학사지원팀 101호로 일치한다. |
| 제1실습관 2곳 | 유아교육과 3층, 컴퓨터학부 401호 | [유아교육과 사무실](https://www.syu.ac.kr/ece/department-introduction/assistant/)은 305호다. [컴퓨터공학부](https://cse.syu.ac.kr/)와 [조교실 연락처](https://www.syu.ac.kr/about-sahmyook/college-guide/campus-tour-application/)가 일치하는 401호는 유지하고 [현 학부명](https://www.syu.ac.kr/eng/division-of-computer-science-and-engineering/)을 반영했다. 405호로 옮겼다고 볼 근거는 부족하다. |
| 제3과학관 3곳 | 물리치료학과 1층, 간호학과 2층, 약학과 3층 | 학과 사무실 안내에서 [물리치료학과 101호](https://www.syu.ac.kr/pt/department-introduction/assistant/), [간호학과 201호](https://www.syu.ac.kr/nursing/department-introduction/organization-chart/), [약학과 315호](https://www.syu.ac.kr/pharmacy/department/ta-and-office/)를 확인했다. |

부서와 학부의 옛 명칭은 검색 별칭으로 남겼다. 스미스관 1층 시설관리과와 제1실습관의 현 시설관리팀이 같은 부서인지, 기존 사무실이 폐쇄됐는지는 확인되지 않았다. 스미스관 자료와 아트앤디자인관 교환실은 유지했다. [P2에서 보류한 위치](#p2-학교-자료별-위치-대조)도 호실을 임의로 합치지 않았다.

### 제1실습관 5층 창업보육센터

기존 18개 상호에는 호실이나 기준일이 없었다. [산학협력단 입주기업 명단](https://www.syu.ac.kr/rnd/incubator-center/입주기업/)의 최종수정일 **2025년 7월 16일**을 `directoryAsOf`에 기록했다. 5002~5021호의 20개 호실이 19행에 나뉘어 있다. 오픈버스 스튜디오의 5010호와 5014호를 한 행으로 합치고 오픈테크트리의 5015~5016호를 그대로 유지해 18개 상호로 표시한다. [학교 지도 18번](https://www.syu.ac.kr/about-sahmyook/college-guide/campusmap/)과 [킴매트의 5005호 주소](https://kimmat.co.kr/29)로 건물과 층을 대조했다. 명단에 없는 옛 상호는 새 기업의 검색 별칭으로 쓰지 않는다. 공식 영문 상호가 불분명한 경우 음역이나 설명식 안내명을 사용했다.

[2026년 8월 입주기업 모집 공고](https://www.smes.go.kr/binet/board/editViewPop.do?boardID=RECRUIT&postSeq=999830120)에는 모집 규모만 1실로 나와 있다. 호실과 선정 결과는 알 수 없어 현재 입주나 공실을 확정할 수 없다. 대강당 지하의 [학생창업보육센터 모집 공고](https://www.syu.ac.kr/blog/2026년도-학생창업보육센터-입주팀-모집공고/)는 별도 시설에 해당한다.

### 정기 대조 절차

1. 매 학기 시작 전과 조직 개편·이전 공지가 나왔을 때 해당 부서의 담당업무, 학과 사무실 주소와 최근 방문 공지를 비교한다. 건물과 호실이 다르면 근거별 날짜와 유보 이유를 남긴다.
2. 입주 명단이 갱신되면 최신 호실표와 입주 결과를 대조한다. 상호와 호실을 함께 비교하고 중복·누락된 호실은 별도로 검토한다. 기준일은 원문 명단의 최종수정일을 사용한다.
3. 한영 시설명·호실, 검색 별칭, 층 요약, 건물별 시설 수를 함께 점검한다. 이전 위치의 중복 검색과 출발점 연결도 확인한다. 공개 자료로 층이나 출입구가 확인되지 않으면 기존 미확인 분류를 유지한다.

## 호실 검색과 학교 자료 5건 재대조

2026년 12월 20일 [#441](https://github.com/syu-kr/campus.syu.kr/pull/441)의 시설 496건을 기준으로 [학교 조교실 목록](https://www.syu.ac.kr/about-sahmyook/college-guide/campus-tour-application/)(2026년 3월 30일 수정), [영문 캠퍼스 지도](https://www.syu.ac.kr/eng/student-life/campus-map/)의 층별 표기와 해당 부서 안내를 다시 비교했다. 주소·학과 사무실·조교실이 다른 자료는 용도를 구분했다. 두 시설을 기존 층의 마지막에 추가하고 종전 시설과 출발점, 층 미확인 9건과 현장 확인 목록을 유지했다.

| 대상 | 재대조와 지도 반영 |
| --- | --- |
| 생명과학과·화학생명과학과 | 학교 지도는 제2과학관 407호를 생명과학과 사무실로 표기한다. [화학생명과학과 사무실](https://www.syu.ac.kr/chem/department-introduction/assistant/)과 [학과 오시는 길](https://www.syu.ac.kr/chem/department-introduction/directions/)이 공통으로 가리키는 제1과학관 204호를 [학과 영문명](https://www.syu.ac.kr/eng/department-of-chemistry-life-science/)과 함께 추가했다. 조교실 목록의 제1과학관 407·206호는 참고 안내에만 표시한다. 기존 사무실과의 동일성은 확인되지 않았다. |
| 스미스관 시설관리과 | 학교 지도에는 스미스관 1층으로 나온다. [사무처 담당업무](https://www.syu.ac.kr/about-sahmyook/organization-department/administrative-organizations/business-affairs-jobs-in-charge/)(2026년 4월 15일 수정)에서 영선 등 시설관리팀의 위치를 제1실습관 205호로 확인해 스미스관 항목에도 안내했다. 스미스관 폐쇄나 교환실 통합 근거는 없다. |
| 박물관 5층 | 학교 지도는 특별전시실, [박물관 층별 안내](https://www.syu.ac.kr/museum/museum-introduction/floor-guide/)(2018년 8월 14일 수정)는 창조과학실이다. 같은 층의 서로 다른 안내명을 한영 검색과 패널에 함께 표시한다. 현재 전시 내용이나 별도 전시실 수는 추정하지 않는다. |
| 에스라관 보건관리학과 | 학교 지도와 조교실 목록은 304호로 일치한다. [학과 홈페이지](https://www.syu.ac.kr/syuhealth/department-introduction/directions/)의 307호는 주소로 명시해 304호 안내에 병기한다. |
| 제1실습관 컴퓨터공학부 | [학부 홈페이지](https://cse.syu.ac.kr/)와 조교실 목록은 401호다. [미래융합대학](https://www.syu.ac.kr/admissions-education/college/future-convergence/)이 학부 주소로 표기한 405호는 조교실 목록에서 빅데이터클라우드공학과로 구별된다. 401호 사무실을 유지하고 405호는 해당 학과 조교실로 추가했다. |

### 검색과 회귀 검사

[#442](https://github.com/syu-kr/campus.syu.kr/pull/442)에서는 건물명·층·시설명 순서로 숫자 층이 있는 488건을 모두 찾았다. 층을 맨 뒤에 두면 한영 모두 같은 행을 찾지 못했다. ‘호실’로 검색하면 ‘실’이 시설명 조건으로 남아 93개 시설·호실 조합 중 34개만 일치했다.

| 구분 | 수정 후 검색 예시와 판정 |
| --- | --- |
| 조건 순서 | `제1실습관 401호 4층`, `컴퓨터공학부 제1실습관 401호`, `Room 401 Practice Center 1 4F` 모두 컴퓨터공학부 사무실을 선택한다. 건물과 층, 호실, 시설명이 같은 행에서 일치해야 한다. |
| 호실 표기 | `5011`, `5011호`, `5011호실`, `Room 5011`, `Rm. 5011`로 신잼과학을 찾는다. `308~310호`는 연속 범위, `5010·5014호`는 두 호실만, `101-1호`는 단일 호실로 취급한다. 한 호실에 여러 시설이 있으면 각 행을 유지한다. |
| 지하 | `SAY 별동 지하`, `SAY Annex Basement`로 음악학과 연습실을 찾는다. 지하 검색은 지하 층수가 알려진 시설도 포함한다. SAY 별동의 층수는 특정하지 않아 `B1`이나 `지하 1층`에 배정하지 않는다. `살렘관 B105호실 지하 1층`은 기존 손님방으로 연결한다. |

[검색 테스트](../app/campus/map/lib/mapData.test.ts)는 한영 시설명과 건물명의 양쪽 순서, 층 표기를 사용할 수 있는 489개 행의 세 조건 순서 6가지를 검사한다. 층 미확인 9건은 건물과 시설명으로 검사한다. [선택 테스트](../app/campus/map/components/FacilitySearch.test.tsx)와 [지도 연결 테스트](../app/campus/map/mapWalk.test.ts)는 같은 층·시설 선택과 산책 출발점을 검증한다. `npm run check:campus`로 실행한다.

### 건물 약칭과 한영 층·호실 검색

[#446](https://github.com/syu-kr/campus.syu.kr/pull/446)에서 `1실습관`은 건물 단독 검색에만 잡혔다. `제3과학관 B 1층`은 지상 1층 시설 6개를 반환했다. [검색 함수](../app/campus/map/lib/mapData.ts)에서 건물 약칭을 정식 명칭과 연결하고 공백을 지우기 전에 지하층, 호실과 층수를 구분한다.

| 구분 | 회귀 검사 기준 |
| --- | --- |
| 건물 약칭 | 제1실습관과 제1·2·3과학관 시설 137개에서 건물명 앞의 ‘제’를 생략해도 시설명 앞뒤 어느 쪽에서나 같은 행을 찾는다. `1과학관 안뜰`과 `3과학관 주차장`도 기존 산책 목적지에 연결한다. |
| 지하층 | 지하 시설 61개에서 `B1층`, `B 1층`, `B 1F`, `Floor B1`처럼 써도 해당 지하층만 표시한다. 지하 2층도 같은 규칙을 적용한다. `SAY 별동 B 1층`은 결과가 없다. |
| 지상층 | 지상 시설 427개에서 `1 F`와 `Floor 1`처럼 써도 해당 층만 표시한다. `Practice Center 1 Floor 4 Room 401`과 `4th Floor Practice Center 1 Rm. 401`은 같은 사무실로 연결한다. |
| 호실 | `살렘관 B 105호`와 `Salem Hall RoomB105`는 손님방을 찾는다. `온실 101 - 1호`와 `Greenhouse Room 101–1`은 세부 호실 101-1호로 연결한다. `1실습관 401 - 4층`에서는 401호와 4층을 따로 확인한다. |

## 지도 표시명과 원문 검색

2026년 12월 20일 [영문 캠퍼스 지도의 한국어 층별 목록](https://www.syu.ac.kr/eng/student-life/campus-map/)을 학과·학교 자료와 대조했다. 맞춤법과 학문 분야의 명백한 오기는 표시명과 층 요약에서 고치고, 원문도 검색할 수 있게 했다. 교과목명과 연구 분야는 용어의 근거로만 썼다. 기존 498개 행의 건물·층·순서·산책 출발점은 유지했다.

| 건물·층 | 원문 검색어 | 한국어·영어 표시명 | 확인 범위 |
| --- | --- | --- | --- |
| 제1실습관 1층 | 마케트로닉스실험실 | 메카트로닉스실험실 / Mechatronics Lab | [2017학년도 대학요람 475쪽](https://www.syu.ac.kr/wp-content/uploads/2017/05/삼육대학교요람2017학년도_최종.pdf#page=475)에서 메카트로닉스 용어를 확인했다. |
| 제1실습관 2층 | 전기저자기초실습실 | 전기전자기초실습실 / Basic Electrical and Electronics Lab | 같은 요람의 전기전자공학개론과 [전기전자회로 및 실습](https://www.syu.ac.kr/wp-content/uploads/2017/05/삼육대학교요람2017학년도_최종.pdf#page=481)을 참고했다. |
| 디자인관 1층 | 컴퓨터크래픽디자인실 | 컴퓨터그래픽디자인실 / Computer Graphics Design Lab | [아트앤디자인학과 교과목 소개](https://www.syu.ac.kr/arts/curriculum/introduction-of-subject/)에서 컴퓨터그래픽 용어를 확인했다. |
| 제1과학관 1층 | 식품여양학과 사무실 | 식품영양학과 사무실(103호) / Department of Food and Nutrition Office (Room 103) | [학과 사무실 안내](https://www.syu.ac.kr/fn/department-introduction/assistant/)에서 층과 호실이 확인된다. [학과 주소](https://www.syu.ac.kr/fn/department-introduction/directions/), [미래융합대학](https://www.syu.ac.kr/admissions-education/college/future-convergence/), [학교 조교실 목록](https://www.syu.ac.kr/about-sahmyook/college-guide/campus-tour-application/)과 [학과 영문명](https://www.syu.ac.kr/eng/department-of-food-nutrition/)도 대조했다. |
| 제3과학관 4층 | 역제학연구실 | 약제학연구실 / Pharmaceutics Research Lab | [약학과 전공별 연구실](https://www.syu.ac.kr/pharmacy/undergraduate-information/graduate-school/laboratory-by-major/)은 약제학실과 생물약제학실을 구분한다. 약제학실로도 검색한다. 학과 목록에는 호실이 없어 기존 두 연구실의 층과 용도는 지도 기준으로 각각 유지했다. |

식품영양학과 사무실에 103호를 추가해 시설·호실 조합은 93개에서 94개가 됐다. 서로 다른 호실 번호는 58개다. 같은 층의 식영과 조교실이 이 사무실과 동일 공간인지는 확인되지 않아 그 행에 호실을 추가하거나 두 행을 합치지 않았다. 학과 자료에서 강의실·연구실의 현 운영 상태나 실물 문패까지 확인할 수는 없다.

### 기존 위치 안내와 입주기업 재확인

- [학교 자료가 다른 다섯 곳](#호실-검색과-학교-자료-5건-재대조)은 지도와 각 부서의 안내를 다시 비교했다. 화학생명과학과 204호와 조교실 목록 407·206호, 스미스관 시설관리과와 제1실습관 시설관리팀 205호, 박물관 5층의 두 전시실 명칭, 보건관리학과 304호와 주소 307호, 컴퓨터공학부 401호와 단과대학 소개 405호의 차이가 남아 기존 안내를 유지했다. [미래융합대학](https://www.syu.ac.kr/admissions-education/college/future-convergence/)(2026년 4월 20일 수정)과 [조교실 목록](https://www.syu.ac.kr/about-sahmyook/college-guide/campus-tour-application/)(2026년 3월 30일 수정)은 시설 용도를 구분해 읽어야 한다.
- 제3과학관 우체국은 [개별 위치 안내](https://www.syu.ac.kr/school-life/facility-information/post-office/)의 지하 1층과 [통합 안내](https://www.syu.ac.kr/school-life/facility-information/facility-information-all/)의 1층이 여전히 다르다. 살렘관은 [학교 숙박 안내](https://www.syu.ac.kr/school-life/accommodation-guide/)(2026년 1월 21일 수정)의 지하 1층 B104~B106호와 [예약 요금표](https://syuguest.com/pricing)의 호실이 일치하나 [객실 소개](https://syuguest.com/rooms)에는 1층으로 나온다. 두 곳 모두 한영 안내에 차이를 남겼다.
- [창업보육센터 입주기업](https://www.syu.ac.kr/rnd/incubator-center/입주기업/)의 최종수정일은 2025년 7월 16일이다. 19행을 호실별로 대조해 제1실습관 5층의 18개 상호, 5002~5021호 20실과 일치함을 확인했다. 5010·5014호는 한 상호가 쓰는 두 호실이고 5015~5016호는 한 행에 기재된 연속 호실이다. 더 최근의 호실별 배정 명단을 확인하지 못해 기존 기준일을 유지했다.
