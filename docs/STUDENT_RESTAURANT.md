# 만나의집(기숙사 식당) 식단 자동화

만나의집은 기존 SU Lounge와 별도 식당입니다. SU Lounge의 수집기·데이터·식단 표시는 그대로 사용합니다. 만나의집은 GitHub Actions에서 이미지를 분석하고 선택한 Firebase 또는 Pages 경로에 공개 JSON을 발행합니다. 앱은 같은 출처의 `/api/public-data/student-restaurant-1.json`을 조회합니다.

```text
마지막 성공 분석 상태와 현재 공개 데이터 복원
→ Actions Secrets → 원본 API → 이미지 메모리 다운로드 → SHA-256·분석 문맥 비교
→ 변경 시 원본·확대 조각의 메뉴 열과 재료 열을 독립 전사
→ 날짜 세트 일치 확인 후 병합
→ 검증된 공개 JSON
→ Firebase: 만나의집만 갱신하고 나머지 22파일을 보존한 snapshot 발행
  또는 Pages: 기존 공개 자료와 함께 배포
→ 발행·배포 성공 또는 검증된 변경 없음(no-op) 후 성공 상태 캐시 저장
```

## 등록할 값

수집 자격 증명은 저장소 `Settings → Secrets and variables → Actions → Secrets`에 등록합니다. 저장 경로 선택과 공개 설정은 Actions Variables 및 Vercel의 해당 환경에 등록합니다. 실제 원본 주소와 키는 공개 파일·문서·이슈·로그에 붙이지 않습니다.

| 이름 | 등록 위치 | 용도 |
| --- | --- | --- |
| `HAKSIK_API_URL` | Actions Secret | 사용자가 확인한 원본 API 전체 주소 |
| `OPENAI_API_KEY` | Actions Secret | 자동 이미지 분석용 OpenAI 프로젝트 키 |
| `OPENAI_MODEL` | Actions Variable, 선택 | 기본값 `gpt-6.1-sol`을 다른 이미지·Structured Outputs 지원 모델로 변경 |
| `FIREBASE_SERVICE_ACCOUNT` | Actions Secret 및 Vercel 서버 환경변수 | Firebase 모드의 Storage·Firestore 서버 연결. 브라우저에 전달하지 않음 |
| `PUBLIC_DATA_BACKEND` | Actions Variable 및 Vercel 서버 환경변수 | `firebase`이면 Firebase, 미설정/`pages`이면 기존 Pages·번들 경로. Vercel은 build/runtime 양쪽에 같은 값 적용 |
| `PUBLIC_DATA_STORAGE_BUCKET` | Actions Variable 및 Vercel 서버 환경변수 | Firebase 공개 JSON용 버킷을 생산자와 소비자에 명시 |
| `NEXT_PUBLIC_CAFETERIA_JSON_URL` | Vercel 앱 공개 환경변수 | Pages 모드의 공개 식단 JSON 주소. Firebase 정상 조회에는 불필요하며 서버의 마지막 공개 URL fallback으로만 선택적으로 유지 |

Firebase 모드의 앱 rewrite는 빌드 때 결정되므로 `PUBLIC_DATA_BACKEND`의 runtime 값만 바꾸지 않고 재빌드·배포합니다. 버킷은 코드의 다른 버킷 설정 fallback에 기대지 않고 `PUBLIC_DATA_STORAGE_BUCKET`으로 명시합니다. 최초 active snapshot 준비와 전환·복구 조건은 [공개 데이터 Firebase 운영](PUBLIC_DATA_FIREBASE.md) 및 [전환 실행 가이드](FIREBASE_CUTOVER.md)를 따릅니다.

원본 주소는 Actions의 수집 단계에만 전달됩니다. Vercel 환경변수나 `NEXT_PUBLIC_` 변수에 등록하지 않습니다. `.env.example`의 빈 `HAKSIK_API_URL=`은 이름을 안내하기 위한 것이며, 실제 수집은 GitHub Actions에서만 실행합니다. 필요한 Secret이 비어 있으면 변수 이름만 포함한 오류로 중단합니다. 원본 해시로 검수한 JSON을 제출하는 수동 실행은 원본 주소만 필요합니다.

