# 예약 작업 격리 검증과 전환

GitHub Actions 예약 이벤트는 러너 대기나 플랫폼 지연·누락이 발생할 수 있어, 평일 08:00 KST 공지 푸시 경로를 Google Cloud Scheduler + OIDC 인증 내부 엔드포인트로 분리 전환하기 위한 검증·전환 기준을 정리한다. [GitHub 예약 이벤트](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 공지 푸시

- 후보 Cloud Scheduler는 시간대를 `Asia/Seoul`, 예약을 `0 8 * * 1-5`로 지정한다. 재시도 기간은 30분 이내로 제한한다. `/api/internal/daily-notification`의 전체 HTTPS URL을 OIDC audience로 사용하고 `DAILY_PUSH_SCHEDULER_AUDIENCE`, 숫자 서비스 계정 ID `DAILY_PUSH_SCHEDULER_SUBJECT`, 짧은 잡 ID `DAILY_PUSH_SCHEDULER_JOB`을 등록한다. 인증된 요청의 원래 예약 시각을 읽는다. 평일 08:00 KST 분 안의 초와 소수부는 같은 08:00 슬롯으로 정규화해 날짜, 전날 날짜, 중복 방지 키와 08:30 종료 시각을 결정한다. [스케줄러 예약 식별과 재시도](https://docs.cloud.google.com/scheduler/docs/configuring/deduplicate-job-requests)
- 인증 Scheduler 잡은 잡과 같은 프로젝트에 속한 호출 계정을 사용한다. 잡을 생성하거나 갱신하는 주체에 해당 호출 계정의 `iam.serviceAccounts.actAs`가 있는지, Google 관리 Scheduler 서비스 에이전트에 `roles/cloudscheduler.serviceAgent`가 있는지 각각 확인한다. [Scheduler 호출 계정과 인증 권한](https://docs.cloud.google.com/scheduler/docs/http-target-auth#set-up-a-service-account)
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

격리 검증은 `npm run check`와 로컬 Auth·Firestore 에뮬레이터의 `npm run test:service-flows:integration`으로 반복할 수 있다. 에뮬레이터에서는 합성 데이터를 사용하고 Google 인증 공개키 조회와 FCM을 테스트 대역으로 바꾼다.

## 전환 중 문제 발생 시

- 공지 푸시는 Cloud Scheduler 발송을 먼저 중지한다. 기존 발송 경로를 되돌리기 전에 해당 슬롯의 저장된 결과와 발송 잠금을 대조한다. 부분 실패와 진행 중 잠금은 자동으로 초기화하지 않는다.
