# 예약 작업 격리 검증과 전환

확인 기준 커밋은 `a627bc06`이다. 12월 3일 새벽 KST 점검에서 셔틀의 5분 cron은 정상 간격으로 실행되지 않았고, 공지 푸시는 12월 1일 08:00 예약이 같은 날 20:32에 실행됐다. 12월 2일 푸시 실행은 다음 날 점검 시각까지 기록에 없었다. 관측된 실행의 러너 시작 대기는 수 초였다. GitHub 내부에서 개별 예약이 지연되거나 누락된 이유는 확인할 수 없었다. 월간 수집은 11월 2일 데이터 브랜치 push 뒤 GitHub의 Actions PR 생성 정책으로 PR 생성을 거절당했다. 12월 실행은 데이터 변경이 없었다. [GitHub 예약 이벤트](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [조직 Actions 정책](https://docs.github.com/en/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization#preventing-github-actions-from-creating-or-approving-pull-requests)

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
- 셔틀과 공지의 인증 Scheduler 잡은 각각 잡과 같은 프로젝트에 속한 호출 계정을 사용한다. 잡을 생성하거나 갱신하는 주체에 해당 호출 계정의 `iam.serviceAccounts.actAs`가 있는지, Google 관리 Scheduler 서비스 에이전트에 `roles/cloudscheduler.serviceAgent`가 있는지 각각 확인한다. [Scheduler 호출 계정과 인증 권한](https://docs.cloud.google.com/scheduler/docs/http-target-auth#set-up-a-service-account)
- 첫 원격 검증은 검증 환경의 `DAILY_PUSH_SCHEDULER_MODE=shadow`에서 진행한다. 평일 08:00~08:30 KST 범위의 원래 예약으로 읽기만 수행한다. 강제 실행은 예약 헤더가 없거나 다음 예약일 수 있으므로 자연 실행과 구분한다. 인증 불일치, 같은 슬롯 반복, 08:30 또는 익일 도착, 소스 실패와 신선한 0건을 확인한다. 전환 판단 전 10평일 동안 자연 예약을 측정하고 08:05까지 시작, 08:10까지 관측 완료 또는 경보를 확인한다.
- 학사·장학 두 소스는 동일 활성 버전에 속해야 하고 전날 20:17 KST 정기 전수 수집 시작 이후 성공해야 한다. 이 경계는 기존 수집 주기를 기준으로 한 초기 기준이다. 늦은 저녁에 게시되어 다음 수집까지 들어오지 않은 공지까지 보장하려면 푸시 전 별도 수집이 필요하다.
- 발송을 켜는 단계는 운영 도메인의 Vercel Production과 운영 Actions 설정을 함께 전환한다. Vercel의 `DAILY_PUSH_SCHEDULER_MODE=cloud`로 준비하고, 기존 GitHub Actions의 동명 Variable을 `cloud`로 바꿔 cron을 관측 전용으로 돌린 뒤 승인된 운영 잡의 정상 슬롯부터 발송을 확인한다. 중복 방지 키는 기존 `daily-summary:YYYY-MM-DD`를 유지한다. 모호한 발송 응답과 부분 실패는 잠금을 유지하고 기록을 확인한다. 전환 후 수동 발송은 정확한 `slot_date`와 열린 시간창을 요구한다.
- 평일 08:30 KST에 해당 슬롯의 `sent`, `no-recipients` 또는 기존 처리 기록이 없으면 알린다. `held`, `dispatching`, `record-unconfirmed`는 Cloud Scheduler의 HTTP 2xx 여부와 별도로 발송 잠금과 FCM 결과를 확인한다. 발송 문구는 기존 기본 문구를 사용할 수 있으며 Production에서 AI 문구가 필요할 때만 환경별 OpenAI 키를 등록한다.

### 독립 관찰

발송 잡과 분리한 실행 주체에서 한국 날짜를 지정해 `npm run observe:daily-push -- --mode shadow --date YYYY-MM-DD --project PROJECT --region REGION --job JOB --receiver CLOUD_RUN_SERVICE --source DEPLOYED_SHA`를 실행한다. 08:05 시작은 Scheduler의 이벤트 시각으로 판단하고, 08:10 shadow 완료는 같은 슬롯의 수신기 결과·HTTP 응답·Scheduler 완료를 대조한다. Cloud Scheduler 예약 헤더는 재시도에도 같은 슬롯을 가리킨다. 감사 기록에 측정 잡의 수동 호출이 있으면 자연 실행 집계에서 제외한다. [실행 로그](https://docs.cloud.google.com/scheduler/docs/viewing-logs) · [수동 실행 감사 로그](https://docs.cloud.google.com/scheduler/docs/audit-logging)

실제 발송 전환 뒤에는 같은 관찰 명령의 `--mode cloud`를 사용하고 `--receiver`와 `--source`를 뺀다. 08:30부터 해당 슬롯의 Firestore 문서만 읽는다. 기존 Actions의 `success`는 같은 발송 잠금의 성공·실패·전체 건수와 완료 시각으로 대조한다. 관찰기는 Application Default Credentials로 예약 설정·로그를 읽으며, cloud 모드에서만 Firestore 문서 조회 권한을 사용한다. [로그 조회 권한과 페이지 처리](https://docs.cloud.google.com/logging/docs/reference/v2/rest/v2/entries/list) · [Firestore 필드 제한](https://docs.cloud.google.com/firestore/docs/reference/rest/v1/projects.databases.documents/get)

기한에 근거가 없으면 `not-observed`, 로그 조회에 실패하면 `observation-unavailable`을 출력한다. 늦게 도착한 기록은 이벤트 시각을 기준으로 다시 판정한다. 실행 주체와 경보 전달 경로를 실제 환경에서 검증하고 종료 코드 2를 운영 알림에 연결한다. 운영 전환 판단에는 10개의 자연 슬롯을 각각 대조한다.

#### 예약 실행과 누락 경보

검증한 Git 소스에서 `docker build --platform=linux/amd64 -f infra/daily-push-observer.Dockerfile -t "$OBSERVER_IMAGE" .`로 관찰기 이미지를 만든다. Cloud Run Jobs에는 이미지 다이제스트를 지정한다. 기존 `--date YYYY-MM-DD` 대신 `--scheduled`를 사용하면 한국 날짜를 선택한다. 예약 모드는 평일 08:05~08:35 KST에만 조회한다. 로그에 `event=daily-push-observation`과 `severity`를 남기며, 기한 이후에 일어난 이벤트와 필요한 근거가 아직 없는 상태에는 종료 코드 2를 반환한다.

| Cloud Run Job | Scheduler 설정 (`Asia/Seoul`) | 읽는 범위 |
| --- | --- | --- |
| `daily-push-observer-start` | `5 8 * * 1-5` | Scheduler 시작. 현재 관찰 중인 발송 경로에 맞춰 `shadow` 또는 `cloud` 사용 |
| `daily-push-observer-shadow` | `10 8 * * 1-5` | `shadow` 수신 로그와 HTTP 응답. 격리 시범에서 실행 |
| `daily-push-observer-terminal` | `30 8 * * 1-5` | `cloud` 발송 잠금 및 완료 기록. 운영 전환 승인 이후 실행 |

포함된 이미지 진입점에 `--scheduled,--mode,MODE,--project,MEASURED_PROJECT,--region,MEASURED_REGION,--job,MEASURED_JOB`을 인자로 전달한다. shadow에서는 `--receiver,RECEIVER,--source,SHA`를 추가한다. `--job`은 관찰 대상인 08:00 발송 Scheduler 이름이다. 각 Cloud Run Job은 태스크 1개와 재시도 0회로 실행한다. 이미지에서 사용하는 관찰 계정에는 관찰 대상의 Scheduler 설정과 로그 조회 권한을 주고, Cloud 모드에서만 Firestore 읽기 권한을 추가한다. Scheduler 호출용 계정의 `roles/run.invoker`는 해당 Cloud Run Job에 부여한다.

관찰기는 Scheduler 설정·로그 조회와 Firestore 조회에 공통으로 지원되는 OAuth `cloud-platform` 범위를 사용한다. 관찰용 서비스 계정의 IAM에는 `cloudscheduler.jobs.get`, `logging.logEntries.list`, Cloud 모드에서만 `datastore.entities.get`을 적용한다. 이 권한은 관찰 대상 프로젝트를 기준으로 확인한다. 수동 호출 구분에 쓰는 `RunJob` 기록은 Admin Activity 로그다. 기존 사용자 ADC로 수동 관찰할 때는 저장된 인증의 OAuth 범위와 실제 권한도 확인한다. [Scheduler 설정 조회](https://docs.cloud.google.com/scheduler/docs/reference/rest/v1/projects.locations.jobs/get) · [로그 조회](https://docs.cloud.google.com/logging/docs/reference/v2/rest/v2/entries/list) · [Firestore IAM](https://docs.cloud.google.com/firestore/native/docs/security/iam) · [Scheduler 감사 로그](https://docs.cloud.google.com/scheduler/docs/audit-logging)

```bash
gcloud scheduler jobs create http "$OBSERVER_JOB" --project="$OBSERVER_PROJECT" \
  --location="$SCHEDULER_REGION" --schedule="$OBSERVER_CRON" --time-zone=Asia/Seoul \
  --uri="https://run.googleapis.com/v2/projects/$OBSERVER_PROJECT/locations/$OBSERVER_REGION/jobs/$OBSERVER_JOB:run" \
  --http-method=POST --headers=Content-Type=application/json --message-body='{}' \
  --oauth-service-account-email="$OBSERVER_INVOKER" --max-retry-attempts=0 --attempt-deadline=30s
```

Scheduler의 성공 응답은 Cloud Run 실행 생성의 증거다. 관찰 결과는 Cloud Run 로그를 읽는다. 다음 로그 필터를 승인된 알림 채널에 연결한다.

```text
resource.type="cloud_run_job"
resource.labels.project_id="OBSERVER_PROJECT"
resource.labels.location="OBSERVER_REGION"
resource.labels.job_name=~"^daily-push-observer-(start|shadow|terminal)$"
jsonPayload.event="daily-push-observation"
severity>=ERROR
```

`not-observed`는 판정 시점에 근거가 조회되지 않았다는 경보다. 시각이 임박한 기록은 수집 지연으로 나중에 나타날 수 있다. 같은 날짜를 다시 관찰해 실제 이벤트 시각이 기한을 지켰는지 판정한다. 로그를 다시 읽는 과정에는 발송 호출이 없다.

관찰 컨테이너가 시작되지 않으면 위 로그도 생기지 않는다. 활성화한 관찰 Job마다 [Cloud Run 완료 실행 지표](https://docs.cloud.google.com/monitoring/api/metrics_gcp_p_z)로 별도 완료 누락 경보를 둔다. Job의 정상 시험에서 Metrics Explorer가 보여주는 `result` 값으로 `SUCCESS_RESULT`를 채운다. 08:05, 08:10, 08:30 관찰에 대해 각각 `14~18`, `19~23`, `39~43`을 아래 분 범위에 넣는다. 일~목 23시 UTC가 월~금 08시 KST다. 9분 차이는 실행과 지표 수집을 허용하는 관찰기 자체의 확인 시간이다.

```promql
(
  sum(sum_over_time(run_googleapis_com:job_completed_execution_count{
    monitored_resource="cloud_run_job", project_id="OBSERVER_PROJECT",
    location="OBSERVER_REGION", job_name="OBSERVER_JOB", result="SUCCESS_RESULT"
  }[14m])) or vector(0)
) == 0
and on() (hour() == 23)
and on() (day_of_week() < 5)
and on() (minute() >= MINUTE_START)
and on() (minute() <= MINUTE_END)
```

처음 연결한 격리 Job에서 자연 실행 성공, 보고서 `ERROR`, Job 호출 없이 경과한 경우를 각각 구분해 확인한다. 실제 채널에서 경보를 받았는지와 경보 시각을 기록한다. [Cloud Run Jobs 예약](https://docs.cloud.google.com/run/docs/execute/jobs-on-schedule) · [로그 경보](https://docs.cloud.google.com/logging/docs/alerting/log-based-alerts) · [PromQL 경보](https://docs.cloud.google.com/monitoring/promql/promql-in-alerting)

## 월간 자동 PR

전화번호와 전공별 학사 일정 JSON 두 경로에 실제 변경이 있는 경우에만 데이터 브랜치를 만든다. 조직 저장소의 기본 Actions 토큰은 브랜치 작성에 사용한다. PR 조회·생성은 변경 이후에 발급하는 별도 App 설치 토큰으로 수행한다. App은 월간 데이터 대상 저장소에만 설치하고 `Pull requests: Read and write` 및 `Contents: Read-only`를 부여한다. 기존 PR을 재사용하며 App 토큰 또는 PR API 오류가 발생하면 비교 링크가 실행 요약에 남는다. 현 워크플로는 조직의 운영 저장소에서만 실행되므로 최초 App 사용 검증은 격리 저장소용 사본에서 운영 저장소 조건과 App 설치 대상을 함께 바꿔 진행한다. App 자격 증명은 승인 이후 [등록 가이드](ENVIRONMENT_REGISTRATION.md#월간-크롤러-권한)에 따라 적용한다.

격리 검증은 `npm run check`와 로컬 Auth·Firestore 에뮬레이터의 `npm run test:service-flows:integration`으로 반복할 수 있다. 에뮬레이터에서는 합성 스케줄과 데이터를 사용하고 GitHub dispatch, Google 인증 공개키 조회, FCM을 테스트 대역으로 바꾼다.

## 전환 중 문제 발생 시

- 셔틀은 새 Eventarc 및 재조정 잡을 중지하고 `SHUTTLE_ADMIN_DISPATCH_ENABLED`를 끈다. 대기 중인 동일 요청 ID는 기존 워커로 처리한다. 이미 활성화한 시간표는 공개 버전과 기존 이력을 확인해 복구를 판단한다.
- 공지 푸시는 Cloud Scheduler 발송을 먼저 중지한다. 기존 발송 경로를 되돌리기 전에 해당 슬롯의 저장된 결과와 발송 잠금을 대조한다. 부분 실패와 진행 중 잠금은 자동으로 초기화하지 않는다.
- 월간 PR의 App을 중지할 때는 데이터 브랜치와 실패 요약을 보존한다. 해당 비교 링크를 통해 기존 검토 절차를 계속한다.