기본 모델은 복잡한 두 주 식단표에서 요일·끼니·메뉴/재료 열과 작은 한글을 구분하도록 `gpt-6.1-sol`과 `xhigh` 추론을 사용합니다. [공식 모델 문서](https://developers.openai.com/api/docs/models/gpt-6.1-sol)에서 이미지 입력·Responses API·Structured Outputs 지원을 확인할 수 있습니다. 기본 모델에는 원본 해상도 입력(`detail: original`)을 사용하고, 다른 모델로 변경하면 호환되는 `high` 입력을 사용합니다. 요청별 최대 출력 토큰은 40,000이며, 제한 시간은 480초이고 재시도는 한 번입니다.

컬러 원본과 겹침이 있는 균등 3×3 회색조 조각을 준비하고, 메뉴 열 전사와 재료 열 전사를 두 요청으로 병렬 실행합니다. 각 요청은 같은 원본과 확대 조각만 받으며 다른 응답을 교열하거나 다시 쓰지 않습니다. 두 결과의 날짜 세트가 완전히 같고 각각의 데이터 검증이 성공한 경우에만 같은 `updatedAt`으로 병합합니다. 메뉴가 모두 판독 불가이면 게시를 중단하지만, 재료가 모두 미제공이면 `null`로 유지합니다. 조각만 `sharp`로 회색조 변환한 뒤 최대 4배 nearest 확대하고, 긴 변은 4096픽셀 이하·짧은 변은 최소 1픽셀을 유지합니다. 문자를 이진화하거나 다시 그리지 않으며 고정된 식단 위치도 가정하지 않습니다. 모든 바이트와 Base64 Data URL은 메모리에서만 처리합니다. 입력은 10MiB·16M픽셀, 원본과 확대 조각의 합은 요청별 30MiB로 제한합니다.

한 셀의 줄바꿈은 이어 읽고, 원문의 오타·비표준 표기·중복·구두점을 그대로 보존하도록 지시합니다. 음식명 사전이나 메뉴별 치환 규칙은 사용하지 않습니다. 실제 원본 전수 대조에서는 확대와 추론을 강화해도 글자와 구두점 오독이 남았습니다. 자동 OCR 결과의 완전한 원문 일치를 보장하지 않으며, 확인된 오독은 아래의 원본 해시 한정 수동검수로 수정할 수 있습니다. 새 이미지의 자동 수집은 계속 유지합니다. 모델이나 분석 방식 변경의 품질 확인에는 원문 대조가 필요하며, 별도 수동 실행은 OpenAI 유료 분석이 발생할 수 있으므로 실행 범위와 비용을 확인한 경우에만 진행합니다.

AI는 이미지의 월·일·요일과 인쇄된 연도만 추출합니다. 연도가 없으면 이미지 HTTP `Last-Modified`의 연도 전후에서 수정 시각과 45일 이내이고 요일이 일치하는 날짜가 유일할 때만 확정합니다. 실행 시각은 `updatedAt`에만 사용합니다. 이미지 연도와 수정 시각이 충돌하거나 연도 근거가 없으면 게시를 중단합니다. 수정 시각은 식단 게시 시점의 근거로 사용하므로 오래된 표를 다시 올린 경우에는 운영자 확인이 필요합니다.

## 저장 모드 설정과 실행 확인

마이그레이션 후속 점검에서는 기존 정규 예약 주기의 결과를 확인하며, 추가 수동 수집·유료 분석은 보류합니다. 아래 설정·수동검수·재실행 절차는 별도 운영 작업이 필요한 경우의 안내이며 이 점검에서 실행할 작업을 뜻하지 않습니다. 입력 없는 수동 실행도 캐시가 맞지 않으면 유료 분석을 수행하므로 무료 dry-run으로 사용하지 않습니다.

1. Firebase 모드에서는 Actions와 Vercel에 같은 backend와 명시한 공개 버킷을 적용하고 서버 자격 증명과 기존 active snapshot을 확인합니다. Vercel은 build/runtime을 일치시켜 다시 배포합니다. 정상 Firebase 연동에는 `NEXT_PUBLIC_CAFETERIA_JSON_URL`이 필요하지 않습니다.
2. Pages 모드에서는 저장소 `Settings → Pages → Build and deployment → Source`를 `GitHub Actions`로 설정합니다. Vercel에는 검증된 공개 Pages JSON 주소를 `NEXT_PUBLIC_CAFETERIA_JSON_URL`로 등록하고 다시 배포합니다. 기존 공개 [식단 JSON](https://syu-kr.github.io/campus.syu.kr/cafeteria/student-restaurant-1.json) 주소는 원본 API 주소와 구분합니다.
3. `Actions → Daily Crawl - 만나의집 (기숙사 식당)`의 정규 실행에서 현재 공개 데이터 복원·수집·검증과 선택한 모드의 발행 결과를 확인합니다. Firebase는 `--publish --scope student-restaurant`, Pages는 전용 아티팩트 준비·배포 경로를 사용합니다. 실제 첫 수집 전에는 식단 JSON이 없을 수 있으며 예시 메뉴를 실제 데이터로 게시하지 않습니다.
4. 앱의 `/api/public-data/student-restaurant-1.json` 응답에서 데이터·출처·버전을 확인합니다. Firebase 성공은 `X-Public-Data-Source: firebase-storage`와 기대한 `X-Public-Data-Version`으로 판단하며, HTTP 200인 `bundled-fallback`을 Firebase 성공으로 세지 않습니다.
5. `/campus/cafeteria` 상단의 `SU-Lounge`·`만나의 집` 버튼으로 식당을 선택하고 오늘의 메뉴와 주간 메뉴를 확인합니다. Firebase 모드에서는 기존 `/cafeteria/student-restaurant-1.json` 주소도 같은 공개 API로 rewrite됩니다.

워크플로는 예약 실행과 수동 실행만 허용하고 공식 저장소의 `main`에서만 동작합니다. PR 코드에 Secret을 전달하는 트리거가 없습니다. 저장소 쓰기 권한과 자동 커밋은 필요하지 않습니다. Pages 배포용 `pages: write`, `id-token: write`와 소스 조회용 `contents: read`만 사용합니다.

예약은 매일 오전 07:00 KST 수집과 09:00 KST 재확인입니다. 월요일 이후에 늦게 올라오는 식단도 다음 예약에서 확인합니다. 매번 API의 최신 이미지 파일명을 조회하고, 성공 체크포인트의 이미지 바이트·분석 문맥·공개 출력이 모두 같으면 AI 분석을 생략합니다. 파일명만 바뀌고 내용과 분석 문맥이 같으면 재분석하지 않으며, 같은 파일명을 유지한 채 이미지 내용이 바뀌어도 재분석합니다. 공개 내용이 같으면 Firebase 발행은 no-op이고 Pages 재배포도 생략합니다. `.github/workflows/student-restaurant.yml`의 `cron: "0 22 * * *"`은 매일 22:00 UTC, `cron: "0 0 * * *"`은 매일 00:00 UTC를 뜻합니다. 변경할 때 KST에서 9시간을 빼고 날짜도 함께 변환합니다. Actions 예약은 실행 대기나 지연이 발생할 수 있습니다.

현재 공개 데이터에 새 파일이 추가된 뒤 과거 실행을 `Re-run jobs`하면, 당시 커밋의 허용 목록으로 현재 snapshot을 복원하다 `Invalid public data: manifest allowlist`로 중단될 수 있습니다. 이 경우 허용 목록 검증을 우회하거나 공개 파일을 삭제하지 말고, 해당 파일을 지원하는 최신 `main`에서 `Run workflow`로 새 실행을 시작합니다. 기존 실행의 재시도는 최신 코드를 가져오지 않습니다.

수집 실패 시 Actions의 수집 로그에는 고정 오류 코드와, OpenAI가 HTTP 오류를 반환했다면 숫자 상태만 남습니다. 원본 조회·이미지 준비·OpenAI 요청·결과 검증 실패를 구분할 수 있습니다. 이미지의 날짜와 요일이 충돌하면 별도 오류 코드로 중단하며, 원본 날짜가 확인될 때까지 기존 식단을 보존합니다. HTTP 429 중 OpenAI가 확인한 쿼터 부족과 요청 한도 초과는 오류 코드에 별도로 표시됩니다.

새 분석 결과와 성공 체크포인트에서 재사용한 식단은 한국시간 기준으로 주차를 확인합니다. 평일에는 이번 주, 주말에는 다음 주 평일 자료가 있으면 다음 주를 확인합니다. 원본 목록과 이미지는 모두 중간 캐시에 재검증을 요청합니다.

- 페이지 요청·이미지 다운로드·파싱·스키마 검증은 정상이고 확인된 날짜가 모두 기대 주차보다 이전인 경우(방학·미운영 기간 미갱신 등)에는 워크플로를 실패 처리하지 않고 `skipped_stale`(exit 0)로 종료합니다. 기존 공개 식단과 정상 체크포인트 해시는 덮어쓰지 않고 유지하며, Firebase·Pages 발행·배포 단계를 건너뜁니다. 캐시에 없던 이전 주 이미지를 처음 분석한 경우에는 `state.json`의 `staleSkip` 항목만 추가해 캐시를 갱신(`state_updated=true`)함으로써 다음 예약 실행에서 동일 이전 주 이미지에 대한 유료 OCR 재호출을 방지합니다. 공개 데이터가 바뀌지 않으므로 후속 `indexnow.yml` `workflow_run`이 실행되어도 변경 없음(`unchanged`)으로 판단해 실제 URL 제출은 0건입니다. Actions 로그와 warning annotation(`::warning::`)에 `이전 일자 유지: 수집일 YYYY-MM-DD / 기대일 YYYY-MM-DD`를 남깁니다.
- 수동검수(`reviewed_menu_json` + `reviewed_image_sha256`)에 이전 주 날짜만 포함된 경우에는 `skipped_stale`로 조용히 성공 처리하지 않고 `STUDENT_RESTAURANT_INVALID_MENU_DATE`(exit 1)로 중단해 오입력을 즉시 감지합니다.
- 원본에 이번 주 날짜가 있으나 기존 캐시 추출에서 누락되어 `source=cache`로 `skipped_stale`이 반복되는 경우에만 수동 실행의 `reanalyze_image`를 선택합니다. 이 옵션은 동일 이미지나 `staleSkip` 기록이 있더라도 유료 분석을 실행하며 아래의 검수 입력과 함께 사용할 수 없습니다. 기본값은 꺼져 있습니다.
- 네트워크·HTTP·타임아웃 오류, 응답/이미지 파싱 실패, 날짜 형식 오류, 미래/비정상 날짜(`STUDENT_RESTAURANT_INVALID_MENU_DATE`), 빈 분석(`STUDENT_RESTAURANT_EMPTY_ANALYSIS`) 등 실제 장애는 기존과 동일하게 실패(exit 1)로 중단하며 기존 공개 식단과 성공 체크포인트를 보존합니다.
- 수집 단계는 `GITHUB_STEP_SUMMARY`에 결과 상태(`updated` / `unchanged` / `skipped_stale` / `failed`)와 수집된 기준 일자를 한 줄로 기록합니다.

수동 실행에서 `validate_only`를 선택하면 같은 원본 수집과 검증을 수행하며, 공개 발행과 성공 체크포인트 저장은 건너뜁니다. 검수 입력 없이 실행하면 유료 이미지 분석이 발생할 수 있습니다.

## 원본 해시 한정 수동검수

자동 OCR에서 확인한 오독은 해당 이미지의 식단을 원문과 전수 대조한 뒤 수동 실행으로 수정합니다. 검수 JSON이나 실제 메뉴를 저장소에 고정하거나 음식별 치환 규칙을 추가하지 않습니다.

1. 원본과 날짜·메뉴·재료 셀을 대조해 공개 스키마의 JSON을 준비합니다. 읽을 수 없는 식사는 `null`로 남기고, 재료를 공식 알레르기 정보로 바꾸거나 내용을 추정하지 않습니다.
2. 검수한 원본 이미지 바이트의 SHA-256을 계산합니다. 이미지가 바뀌었다면 새 원본으로 다시 검수합니다.
3. `Actions → Daily Crawl - 만나의집 (기숙사 식당) → Run workflow`에서 `main`을 선택하고 `reviewed_menu_json`에 검수 JSON, `reviewed_image_sha256`에 해당 해시를 함께 입력합니다. 두 입력을 모두 비우면 평소의 자동 분석 경로를 실행하므로 유료 분석이 발생할 수 있으며, 하나만 입력하면 중단합니다.
4. 수집기가 원본을 다시 다운로드해 이미지 해시·공개 스키마·이미지 수정 시각과 45일 이내인 날짜를 확인합니다. 수정 시각이 없거나 검증이 실패하면 이전 공개 JSON과 성공 체크포인트를 유지합니다. 정상 입력의 `updatedAt`은 실제 반영 시각으로 갱신합니다.
5. 선택한 모드의 Firebase 발행/no-op 또는 Pages 준비·배포/no-op와 마지막 정상 체크포인트 저장이 성공했는지 확인하고, 공개 API 및 실제 앱의 메뉴와 재료를 원문과 다시 대조합니다.

검수 입력은 `workflow_dispatch` 이벤트의 `GITHUB_EVENT_PATH`에서만 읽고 로그나 별도 공개 아티팩트에 출력하지 않습니다. 입력에는 최종 메뉴 JSON과 해시만 넣고 원본 주소·파일명·이미지·키는 넣지 않습니다. 검수 실행은 기존 이미지 캐시가 있어도 검증을 거쳐 수정을 반영합니다. 모델 문맥은 자동 실행과 같게 유지하므로 다음 실행에서 이미지와 수정 시각이 그대로면 검수본을 보존하고 AI 분석을 생략합니다. 이미지나 날짜 근거·모델이 바뀌거나 캐시가 만료되면 다시 자동 분석하므로 새 결과는 별도 검증이 필요합니다.

## 데이터·상태·기존 배포 보존

| 경로 | 내용 | 공개 여부 |
| --- | --- | --- |
| `public/cafeteria/student-restaurant-1.json` | `updatedAt`, `weekStart`, `days`만 포함한 최종 식단·원문 재료 | 선택한 Firebase/Pages 경로에 게시 |
| `.cache/student-restaurant/state.json` | 마지막 성공 이미지 해시와 공개 JSON 검증 정보 | 공개 snapshot·Pages·Git·프론트엔드에 포함하지 않음 |
| 이미지 바이트·Base64·원본 API 응답 | 실행 중 메모리에서만 처리 | 저장·배포·로그 출력하지 않음 |

AI 분석을 생략하더라도 원본 API와 이미지는 조회합니다. 이미지 경로가 같아도 바이트가 달라지면 다시 분석합니다. 이미지 해시·현재 공개 JSON·분석 버전·분석 문맥 해시가 성공 상태에 일치할 때만 AI 호출을 건너뜁니다. 문맥 해시는 이미지 수정 시각과 실제 모델을 포함하므로 같은 바이트라도 날짜 근거나 모델이 달라지면 재분석합니다. 상태가 없어졌거나 JSON이 없거나 일치하지 않으면 다시 분석하므로, 첫 실행에서 공개 파일이 없는 상태를 건너뛰지 않습니다. 분석 방식이 바뀐 경우 기존 체크포인트도 한 번 다시 분석합니다.

내부 상태는 Actions cache의 별도 파일로 복원합니다. 전체 작업이 성공한 뒤 Firebase 발행(변경 없음 포함), Pages 배포, Pages 준비의 변경 없음, 또는 새 이전 주 이미지의 `staleSkip` 기록(`state_updated=true`) 가운데 하나가 확인될 때만 저장합니다. 분석만 성공하고 발행·준비·배포가 실패한 실행의 상태는 다음 실행에 성공본으로 복원되지 않습니다. 캐시가 만료·삭제되면 AI 호출이 한 번 더 발생할 수 있습니다. 공개 저장소의 캐시는 다른 워크플로나 PR에서 읽을 수 있으므로 Secret 저장소로 간주하지 않습니다. 캐시에는 해시와 `staleSkip` 날짜만 저장하고 주소·키·원본 응답은 넣지 않습니다.

Firebase 모드에서는 현재 active snapshot의 전체 자료를 검증·복원한 뒤 수집기가 `public/cafeteria/`의 식단을 갱신합니다. `--scope student-restaurant`는 이 한 파일만 소유하며 나머지 22파일은 직전 active의 바이트·해시·크기를 대조해 보존합니다. 기존 `sourceHealth`도 유지하고, 저장본 검증과 revision CAS를 통과한 snapshot만 활성화합니다. 내용이 같으면 새 버전·업로드·활성 쓰기를 만들지 않습니다.

Pages 아티팩트는 전용 출력 디렉터리에서 허용된 JSON과 기존 Pages 진입 파일만 작성합니다. 저장소나 `public/` 전체를 업로드하지 않습니다. 기존 일일 공지·SU Lounge·공휴일 등의 버전 데이터는 그대로 함께 보존하며, 일일 수집과 롤백도 만나의집 JSON을 복원·검증해 유지합니다. 만나의집 JSON이 잘못되었거나 조회가 실패하면 배포를 중단합니다. 최초 파일이 없는 404만 허용합니다.

만나의집 수집·일일 수집·롤백의 전체 실행은 Firebase 모드에서 `public-data-firebase`, Pages 모드에서 `crawl-data-pages` 공유 concurrency 그룹으로 직렬화하며 실행 중인 작업을 취소하지 않습니다. Firebase 참조 발행도 같은 Firebase 그룹을 사용합니다. 월간 전화번호·학사 일정 수집은 검토 PR 경계를 유지합니다. `Rollback Crawl Data`의 Firebase 경로는 보존된 공개 snapshot을 검증하고 예상 current/revision을 대조해 되돌립니다. 기존 Pages 경로는 버전형 일일 자료를 되돌리면서 만나의집 JSON의 최신 정상본을 유지합니다.

## 앱 연동과 갱신

브라우저는 두 모드 모두 같은 출처의 `/api/public-data/student-restaurant-1.json`만 조회하며 원본 API·OpenAI·Storage를 직접 호출하지 않습니다. Firebase 모드는 서버가 활성 manifest의 식단을 읽으므로 `NEXT_PUBLIC_CAFETERIA_JSON_URL`이 비어 있어도 연동됩니다. Pages 모드는 이 변수가 필요하며, 비어 있으면 미연동 상태를 안내합니다.

서버는 Firebase 조회가 실패하면 검증된 로컬 번들을 사용하고, 식단 번들 파일 자체가 없는 경우에만 `NEXT_PUBLIC_CAFETERIA_JSON_URL`의 공개 JSON을 마지막 fallback으로 조회합니다. 이 변수는 Firebase 정상 경로의 필수 설정이 아니며, 유지한다면 원본 식단 API가 아닌 별도 공개 JSON의 HTTPS 주소만 지정합니다. Firebase 모드에서 앱 자신의 식단 주소를 fallback으로 지정하면 API 재귀를 막기 위해 거부합니다. 공개 호스팅 주소를 바꾸면 앱도 다시 배포합니다.

만나의집의 정확한 로컬 복구 순서는 기존 `public/cafeteria/student-restaurant-1.json` → 해당 파일이 `ENOENT`이고 Firebase 모드일 때만 서버 전용 사본 `data-source/fallbacks/student-restaurant-1.json` → 두 파일 모두 `ENOENT`이면 기존 공개 URL입니다. Pages 모드는 서버 전용 사본을 읽지 않습니다. 잘못된 JSON·초과 크기·`EACCES`는 다음 fallback으로 넘기지 않고 실패하며, 기존 schema·HTTPS URL·자기 API 재귀 방지 검증을 유지합니다.

서버 사본은 `weekStart=2026-10-26`, `updatedAt=2026-10-25T23:43:27.846Z`를 보존한 정적 장애 복구용 snapshot이며 정규 Weekly의 자동 갱신 대상이 아닙니다. 이를 canonical `public/cafeteria/`에 넣으면 Pages 모드에서도 로컬 파일이 설정된 원격 식단 조회를 가리므로 서버 전용 경로에 둡니다. 기존 `github.io` 구주소를 직접 사용하는 앱·설치 앱과 마지막 URL fallback의 호환 정책이 확인되기 전에는 Pages 유지가 필요합니다. 이 새 경로의 실제 배포·serverless 파일 포함·운영 장애 복구는 아직 검증하지 않았습니다.

앱은 공개 JSON을 런타임 검증하고 선택한 식당의 오늘의 메뉴를 위에, 주간 메뉴를 아래에 표시합니다. 기본 선택은 SU-Lounge입니다. 두 식당 모두 한국시간 기준 평일 메뉴를 한 주씩 보여줍니다. 주말에는 다음 주 평일 자료가 있으면 그 자료를 먼저 보여줍니다. 만나의집 JSON은 `weekStart`부터 연속된 두 주(최대 14일)를 보관하므로 이미지가 그대로여도 다음 주에는 해당 주의 메뉴가 표시됩니다. `[]`는 이미지에 식사 미제공이 명시된 경우이고, `null`은 읽기 어렵거나 제공 여부가 불명확한 경우입니다. 로딩·조회 실패·데이터 없음을 구분하고 이미지 추출 안내를 표시합니다. 실패한 AI 분석의 상세 상태나 원본 메타데이터는 공개 JSON에 추가하지 않습니다.

공개 JSON에 지난 식단만 남았거나 날짜 목록이 비어 있으면 “금주 식단 데이터가 없습니다.”라고 안내합니다. 평일에는 홈과 학식 화면의 오늘의 메뉴에, 주말에는 학식 화면의 주간 메뉴에 표시합니다. 지난 식단의 날짜와 음식명은 숨기고, 이미지 추출 안내는 표시할 식단이 있을 때만 보여줍니다. 공개 JSON만으로는 원본 이미지가 없었는지 분석을 건너뛰었는지 구분할 수 없습니다. 조회 자체가 실패하면 오류와 재시도 버튼을 표시합니다.

표시할 주의 자료가 없으면 홈과 학식 화면은 5분마다 공개 JSON을 재확인합니다. 정상 자료는 30분, Firebase 복구 사본은 1분 주기를 유지합니다. 학식 화면에서는 직접 새로고침하거나 [학교 생활관 식당 안내](https://www.syu.ac.kr/school-life/facility-information/dorm-cafeteria/)에 기재된 만나의 집 연락처로 문의할 수 있습니다. 새로고침은 공개 JSON만 다시 읽으며 수집이나 유료 분석을 실행하지 않습니다.

각 날짜의 기존 `breakfast`, `lunch`, `dinner` 메뉴 배열은 유지합니다. 새 수집 결과에는 `ingredients: { breakfast, lunch, dinner }`를 추가하며, 각 배열은 해당 끼니의 재료 셀을 위에서 아래로 읽은 원문 문자열입니다. 한 재료 셀의 줄바꿈만 이어 붙이고 중복이나 구두점은 유지합니다. 재료를 읽을 수 없거나 표에 없으면 해당 끼니는 `null`입니다. 예전 JSON에 `ingredients`가 없어도 앱과 배포 검증은 호환됩니다.

확인한 원본 API에는 식권 상품 설명만 있고 별도의 알레르기 필드가 없습니다. 원본 이미지의 파란 글씨는 ‘재료’이며 공식 알레르기 표시가 아닙니다. 앱은 원문 재료를 알레르기 확인 참고용으로 구분해 표시하고, 음식명이나 재료를 바탕으로 알레르기 유무를 추정하지 않습니다. 공식 알레르기 정보는 미제공 상태로 안내하며 알레르기가 있는 이용자는 식당에 확인해야 합니다.

앱은 같은 출처의 공개 API를 `no-store`로 요청합니다. 정상 자료는 60초 캐시와 300초 stale-while-revalidate를 적용합니다. 표시할 주의 자료가 없으면 브라우저가 재검증하고 공유 캐시는 최대 30초만 유지합니다. Firebase 복구 사본은 계속 `private, no-store`입니다. Firebase active 정보는 서버에서 별도로 30초간 재사용하므로 발행·배포 직후에는 `updatedAt`·날짜와 응답의 출처·버전을 함께 확인합니다. 기존 공개 URL의 HTTPS 검증과 CSP 제한은 유지하며, 서버 fallback용 별도 호스팅을 사용할 때도 JSON 응답·캐싱 설정을 확인합니다. 공개 JSON은 인증 없이 읽는 용도입니다.

## 로컬 Mock 검증

실제 Secret과 외부 API 없이 다음 검증을 실행합니다.

```bash
npm ci
npm run test:unit -- scripts/student-restaurant.test.ts scripts/student-restaurant-openai.test.ts lib/student-restaurant.test.ts lib/cafeteria.test.ts scripts/publish-crawl-data.test.ts scripts/student-restaurant-workflow.test.ts lib/server/public-data-storage.test.ts lib/server/public-data.student-restaurant.test.ts app/features/cafeteria/StudentRestaurantMenu.test.tsx app/features/cafeteria/CafeteriaPageClient.test.tsx proxy.test.ts
npm run type-check
npm run check:crawl-data
```

수집·이미지 호스트/경로 검증·해시 비교·AI 생략·스키마·실패 시 이전 자료 보존은 Mock으로 확인합니다. Firebase 테스트는 수집기 출력 경로 우선, 범위 밖 자료 보존·저장본 검증·CAS와 reader의 fallback을 확인합니다. Pages 통합 테스트는 기존 자료 보존과 공개 아티팩트에서 내부 상태·원본 이미지·기타 파일이 제외되는지도 확인합니다. 실제 외부 API의 현재 응답, 이미지 품질, OpenAI 권한·비용, Firebase 권한·첫 정상 발행과 Pages 설정·실제 배포 성공은 별도 운영 확인 대상입니다.

## 장애 대응

아래 재실행은 원인과 실행 범위를 확인한 뒤 필요한 경우에만 수행합니다. 수동 실행·캐시 소실·모델 변경은 같은 이미지에서도 OpenAI 유료 분석을 다시 발생시킬 수 있습니다. 추가 유료 수집이 보류된 점검에서는 재실행이나 캐시 삭제 대신 기존 정상 자료와 정규 주기 결과를 확인합니다.

- Secret 미설정: Actions Secrets에서 필요한 이름과 값의 존재를 확인하고 수동 재실행합니다. 확인을 위해 값을 출력하지 않습니다.
- 원본 연결·응답·이미지 실패: 주소·응답을 로그에 붙이지 말고 원본 서비스를 별도로 점검한 뒤 재실행합니다. 마지막 정상 Firebase active snapshot 또는 Pages 자료를 유지합니다.
- 날짜 불확실·분석 거부·스키마 실패: 기존 JSON을 유지합니다. 읽을 수 있는 원본 식단이 게시된 뒤 재실행합니다. 실행일로 누락 날짜를 채우거나 가상 메뉴를 넣지 않습니다.
- OpenAI 인증·연결 실패: 등록된 키의 권한·프로젝트 상태를 운영자가 확인한 뒤 재실행합니다. 키를 로그·이슈에 남기지 않습니다.
- Firebase 복원·발행 실패: backend·명시 버킷·서비스 계정 권한과 active 무결성을 확인합니다. revision 충돌은 최신 active를 다시 대조하며, 이전 active나 성공 캐시를 삭제해 우회하지 않습니다.
- Pages 준비·배포 실패: Source와 environment protection, 공식 배포 단계의 오류를 확인하고 재실행합니다. 공개 배포 전환은 완성된 아티팩트 단위이며 이전 배포를 먼저 삭제하지 않습니다.
- 캐시 상태 불일치: 공개 JSON과 상태 검증이 맞지 않으면 자동으로 다시 분석합니다. 비용을 피하려고 실패 상태를 성공본으로 저장하지 않으며, 강제 재분석을 위한 캐시 삭제·수동 실행은 추가 유료 분석이 필요하고 실행 범위가 정해진 경우에만 검토합니다.

## 보안 한계

주소와 키는 Secrets로 주입하고 오류는 고정된 안전한 메시지로 처리합니다. 이미지 URL은 Secret 주소의 Origin과 검증한 이미지 경로로 생성하며, 다른 호스트로 이동하는 응답을 신뢰하지 않습니다. OpenAI에는 원본과 확대 조각의 Base64 Data URL만 보내므로 원본 서버 주소가 요청에 들어가지 않습니다. 타임아웃·응답 크기·이미지 콘텐츠 타입도 검증합니다.

구현 중 읽기 전용 확인에서는 원본 HTTP 응답을 받았고 HTTPS 연결은 시간 초과되었습니다. 이것만으로 HTTPS가 영구적으로 지원되지 않는다고 단정할 수는 없습니다. 원본을 HTTP로 설정하면 API 응답과 이미지 전송은 암호화되지 않습니다. 네트워크 관찰과 변조 위험은 Secret 등록만으로 해결되지 않으며, HTTPS를 지원한다고 위장하거나 TLS 검증을 끄지 않습니다. HTTPS 지원이 확인되면 Secret에 HTTPS 주소를 등록합니다.

GitHub Secrets는 저장소 관리자, 악성 워크플로 변경, runner 또는 공급망 침해에 대한 절대적인 비밀성을 보장하지 않습니다. 워크플로 변경 검토와 저장소 접근 관리는 필요합니다. 원본 엔드포인트를 숨기는 것과 메뉴 내용·제3자 서비스의 이용 권한은 별도 문제이며, 공개 JSON에는 메뉴·재료·날짜 외의 출처 식별 정보나 이미지를 넣지 않습니다.
