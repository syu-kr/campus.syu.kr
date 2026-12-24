# 예약 작업 격리 검증과 전환

GitHub Actions 예약 이벤트는 러너 대기나 플랫폼 지연·누락이 발생할 수 있어, 셔틀 시간표 발행(Eventarc·Workflows·outbox)과 평일 08:00 KST 공지 푸시(Cloud Scheduler + OIDC) 경로를 분리 전환하기 위한 검증·전환 기준을 정리한다. [GitHub 예약 이벤트](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 셔틀 시간표 발행

발행 요청을 만들거나 실패한 요청을 재시도할 때 작은 outbox 레코드를 같은 Firestore 트랜잭션에 기록한다. 레코드는 발행 요청 ID와 순번으로 연결한다. Eventarc가 outbox 생성 이벤트를 Google Workflows에 보내면 [이벤트 전달 정의](../infra/workflows/shuttle-publication-event.yaml)가 인증된 POST로 이벤트 메타데이터만 전달한다. Relay는 지정된 저장소의 `publish-shuttle-admin.yml`에 요청 ID를 넘긴다. 발행 워커가 기존 방식으로 `main`의 push CI, 공용 데이터 발행 잠금, 활성 버전과 소유권 조건을 검사하고 공개 응답을 확인한다. [Firestore Eventarc 트리거](https://docs.cloud.google.com/eventarc/standard/docs/workflows/route-trigger-cloud-firestore) · [Actions workflow dispatch](https://docs.github.com/en/rest/actions/workflows?apiVersion=2026-03-10#create-a-workflow-dispatch-event)

- Stage는 별도 저장소의 기본 브랜치 `main`, 전용 GitHub App, 별도 Firebase와 Storage, 전용 HTTPS 앱을 사용한다. Firebase 프로젝트는 `syu-shuttle-staging-<1~10자리 접미사>` 형식으로 만든다. 운영 worker cron과 staging 수동 worker는 각자 이 조건을 통과해야 한다. staging 저장소는 [셔틀 운영 문서](SHUTTLE_SCHEDULE_ADMIN.md)의 `SHUTTLE_STAGING_*`와 `SHUTTLE_PUBLICATION_STAGING`을 등록한다.
- Relay 서버에 `SHUTTLE_DISPATCH_TARGET=staging`과 `SHUTTLE_DISPATCH_FIREBASE_PROJECT`를 등록한다. `SHUTTLE_DISPATCH_GITHUB_*`에는 staging 저장소, `main`, `publish-shuttle-admin.yml`, App ID, 설치 ID와 PEM을 각각 등록한다. App은 대상 저장소에만 설치하고 `Actions: Read and write`를 부여한다. 이 권한은 설치된 저장소 전체의 Actions에 적용된다. 앱 구성과 Firebase 발행 조건을 검증한 뒤 이 환경에만 `SHUTTLE_ADMIN_DISPATCH_ENABLED=1`을 설정한다.
- Firestore 위치에 맞춰 Eventarc Standard에서 `google.cloud.firestore.document.v1.created`, `database=(default)`, document 패턴 `shuttle_admin_dispatch_outbox/{outboxId}`로 필터링한다. 이벤트 실행 서비스 계정에는 해당 Workflow 호출 권한을 준다. Workflow가 HTTP로 사용할 별도 실행 서비스 계정을 연결하고 해당 계정의 숫자 ID를 `SHUTTLE_DISPATCH_EVENT_SUBJECT`로 등록한다. Workflow의 `SHUTTLE_DISPATCH_URL`과 앱의 `SHUTTLE_DISPATCH_OIDC_AUDIENCE`는 같은 HTTPS 전체 경로 `/api/internal/shuttle-publication-dispatch`를 사용한다.
- Firestore 이벤트를 받는 Eventarc 트리거 계정에 프로젝트의 `roles/eventarc.eventReceiver`와 `roles/workflows.invoker`가 있는지 확인한다. 이 계정과 Workflow가 Relay에 OIDC로 요청할 때 사용하는 계정은 분리한다. [Eventarc의 Workflows 대상 권한](https://docs.cloud.google.com/eventarc/standard/docs/workflows/roles-permissions#grant-eventarc-trigger-permissions)
- 동일 경로에 Cloud Scheduler가 1분마다 POST하도록 별도의 호출 계정을 사용한다. 계정 숫자 ID와 짧은 Job ID를 각각 `SHUTTLE_DISPATCH_RECONCILE_SUBJECT`, `SHUTTLE_DISPATCH_RECONCILE_JOB`에 등록한다. 별도 계정을 통해 Scheduler 요청과 이벤트 요청을 구분한다. 보호 프리뷰를 사용하면 플랫폼 인증을 통과하는 별도 서비스 연동이 필요하다. 격리 Firebase와 합성 데이터만 들어 있는 HTTPS 환경에서는 이 라우트의 OIDC를 호출 인증으로 사용할 수 있다. [스케줄러 HTTP 인증](https://docs.cloud.google.com/scheduler/docs/http-target-auth)
- 같은 outbox를 두 번 전달하고, 다른 요청은 이벤트를 일부러 차단한다. 중복 이벤트에는 한 번만 dispatch가 발생해야 하고, 누락 이벤트는 reconciliation이 찾아야 한다. GitHub가 요청을 받았으나 worker가 시작하지 않는 경우와 공유 잠금이 오래 점유되는 경우도 확인한다. outbox의 `workflowRunId`, worker 시작, 활성 버전, 공개 응답을 같은 요청으로 대조한다. 시범 기준은 경합이 없거나 잠금이 해제된 뒤 2분 안에 인수, 소비 대기 10분에서 경보, 활성화 후 120초 안에 공개 버전 일치다. 재시도 소진도 별도 경보로 기록한다.

## 공지 푸시

- 후보 Cloud Scheduler는 시간대를 `Asia/Seoul`, 예약을 `0 8 * * 1-5`로 지정한다. 재시도 기간은 30분 이내로 제한한다. `/api/internal/daily-notification`의 전체 HTTPS URL을 OIDC audience로 사용하고 `DAILY_PUSH_SCHEDULER_AUDIENCE`, 숫자 서비스 계정 ID `DAILY_PUSH_SCHEDULER_SUBJECT`, 짧은 잡 ID `DAILY_PUSH_SCHEDULER_JOB`을 등록한다. 인증된 요청의 원래 예약 시각을 읽는다. 평일 08:00 KST 분 안의 초와 소수부는 같은 08:00 슬롯으로 정규화해 날짜, 전날 날짜, 중복 방지 키와 08:30 종료 시각을 결정한다. [스케줄러 예약 식별과 재시도](https://docs.cloud.google.com/scheduler/docs/configuring/deduplicate-job-requests)
- 인증 Scheduler 잡은 잡과 같은 프로젝트에 속한 호출 계정을 사용한다. 잡을 생성하거나 갱신하는 주체에 해당 호출 계정의 `iam.serviceAccounts.actAs`가 있는지, Google 관리 Scheduler 서비스 에이전트에 `roles/cloudscheduler.serviceAgent`가 있는지 각각 확인한다. [Scheduler 호출 계정과 인증 권한](https://docs.cloud.google.com/scheduler/docs/http-target-auth#set-up-a-service-account)
- 첫 원격 검증은 검증 환경의 `DAILY_PUSH_SCHEDULER_MODE=shadow`에서 진행한다. 평일 08:00~08:30 KST 범위의 원래 예약으로 읽기만 수행한다. 강제 실행은 예약 헤더가 없거나 다음 예약일 수 있으므로 자연 실행과 구분한다. 인증 불일치, 같은 슬롯 반복, 08:30 또는 익일 도착, 소스 실패와 신선한 0건을 확인한다. 전환 판단 전 10평일 동안 자연 예약을 측정하고 08:05까지 시작, 08:10까지 관측 완료 또는 경보를 확인한다.
- 학사·장학 두 소스는 동일 활성 버전에 속해야 하고 전날 20:17 KST 정기 전수 수집 시작 이후 성공해야 한다. 이 경계는 기존 수집 주기를 기준으로 한 초기 기준이다. 늦은 저녁에 게시되어 다음 수집까지 들어오지 않은 공지까지 보장하려면 푸시 전 별도 수집이 필요하다.
- 발송을 켜는 단계는 운영 도메인의 Vercel Production과 운영 Actions 설정을 함께 전환한다. Vercel의 `DAILY_PUSH_SCHEDULER_MODE=cloud`로 준비하고, 기존 GitHub Actions의 동명 Variable을 `cloud`로 바꿔 cron을 관측 전용으로 돌린 뒤 승인된 운영 잡의 정상 슬롯부터 발송을 확인한다. 중복 방지 키는 기존 `daily-summary:YYYY-MM-DD`를 유지한다. 모호한 발송 응답과 부분 실패는 잠금을 유지하고 기록을 확인한다. 전환 후 수동 발송은 정확한 `slot_date`와 열린 시간창을 요구한다.
- 평일 08:30 KST에 해당 슬롯의 `sent`, `no-recipients` 또는 기존 처리 기록이 없으면 알린다. `held`, `dispatching`, `record-unconfirmed`는 Cloud Scheduler의 HTTP 2xx 여부와 별도로 발송 잠금과 FCM 결과를 확인한다. 발송 문구는 기존 기본 문구를 사용할 수 있으며 Production에서 AI 문구가 필요할 때만 환경별 OpenAI 키를 등록한다.

격리 검증은 `npm run check`와 로컬 Auth·Firestore 에뮬레이터의 `npm run test:service-flows:integration`으로 반복할 수 있다. 에뮬레이터에서는 합성 데이터를 사용하고 Google 인증 공개키 조회와 FCM을 테스트 대역으로 바꾼다.

## 전환 중 문제 발생 시

- 셔틀은 새 Eventarc 및 재조정 잡을 중지하고 `SHUTTLE_ADMIN_DISPATCH_ENABLED`를 끈다. 대기 중인 동일 요청 ID는 기존 워커로 처리한다. 이미 활성화한 시간표는 공개 버전과 기존 이력을 확인해 복구를 판단한다.
- 공지 푸시는 Cloud Scheduler 발송을 먼저 중지한다. 기존 발송 경로를 되돌리기 전에 해당 슬롯의 저장된 결과와 발송 잠금을 대조한다. 부분 실패와 진행 중 잠금은 자동으로 초기화하지 않는다.
