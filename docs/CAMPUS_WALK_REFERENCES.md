# 3D 산책의 ‘실제 모습 보기’ 대조표

2026년 12월 21일 한국 시간에 목적지 84곳을 대조해 20곳의 링크를 수정했다. 촬영점을 바꾼 곳은 대강당 서문, 다니엘관 지하주차장, 디자인관 동문, 농구장, 요한관 앞길, 도서관 사선 보도다. 나머지 14곳은 같은 지점에서 방향·화각을 조정했다. 3D 출발점과 보행 범위, 현장 확인 항목, 층 미확인 9건은 그대로 두었다.

| 공개 원본 | 수정 전 목적지 / 고유 주소 | 수정 후 목적지 / 고유 주소 | 데스크톱 Chromium에서 확인한 수정 후 화면 |
| --- | ---: | ---: | --- |
| 카카오 로드뷰 | 50 / 50 | 51 / 51 | 51개. 43개 촬영점의 좌표·방위·상하각과 목표 주변 구조물 |
| [학교 VR](https://www.syu.ac.kr/about-sahmyook/college-guide/vr-campus-tour/) | 31 / 25 | 30 / 25 | 25개. 투어를 처음 열었을 때의 장면 이름·방향과 화면 |
| 네이버 거리뷰 | 3 / 3 | 3 / 3 | 3개. 파노라마 ID·방향·화각, 미니맵과 영상 속 건물 |
| 합계 | 84 / 78 | 84 / 79 | 79개 |

## 대조 방법과 한계

- 카카오의 촬영 좌표를 캠퍼스 평면에 옮겨 3D 목표까지의 방향을 계산하고 원본 사진에서 출입구·보도·표지의 위치를 비교했다. 공개 통로에서 옆을 바라보는 곳은 목표와 방향이 달라질 수 있다. 예를 들어 교직원·학생 테니스장에서는 보행점 방향으로 돌리면 울타리가 벗어나므로 현재 방향을 유지했다. 후문 촬영점은 행정구역이 경기 남양주시 별내동으로 표시된다.
- 카카오의 촬영월은 어린이집 두 동·상담센터·식영실습관 앞길·체육관이 2025년 6월, 나머지 46곳이 2026년 6월이다. 네이버 세 곳은 2026년 2월이다. 학교 VR에는 촬영월이 표시되지 않는다. 학교와 네이버의 화면만으로 촬영점의 정확한 위도·경도는 확정하지 않았다.
- 학교 VR의 시작 각도는 장면 내부 기준이다. 투어가 링크의 장면 선택값을 전달하지 않아 처음 표시되는 장면을 기준으로 기록했다. 다니엘관 서쪽 현관·선큰·광장은 VR 35의 공동 전경, 사무엘관 숲길은 VR 06의 정면, 제명호 정자는 VR B의 동쪽 길에서 시작한다. 해당 보행로를 더 잘 보여 주는 별도 공개 링크가 확인되지 않아 유지했다.
- 로컬 산책 페이지는 데스크톱과 모바일 화면을 모사한 Chromium에서 각각 84곳을 선택해 표시 문구·주소·새 탭 설정·스크롤 후 링크가 가려지는지를 확인했다. 외부 서비스가 사진까지 불러오는 검사는 데스크톱에서 따로 진행했다. 휴대전화 앱 전환과 실제 현장 출입 가능 여부는 검사 범위에 포함하지 않았다.
- [시점 목록](../app/campus/map/walk/stops.ts)과 [회귀 검사](../app/campus/map/walk/referenceViews.test.ts)에서 잘못된 주소 형식과 의도하지 않은 중복, 수정한 카메라 설정의 변경을 검사한다. 사진 내용은 아래 링크를 직접 열어 확인할 수 있다.

## 목적지별 첫 화면

K는 카카오의 촬영점 번호와 방위각/상하각/확대 단계, N은 네이버의 방위각/상하각/화각이다. VR은 학교 투어 번호와 최초 장면·수평각을 적었다. 각도 단위는 도다.

| 목적지와 원본 링크 | 적용한 시점 | 이전 시점 | 첫 화면에서 확인되는 범위와 수정 이유 |
| --- | --- | --- | --- |
| [백주년기념관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/01/tour.html) | VR 01 · scene_1_1 · 145.2° | 유지 | 정면 열주·진입로 |
| [중앙도서관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/24/tour.html) | VR 24 · scene_24_1 · -133.4° | 유지 | 남쪽 계단과 유리 현관 |
| [제1실습관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/18/tour.html) | VR 18 · scene_18 · -143.7° | 유지 | 서측 도로와 횡단부를 보는 건물 전경. 별도 남측·뒤편 링크와 구분 |
| [후문(동문)](https://map.kakao.com/?panoid=1212020988&pan=250&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=524093.0&urlY=1151156.0&tilt=-7) | K 1212020988 · 250/-7/0 | 유지 | 붉은 진입 차로와 경비실 |
| [백주년기념관 북쪽 출입구](https://map.naver.com/p?c=17.00,0,0,0,adh&p=qZJA8coGuH0GudNPqwMckQ,160,-4,75,Float) | N 160/-4/75 | 유지 | 유리 계단실·열주 사이 북문과 보도 |
| [솔로몬광장](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/F/tour.html) | VR F · scene_f · -85.8° | 유지 | 광장 바닥과 주변 건물 |
| [대강당](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/17/tour.html) | VR 17 · scene_17_1 · 218.9° | 유지 | 정면 아치와 대계단 |
| [대강당 동쪽 출입구](https://map.kakao.com/?panoid=1212021252&pan=260&tilt=9&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523372&urlY=1151206) | K 1212021252 · 260/9/1 | 유지 | 동쪽 벽체와 낮은 문 |
| [대강당 서쪽 출입구](https://map.kakao.com/?panoid=1212021367&pan=76&tilt=-6&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021367 · 76/-6/0 | 1212020604 · 83/-5/3 | 먼 줌 화면에서 서측 문·계단참이 함께 보이는 촬영점으로 이동 |
| [대강당 앞 셔틀 승차장](https://map.kakao.com/?panoid=1212021346&pan=245&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523257&urlY=1151130) | K 1212021346 · 245/0/0 | 유지 | 지붕·난간·과속방지턱 |
| [대강당 앞 분수대](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/04/tour.html) | VR 04 · scene_4 · -134.6° | 유지 | 원형 수반과 대강당. 현재 가동 여부는 판단하지 않음 |
| [시온관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/15/tour.html) | VR 15 · scene_15 · 89.0° | 유지 | 횡단부 건너 정면 |
| [시온관 서쪽 출입구](https://map.naver.com/p?c=17.00,0,0,0,adh&p=bIFUK1MTsldJP8yaoYImWg,16,-6,50,Float) | N 16/-6/50 | 유지 | 측면 보도와 화단, 모서리 안쪽 입구 |
| [음악관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/16/tour.html) | VR 16 · scene_16 · -260.4° | 유지 | 정면 유리 현관과 마당 |
| [음악관 북동쪽 보조문](https://map.kakao.com/?panoid=1212020596&pan=221&zoom=1&map_attribute=ROADVIEW&urlX=523145&urlY=1151213&tilt=-5) | K 1212020596 · 221/-5/1 | 유지 | 후면 외부 계단과 보조문 |
| [다목적관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/11/tour.html) | VR 11 · scene_11_1 · 92.8° | 유지 | 횡단보도와 정면 차양 |
| [대학교회](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/12/tour.html) | VR 12 · scene_12_1 · -108.7° | 유지 | 벽돌 외벽과 외부 계단 |
| [만나의집 생활관식당](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/14/tour.html) | VR 14 · scene_14 · 234.8° | 유지 | 수목 사이 전면과 진입 보도 |
| [에덴관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/07/tour.html) | VR 07 · scene_7 · 90.2° | 유지 | 넓은 앞마당과 정면 |
| [살렘관](https://map.kakao.com/?panoid=1212021476&pan=323&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522739&urlY=1151281) | K 1212021476 · 323/0/1 | 유지 | 자전거 보관대와 현관 |
| [브니엘관](https://map.kakao.com/?panoid=1212021522&pan=265&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522609&urlY=1151112&tilt=-2) | K 1212021522 · 265/-2/1 | 유지 | 주차면 뒤 유리 현관 |
| [신학관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/02/tour.html) | VR 02 · scene_2 · -122.9° | 유지 | 열주·시계탑 정면 |
| [신학관 지하 1층 이명준홀 출입구](https://map.kakao.com/?panoid=1212020347&pan=0&tilt=-8&zoom=0&map_attribute=ROADVIEW) | K 1212020347 · 0/-8/0 | 유지 | 난간 안쪽 하부 문 |
| [스미스관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/03/tour.html) | VR 03 · scene_3 · -130.9° | 유지 | 앞길과 단층 입구 |
| [사무엘관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/06/tour.html) | VR 06 · scene_6 · -151.0° | 유지 | 십자 보도와 정면 |
| [사무엘관 뒤편 경사로](https://map.naver.com/p?c=20.00,0,0,0,adh&p=tmR40Pah0G7461g4qJZSsw,106,-3,54,Float) | N 106/-3/54 | 유지 | 겨울 수관 아래 뒤편 경사로 방향. 문 접속은 현장 확인 |
| [학생회관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/37/tour.html) | VR 37 · scene_37 · -136.3° | 유지 | 외부 계단과 앞마당 |
| [제1실습관 남쪽 현관](https://map.kakao.com/?panoid=1212021260&pan=331&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523347&urlY=1151249) | K 1212021260 · 331/0/0 | 유지 | 차량 사이로 남쪽 현관을 보는 접근로 |
| [제1실습관 뒤편 출입구](https://map.kakao.com/?panoid=1212021387&pan=105&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523179&urlY=1151366) | K 1212021387 · 105/0/0 | 유지 | 차고지·낮은 지붕 옆 문 |
| [국제교육관 별도 출입구](https://map.kakao.com/?panoid=1212021212&pan=243&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523380&urlY=1151067) | K 1212021212 · 243/-5/0 | 유지 | 분수 건너 별도 열주 쪽 전경 |
| [대학교회 동쪽 계단](https://map.kakao.com/?panoid=1212020538&pan=289&tilt=-2&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020538 · 289/-2/0 | 1212020538 · 262/0/0 | 벽면에서 원형 잔디섬과 동쪽 계단 쪽으로 회전 |
| [다니엘관 서쪽 1층 현관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/35/tour.html) | VR 35 · scene_35_1 · 201.7° | 유지 | 광장 건너 공동 전경의 서측 입구 방향 |
| [다니엘관 지하주차장 진입구](https://map.kakao.com/?panoid=1212020884&pan=257&tilt=-8&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020884 · 257/-8/0 | 1212020880 · 218/-8/0 | 인접 촬영점에서 지하차도 입구와 옆 보도를 함께 표시 |
| [다니엘관·요한관 사이 선큰 출입구](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/35/tour.html) | VR 35 · scene_35_1 · 201.7° | 유지 | 공동 전경. 건물 사이 계단·하부 문은 첫 장면에서 판독 곤란 |
| [바울관 북쪽 현관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/36/tour.html) | VR 36 · scene_36_1 · 216.5° | 유지 | 정원길과 북쪽 전면 |
| [에스라관 현관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/25/tour.html) | VR 25 · scene_25 · -135.5° | 유지 | 진입로 축의 유리문 |
| [에스라관 동쪽 출입구](https://map.kakao.com/?panoid=1212021096&pan=220&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523694&urlY=1151176) | K 1212021096 · 220/-5/0 | 유지 | 주차면 옆 동쪽 문 |
| [제1과학관 현관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/26/tour.html) | VR 26 · scene_26 · 253.1° | 유지 | 벽돌동과 안뜰 전경 |
| [제1과학관 안뜰 출입구](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/26/tour.html) | VR 26 · scene_26 · 253.1° | 유지 | 같은 안뜰에서 안쪽 현관 방향. 별도 문 근접 장면 없음 |
| [제2과학관 현관](https://map.kakao.com/?panoid=1212020907&pan=6&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523742&urlY=1150986) | K 1212020907 · 6/-5/0 | 유지 | 로터리 건너 유리면·현관 |
| [제2과학관 서쪽 출입구](https://map.kakao.com/?panoid=1212021081&pan=67&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021081 · 67/-5/0 | 1212021081 · 82/-5/0 | 화면 가장자리의 문과 과학관 글자를 중심에 배치 |
| [제2과학관 스튜디오·운화옥산 세미나실](https://map.kakao.com/?panoid=1212021088&pan=52&tilt=-12&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523691&urlY=1151130) | K 1212021088 · 52/-12/1 | 유지 | 주차면 뒤 별동 공용 출입구. 실내 분기 제외 |
| [제3과학관 현관](https://map.kakao.com/?panoid=1212020868&pan=24&tilt=4&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020868 · 24/4/0 | 1212020868 · 46/-6/0 | 오른쪽 계단에서 현관 기둥과 출입부로 회전. 차량 일부 가림 |
| [제3과학관 상부 계단참](https://map.kakao.com/?panoid=1212020868&pan=55&tilt=-6&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020868 · 55/-6/0 | 1212020868 · 52/0/2 | 과도한 확대를 풀어 기둥과 오른쪽 계단·계단참을 함께 표시 |
| [디자인관 동쪽 출입구](https://map.kakao.com/?panoid=1212021276&pan=321&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021276 · 321/-7/0 | 1212021272 · 317/-6/0 | 온실 방면에서 금속 외장과 보라색 외부 계단 옆으로 이동 |
| [디자인관 남쪽 하부 출입구](https://map.kakao.com/?panoid=1212021268&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523490&urlY=1151295&pan=325&zoom=0&tilt=-6) | K 1212021268 · 325/-6/0 | 유지 | 둥근 관목 뒤 아치형 하부 출입부 |
| [SAY 별동](https://map.kakao.com/?panoid=1212020567&pan=178&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522971&urlY=1151186&tilt=-5) | K 1212020567 · 178/-5/0 | 유지 | 주차열 뒤 수목 사이 별동과 흙길 |
| [뉴스타트센터](https://map.kakao.com/?panoid=1212020822&pan=61&tilt=-4&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020822 · 61/-4/1 | 1212020822 · 60/-8/1 | 진입로 끝 수목 사이 원경에 맞추고 거리뷰 모드를 명시. 문 근접 화면 없음 |
| [학생상담센터](https://map.kakao.com/?panoid=1198345671&pan=342&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1198345671 · 342/-7/0 | 1198345671 · 308/0/0 | 어린이집 쪽에서 상담센터 간판과 출입문 쪽으로 회전 |
| [어린이집(아름동)](https://map.kakao.com/?panoid=1198345671&pan=264&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523891&urlY=1151108) | K 1198345671 · 264/0/1 | 유지 | 벽돌동 차양과 계단. 동별 시설 배치 판단 제외 |
| [어린이집(다움동)](https://map.kakao.com/?panoid=1198345666&pan=2&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523905&urlY=1151087) | K 1198345666 · 2/0/1 | 유지 | 마당과 벽돌동. 동별 시설 배치 판단 제외 |
| [식품영양학과 실습실 앞길](https://map.kakao.com/?panoid=1198345671&pan=321&tilt=-8&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1198345671 · 321/-8/0 | 1198345671 · 321/-8/2 | 확대를 풀어 두 동 사이 앞길을 표시. 실습실 문·단차는 현장 확인 |
| [평생교육원 현관](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/32/tour.html) | VR 32 · scene_32 · -155.2° | 유지 | 도로변 벽돌동과 앞 계단 |
| [부속유치원 현관](https://map.kakao.com/?panoid=1212020946&pan=140&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523871&urlY=1151045) | K 1212020946 · 140/-5/0 | 유지 | 노란 현관과 보호구역 차로 |
| [제명호 동쪽 산책로](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/B/tour.html) | VR B · scene_b_1 · -162.7° | 유지 | 호숫가 안내판과 동쪽 산책로 |
| [어린이집·상담센터 앞길](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/282930/tour.html) | VR 282930 · scene_282930 · -144.4° | 유지 | 두 동을 끼고 들어가는 길 |
| [체육관 현관](https://map.kakao.com/?panoid=1198345641&pan=166&tilt=-4&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523506&urlY=1150609) | K 1198345641 · 166/-4/0 | 유지 | 정면 계단과 차양 |
| [대운동장 옆 농구장](https://map.kakao.com/?panoid=1212020831&pan=261&tilt=-10&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020831 · 261/-10/0 | 1212020822 · 240/0/0 | 먼 수풀 뒤 코트에서 울타리와 코트를 옆에서 보는 촬영점으로 이동 |
| [풋살장 옆 운동장 계단](https://map.kakao.com/?panoid=1212020817&pan=255&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523997&urlY=1150544&tilt=-4) | K 1212020817 · 255/-4/0 | 유지 | 코트 울타리와 운동장 계단 |
| [교직원 테니스장 남쪽 길](https://map.kakao.com/?panoid=1212021419&pan=360&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523021&urlY=1151420&tilt=-4) | K 1212021419 · 360/-4/0 | 유지 | 공개 길에서 초록 가림막과 울타리를 향함. 코트 내부 제외 |
| [학생회관 1층 CU 출입구](https://map.kakao.com/?panoid=1212020653&pan=326&tilt=9&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020653 · 326/9/0 | 1212020653 · 303/-9/1 | 상향 확대를 풀어 CU 간판·유리문·보도를 함께 표시 |
| [학생회관 1층 SU Lounge 출입구](https://map.kakao.com/?panoid=1212020673&pan=66&tilt=3&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020673 · 66/3/0 | 1212020673 · 75/-8/1 | 확대를 풀고 외부 계단과 유리동 접근부를 표시 |
| [외국인교수사택 앞길](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/08/tour.html) | VR 08 · scene_8 · 223.9° | 유지 | 마당과 주거동 앞길 |
| [로뎀관 A동 출입구](https://map.kakao.com/?panoid=1212021606&pan=308&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021606 · 308/-7/0 | 1212021606 · 268/-4/0 | 건물 사이 길에서 A 표기와 문 쪽으로 회전 |
| [실험동물실 외부 출입구](https://map.kakao.com/?panoid=1212021288&pan=335&tilt=-8&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021288 · 335/-8/0 | 1212021288 · 333/-16/3 | 확대를 풀어 실험동물실 글자·출입부·앞길을 함께 표시 |
| [목공실습실 주변](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/21/tour.html) | VR 21 · scene_21 · -199.7° | 유지 | 작업 마당에서 본 벽돌동과 주변 통로 |
| [온실 남쪽 현관](https://map.kakao.com/?panoid=1212021272&pan=42&tilt=-9&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021272 · 42/-9/0 | 1212021272 · 38/-13/2 | 확대를 풀어 온실 유리면과 벽돌동 사이 현관을 함께 표시 |
| [아트&디자인관 정문](https://map.kakao.com/?panoid=1212021169&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523403&urlY=1151223&pan=18&zoom=1&tilt=-13) | K 1212021169 · 18/-13/1 | 유지 | 건물명과 주출입부 |
| [아트&디자인관 동쪽 출입구](https://map.kakao.com/?panoid=1212021268&pan=262&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021268 · 262/-7/0 | 1212021268 · 235/-9/1 | 주차장 쪽에서 동측 벽면·출입부로 회전 |
| [아트&디자인관 남서쪽 출입구](https://map.kakao.com/?panoid=1212021169&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523403&urlY=1151223&pan=337&zoom=1&tilt=-10) | K 1212021169 · 337/-10/1 | 유지 | 전면 왼쪽 출입부 |
| [요한관 앞길](https://map.kakao.com/?panoid=1212020622&pan=302&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020622 · 302/-7/0 | 1212020638 · 355/-8/0 | 두 동 사이에서 동측 공개 도로로 이동해 곡면 외벽과 앞길을 표시 |
| [박물관 관람 입구](https://map.kakao.com/?panoid=1212020650&pan=30&tilt=-8&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523701&urlY=1150676) | K 1212020650 · 30/-8/0 | 유지 | 곡면 유리 아래 관람 입구 |
| [학생 테니스장 서쪽 길](https://map.kakao.com/?panoid=1212021108&pan=83&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021108 · 83/-7/0 | 유지 | 코트 옆 수관과 울타리를 향함. 출입문·코트 내부 제외 |
| [제명호 서쪽 정자](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/B/tour.html) | VR B · scene_b_1 · -162.7° | 유지 | 동쪽 산책로에서 시작. 서쪽 정자는 장면 이동 필요 |
| [중앙도서관 북쪽 주차장](https://map.kakao.com/?panoid=1212021240&pan=80&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021240 · 80/-7/0 | 유지 | 북쪽 주차면과 화단 |
| [음악관 북쪽 주차장](https://map.kakao.com/?panoid=1212020576&pan=69&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020576 · 69/-7/0 | 1212020576 · 100/-7/0 | 측벽에서 주차장 진입로·차량 열로 회전 |
| [체육관 맞은편 주차장](https://map.kakao.com/?panoid=1212020743&pan=105&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020743 · 105/-7/0 | 유지 | 체육관 맞은편 주차 구획 |
| [제3과학관 주차장 진입로](https://map.kakao.com/?panoid=1212020859&pan=54&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020859 · 54/-7/0 | 유지 | 외벽 옆 주차장 진입 경사로 |
| [사무엘관 숲길](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/06/tour.html) | VR 06 · scene_6 · -151.0° | 유지 | 사무엘관 정면에서 시작. 숲길은 시야 회전 필요 |
| [사무엘관–SAY 연결길](https://map.kakao.com/?panoid=1212020567&pan=178&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020567 · 178/-7/0 | 유지 | 주차열 뒤 수목 사이 연결길 |
| [중앙도서관–로터리 사선 보도](https://map.kakao.com/?panoid=1212020911&pan=244&tilt=5&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212020911 · 244/5/1 | VR 24 | 학교 VR의 도서관 정면에서 수반 옆 회색 통로를 보는 촬영점으로 이동. 수목 아래 전 구간은 보이지 않음 |
| [디자인관 서쪽 지름길](https://map.kakao.com/?panoid=1212021276&pan=260&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021276 · 260/-7/0 | 유지 | 옆벽과 낮은 측벽 사이 보행 통로 |
| [실험동물실 옆길](https://map.kakao.com/?panoid=1212021288&pan=270&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW) | K 1212021288 · 270/-7/0 | 유지 | 실습동 사이 붉은 포장길 |
| [다니엘관·요한관 광장](https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/35/tour.html) | VR 35 · scene_35_1 · 201.7° | 유지 | 곡면 유리 두 동을 마주하는 광장 |
