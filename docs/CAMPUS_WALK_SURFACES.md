# 캠퍼스 산책 바닥과 보행 높이 대조

도로 중심선 52개와 지름길·진입선 17개의 높이를 대조했다. [기존판](https://github.com/syu-kr/campus.syu.kr/commit/3ffb0e4e6facf178184d3300e77fa93943aef8bb)에서 차이가 52~58mm였던 5개 선형의 156점은 모두 주 포장과 발밑 높이가 일치한다. 도색과 벽돌 띠까지 포함한 차이는 최대 4mm다. 전체 26,861점에서 재분류 후 높이 검토가 필요한 표본은 0점이다.

## 도색 중첩 273점

[#444](https://github.com/syu-kr/campus.syu.kr/pull/444)에서는 포장 패턴이 없는 상부 면 아래에 50mm 이내의 아스팔트가 있으면 모두 `overlay`로 분류했다. 16개 선형의 273점에 걸친 상부 삼각형 95개를 그린 함수를 추적했다. 모두 차로나 주차장에 그린 표시였다. 도색 아래 아스팔트 중 가장 높은 면과 발밑의 차이는 최대 46mm였다. 발밑을 도색 높이로 올리지 않고 기존 보행 높이와 장면을 유지했다.

아래는 모델의 지형 기준 발밑 높이(273점 모두 0mm)에서 각 면까지의 차이다. 숫자는 도색별 표본 수이며 한 시설에 여러 표본이 있다. 같은 색과 높이를 쓰는 표시는 선형과 삼각형의 수평 폭·길이를 함께 확인했다.

| 선형 | 점 | 상부 도색과 표본 수 | 도색(mm) | 하부 아스팔트(mm) |
| --- | ---: | --- | ---: | ---: |
| R1 | 2 | [정문 정지선](../app/campus/map/walk/roadApproaches.ts#L181) 2 | 52 | 23 |
| R2 | 12 | [정문 동쪽 감속 띠](../app/campus/map/walk/roadApproaches.ts#L190) 10, 정지선 2 | 52~55 | 23 |
| R8 | 1 | [정문 출차 정지선](../app/campus/map/walk/roadApproaches.ts#L94) 1 | 54 | 23 |
| R12 | 9 | [로터리 도류선](../app/campus/map/walk/avenue.ts#L184) 5, [화살표](../app/campus/map/walk/avenue.ts#L161) 4 | 52 | 30~32 |
| R13 | 9 | [제2과학관 도류선](../app/campus/map/walk/scienceTwoRotary.ts#L132) 3, [화살표](../app/campus/map/walk/scienceTwoRotary.ts#L67) 6 | 69 | 33 |
| R14 | 1 | [체육관 사선](../app/campus/map/walk/eastParking.ts#L360) 1 | 56 | 30 |
| R18 | 17 | 로터리 도류선 4, 화살표 13 | 52 | 23~29 |
| R20 | 6 | [장애인 주차](../app/campus/map/walk/eastParking.ts#L168) 기호 2·통로 2·구획선 1, [주차선](../app/campus/map/walk/eastParking.ts#L343) 1 | 62~63 | 29~30 |
| R21 | 5 | 장애인 주차 통로 4·구획선 1 | 63 | 29 |
| R23 | 119 | 로터리 도류선 1·[동쪽 감속 띠](../app/campus/map/walk/avenue.ts#L152) 8, [학생회관 회전 표시](../app/campus/map/walk/eastParking.ts#L232) 1, [박물관](../app/campus/map/walk/museumLane.ts#L40) 정지선 2·마름모 4, [제3과학관](../app/campus/map/walk/scienceThreeParking.ts#L53) 중앙선 89·[횡단보도](../app/campus/map/walk/scienceThreeParking.ts#L195) 9·정지선 2, 제2과학관 도류선 3 | 52~69 | 23~36 |
| R24 | 37 | [로터리 북쪽 감속 띠](../app/campus/map/walk/avenue.ts#L149) 9, [도서관 감속 띠](../app/campus/map/walk/libraryRoad.ts#L45) 8·[중앙선](../app/campus/map/walk/libraryRoad.ts#L95) 20 | 52~63 | 23~31 |
| R27 | 24 | [제2과학관 횡단보도](../app/campus/map/walk/scienceTwoRotary.ts#L138) 6, 주차선 2, [도서관 사선](../app/campus/map/walk/eastParking.ts#L353) 3, [셔틀 승차장](../app/campus/map/walk/shuttleStop.ts#L210) 감속 띠 바탕 6·사선 2·가로선 2, [식당 굽이 칸 표시](../app/campus/map/walk/westParking.ts#L85) 3 | 54~69 | 23~46 |
| R28 | 8 | 도서관 감속 띠 8 | 63 | 23 |
| R29 | 8 | 도서관 감속 띠 8 | 63 | 23 |
| R31 | 13 | [정문 화살표](../app/campus/map/walk/roadApproaches.ts#L95) 13 | 54 | 23 |
| R33 | 2 | [로터리 정지선](../app/campus/map/walk/avenue.ts#L176) 2 | 52 | 23 |

동서남북 각 25mm 거리에서 273점에 접근해 1,092회 모두 도달했다. R23의 차선분리봉과 겹치는 59점은 위 표에 넣지 않고 아래의 `blocked`로 유지했다. 감속 띠의 실제 돌출 높이나 현장 통행 여부는 이 검사로 확정하지 않는다.

## 광장과 차로의 포장 높이 156점

각 선형의 시작점에서 기존 초과 표본까지의 거리를 표시했다. R35에는 범위 안에 정상 표본도 있다. 같은 좌표에서 지형 기준 발밑 높이와 화면에 그리는 면의 높이를 다시 비교했다.

| 선형 | 거리(m) | 표본 수 | 기존 차이(mm) | 수정 후 발밑(mm) | 수정 후 차이(mm) |
| --- | ---: | ---: | ---: | ---: | ---: |
| R23 체육관–제3과학관 차로 중 솔로몬광장 남측 | 42.47~59.16 | 68 | 52~54 | 52 | 0~2 |
| R28 분수 남서 차로 | 74.49~79.73 | 22 | 54 | 54 | 0 |
| R29 분수 남동 차로 | 0.125~2.118 | 9 | 54 | 54 | 0 |
| R35 광장 북서 갈림 | 3.37~8.87 | 14 | 54 | 54 | 0 |
| S16 다니엘관–요한관 | 7.98~18.29 | 43 | 54~58 | 54 | 0~4 |

[솔로몬광장 남쪽 도로](../app/campus/map/walk/plazaPaving.ts), [분수 쪽 굽이](../app/campus/map/walk/libraryRoad.ts), [선큰 위 광장](../app/campus/map/walk/walkOutdoor.ts)의 포장 외곽과 기준 높이를 [보행 계산](../app/campus/map/walk/walkSurface.ts)에도 적용했다. 발밑 높이가 기존 0mm에서 52~54mm로 바뀌었다. 화면과의 차이는 140점에서 0mm다. 도색 11점과 판석 띠 1점은 2mm, 벽돌 띠 4점은 4mm 높게 그려지며 카메라는 주 포장을 따라간다.

주변 바닥으로 이어질 때 카메라 높이를 [0.75m에 걸쳐 보간](../app/campus/map/walk/pavedWalk.ts)한다. 도서관 쪽은 차로의 도색 전에 기존 평지 높이로 복귀한다. 선큰의 계단 앞 42mm 참과 아래 계단에는 별도 출입구 높이가 우선한다. 보간 길이는 이동을 위한 모델 설정이다.

이동 함수로 기존 156점에 동서남북 각 25mm 거리에서 접근해 624회 모두 도달했다. [왕복 검사](../app/campus/map/walk/pavedAprons.test.ts)에서는 양 끝의 인접 구간도 최대 1m씩 포함했다. 25cm 이하 간격의 인접 표본 사이 높이 변화는 최대 약 17.96mm였다. 장면 버퍼는 7,801,258B로 유지했다.

## 학생회관 CU 앞 S15 남단

[#442](https://github.com/syu-kr/campus.syu.kr/pull/442)의 남단 `(-11, 395)`는 [CU 돌출벽](../app/campus/map/walk/studentStoreEntrance.ts)의 충돌 범위 안에 있었다. 북쪽으로 첫 구간을 이동할 수 없었고, 역방향에서는 목표점에 0.457m 못 미쳤다. 기존 207개 중점 중 남단에서 0.124~0.622m 떨어진 3점은 네 방향 모두 진입할 수 없었다. 세 점 모두 높이 차이가 50mm 이내라 기존 높이 검사에서는 통과했다.

[S15 포장선](../app/campus/map/walk/walkOutdoor.ts)의 첫 점을 기존 CU 앞 포장과 [박물관 서쪽 보도](../app/campus/map/walk/museumEntrance.ts)를 잇는 `(-10, 395.4)`로 옮겼다. 좌표는 모델 기준이다. 나머지 네 점과 포장 폭 4.2m, 도로, CU 벽은 유지했다. 선형 길이는 51.275m에서 50.729m로 줄었다.

[보행 회귀 검사](../app/campus/map/walk/eastGround.test.ts)에서 CU 문 앞부터 S15 북단에 다녀와 박물관 문 앞까지 이어 걷고, 전 구간을 역순으로 돌아왔다. 각 경유점의 허용 오차는 5mm다. 남단의 CU 포장 45mm와 박물관 보도 61mm, 기존 벽의 진입 차단도 확인했다. 수정 후 25cm 이하로 나눈 구간의 중점 205개에 동서남북 각 25mm 거리에서 접근해 820회 모두 도달했다. 이 검사는 높이와 관계없이 S15 전체에 적용한다.

## 생활관 원형정원 S3·S4

2026년 6월 카카오 거리뷰의 [동쪽](https://map.kakao.com/?panoid=1212020538&pan=345&tilt=-21&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW)과 [남서쪽](https://map.kakao.com/?panoid=1212020533&pan=18&tilt=-14&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW), 2025년 10월 정사영상에서 낮은 벽돌 화단과 화단 사이 포장, 원 둘레의 보행 공간을 확인했다. 기존 모델의 네 화단은 유지하고 [그리는 외곽선](../app/campus/map/walk/churchPenielLandscape.ts)을 [충돌 판정](../app/campus/map/walk/campusGround.ts)에도 사용한다. [두 보행선](../app/campus/map/walk/walkOutdoor.ts)은 기존 양 끝을 유지하며 화단 틈을 통과한다. S4 남쪽 포장은 교회 옆 잔디섬의 서쪽 끝을 돌아 이어진다. 잔디섬의 통행 범위는 유지했다. 중앙 포장과 외곽 띠에는 장면과 같은 77mm, 67mm 높이를 적용했다. 이 값들은 모델 기준이다.

| 보행선 | [#441](https://github.com/syu-kr/campus.syu.kr/pull/441)에서 50mm 초과 | 그중 식재 내부 | 수정 후 50mm 이내 |
| --- | ---: | ---: | ---: |
| S3 동서 | 26 | 12 | 193/193 |
| S4 남북 | 36 | 21 | 121/121 |

기존 높이 차이 후보 중 식재 내부 33점 외에도 50mm 이하인 S3 표본 7점이 더 겹쳤다. [회귀 검사](../app/campus/map/walk/churchPenielLandscape.test.ts)는 이전 중심선의 40점 전체에 정원 중앙과 바깥 포장에서 각각 접근해 진입이 차단되는지 확인한다. 네 화단의 양면, 두 보행선의 왕복과 원 둘레 통행도 검사한다. 두 선형을 변경해 전체 표본 수는 26,829점에서 26,863점으로 늘었고 검토 대상은 218점에서 156점으로 줄었다.

## 재현

저장소 루트에서 의존성을 설치한 뒤 아래 명령을 실행한다. 외부 지도 키나 로컬 조사 파일은 필요 없다.

```sh
node scripts/check-campus-walk-surfaces.cjs --check
node scripts/check-campus-walk-surfaces.cjs --details
npx vitest run app/campus/map/walk/eastGround.test.ts app/campus/map/walk/pavedAprons.test.ts app/campus/map/walk/libraryRoad.test.ts app/campus/map/walk/complexSunkenEntrance.test.ts
```

- [진단 코드](../scripts/check-campus-walk-surfaces.cjs)는 각 선분을 25cm 이하로 균등 분할해 중점을 검사한다. `R` 번호는 `campusWorld.roads`의 배열 순서, `S` 번호는 `walkOutdoor.outdoorPaths`의 키다. 동문과 호수, 주요 진입선 5곳은 현재 모델의 보정선을 사용한다.
- 동문 R7은 과거 외곽 진입선 50.83m 대신 현재 전체 중심선 120.235m로 계산한다. 과거 26,543점보다 286점 늘었다. 추가분을 포함한 R7 경계 안 323점은 모두 50mm 이하다.
- `--details`는 초과 지점별로 선형 시작점부터의 거리 `station`, 모델 좌표 `x`, `z`를 m로 기록한다. `footMm`과 `surfaceMm`은 지형 기준 높이, `gapMm`과 `correctedMm`은 기존과 재분류 후의 표면 높이에서 발밑 높이를 뺀 값이다. `belowMm`은 그 아래 아스팔트와 발밑의 차이다.
- `approaches`는 네 방향 중 진입 가능한 방향 수다. 도색에는 `marking`과 `source`로 종류와 그리는 코드 위치를 표시한다. 회귀 검사에서는 추적한 30개 도색의 선형, 색상, 높이와 필요한 경우 모양을 확인해 분류한다. 식별하지 못한 면은 `review`에 남고 `--check`가 실패한다. 선형별 도색 집계가 달라지거나 도색 지점의 네 방향 중 하나라도 막히면 다시 대조해야 한다.
- `--check`는 선형 수, 분류 합계, 누락 면, 선큰과 수관 사례, 재분류된 비충돌 표본의 80mm 초과 여부를 검사한다. 어느 선형에서든 `review`가 1점 이상이면 실패한다. 50mm는 조사 후보를 고르는 기준이고 80mm는 현재 모델의 회귀 감시 한도다. 두 값은 실측치나 보행 안전 기준으로 사용할 수 없다.

## 26,861점의 분류

[장면](../app/campus/map/walk/scene.ts)의 GPU 압축 전 삼각형에 표본 위치를 투영해 높이를 보간하고 [카메라 발밑 높이](../app/campus/map/walk/walkSurface.ts)와 비교했다. 기존 스캔과 동일하게 두 높이를 지형 기준 mm로 각각 반올림한 뒤 차이를 냈다. 경계 안 21,849점 중 차이가 50mm를 넘은 17개 선형의 380점을 다시 분류했다. 이 380점은 기존 검사와 좌표·높이·분류가 일치한다.

| 분류 | 표본 수 | 판정 근거 |
| --- | ---: | --- |
| `outside` | 5,012 | 보행 경계 바깥 |
| `within` | 21,469 | 기존 방식으로 절댓값 50mm 이하 |
| `blocked` | 59 | R23의 280.73~317.62m 구간에서 [제3과학관 차선분리봉 17개](../app/campus/map/walk/scienceThreeParking.ts)와 겹쳐 네 방향 모두 도달하지 못함. [양옆 통행과 분리봉 사이](../app/campus/map/walk/roadPaint.test.ts)는 별도 검사 |
| `cut` | 37 | S16 선큰에서 [렌더러](../app/campus/map/walk/renderer.ts)가 가리는 상부 포장을 제외하고 [노출된 계단·참](../app/campus/map/walk/complexSunkenEntrance.ts)을 선택하니 168~3,528mm 차이가 모두 0mm로 줄어듦 |
| `foliage` | 11 | R27 서부 순환로에서 수관 등 `greenery` 재질을 제외하면 최대 절댓값 233mm가 아스팔트 기준 23mm로 줄어듦 |
| `overlay` | 273 | 16개 선형의 도색 52~69mm, 그 아래 [아스팔트 패턴](../app/campus/map/walk/pavementFinish.ts)이 있는 면은 23~46mm. 위의 도색별 표 참고 |
| `review` | 0 | 재분류 이후 남은 포장 높이 검토 대상 |
| `missing` | 0 | 재분류할 때 비교할 면이 없는 경우 |

이 검사는 모델 내부의 두 높이를 비교한다. 포장과 도색을 겹쳐 그릴 때 생기는 높이 차이만으로 실제 턱이나 통행 방해를 판정할 수 없다.

선형의 좌우 폭, 출발점에서의 경로 연결성, 시점별 가림, 압축 후 화면 픽셀과 현장 치수는 별도 검증 범위다. 높이 진단 스크립트의 국소 이동 검사는 초과 표본만 대상으로 한다. S15 전체 중점의 진입 여부는 위 보행 회귀 검사에서 확인한다. 층 미확인 9건과 기존 현장 확인 항목은 유지한다.
