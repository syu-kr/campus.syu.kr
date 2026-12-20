# 3D 캠퍼스 산책의 공간 자료

정문 소나무길, 백주년기념관·중앙도서관, 생활관·제명호, 제1실습관·동문과 체육관을 걸어서 연결한다. 학교 공식 지도의 정문 위치(북위 37.6384825°, 동경 127.1074303°)를 원점으로 삼았다. 수평 좌표는 동쪽이 +x, 북쪽이 +z이며 단위는 미터다. [삼육대학교 공식 캠퍼스맵](https://www.syu.ac.kr/about-sahmyook/college-guide/campusmap/)

캠퍼스 지도의 건물 핀 40개는 각각 해당 건물의 현관 접근로 또는 주변 길에서 3D 산책을 시작한다. 바울관 핀은 북쪽 지상 현관, 온실 핀은 남쪽 현관, 체육관 핀은 정면 계단, 아트앤디자인관 핀은 주차장 쪽 정문으로 연결된다. 요한관과 박물관은 같은 건물군에 속해도 서로 다른 앞길에서 출발한다. 외국인교수사택·로뎀관·실험동물실·목공실습실은 외부에서 확인되는 접근 구간을 목적지로 삼았다. 건물을 선택하지 않으면 정문에서 출발한다. 솔로몬광장·셔틀 승차장 등은 산책 내 목적지 목록에서 선택할 수 있다. ‘실제 모습 보기’에서 각 장소의 학교 VR 또는 거리뷰를 연다.

산책에서 제2과학관 서쪽 출입구를 고르면 문 정면의 포장면에서 출발한다. 모델에서 문 앞까지 4m이며, 그대로 전진하면 두 기둥 사이로 계단을 올라간다. 제2과학관 지도 핀의 기본 출발점은 기존 남쪽 현관 쪽이다.

## 현재 출발점과 과거 보행 기록

[출발점 대조표](../../../docs/CAMPUS_WALK_STARTS.md)는 정문 기본 시점 1곳과 선택 가능한 목적지 84곳을 구분한다. 건물 핀은 40개다. 시설 9행은 건물 기본값 대신 별도 접근로 7곳으로 연결한다. 산책 출발점과 거리뷰 촬영 좌표는 용도가 다르다.

| 기준 | 제2과학관 서쪽 출입구 x, z (m) | 시선 방향 (rad) | 용도 |
| --- | --- | --- | --- |
| [#432](https://github.com/syu-kr/campus.syu.kr/pull/432) | 5.829, 552.560 | 0.270000 | 과거 화면 대조 전용. 이 위치에서 직진하면 기둥에 닿는다. |
| [#433](https://github.com/syu-kr/campus.syu.kr/pull/433) 이후 | 2.103, 555.069 | 1.277056 | 현재 서쪽 문 정면. 4m 직진하면 목표 (5.931, 556.227)에 닿는다. |

#432의 72개 시작 시점을 x, z, 방향, 상하각으로 비교하면 71곳은 그대로다. [#440](https://github.com/syu-kr/campus.syu.kr/pull/440)의 야외 12곳은 새 시점이다. 건물 핀 기본값 `scienceTwo`와 서쪽 출입구 `scienceTwoWest`를 나누어 검증한다. [서쪽 출입구 보행 테스트](scienceTwoGeometry.test.ts)는 4cm부터 1m까지 보폭을 바꿔 검사한다.

## 지도와 산책의 이름

[학교 국문 지도](https://www.syu.ac.kr/about-sahmyook/college-guide/campusmap/)와 [영문 지도](https://www.syu.ac.kr/eng/student-life/campus-map/)를 참고했다. 지도에서 별관이나 현관까지 구분한 산책 명칭을 검색하면 그 시점으로 바로 갈 수 있다. 건물 이름만 입력하면 기존 핀과 시설 안내를 사용한다.

| 장소 | 현재 표시 기준 | 검색에 유지한 다른 표기 |
| --- | --- | --- |
| 제1실습관 | Practice Center 1 | Practice Building 1, Practical Education Bldg. 1 |
| 아트&디자인관 | Art & Design Hall | 아트앤디자인관, Art and Design Hall |
| 식품영양학과 실습실 | Food & Nutrition Lab | 식영실습관, 식영관, Food & Nutrition Hall |
| 백주년기념관 | Centennial Hall | Centennial Memorial Hall |
| 외국인교수사택 | Foreign Faculty Housing | Faculty Housing Frontage |

산책 길찾기 이정표는 지도 표기를 사용하고, 사진에서 확인한 건물 명판의 글자는 유지한다. [시설별 명칭과 위치 대조](../../../docs/CONTENT_TRANSLATION.md#p3-시설-정보-최신성-대조)에서 입주 명단 기준일과 유보 사유를 확인할 수 있다.

## 원자료

2026년 11월 25일 학교 지도, 항공영상, 지상 VR과 거리뷰를 대조한 뒤 모델을 확장했다. 같은 날 조회한 OSM 스냅샷과 확장 모델을 다시 비교했다.

11월 20일 정문·중앙부를 조사했고, 11월 25일 서경계 127.0966°, 남경계 37.6368°, 동경계 127.1135°, 북경계 37.6468°로 범위를 넓혔다. 불암산 숲은 다중 폴리곤의 안쪽·바깥쪽 경계를 결합한 뒤 표시 범위에 맞게 잘랐다. [확장 OSM 원자료](https://api.openstreetmap.org/api/0.6/map.json?bbox=127.0966,37.6368,127.1135,37.6468) · [불암산 숲 경계](https://www.openstreetmap.org/relation/8087204)

[campus-geometry.json](campus-geometry.json)은 © OpenStreetMap contributors의 자료를 가공한 공개 데이터베이스이며 ODbL 1.0으로 제공한다. 각 도형의 `id`와 `version`은 OSM way의 식별자와 버전이다. 숲의 경우 relation을 가리킨다. `nodes`의 각 값은 `[OSM 노드 ID, x, z]` 순서다. ID 0은 경계를 자르는 과정에서 생긴 꼭짓점이다. 면의 마지막 점과 첫 점은 연결된다. 구역 밖으로 나갔다 돌아오는 도로는 같은 way ID를 가진 여러 선으로 나누었다. [OSM 출처 표기 안내](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

보완 건물 목록에 외곽 20개를 기록했다. 어린이집·상담센터 일대 3개는 Qian Shi 외의 East Asian Buildings(2023, CC BY 4.0)를 수록한 Overture Maps Buildings 2026-11-18.0에서 가져왔으며 원본 ID를 보존했다. 목공실습실 일대 작업동, 식영실습관, 온실 북쪽 곡면 지붕 네 열, 본동 유리 재배부와 후면 부속부, 작업마당 장형 동, 온실 갈림길 건너 소형 지붕은 브이월드와 학교 자료를 대조해 반영했다. 서부 추정 외곽 2개를 사택 남쪽 3동과 총장공관 1동으로 교체하고 뉴스타트센터 동쪽 3동을 추가했다. 이 7개 외곽은 브이월드와 대조해 렌더링과 충돌 판정에 함께 적용했다. 북쪽 사택은 기존 OSM 외곽을 세 동으로 나눠 그린다. 동문은 기존 경비실 지붕의 곡면만 조정했다. [보완 도형](buildingsSupplement.ts) · [East Asian Buildings](https://zenodo.org/records/8174931) · [Overture 출처](https://docs.overturemaps.org/attribution/#buildings)

- 정문에서 소나무길을 따라 로터리로 오르는 고도차는 약 13.1m다. 2026년 11월 25일 받아 둔 Mapzen Terrarium 13/6988/3170 타일에서 도로 중심선을 따라 남북 32m 간격으로 14곳을 읽었다. 표본 고도는 정문 약 46.0m, 상행·하행 차로 합류점 약 50.7m, 로터리 진입부 약 59.1m다. 중간 표본은 전후 32m까지 가중 평균해 16m 격자로 옮겼다. 정문 구조물 주변은 수평으로 맞추고 양쪽 길가와 모델 경계는 보간했다. 차량과 보행자의 길, 수목, 시점이 같은 종단 경사를 따른다. 도로의 실제 설계 구배와 연석 치수는 실측 전이다. [도로 중심선](https://www.openstreetmap.org/way/1485896230) · [지형 원본 타일](https://elevation-tiles-prod.s3.amazonaws.com/terrarium/13/6988/3170.png) · [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)

## 이용 범위

보행용으로 단순화한 모형이다. 항공사진과 거리뷰에서 추정한 외벽, 나무, 계단과 경사로는 촬영 시점이나 시야에 따라 실제와 다를 수 있다. 현장 확인이 필요한 문턱, 출입 가능 여부와 무장애 동선은 현장 안내를 따른다.

## 검증

- 배포 전 `npm run check`에서 [보행 표면 재분류](../../../docs/CAMPUS_WALK_SURFACES.md)를 실행한다. 이어서 전체 단위 테스트에 포함된 [핀·시설·산책 연결 검사](../mapWalk.test.ts)와 지도 페이지의 SDK 모의 클릭 테스트가 실행된다. 별도 실행은 `npm run check:campus-surfaces`와 `npm run check:campus`다. 실서비스의 카카오 SDK와 WebGL 동작은 배포 후 확인한다.
- 의도적으로 출발점이나 명칭을 변경했다면 `npm run test:unit -- app/campus/map/mapWalk.test.ts --update`로 대조표를 다시 생성한다. 변경된 행의 출입구와 좌표를 검토한 뒤 코드와 함께 반영한다. CI에서는 대조표가 빠지거나 달라지면 실패한다.
- 장면 버퍼는 지오메트리 정점·색상, 인덱스, 글자 정점, 반사 높이 텍스처를 합산한다. 글꼴 이미지와 프레임버퍼 등 전체 GPU 메모리를 나타내지는 않는다. [위치 압축](sceneBuffers.ts)은 기존 고정소수점 격자를 유지한다. 가까운 정점 묶음은 기준점과 상대 위치를 사용하며 큰 묶음은 축마다 24비트를 사용한다. [장면 테스트](scene.test.ts)에서 모든 정점을 복원하고 8MiB 상한을 검사한다.

- `npm run test:unit -- app/campus/map`은 실제 이동 함수에 OSM 도로의 꼭짓점을 차례로 넣어 정문~중앙부~시온관~제명호와 도서관~제1실습관~동문을 걷는다. 난간이 있는 호안길은 양방향으로 검사하고, 난간이 없는 북안에서도 물에 들어가지 않는지 검사한다. [보행 테스트](groundMovement.test.ts) · [야외시설 테스트](walkOutdoor.test.ts)

- 브라우저에서는 한·영 캠퍼스 지도의 산책 링크, 대강당과 시온관 검색 후 출입구 접근로에서 출발해 문 앞에서 층별 시설을 여는 동작, 목적지 목록과 원본 보기 링크를 확인한다. 모바일에서는 한 손가락으로 조이스틱을 기울인 채 다른 손가락으로 화면을 드래그하고, 두 손가락을 떼면 위치가 멈추는지 확인한다.
