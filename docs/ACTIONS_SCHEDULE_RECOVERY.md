# 예약 작업 격리 검증과 전환

GitHub Actions 예약 이벤트는 러너 대기나 플랫폼 지연·누락이 발생할 수 있어, 평일 08:00 KST 공지 푸시 경로를 Google Cloud Scheduler + OIDC 인증 내부 엔드포인트로 분리 전환하기 위한 검증·전환 기준을 정리한다. [GitHub 예약 이벤트](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 공지 푸시

- 후보 Cloud Scheduler는 시간대를 `Asia/Seoul`, 예약을 `0 8 * * 1-5`로 지정한다. 재시도 기간은 30분 이내로 제한한다. `/api/internal/daily-notification`의 전체 HTTPS URL을 OIDC audience로 사용하고 `DAILY_PUSH_SCHEDULER_AUDIENCE`, 숫자 서비스 계정 ID `DAILY_PUSH_SCHEDULER_SUBJECT`, 짧은 잡 ID `DAILY_PUSH_SCHEDULER_JOB`을 등록한다. 인증된 요청의 원래 예약 시각을 읽는다. 평일 08:00 KST 분 안의 초와 소수부는 같은 08:00 슬롯으로 정규화해 날짜, 전날 날짜, 중복 방지 키와 08:30 종료 시각을 결정한다. [스케줄러 예약 식별과 재시도](https://docs.cloud.google.com/scheduler/docs/configuring/deduplicate-job-requests)
- 인증 Scheduler 잡은 잡과 같은 프로젝트에 속한 호출 계정을 사용한다. 잡을 생성하거나 갱신하는 주체에 해당 호출 계정의 `iam.serviceAccounts.actAs`가 있는지, Google 관리 Scheduler 서비스 에이전트에 `roles/cloudscheduler.serviceAgent`가 있는지 각각 확인한다. [Scheduler 호출 계정과 인증 권한](https://docs.cloud.google.com/scheduler/docs/http-target-auth#set-up-a-service-account)
- 첫 원격 검증은 검증 환경의 `DAILY_PUSH_SCHEDULER_MODE=shadow`에서 진행한다. 평일 08:00~08:30 KST 범위의 원래 예약으로 읽기만 수행한다. 강제 실행은 예약 헤더가 없거나 다음 예약일 수 있으므로 자연 실행과 구분한다. 인증 불일치, 같은 슬롯 반복, 08:30 또는 익일 도착, 소스 실패와 신선한 0건을 확인한다. 전환 판단 전 10평일 동안 자연 예약을 측정하고 08:05까지 시작, 08:10까지 관측 완료 또는 경보를 확인한다.
- 학사·장학 두 소스는 동일 활성 버전에 속해야 하고 전날 20:17 KST 정기 전수 수집 시작 이후 성공해야 한다. 이 경계는 기존 수집 주기를 기준으로 한 초기 기준이다. 늦은 저녁에 게시되어 다음 수집까지 들어오지 않은 공지까지 보장하려면 푸시 전 별도 수집이 필요하다.
- 발송을 켜는 단계는 운영 도메인의 Vercel Production과 운영 Actions 설정을 함께 전환한다. Vercel의 `DAILY_PUSH_SCHEDULER_MODE=cloud`로 준비하고, 기존 GitHub Actions의 동명 Variable을 `cloud`로 바꿔 cron을 관측 전용으로 돌린 뒤 승인된 운영 잡의 정상 슬롯부터 발송을 확인한다. 중복 방지 키는 기존 `daily-summary:YYYY-MM-DD`를 유지한다. 모호한 발송 응답과 부분 실패는 잠금을 유지하고 기록을 확인한다. 전환 후 수동 발송은 정확한 `slot_date`와 열린 시간창을 요구한다.
- 평일 08:30 KST에 해당 슬롯의 `sent`, `no-recipients` 또는 기존 처리 기록이 없으면 알린다. `held`, `dispatching`, `record-unconfirmed`는 Cloud Scheduler의 HTTP 2xx 여부와 별도로 발송 잠금과 FCM 결과를 확인한다. 발송 문구는 기존 기본 문구를 사용할 수 있으며 Production에서 AI 문구가 필요할 때만 환경별 OpenAI 키를 등록한다.

격리 검증은 `npm run check`와 로컬 Auth·Firestore 에뮬레이터의 `npm run test:service-flows:integration`으로 반복할 수 있다. 에뮬레이터에서는 합성 데이터를 사용하고 Google 인증 공개키 조회와 FCM을 테스트 대역으로 바꾼다.

## 전환 중 문제 발생 시

- 공지 푸시는 Cloud Scheduler 발송을 먼저 중지한다. 기존 발송 경로를 되돌리기 전에 해당 슬롯의 저장된 결과와 발송 잠금을 대조한다. 부분 실패와 진행 중 잠금은 자동으로 초기화하지 않는다.
