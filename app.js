/**
 * 제주 실시간 스마트 관광 큐레이터 (Jeju Smart Travel Curator)
 * Pure JavaScript Implementation
 */

// 사용자 입력/서버 데이터를 HTML 템플릿에 넣기 전에 항상 이스케이프합니다.
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
}

function safeParseJson(raw, fallback = null) {
    try {
        const parsed = JSON.parse(raw);
        return parsed == null ? fallback : parsed;
    } catch (e) {
        return fallback;
    }
}

// -----------------------------------------------------------------------------
// 1. 제주 대표 관광지 데이터베이스 (TOURIST_SPOTS)
// -----------------------------------------------------------------------------
const TOURIST_SPOTS = [
    {
        id: "arte",
        name: "아르떼뮤지엄 제주",
        region: "서부(애월/한림)",
        lat: 33.3982, lon: 126.3533,
        category: "문화/전시", type: "실내",
        target_age: [10, 20, 30, 40], target_gender: ["W", "M"],
        description: "국내 최대 몰입형 미디어아트. 악천후 시 2030 필수 스팟."
    },
    {
        id: "bunker",
        name: "빛의 벙커",
        region: "동부(성산/구좌)",
        lat: 33.4407, lon: 126.8990,
        category: "문화/전시", type: "실내",
        target_age: [20, 30, 40, 50, 60], target_gender: ["W", "M"],
        description: "옛 통신 벙커를 재해석한 예술 공간. 조용하고 쾌적한 실내 관람."
    },
    {
        id: "aquaplanet",
        name: "아쿠아플라넷 제주",
        region: "동부(성산/구좌)",
        lat: 33.4328, lon: 126.9279,
        category: "체험/테마파크", type: "실내",
        target_age: [10, 30, 40, 70], target_gender: ["W", "M"],
        description: "초대형 아쿠아리움. 3040 아이 동반 가족 및 악천후 시 1위."
    },
    {
        id: "saryeoni",
        name: "사려니숲길",
        region: "동부(성산/구좌)",
        lat: 33.4077, lon: 126.6427,
        category: "자연/힐링", type: "야외",
        target_age: [40, 50, 60, 70], target_gender: ["W", "M"],
        description: "피톤치드 삼나무 숲길. 완경사 평탄 코스로 5070 시니어 추천."
    },
    {
        id: "bijarim",
        name: "비자림",
        region: "동부(성산/구좌)",
        lat: 33.4913, lon: 126.8114,
        category: "자연/힐링", type: "야외",
        target_age: [30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "천년 비자나무 산책로. 봄철 꽃놀이 및 힐링 걷기 코스."
    },
    {
        id: "hyeopjae",
        name: "협재·금능 해수욕장",
        region: "서부(애월/한림)",
        lat: 33.3938, lon: 126.2396,
        category: "해변/포토존", type: "야외",
        target_age: [10, 20, 30], target_gender: ["W", "M"],
        description: "에메랄드빛 해변과 비양도 뷰. 맑은 날 2030 대표 포토스팟."
    },
    {
        id: "handam",
        name: "애월 한담해변 카페거리",
        region: "서부(애월/한림)",
        lat: 33.4614, lon: 126.3108,
        category: "카페/맛집", type: "실내/야외",
        target_age: [20, 30], target_gender: ["W"],
        description: "일몰 명소 오션뷰 카페 밀집지. 2030 여성 선호도 1위."
    },
    {
        id: "camellia",
        name: "카멜리아 힐",
        region: "남부(서귀포/중문)",
        lat: 33.2892, lon: 126.3700,
        category: "자연/힐링", type: "야외",
        target_age: [20, 30, 50, 60], target_gender: ["W"],
        description: "동백 및 계절 꽃 정원. 봄·겨울철 여성 및 5060 나들이 명소."
    },
    {
        id: "jusangjeolli",
        name: "중문 주상절리대",
        region: "남부(서귀포/중문)",
        lat: 33.2448, lon: 126.4255,
        category: "자연/힐링", type: "야외",
        target_age: [40, 50, 60, 70], target_gender: ["M", "W"],
        description: "웅장한 해안 절경. 4050 부모 세대와 함께하는 필수 코스."
    },
    {
        id: "yeongsil",
        name: "한라산 영실코스",
        region: "산간/중산간",
        lat: 33.3563, lon: 126.4950,
        category: "등산/자연", type: "야외",
        target_age: [30, 40, 50, 60], target_gender: ["M"],
        description: "백록담 조망과 병풍바위. 기상 악화 및 결빙 시 실시간 통제 주의."
    },
    {
        id: "museum",
        name: "국립제주박물관",
        region: "제주시내(북부)",
        lat: 33.5135, lon: 126.5544,
        category: "문화/전시", type: "실내",
        target_age: [10, 40, 60, 70], target_gender: ["M", "W"],
        description: "제주 탐라 역사와 문화. 비/눈 오는 날 여유로운 실내 명소."
    },
    {
        id: "dongmun",
        name: "동문재래시장 (야시장)",
        region: "제주시내(북부)",
        lat: 33.5126, lon: 126.5282,
        category: "쇼핑/먹거리", type: "실내",
        target_age: [10, 20, 30, 40, 50], target_gender: ["M", "W"],
        description: "제주 먹거리와 특산품. 전 연령층 야간 집중 방문지."
    },
    {
        id: "snoopy",
        name: "스누피가든",
        region: "동부(성산/구좌)",
        lat: 33.4358, lon: 126.7797,
        category: "체험/테마파크", type: "실내/야외",
        target_age: [10, 20, 30], target_gender: ["W"],
        description: "스누피 테마 가든. 2030 여성 및 감성 사진 촬영 명소."
    },
    {
        id: "shinhwa",
        name: "신화월드 테마파크",
        region: "남부(서귀포/중문)",
        lat: 33.3073, lon: 126.3168,
        category: "체험/테마파크", type: "실내/야외",
        target_age: [10, 30, 40], target_gender: ["M", "W"],
        description: "복합 테마 어트랙션. 5월 가정의 달 및 방학 시즌 가족 추천."
    },
    {
        id: "seongsan",
        name: "성산일출봉",
        region: "동부(성산/구좌)",
        lat: 33.4584, lon: 126.9425,
        category: "자연/힐링", type: "야외",
        target_age: [10, 20, 30, 40, 50, 60], target_gender: ["W", "M"],
        description: "유네스코 세계자연유산. 제주 대표 일출 명소, 정상까지 약 30분 소요."
    },
    {
        id: "seopji",
        name: "섭지코지",
        region: "동부(성산/구좌)",
        lat: 33.4241, lon: 126.9293,
        category: "해변/포토존", type: "야외",
        target_age: [20, 30, 40, 50], target_gender: ["W", "M"],
        description: "성산일출봉 조망의 해안 산책로. 유채꽃과 등대 포토존이 유명."
    },
    {
        id: "udo",
        name: "우도",
        region: "동부(성산/구좌)",
        lat: 33.5030, lon: 126.9521,
        category: "자연/힐링", type: "야외",
        target_age: [10, 20, 30, 40], target_gender: ["W", "M"],
        description: "에메랄드빛 바다의 섬 속 섬. 땅콩 아이스크림, 자전거 투어 인기."
    },
    {
        id: "manjang",
        name: "만장굴",
        region: "동부(성산/구좌)",
        lat: 33.5275, lon: 126.7715,
        category: "자연/힐링", type: "실내",
        target_age: [10, 20, 30, 40, 50, 60], target_gender: ["W", "M"],
        description: "세계 최장 용암동굴. 여름철 시원한 천연 냉방 명소(13℃ 유지)."
    },
    {
        id: "cheonjiyeon",
        name: "천지연폭포",
        region: "남부(서귀포/중문)",
        lat: 33.2471, lon: 126.5546,
        category: "자연/힐링", type: "야외",
        target_age: [30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "서귀포 시내 3대 폭포 중 하나. 야간 조명 산책로 인기."
    },
    {
        id: "jeongbang",
        name: "정방폭포",
        region: "남부(서귀포/중문)",
        lat: 33.2443, lon: 126.5716,
        category: "자연/힐링", type: "야외",
        target_age: [20, 30, 40, 50, 60], target_gender: ["W", "M"],
        description: "아시아 유일 바다로 떨어지는 폭포. 웅장한 23m 수직 낙하."
    },
    {
        id: "osulloc",
        name: "오설록 티뮤지엄",
        region: "서부(애월/한림)",
        lat: 33.3065, lon: 126.2893,
        category: "카페/맛집", type: "실내/야외",
        target_age: [20, 30, 40, 50], target_gender: ["W"],
        description: "제주 녹차밭 전경과 무료 시음. 한라봉·녹차 디저트 맛집."
    },
    {
        id: "hallim",
        name: "한림공원",
        region: "서부(애월/한림)",
        lat: 33.3800, lon: 126.2400,
        category: "자연/힐링", type: "실내/야외",
        target_age: [10, 30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "9개 테마 정원 + 협재굴·쌍용굴. 전 연령 즐길 수 있는 종합 관광지."
    },
    {
        id: "ihotewoo",
        name: "이호테우 해수욕장",
        region: "제주시내(북부)",
        lat: 33.4978, lon: 126.4533,
        category: "해변/포토존", type: "야외",
        target_age: [10, 20, 30], target_gender: ["W", "M"],
        description: "빨강·하양 조랑말 등대가 상징. 제주공항에서 10분, 일몰 포토존."
    },
    {
        id: "folk_village",
        name: "제주민속촌",
        region: "남부(서귀포/중문)",
        lat: 33.3225, lon: 126.8430,
        category: "문화/전시", type: "야외",
        target_age: [10, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "제주 전통 초가마을 재현. 체험·전시·전통공연으로 가족 관광 추천."
    },
    {
        id: "yongmeori",
        name: "용머리해안",
        region: "남부(서귀포/중문)",
        lat: 33.2367, lon: 126.3116,
        category: "자연/힐링", type: "야외",
        target_age: [20, 30, 40, 50], target_gender: ["W", "M"],
        description: "수천만 년 퇴적암 절벽 해안 산책. 파도·조수에 따라 입장 제한."
    }
];

// 추가 큐레이션 장소: 운영시간은 공식 관광·시설 안내를 기준으로 정리하고,
// 계절·기상·전시 사정으로 바뀔 수 있는 곳은 카드에서 방문 전 확인을 안내한다.
TOURIST_SPOTS.push(
    {
        id: "stone_park", name: "제주돌문화공원", region: "동부(성산/구좌)",
        lat: 33.4496, lon: 126.6588, category: "문화/전시", type: "실내/야외",
        target_age: [10, 30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "설문대할망 신화와 제주 돌문화를 함께 만나는 넓은 산책형 박물관.",
        openHours: "09:00–18:00 (매표 17:00)", closedDays: "매주 월요일·1/1·설날·추석", officialUrl: "https://www.jeju.go.kr/jejustonepark/index.htm"
    },
    {
        id: "peace_43", name: "제주4·3평화공원", region: "제주시내(북부)",
        lat: 33.4516, lon: 126.6189, category: "문화/전시", type: "실내/야외",
        target_age: [20, 30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "제주 현대사를 배우고 평화와 인권의 의미를 되새기는 기록·추모 공간.",
        openHours: "09:00–17:30 (입장 마감 16:30)", closedDays: "매월 첫째·셋째 월요일", officialUrl: "https://jeju43peace.or.kr/"
    },
    {
        id: "oedolgae", name: "외돌개", region: "남부(서귀포/중문)",
        lat: 33.2399, lon: 126.5456, category: "자연/힐링", type: "야외",
        target_age: [10, 20, 30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "서귀포 해안 절벽과 올레 7코스를 함께 즐기는 대표 해안 산책 명소.",
        openHours: "상시 개방", closedDays: "연중무휴", officialUrl: "https://www.visitjeju.net/kr/detail/view?contentsid=CONT_000000000018409"
    },
    {
        id: "sanbangsan", name: "산방산", region: "남부(서귀포/중문)",
        lat: 33.2416, lon: 126.3133, category: "자연/힐링", type: "야외",
        target_age: [20, 30, 40, 50, 60], target_gender: ["W", "M"],
        description: "산방굴사 산책로와 용머리해안을 묶어 보기 좋은 서남부 랜드마크.",
        openHours: "09:00–18:00 (계절·일몰에 따라 변동)", closedDays: "연중무휴", officialUrl: "https://www.visitjeju.net/kr/detail/view?contentsid=CONT_000000000500285"
    },
    {
        id: "geomunoreum", name: "거문오름", region: "동부(성산/구좌)",
        lat: 33.4560, lon: 126.7202, category: "자연/힐링", type: "야외",
        target_age: [30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "세계자연유산 화산체를 예약 탐방으로 만나는 숲길·지질 명소.",
        openHours: "09:00–13:00 (탐방 예약)", closedDays: "매주 화요일", officialUrl: "https://www.jeju.go.kr/wnhcenter/black/black.htm"
    },
    {
        id: "boromwat", name: "보롬왓", region: "동부(성산/구좌)",
        lat: 33.4129, lon: 126.7526, category: "자연/힐링", type: "야외",
        target_age: [10, 20, 30, 40, 50, 60], target_gender: ["W", "M"],
        description: "계절 꽃밭과 농장 풍경, 카페를 함께 즐기는 표선의 힐링 스팟.",
        openHours: "09:00–18:00 (카페 10:00–19:30)", closedDays: "연중무휴", officialUrl: "https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_000000000020050"
    },
    {
        id: "bonte", name: "본태박물관", region: "남부(서귀포/중문)",
        lat: 33.3039, lon: 126.3925, category: "문화/전시", type: "실내",
        target_age: [20, 30, 40, 50, 60, 70], target_gender: ["W", "M"],
        description: "안도 다다오 건축과 전통공예·현대미술을 함께 감상하는 실내 명소.",
        openHours: "10:00–18:00 (입장 마감 17:00)", closedDays: "연중무휴", officialUrl: "https://www.bontemuseum.com/visitor-information"
    },
    {
        id: "bomnal", name: "카페 봄날", region: "서부(애월/한림)",
        lat: 33.4625, lon: 126.3096, category: "카페/맛집", type: "실내/야외",
        target_age: [20, 30, 40], target_gender: ["W", "M"],
        description: "한담해변 산책과 오션뷰 휴식을 함께 즐기기 좋은 애월 카페.",
        openHours: "09:00–21:30", closedDays: "공식 안내 변동 확인", officialUrl: "https://www.visitjeju.net/kr/detail/view?contentsid=CONT_000000000018337"
    }
);

// 장소 대표 이미지 출처: 재배포 가능한 공개 라이선스 또는 비짓제주 공식 관광 이미지.
// 팝업에서 출처 링크를 함께 노출해 이미지 라이선스 정보를 확인할 수 있게 한다.
const SPOT_IMAGE_CREDITS = {
    stone_park: {
        label: 'Wikimedia Commons · Bernard Gagnon (CC0)',
        url: 'https://commons.wikimedia.org/wiki/File:Jeju_Stone_Park_02.jpg'
    },
    peace_43: {
        label: 'Wikimedia Commons · GtDX8NNO3Efn2oF6q0s3 (CC BY-SA 4.0)',
        url: 'https://commons.wikimedia.org/wiki/File:Jeju_4.3_Peace_Park_-_Memorial_Hall.jpg'
    },
    oedolgae: {
        label: 'Wikimedia Commons · Olga Lipunova (CC BY-SA 3.0)',
        url: 'https://commons.wikimedia.org/wiki/File:Jeju_Ollewallk5_Oedolgae.jpg'
    },
    sanbangsan: {
        label: 'Wikimedia Commons · Lcarrion88 (CC BY-SA 4.0)',
        url: 'https://commons.wikimedia.org/wiki/File:Sanbangsan.jpg'
    },
    geomunoreum: {
        label: 'Wikimedia Commons · Korea.net / KOCIS (CC BY-SA 2.0)',
        url: 'https://commons.wikimedia.org/wiki/File:KOCIS_Jeju_Island_(5983279674).jpg'
    },
    bonte: {
        label: 'Wikimedia Commons · 김나롱 (CC BY-SA 4.0)',
        url: 'https://commons.wikimedia.org/wiki/File:Bontae_Museum.png'
    },
    boromwat: {
        label: '비짓제주 공식 관광 이미지',
        url: 'https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_000000000020050'
    },
    bomnal: {
        label: '비짓제주 공식 관광 이미지',
        url: 'https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_000000000018337'
    }
};

const SPOT_PREFERENCE_KEY = 'jeju_spot_preferences_v1';
let activeWorkspaceTab = 'recommendations';
let itinerarySpotIds = [];
let roadRoute = null;
let roadRouteKey = '';
let roadRouteStatus = 'idle';
let roadRouteAbortController = null;
let roadRouteRequestId = 0;

function loadSpotPreferences() {
    return safeParseJson(localStorage.getItem(SPOT_PREFERENCE_KEY), {}) || {};
}

function saveSpotPreferences(preferences) {
    localStorage.setItem(SPOT_PREFERENCE_KEY, JSON.stringify(preferences));
}

function getSpotPreference(spotId) {
    const preferences = loadSpotPreferences();
    return preferences[spotId] || { favorite: false, visited: false };
}

function updateSpotPreference(spotId, field) {
    const preferences = loadSpotPreferences();
    const current = preferences[spotId] || { favorite: false, visited: false };
    preferences[spotId] = { ...current, [field]: !current[field] };
    saveSpotPreferences(preferences);
}

function toggleItinerarySpot(spotId) {
    if (itinerarySpotIds.includes(spotId)) {
        itinerarySpotIds = itinerarySpotIds.filter(id => id !== spotId);
    } else if (itinerarySpotIds.length < 8) {
        itinerarySpotIds.push(spotId);
    } else {
        alert('코스에는 최대 8곳까지 담을 수 있습니다.');
    }
    localStorage.setItem('jeju_itinerary_v1', JSON.stringify(itinerarySpotIds));
}

function loadItinerary() {
    itinerarySpotIds = safeParseJson(localStorage.getItem('jeju_itinerary_v1'), []) || [];
    if (!Array.isArray(itinerarySpotIds)) itinerarySpotIds = [];
}

// -----------------------------------------------------------------------------
// 2. 실시간 데이터 수집 및 상태 관리
// -----------------------------------------------------------------------------
let currentWeather = {
    source: "기상청 API 허브 (종관기상 ASOS)",
    obsTime: "",
    temp: 24.0,
    rain: 0.0,
    wind: 3.2,
    humidity: 70.0,
    cloudTotal: 3,
    cloudStatus: "맑음",
    condition: "맑음",
    stations: {}
};

let currentTraffic = {
    source: "제주 교통정보 모니터링",
    roads: {
        "서부(애월/한림)": { road: "일주서로/평화로", speed: 28, status: "서행", score: 65 },
        "동부(성산/구좌)": { road: "번영로/일주동로", speed: 58, status: "원활", score: 90 },
        "남부(서귀포/중문)": { road: "중문관광로/516로", speed: 52, status: "원활", score: 85 },
        "제주시내(북부)": { road: "중앙로/공항로", speed: 18, status: "정체", score: 45 },
        "산간/중산간": { road: "1100도로/산록서로", speed: 45, status: "원활", score: 80 }
    }
};

function getRealtimeCongestion() {
    const hour = new Date().getHours();
    if (hour >= 11 && hour <= 15) {
        return {
            "서부(애월/한림)": { level: "매우혼잡", score: 40, wait_time: "30분 이상" },
            "동부(성산/구좌)": { level: "보통", score: 75, wait_time: "10분 내외" },
            "남부(서귀포/중문)": { level: "여유", score: 90, wait_time: "원활" },
            "제주시내(북부)": { level: "혼잡", score: 50, wait_time: "20분 내외" },
            "산간/중산간": { level: "여유", score: 85, wait_time: "원활" }
        };
    } else {
        return {
            "서부(애월/한림)": { level: "보통", score: 70, wait_time: "10분 내외" },
            "동부(성산/구좌)": { level: "여유", score: 85, wait_time: "원활" },
            "남부(서귀포/중문)": { level: "여유", score: 90, wait_time: "원활" },
            "제주시내(북부)": { level: "보통", score: 65, wait_time: "15분 내외" },
            "산간/중산간": { level: "여유", score: 95, wait_time: "원활" }
        };
    }
}

/**
 * 기상청 API 허브 실시간 관측 데이터 수집
 */
async function fetchRealtimeWeather() {
    // 1) 로컬 Node.js 서버의 기상청 API 허브 엔드포인트(/api/weather) 호출
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const res = await fetch('/api/weather', { signal: controller.signal });
        clearTimeout(timeoutId);

        if (res.ok) {
            const data = await res.json();
            if (data && data.success !== false && Number.isFinite(Number(data.temp))) {
                return {
                    source: data.source || "기상청 API 허브 (ASOS)",
                    obsTime: data.obsTime || "",
                    temp: parseFloat(data.temp),
                    rain: parseFloat(data.rain || 0),
                    wind: parseFloat(data.wind || 0),
                    humidity: parseFloat(data.humidity || 70),
                    cloudTotal: data.cloudTotal !== undefined ? data.cloudTotal : 3,
                    cloudStatus: data.cloudStatus || "맑음",
                    condition: data.condition || "맑음",
                    stations: data.stations || {}
                };
            }
        }
    } catch (e) {
        // 서버 비가동 또는 file:// 직접 열기 시 다음 단계로 진행
    }

    // 2) 대체 위성 API (Open-Meteo) Fallback
    try {
        const url = "https://api.open-meteo.com/v1/forecast?latitude=33.4996&longitude=126.5312&current=temperature_2m,relative_humidity_2m,precipitation,cloud_cover,wind_speed_10m,weather_code&timezone=Asia%2FTokyo";
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (res.ok) {
            const data = await res.json();
            const current = data.current || {};
            const temp = current.temperature_2m ?? 24.0;
            const hum = current.relative_humidity_2m ?? 70.0;
            const rain = current.precipitation ?? 0.0;
            const wind = current.wind_speed_10m ?? 3.2;
            const cloudPct = current.cloud_cover ?? 30; // 0~100%
            const cloudTotal = Math.round(cloudPct / 10); // 0~10할
            const wcode = current.weather_code ?? 0;

            let cloudStatus = cloudTotal >= 9 ? "매우흐림" : (cloudTotal >= 6 ? "흐림" : "맑음");
            let condition = cloudStatus;
            if (rain > 0 || (wcode >= 51 && wcode <= 67)) {
                condition = "비/호우";
            } else if (wind >= 14.0 || wcode >= 95) {
                condition = "강풍/태풍";
            } else if (wcode >= 71 && wcode <= 77) {
                condition = "대설/결빙";
            }

            return {
                source: "실시간 위성 기상 API",
                obsTime: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
                temp: parseFloat(temp.toFixed(1)),
                rain: parseFloat(rain.toFixed(1)),
                wind: parseFloat(wind.toFixed(1)),
                humidity: parseFloat(hum.toFixed(1)),
                cloudTotal,
                cloudStatus,
                condition,
                stations: {}
            };
        }
    } catch (err) {
        console.warn("Real-time weather API fetch fallback:", err);
    }

    return {
        source: "기상 시뮬레이터 (오프라인 모드)",
        obsTime: "",
        temp: 24.0,
        rain: 0.0,
        wind: 3.2,
        humidity: 65.0,
        cloudTotal: 2,
        cloudStatus: "맑음",
        condition: "맑음",
        stations: {}
    };
}

// -----------------------------------------------------------------------------
// 3. 쾌적도 연산 엔진 (Comfort Scoring Engine)
// -----------------------------------------------------------------------------
const REGION_STATION_MAP = {
    "제주시내(북부)": "184",
    "서부(애월/한림)": "185",
    "동부(성산/구좌)": "188",
    "남부(서귀포/중문)": "189"
};

/**
 * 두 위경도 좌표 간의 구면 대권 거리(Haversine Distance, km) 계산
 */
function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
    const R = 6371; // 지구 반경 (km)
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function calculateComfort(spot, weatherInfo, trafficData, congestionData, userAge, userGender, selectedThemes = [], userCompanion = '', userLoc = null) {
    const region = spot.region;
    const cInfo = (congestionData && congestionData[region]) ? congestionData[region] : { score: 70 };

    // 권역별 개별 기상관측소 데이터가 있으면 해당 권역 날씨 우선 적용
    let cond = (weatherInfo && weatherInfo.condition) ? weatherInfo.condition : '맑음';
    const targetStn = REGION_STATION_MAP[region];
    if (targetStn && weatherInfo && weatherInfo.stations && weatherInfo.stations[targetStn]) {
        cond = weatherInfo.stations[targetStn].condition;
    }

    let wScore = 0;
    if (["비/호우", "강풍/태풍", "대설/결빙"].includes(cond)) {
        wScore = spot.type === "실내" ? 95 : (spot.type === "실내/야외" ? 65 : 25);
    } else {
        wScore = spot.type === "야외" ? 95 : 80;
    }

    const cScore = cInfo.score;

    // 1) 연령 및 성별 매칭 점수 (최대 10점)
    const ageBonus = spot.target_age.includes(userAge) ? 6 : 0;
    const genderBonus = spot.target_gender.includes(userGender) ? 4 : 0;

    // 2) ★ 선호 카테고리/테마 가산점 (+15점 대폭 가산)
    let themeBonus = 0;
    if (Array.isArray(selectedThemes) && selectedThemes.length > 0) {
        if (selectedThemes.includes(spot.category)) {
            themeBonus = 15;
        }
    }

    // 3) 여행 동반자 매칭 가산점 (+5점)
    let companionBonus = 0;
    if (userCompanion) {
        if (userCompanion === "혼자" && ["자연/힐링", "카페/맛집", "문화/전시"].includes(spot.category)) {
            companionBonus = 5;
        } else if (userCompanion === "연인/커플" && ["카페/맛집", "해변/포토존", "자연/힐링"].includes(spot.category)) {
            companionBonus = 5;
        } else if (userCompanion === "아이와 가족" && (spot.category === "체험/테마파크" || spot.type === "실내" || spot.target_age.includes(10))) {
            companionBonus = 5;
        } else if (userCompanion === "부모님과" && (["자연/힐링", "문화/전시"].includes(spot.category) || spot.target_age.includes(50))) {
            companionBonus = 5;
        } else if (userCompanion === "친구들과" && ["해변/포토존", "쇼핑/먹거리", "체험/테마파크"].includes(spot.category)) {
            companionBonus = 5;
        }
    }

    // 4) ★ 현위치 기준 거리 계산 및 거리별 차등 점수 (+10점 ~ 0점)
    let distanceKm = 0;
    let distScore = 0;
    let distLabel = '거리 계산 중';
    if (userLoc && typeof userLoc.lat === 'number' && typeof userLoc.lon === 'number') {
        distanceKm = getDistanceFromLatLonInKm(userLoc.lat, userLoc.lon, spot.lat, spot.lon);
        if (distanceKm <= 5.0) {
            distScore = 10;
            distLabel = '초근접 (10분 이내)';
        } else if (distanceKm <= 12.0) {
            distScore = 7;
            distLabel = '가까움 (20분 이내)';
        } else if (distanceKm <= 25.0) {
            distScore = 4;
            distLabel = '적정 이동 (35분 이내)';
        } else if (distanceKm <= 40.0) {
            distScore = 2;
            distLabel = '다소 멈 (50분 이내)';
        } else {
            distScore = 0;
            distLabel = '원거리 (1시간 이상)';
        }
    }

    const matchScore = ageBonus + genderBonus + themeBonus + companionBonus + distScore;

    // 종합 가중치: 날씨 35% + 쾌적혼잡 25% + 맞춤/거리 가산점 (최대 40점)
    const baseScore = (wScore * 0.35) + (cScore * 0.25);
    const total = Math.min(100, Math.round(baseScore + matchScore));

    return {
        total,
        wScore,
        cScore,
        matchScore,
        themeBonus,
        companionBonus,
        distanceKm: parseFloat(distanceKm.toFixed(1)),
        distScore,
        distLabel,
        isThemeMatched: themeBonus > 0
    };
}

// -----------------------------------------------------------------------------
// 4. Leaflet 지도 및 UI 렌더링
// -----------------------------------------------------------------------------
let map = null;
let markersLayer = null;
let itineraryRouteLayer = null;

// 현위치 상태 관리 (기본값: 제주국제공항)
let userCurrentLocation = {
    lat: 33.5066,
    lon: 126.4929,
    name: "제주국제공항 (기준 위치)",
    isRealGps: false
};
let userLocationMarker = null;
let userLocationCircle = null;

/**
 * 점수 구간별 CSS 클래스 반환 (점수가 높을수록 초록색)
 * 85점 이상: 진한 초록 / 75~84점: 밝은 초록 / 60~74점: 주황 / 60점 미만: 회색
 */
function getScoreTier(score) {
    if (score >= 85) return 'score-tier-highest';
    if (score >= 75) return 'score-tier-high';
    if (score >= 60) return 'score-tier-mid';
    return 'score-tier-low';
}

function initMap() {
    if (map) return;

    // 제주도 전체 영역 바운더리 (남서쪽 마라도 남단 ~ 북동쪽 우도/성산 권역)
    // 제주도 및 주변 해역을 안정적으로 포용하는 넉넉한 이동 경계
    const jejuBounds = L.latLngBounds(
        L.latLng(32.50, 125.30), // 남서쪽 (SW)
        L.latLng(34.30, 127.80)  // 북동쪽 (NE)
    );

    map = L.map('jejuMap', {
        center: [33.38, 126.55],
        zoom: 10,
        minZoom: 9,            // 축소 제한: 제주도 전체 뷰 유지
        maxZoom: 18,           // 확대 제한: 상세 거리뷰까지 확대 가능
        maxBounds: jejuBounds, // 이동 제한: 제주도 영역 밖 과도한 이탈 방지
        maxBoundsViscosity: 0.6 // 경계선 부드러운 탄력 고정
    });

    // tileLayer의 인위적인 bounds 제한을 제거하여 최대 축소 시에도 타일이 끊김 없이 렌더링되도록 보장
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        minZoom: 8,
        maxZoom: 19
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    renderUserLocationOnMap();
}

/**
 * 현위치 좌표 업데이트 및 UI/지도 동기화
 */
function updateUserLocation(lat, lon, name = "내 현재 위치", isRealGps = true) {
    userCurrentLocation = { lat, lon, name, isRealGps };
    const labelEl = document.getElementById('locLabelText');
    const noticeEl = document.getElementById('mapLocationNotice');
    const btnLoc = document.getElementById('btnGetMyLoc');

    if (labelEl) labelEl.textContent = isRealGps ? '현위치 실시간 연동 중' : name;
    if (noticeEl) noticeEl.textContent = `📍 기준 위치: ${name} (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
    if (btnLoc) {
        if (isRealGps) btnLoc.classList.add('active');
        else btnLoc.classList.remove('active');
    }

    renderUserLocationOnMap();
    renderDashboard();
    if (itinerarySpotIds.length > 0) {
        requestRoadRoute({ fit: activeWorkspaceTab === 'itinerary' });
    }
}

/**
 * 지도에 현위치 마커 & 탐색 반경 펄스 애니메이션 렌더링
 */
function renderUserLocationOnMap() {
    if (!map) return;
    if (userLocationMarker) {
        map.removeLayer(userLocationMarker);
    }
    if (userLocationCircle) {
        map.removeLayer(userLocationCircle);
    }

    const gpsIcon = L.divIcon({
        className: 'user-gps-marker-wrap',
        html: `
            <div class="user-gps-marker">
                <div class="user-gps-pulse"></div>
                <div class="user-gps-dot"><i class="fa-solid fa-location-crosshairs"></i></div>
            </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -20]
    });

    userLocationMarker = L.marker([userCurrentLocation.lat, userCurrentLocation.lon], {
        icon: gpsIcon,
        zIndexOffset: 1000
    }).addTo(map);

    userLocationMarker.bindPopup(`
        <div style="padding: 4px; font-family: 'Pretendard', sans-serif;">
            <strong style="color: #2563eb; font-size: 13px;"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(userCurrentLocation.name)}</strong>
            <p style="font-size: 11px; color: #64748b; margin: 4px 0 0;">이 위치를 기준으로 모든 관광지 거리와 이동 편의성 가산점이 계산됩니다.</p>
        </div>
    `);

    userLocationCircle = L.circle([userCurrentLocation.lat, userCurrentLocation.lon], {
        radius: 3500,
        color: '#3b82f6',
        fillColor: '#60a5fa',
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '4, 6'
    }).addTo(map);
}

/**
 * 브라우저 Geolocation API를 통한 실제 GPS 위치 요청
 */
function requestCurrentLocation() {
    if (!navigator.geolocation) {
        alert('이 브라우저는 위치 정보(GPS)를 지원하지 않습니다.');
        return;
    }

    const labelEl = document.getElementById('locLabelText');
    const buttonEl = document.getElementById('btnGetMyLoc');
    if (labelEl) labelEl.textContent = 'GPS 탐색 중...';
    if (buttonEl) buttonEl.disabled = true;

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            // 제주도 범위 체크 (위도 33.0~33.7, 경도 126.0~127.1)
            const isInsideJeju = (lat >= 33.0 && lat <= 33.7 && lon >= 126.0 && lon <= 127.1);
            if (isInsideJeju) {
                updateUserLocation(lat, lon, "GPS 실시간 내 위치", true);
                if (map) {
                    map.flyTo([lat, lon], 12, { duration: 1.2 });
                    setTimeout(() => userLocationMarker && userLocationMarker.openPopup(), 1300);
                }
                alert('📍 현재 위치가 성공적으로 연동되었습니다! 주변 관광지 거리 및 근접 가산점이 적용됩니다.');
            } else {
                updateUserLocation(lat, lon, `내 위치 (${lat.toFixed(2)}, ${lon.toFixed(2)})`, true);
                alert(`📍 현재 위치(${lat.toFixed(2)}, ${lon.toFixed(2)})가 확인되었습니다. 제주도 내 관광지와의 거리가 실시간으로 계산됩니다.`);
            }
            if (buttonEl) buttonEl.disabled = false;
        },
        (error) => {
            console.warn('Geolocation 오류:', error.message);
            if (labelEl) labelEl.textContent = '제주공항 (기본 위치)';
            if (buttonEl) buttonEl.disabled = false;
            alert('위치 정보 권한이 허용되지 않아 기본 위치(제주국제공항)를 기준으로 거리를 계산합니다.');
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
}

/**
 * 현위치에서 목적지 관광지까지의 네이버 지도 실시간 길찾기/내비게이션 URL 생성
 */
function getNaverNaviUrl(spot) {
    const sLat = userCurrentLocation?.lat || 33.5066;
    const sLng = userCurrentLocation?.lon || 126.4929;
    const sName = userCurrentLocation?.name || '내 현재 위치';
    const eLat = spot.lat;
    const eLng = spot.lon;
    const eName = spot.name;

    return `https://map.naver.com/p/directions/${sLng},${sLat},${encodeURIComponent(sName)}/${eLng},${eLat},${encodeURIComponent(eName)}/-/car`;
}

function moveItinerarySpot(spotId, direction) {
    const index = itinerarySpotIds.indexOf(spotId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= itinerarySpotIds.length) return;
    [itinerarySpotIds[index], itinerarySpotIds[nextIndex]] = [itinerarySpotIds[nextIndex], itinerarySpotIds[index]];
    localStorage.setItem('jeju_itinerary_v1', JSON.stringify(itinerarySpotIds));
    renderItineraryBar();
    requestRoadRoute({ fit: true });
}

function renderItineraryBar() {
    const bar = document.getElementById('itineraryBar');
    const count = document.getElementById('itineraryCount');
    const tabCount = document.getElementById('itineraryTabCount');
    if (count) count.textContent = itinerarySpotIds.length;
    if (tabCount) tabCount.textContent = itinerarySpotIds.length;
    if (!bar) return;
    if (activeWorkspaceTab !== 'itinerary') {
        bar.classList.remove('active');
        bar.innerHTML = '';
        return;
    }

    const spots = itinerarySpotIds
        .map(id => TOURIST_SPOTS.find(spot => spot.id === id))
        .filter(Boolean);
    if (spots.length === 0) {
        bar.classList.remove('active');
        bar.innerHTML = '';
        return;
    }

    bar.classList.add('active');
    const routeIsCurrent = roadRouteKey === getItineraryRouteKey(spots) && (roadRouteStatus === 'ready' || roadRouteStatus === 'fallback');
    const metrics = roadRouteStatus === 'ready' && roadRoute ? roadRoute : calculateItineraryMetrics(spots);
    const routeSummary = roadRouteStatus === 'loading' || !routeIsCurrent
        ? '도로 경로 계산 중…'
        : `${metrics.totalKm.toFixed(1)}km · 이동 약 ${formatDuration(metrics.totalMinutes)}${roadRouteStatus === 'fallback' ? ' · 대략치' : ''}`;
    bar.innerHTML = `
        <div class="itinerary-heading">
            <strong><i class="fa-solid fa-route"></i> 나의 제주 코스</strong>
            <span>${spots.length}/8곳 · ${routeSummary}</span>
        </div>
        <ol class="itinerary-list">
            ${spots.map((spot, index) => `
                <li>
                    <span class="itinerary-order">${index + 1}</span>
                    <span class="itinerary-name">${escapeHtml(spot.name)}</span>
                    <button type="button" class="itinerary-move" data-itinerary-move="${spot.id}" data-direction="-1" aria-label="${escapeHtml(spot.name)} 위로">↑</button>
                    <button type="button" class="itinerary-move" data-itinerary-move="${spot.id}" data-direction="1" aria-label="${escapeHtml(spot.name)} 아래로">↓</button>
                    <button type="button" class="itinerary-remove" data-itinerary-remove="${spot.id}" aria-label="${escapeHtml(spot.name)} 코스에서 제거">×</button>
                </li>
            `).join('')}
        </ol>
        <div class="itinerary-note">${roadRouteStatus === 'ready' && routeIsCurrent ? 'OpenStreetMap 도로망 기준 최적 주행 경로입니다.' : '도로 경로를 불러오는 중이며, 실패 시 직선거리 기반 대략치로 표시합니다.'} 실제 교통 상황에 따라 달라질 수 있습니다.</div>
        <button type="button" class="itinerary-clear-btn" id="btnClearItineraryInPanel"><i class="fa-solid fa-trash-can"></i> 코스 비우기</button>
        <a class="itinerary-route-link" target="_blank" rel="noopener" href="https://map.naver.com/p/search/${encodeURIComponent(spots.map(spot => spot.name).join(' → '))}">
            <i class="fa-solid fa-map-location-dot"></i> 네이버 지도에서 코스 열기
        </a>
    `;

    bar.querySelectorAll('[data-itinerary-move]').forEach(button => {
        button.addEventListener('click', () => moveItinerarySpot(button.dataset.itineraryMove, Number(button.dataset.direction)));
    });
    bar.querySelectorAll('[data-itinerary-remove]').forEach(button => {
        button.addEventListener('click', () => {
            toggleItinerarySpot(button.dataset.itineraryRemove);
            renderItineraryBar();
            renderDashboard();
            requestRoadRoute({ fit: true });
        });
    });
    bar.querySelector('#btnClearItineraryInPanel')?.addEventListener('click', () => {
        itinerarySpotIds = [];
        localStorage.setItem('jeju_itinerary_v1', JSON.stringify(itinerarySpotIds));
        renderItineraryBar();
        renderItineraryRoute();
        renderDashboard();
        requestRoadRoute({ fit: true });
    });
}

function haversineDistanceKm(from, to) {
    const earthRadiusKm = 6371;
    const latDelta = (to.lat - from.lat) * Math.PI / 180;
    const lonDelta = (to.lon - from.lon) * Math.PI / 180;
    const lat1 = from.lat * Math.PI / 180;
    const lat2 = to.lat * Math.PI / 180;
    const a = Math.sin(latDelta / 2) ** 2 + Math.sin(lonDelta / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
    return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDuration(minutes) {
    const rounded = Math.max(0, Math.round(minutes));
    if (rounded < 60) return `${rounded}분`;
    const hours = Math.floor(rounded / 60);
    const rest = rounded % 60;
    return rest ? `${hours}시간 ${rest}분` : `${hours}시간`;
}

function calculateItineraryMetrics(spots) {
    let previous = { lat: userCurrentLocation.lat, lon: userCurrentLocation.lon };
    let totalKm = 0;
    let totalMinutes = 0;
    const legs = spots.map((spot, index) => {
        const distanceKm = haversineDistanceKm(previous, spot);
        // 직선거리보다 실제 도로가 긴 점을 반영한 대략적인 제주 렌터카 기준치.
        const minutes = Math.max(5, Math.ceil((distanceKm * 1.35 / 35) * 60));
        totalKm += distanceKm;
        totalMinutes += minutes;
        previous = spot;
        return { index: index + 1, spot, distanceKm, minutes };
    });
    return { totalKm, totalMinutes, legs };
}

function getItineraryRouteKey(spots) {
    const originKey = `${userCurrentLocation.lat.toFixed(5)},${userCurrentLocation.lon.toFixed(5)}`;
    return `${originKey}|${spots.map(spot => spot.id).join(',')}`;
}

function getCurrentItinerarySpots() {
    return itinerarySpotIds
        .map(id => TOURIST_SPOTS.find(spot => spot.id === id))
        .filter(Boolean);
}

async function requestRoadRoute({ fit = false } = {}) {
    const spots = getCurrentItinerarySpots();
    if (spots.length === 0) {
        if (roadRouteAbortController) roadRouteAbortController.abort();
        roadRoute = null;
        roadRouteKey = '';
        roadRouteStatus = 'idle';
        renderItineraryBar();
        renderItineraryRoute();
        return;
    }

    const requestKey = getItineraryRouteKey(spots);
    if (roadRouteStatus === 'loading' && roadRouteKey === requestKey) return;
    if (roadRoute && roadRouteKey === requestKey && roadRouteStatus === 'ready') {
        renderItineraryRoute({ fit });
        return;
    }

    if (roadRouteAbortController) roadRouteAbortController.abort();
    const controller = new AbortController();
    roadRouteAbortController = controller;
    const requestId = ++roadRouteRequestId;
    roadRouteKey = requestKey;
    roadRouteStatus = 'loading';
    roadRoute = null;
    renderItineraryBar();
    renderItineraryRoute({ fit });

    const coordinates = [userCurrentLocation, ...spots]
        .map(point => `${point.lon},${point.lat}`)
        .join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;
    const timeoutId = setTimeout(() => controller.abort(), 9000);

    try {
        const response = await fetch(url, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok || data.code !== 'Ok' || !data.routes?.[0]) throw new Error(data.code || 'road route unavailable');
        if (requestId !== roadRouteRequestId) return;

        const route = data.routes[0];
        const legs = (route.legs || []).map((leg, index) => ({
            index: index + 1,
            spot: spots[index],
            distanceKm: Number(leg.distance || 0) / 1000,
            minutes: Math.max(1, Math.round(Number(leg.duration || 0) / 60))
        }));
        roadRoute = {
            key: requestKey,
            totalKm: Number(route.distance || 0) / 1000,
            totalMinutes: Math.max(1, Math.round(Number(route.duration || 0) / 60)),
            legs,
            geometry: route.geometry?.coordinates || []
        };
        roadRouteStatus = 'ready';
        renderItineraryBar();
        renderItineraryRoute({ fit });
    } catch (error) {
        if (requestId !== roadRouteRequestId || error.name === 'AbortError') return;
        console.warn('도로 경로 API를 사용할 수 없어 대략 거리로 대체합니다:', error.message);
        roadRouteStatus = 'fallback';
        renderItineraryBar();
        renderItineraryRoute({ fit });
    } finally {
        clearTimeout(timeoutId);
    }
}

function renderItineraryRoute({ fit = false } = {}) {
    if (!map) return;
    if (itineraryRouteLayer) {
        map.removeLayer(itineraryRouteLayer);
        itineraryRouteLayer = null;
    }
    const spots = itinerarySpotIds
        .map(id => TOURIST_SPOTS.find(spot => spot.id === id))
        .filter(Boolean);
    if (spots.length === 0) return;

    const routeIsCurrent = roadRoute && roadRouteKey === getItineraryRouteKey(spots) && roadRouteStatus === 'ready';
    const metrics = routeIsCurrent ? roadRoute : calculateItineraryMetrics(spots);
    const waypointPoints = [[userCurrentLocation.lat, userCurrentLocation.lon], ...spots.map(spot => [spot.lat, spot.lon])];
    const roadPoints = routeIsCurrent && roadRoute.geometry.length > 1
        ? roadRoute.geometry.map(([lon, lat]) => [lat, lon])
        : waypointPoints;
    itineraryRouteLayer = L.layerGroup().addTo(map);
    L.polyline(roadPoints, {
        color: '#ea580c',
        weight: 4,
        opacity: 0.85,
        dashArray: '10 8'
    }).addTo(itineraryRouteLayer);

    metrics.legs.forEach(leg => {
        const icon = L.divIcon({
            className: 'itinerary-route-marker-wrap',
            html: `<span class="itinerary-route-marker">${leg.index}</span>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
            popupAnchor: [0, -15]
        });
        const marker = L.marker([leg.spot.lat, leg.spot.lon], { icon, zIndexOffset: 1200 }).addTo(itineraryRouteLayer);
        marker.bindPopup(`
            <div class="popup-card">
                <strong>${leg.index}. ${escapeHtml(leg.spot.name)}</strong>
                <div class="popup-dist"><i class="fa-solid fa-car" style="color:#ea580c;"></i> 이전 지점에서 약 ${leg.distanceKm.toFixed(1)}km · ${formatDuration(leg.minutes)}</div>
            </div>
        `);
    });

    if (fit) {
        map.fitBounds(L.latLngBounds(roadPoints), { padding: [30, 30], maxZoom: 13 });
    }
}

function renderWorkspaceTabs() {
    const tabs = {
        recommendations: document.getElementById('tabRecommendations'),
        saved: document.getElementById('tabSaved'),
        itinerary: document.getElementById('tabItinerary')
    };
    Object.entries(tabs).forEach(([name, button]) => {
        if (!button) return;
        const active = name === activeWorkspaceTab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
}

function setWorkspaceTab(tabName) {
    if (!['recommendations', 'saved', 'itinerary'].includes(tabName)) return;
    activeWorkspaceTab = tabName;
    renderWorkspaceTabs();
    renderDashboard();
    if (tabName === 'itinerary') requestRoadRoute({ fit: true });
}

function updateMapMarkers(spotsWithScores) {
    if (!markersLayer) return;
    markersLayer.clearLayers();

    spotsWithScores.forEach((spot, idx) => {
        const tier = getScoreTier(spot.comfort.total);
        const scoreColor = spot.comfort.total >= 85 ? '#15803d' : (spot.comfort.total >= 75 ? '#16a34a' : (spot.comfort.total >= 60 ? '#d97706' : '#64748b'));
        
        const customIcon = L.divIcon({
            className: `custom-map-marker ${tier}`,
            html: `<span>${spot.comfort.total}</span>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
            popupAnchor: [0, -16]
        });

        const marker = L.marker([spot.lat, spot.lon], { icon: customIcon });
        
        const spotImgUrl = `/api/spot-image?id=${encodeURIComponent(spot.id || '')}&name=${encodeURIComponent(spot.name)}`;
        const imageCredit = SPOT_IMAGE_CREDITS[spot.id];
        const imageCreditHtml = imageCredit
            ? `<a class="popup-image-credit" href="${imageCredit.url}" target="_blank" rel="noopener">사진 출처: ${escapeHtml(imageCredit.label)}</a>`
            : '';
        const naverNaviUrl = getNaverNaviUrl(spot);
        const naverSearchUrl = `https://search.naver.com/search.naver?query=${encodeURIComponent(spot.name + ' 제주')}`;

        const distInfo = (spot.comfort.distanceKm !== undefined)
            ? `<div class="popup-dist"><i class="fa-solid fa-location-arrow" style="color:#2563eb;"></i> 현위치에서 <strong>${spot.comfort.distanceKm} km</strong> (${spot.comfort.distLabel})</div>`
            : '';

        const popupContent = `
            <div class="popup-card">
                <div class="popup-img-wrap">
                    <img src="${spotImgUrl}" alt="${spot.name}" class="popup-img" loading="lazy">
                    ${imageCreditHtml}
                </div>
                <div class="popup-body">
                    <div style="font-size: 11px; color: ${scoreColor}; font-weight: 800;">추천 ${idx + 1}위 · 쾌적도 ${spot.comfort.total}점</div>
                    <strong class="popup-title">${spot.name}</strong>
                    <div class="popup-meta">${spot.region} · ${spot.category} (${spot.type})</div>
                    ${distInfo}
                    <p class="popup-desc">${spot.description}</p>
                    <div class="popup-btn-grid">
                        <a href="${naverNaviUrl}" target="_blank" rel="noopener" class="popup-navi-btn" title="현위치에서 ${spot.name}까지 네이버 지도 실시간 길찾기/내비 열기">
                            <span class="naver-n-badge white">N</span> 네이버 내비 길찾기
                        </a>
                        <a href="${naverSearchUrl}" target="_blank" rel="noopener" class="popup-naver-link" title="네이버 검색 정보">
                            <span class="naver-n-badge">N</span> 상세
                        </a>
                    </div>
                </div>
            </div>
        `;
        
        marker.bindPopup(popupContent, {
            className: 'custom-popup',
            maxWidth: 280,
            minWidth: 240,
            autoPan: true,
            autoPanPaddingTopLeft: L.point(20, 95),
            autoPanPaddingBottomRight: L.point(20, 30)
        });

        marker.on('click', () => {
            if (map) {
                // 장소가 지도 중앙보다 확실하게 아래로 오게 하여 상단 사진과 팝업이 온전히 보이도록 충분한 오프셋(+0.055) 적용
                const targetLat = spot.lat + 0.055;
                map.flyTo([targetLat, spot.lon], Math.max(map.getZoom(), 12), { duration: 0.6 });
            }
            highlightCard(spot.name);
        });

        markersLayer.addLayer(marker);
    });
}

function highlightCard(spotName) {
    const cards = document.querySelectorAll('.spot-card');
    cards.forEach(card => {
        if (card.dataset.spotName === spotName) {
            card.classList.add('active-highlight');
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => card.classList.remove('active-highlight'), 2000);
        }
    });
}

// -----------------------------------------------------------------------------
// 5. 전체 UI 업데이트 및 큐레이션 컨트롤러
// -----------------------------------------------------------------------------
function renderDashboard() {
    // 1) 권역 선택에 따른 실시간 관측소별 날씨 산출
    const regionFilter = document.getElementById('regionFilter').value;
    const REGION_STATION_MAP = {
        '제주시내(북부)': '184',
        '서부(애월/한림)': '185',
        '동부(성산/구좌)': '188',
        '남부(서귀포/중문)': '189'
    };

    let activeWeather = currentWeather;
    let stationName = '';
    if (regionFilter !== 'ALL' && currentWeather && currentWeather.stations && REGION_STATION_MAP[regionFilter]) {
        const stn = currentWeather.stations[REGION_STATION_MAP[regionFilter]];
        if (stn) {
            activeWeather = {
                ...currentWeather,
                ...stn,
                source: `${stn.name} 관측소 ASOS`
            };
            stationName = `[${stn.name}] `;
        }
    }

    const sourceLabel = activeWeather.obsTime ? `${activeWeather.source} (${activeWeather.obsTime})` : activeWeather.source;
    document.getElementById('weatherSource').textContent = stationName + sourceLabel;
    document.getElementById('weatherTemp').textContent = (activeWeather.temp !== undefined ? activeWeather.temp : 24).toFixed(1);
    
    const humEl = document.getElementById('weatherHumidity');
    if (humEl) humEl.textContent = `${(activeWeather.humidity || 70).toFixed(0)} %`;

    const cloudEl = document.getElementById('weatherCloud');
    if (cloudEl) {
        const cVal = activeWeather.cloudTotal !== undefined ? activeWeather.cloudTotal : 3;
        const cStatus = activeWeather.cloudStatus || (cVal >= 9 ? "매우흐림" : (cVal >= 6 ? "흐림" : "맑음"));
        cloudEl.textContent = `${cVal}/10할 (${cStatus})`;
    }

    const weatherPill = document.getElementById('weatherPill');
    weatherPill.textContent = activeWeather.condition || '맑음';
    weatherPill.className = 'weather-pill';

    // 날씨 상태에 맞춘 애니메이션 GIF 연동 (animation/ 디렉터리)
    const animImg = document.getElementById('weatherAnimGif');
    if (animImg) {
        const cond = activeWeather.condition || '';
        const rain = activeWeather.rain || 0;
        const cloud = activeWeather.cloudTotal !== undefined ? activeWeather.cloudTotal : 0;

        let targetGif = "animation/sunny.gif";
        let targetAlt = "맑음 애니메이션";

        if (cond === "비/호우" || cond.includes("비") || rain > 0) {
            targetGif = "animation/rainny.gif";
            targetAlt = "비 애니메이션";
        } else if (cond === "매우흐림" || cond === "흐림" || cloud >= 6 || cond.includes("흐림")) {
            targetGif = "animation/clouds.gif";
            targetAlt = "구름/흐림 애니메이션";
        } else {
            targetGif = "animation/sunny.gif";
            targetAlt = "맑음 애니메이션";
        }

        if (!animImg.src.endsWith(targetGif)) {
            animImg.src = targetGif;
        }
        animImg.alt = targetAlt;
        animImg.title = `${cond} (${targetAlt})`;
    }

    const weatherImpact = document.getElementById('weatherImpact');
    if (["비/호우", "대설/결빙"].includes(activeWeather.condition)) {
        weatherPill.classList.add('rain');
        weatherImpact.textContent = '실내 명소 적극 추천';
    } else if (activeWeather.condition === "강풍/태풍") {
        weatherPill.classList.add('wind');
        weatherImpact.textContent = '해안가/산간 주의';
    } else if (["흐림", "매우흐림"].includes(activeWeather.condition)) {
        weatherImpact.textContent = '야외/실내 활동 원활';
    } else {
        weatherImpact.textContent = '야외 활동 최적화';
    }

    // 2) 권역별 교통 및 혼잡도 데이터 처리
    const congestion = getRealtimeCongestion();
    const regionGrid = document.getElementById('regionStatusGrid');
    if (regionGrid) {
        regionGrid.innerHTML = '';
        Object.keys(currentTraffic.roads).forEach(reg => {
            const road = currentTraffic.roads[reg];
            const cong = congestion[reg] || { level: '보통', wait_time: '-' };

            const card = document.createElement('div');
            card.className = 'region-chip-card';
            card.style.cursor = 'pointer';
            card.title = `${reg} 날씨 및 추천 관광지 필터링 (클릭)`;
            
            let trafficBadgeColor = road.status === '원활' ? 'green' : (road.status === '서행' ? 'yellow' : 'red');
            let congBadgeColor = cong.level === '여유' ? 'green' : (cong.level === '보통' ? 'yellow' : 'red');

            card.innerHTML = `
                <div class="region-name">${reg} <i class="fa-solid fa-arrow-pointer" style="font-size:10px;color:#94a3b8;"></i></div>
                <div class="region-road">${road.road} (${road.speed}km/h)</div>
                <div class="region-badges">
                    <span class="status-badge ${trafficBadgeColor}">교통 ${road.status}</span>
                    <span class="status-badge ${congBadgeColor}">혼잡 ${cong.level}</span>
                </div>
            `;

            // 클릭 시 해당 권역으로 즉시 필터링 및 날씨 갱신
            card.addEventListener('click', () => {
                const regSelect = document.getElementById('regionFilter');
                if (regSelect) {
                    // select 옵션 값은 대문자 'ALL' (소문자 'all'을 넣으면 선택이 해제되어 빈 목록이 됨)
                    regSelect.value = (regSelect.value === reg) ? 'ALL' : reg;
                    renderDashboard();
                }
            });

            regionGrid.appendChild(card);
        });
    }

    // 3) 사용자 입력 및 프로필 선호도 수집
    const userAge = parseInt(document.getElementById('userAge')?.value || '20', 10);
    const userGender = document.querySelector('input[name="userGender"]:checked')?.value || 'W';
    
    // 테마 체크박스 선택값
    const selectedThemes = Array.from(document.querySelectorAll('#themeFilterContainer input[type="checkbox"]:checked'))
        .map(cb => cb.value);

    const userCompanion = currentUser?.companion || '';
    const preferredThemes = (currentUser && Array.isArray(currentUser.themes) && currentUser.themes.length > 0)
        ? currentUser.themes
        : selectedThemes;

    // 필터 드롭다운 값 (regionFilter는 상단에서 선언됨)
    const typeFilter = document.getElementById('typeFilter')?.value || 'ALL';
    const sortFilter = document.getElementById('sortFilter')?.value || 'score';
    const searchQuery = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();

    // 4) 관광지 쾌적도 연산 (선호 테마 +15점, 동반자 +5점, 현위치 거리별 +10~0점 가산)
    let evaluatedSpots = TOURIST_SPOTS.map(spot => {
        const comfort = calculateComfort(
            spot,
            activeWeather,
            currentTraffic,
            congestion,
            userAge,
            userGender,
            preferredThemes,
            userCompanion,
            userCurrentLocation
        );
        return { ...spot, comfort };
    });

    if (activeWorkspaceTab === 'saved') {
        evaluatedSpots = evaluatedSpots.filter(spot => {
            const preference = getSpotPreference(spot.id);
            return preference.favorite || preference.visited;
        });
    }
    if (activeWorkspaceTab === 'itinerary') {
        evaluatedSpots = evaluatedSpots.filter(spot => itinerarySpotIds.includes(spot.id));
    }

    // 테마 필터 (선택된 테마가 없으면 전체 표시, 있으면 해당 카테고리만 포함)
    if (selectedThemes.length > 0) {
        evaluatedSpots = evaluatedSpots.filter(spot => selectedThemes.includes(spot.category));
    }

    // 권역 필터 (드롭다운 값이 비어 있거나 전체('ALL')면 필터링하지 않음)
    if (regionFilter && regionFilter !== 'ALL') {
        evaluatedSpots = evaluatedSpots.filter(spot => spot.region === regionFilter);
    }

    // 실내/야외 타입 필터
    if (typeFilter !== 'ALL') {
        evaluatedSpots = evaluatedSpots.filter(spot => spot.type === typeFilter);
    }

    // 검색어 필터
    if (searchQuery) {
        evaluatedSpots = evaluatedSpots.filter(spot => 
            spot.name.toLowerCase().includes(searchQuery) ||
            spot.region.toLowerCase().includes(searchQuery) ||
            spot.description.toLowerCase().includes(searchQuery) ||
            spot.category.toLowerCase().includes(searchQuery)
        );
    }

    // 정렬
    if (sortFilter === 'score') {
        evaluatedSpots.sort((a, b) => b.comfort.total - a.comfort.total);
    } else if (sortFilter === 'distance') {
        evaluatedSpots.sort((a, b) => (a.comfort.distanceKm || 0) - (b.comfort.distanceKm || 0));
    } else if (sortFilter === 'name') {
        evaluatedSpots.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    }

    // 5) 결과 렌더링
    document.getElementById('spotsCount').textContent = evaluatedSpots.length;
    const companionLabel = userCompanion ? ` · 동반: ${userCompanion}` : '';
    document.getElementById('recHeadline').textContent = `${userAge}대 ${userGender === 'W' ? '여성' : '남성'} 맞춤 큐레이션${companionLabel}`;

    const spotsContainer = document.getElementById('spotsContainer');
    spotsContainer.innerHTML = '';

    if (evaluatedSpots.length === 0) {
        spotsContainer.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; background: white; border-radius: 10px; border: 1px solid #e2e8f0; color: #64748b;">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 28px; color: #f59e0b; margin-bottom: 8px;"></i>
                <p>선택하신 조건(테마, 권역, 실내외 등)에 일치하는 관광지가 없습니다.</p>
                <small>필터 조건을 변경하거나 검색어를 초기화해 보세요.</small>
            </div>
        `;
    } else {
        evaluatedSpots.forEach((spot, index) => {
            const card = document.createElement('div');
            const tier = getScoreTier(spot.comfort.total);
            card.className = `spot-card ${tier}`;
            card.dataset.spotName = spot.name;

            const typeClass = spot.type === '실내' ? 'indoor' : (spot.type === '야외' ? 'outdoor' : 'mixed');
            const targetAges = spot.target_age.map(a => `${a}대`).join(', ');

            const themeMatchBadge = spot.comfort.themeBonus > 0
                ? `<span class="spot-theme-match"><i class="fa-solid fa-heart"></i> 선호 테마 +15</span>`
                : '';

            const distBadge = (spot.comfort.distanceKm !== undefined)
                ? `<span class="spot-distance-badge ${spot.comfort.distanceKm <= 5 ? 'close' : ''}" title="${spot.comfort.distLabel}"><i class="fa-solid fa-location-arrow"></i> ${spot.comfort.distanceKm}km</span>`
                : '';

            const naverNaviUrl = getNaverNaviUrl(spot);
            const naverSearchUrl = `https://search.naver.com/search.naver?query=${encodeURIComponent(spot.name + ' 제주')}`;
            const preference = getSpotPreference(spot.id);
            const isInItinerary = itinerarySpotIds.includes(spot.id);
            const openHours = spot.openHours || '운영시간은 방문 전 확인';
            const closedDays = spot.closedDays || '휴무 정보는 방문 전 확인';
            const officialLink = spot.officialUrl
                ? `<a href="${spot.officialUrl}" target="_blank" rel="noopener" class="spot-info-link" onclick="event.stopPropagation();">공식 안내</a>`
                : '';

            card.innerHTML = `
                <div class="spot-card-top">
                    <div class="spot-title-area">
                        <div class="spot-title-row">
                            <span class="spot-name">#${index + 1} ${spot.name}</span>
                            <span class="spot-category">${spot.category}</span>
                            ${distBadge}
                            ${themeMatchBadge}
                            <span class="spot-type-tag ${typeClass}">${spot.type}</span>
                        </div>
                        <div class="spot-region">
                            <i class="fa-solid fa-location-dot"></i> ${spot.region}
                        </div>
                    </div>
                    <div class="spot-score-box ${tier}">
                        <span class="score-number">${spot.comfort.total}</span>
                        <span class="score-unit">점</span>
                    </div>
                </div>
                <p class="spot-desc">${spot.description}</p>
                <div class="spot-hours">
                    <span><i class="fa-regular fa-clock"></i> ${openHours}</span>
                    <span><i class="fa-regular fa-calendar-xmark"></i> ${closedDays}</span>
                    ${officialLink}
                </div>
                <div class="spot-breakdown-bar">
                    <div class="breakdown-item">
                        <span>날씨적합</span> <b>${spot.comfort.wScore}점</b>
                    </div>
                    <div class="breakdown-item">
                        <span>쾌적혼잡</span> <b>${spot.comfort.cScore}점</b>
                    </div>
                    <div class="breakdown-item">
                        <span>거리점수</span> <b style="color: ${spot.comfort.distScore >= 7 ? '#16a34a' : '#2563eb'};">+${spot.comfort.distScore}점 (${spot.comfort.distanceKm}km)</b>
                    </div>
                    <div class="breakdown-item">
                        <span class="target-badge" style="color: ${spot.comfort.matchScore > 10 ? '#ea580c' : '#475569'}; font-weight: 700;">
                            취향/거리: +${spot.comfort.matchScore}점
                        </span>
                    </div>
                </div>
                <div class="spot-action-row">
                    <a href="${naverNaviUrl}" target="_blank" rel="noopener" class="btn-naver-navi" title="현위치에서 ${spot.name}까지 네이버 지도 실시간 길찾기/내비 열기" onclick="event.stopPropagation();">
                        <span class="naver-n-badge white">N</span>
                        <span>네이버 지도 내비 길찾기</span>
                    </a>
                    <a href="${naverSearchUrl}" target="_blank" rel="noopener" class="btn-naver-search" title="네이버에서 상세 검색" onclick="event.stopPropagation();">
                        <span class="naver-n-badge">N</span>
                        <span>상세정보</span>
                    </a>
                    <button type="button" class="spot-save-btn ${preference.favorite ? 'active' : ''}" data-spot-action="favorite" title="즐겨찾기">
                        <i class="fa-${preference.favorite ? 'solid' : 'regular'} fa-heart"></i> ${preference.favorite ? '저장됨' : '즐겨찾기'}
                    </button>
                    <button type="button" class="spot-save-btn ${isInItinerary ? 'active' : ''}" data-spot-action="itinerary" title="여행 코스에 추가">
                        <i class="fa-solid fa-route"></i> ${isInItinerary ? '코스에 담김' : '코스'}
                    </button>
                    <button type="button" class="spot-save-btn ${preference.visited ? 'active visited' : ''}" data-spot-action="visited" title="방문 기록">
                        <i class="fa-solid fa-check"></i> ${preference.visited ? '방문함' : '방문 기록'}
                    </button>
                </div>
            `;

            // 클릭 시 지도를 장소보다 북쪽으로 넉넉히 이동시켜 팝업과 대표 사진이 상단 잘림 없이 시원하게 표시되도록 설정
            card.addEventListener('click', () => {
                if (map) {
                    const targetLat = spot.lat + 0.055; // 장소가 중앙보다 확실하게 밑으로 위치
                    map.flyTo([targetLat, spot.lon], 12, { duration: 0.7 });
                    setTimeout(() => {
                        markersLayer.eachLayer(marker => {
                            const pos = marker.getLatLng();
                            if (Math.abs(pos.lat - spot.lat) < 0.001 && Math.abs(pos.lng - spot.lon) < 0.001) {
                                marker.openPopup();
                            }
                        });
                    }, 350);
                }
            });

            card.querySelectorAll('[data-spot-action]').forEach(button => {
                button.addEventListener('click', (event) => {
                    event.stopPropagation();
                    const action = button.dataset.spotAction;
                    if (action === 'favorite' || action === 'visited') updateSpotPreference(spot.id, action);
                    if (action === 'itinerary') toggleItinerarySpot(spot.id);
                    renderItineraryBar();
                    renderDashboard();
                    if (action === 'itinerary') requestRoadRoute({ fit: true });
                });
            });

            spotsContainer.appendChild(card);
        });
    }

    // 지도 마커 동기화
    updateMapMarkers(evaluatedSpots);
    renderWorkspaceTabs();
    renderItineraryRoute();
    renderItineraryBar();
}

// -----------------------------------------------------------------------------
// 6. 이벤트 리스너 및 초기화
// -----------------------------------------------------------------------------
async function updateRealtimeData() {
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

    document.getElementById('lastUpdated').textContent = `기상청 실시간 연동 (${timeStr})`;
    currentWeather = await fetchRealtimeWeather();
    renderDashboard();
}

function saveSidebarPreferencesToCurrentUser() {
    const age = parseInt(document.getElementById('userAge')?.value, 10) || 20;
    const gender = document.querySelector('input[name="userGender"]:checked')?.value || 'W';
    const themes = Array.from(document.querySelectorAll('#themeFilterContainer input[type="checkbox"]:checked')).map(cb => cb.value);

    if (currentUser) {
        currentUser.age = age;
        currentUser.gender = gender;
        currentUser.themes = themes;
        localStorage.setItem('jeju_user', JSON.stringify(currentUser));
        updateAuthUI();

        // 비-게스트 정식 회원은 백그라운드에서 서버 동기화
        if (!currentUser.isGuest && currentUser.role !== 'guest') {
            fetch('/api/auth/profile', {
                method: 'POST',
                headers: authHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    id: currentUser.id,
                    email: currentUser.email,
                    username: currentUser.username,
                    name: currentUser.name,
                    age,
                    gender,
                    companion: currentUser.companion || '혼자',
                    themes
                })
            }).catch(e => console.warn('Sidebar profile background sync error:', e));
        }
    }
}

function setupEventListeners() {
    loadItinerary();
    document.getElementById('btnSavedSpots')?.addEventListener('click', () => setWorkspaceTab('saved'));
    document.getElementById('btnClearItinerary')?.addEventListener('click', () => setWorkspaceTab('itinerary'));
    document.getElementById('tabRecommendations')?.addEventListener('click', () => setWorkspaceTab('recommendations'));
    document.getElementById('tabSaved')?.addEventListener('click', () => setWorkspaceTab('saved'));
    document.getElementById('tabItinerary')?.addEventListener('click', () => setWorkspaceTab('itinerary'));
    renderWorkspaceTabs();

    // 여행자 프로필 변경 즉시 영구 저장 및 큐레이션 실시간 반영
    document.getElementById('userAge').addEventListener('change', () => {
        saveSidebarPreferencesToCurrentUser();
        renderDashboard();
    });
    document.querySelectorAll('input[name="userGender"]').forEach(radio => {
        radio.addEventListener('change', () => {
            saveSidebarPreferencesToCurrentUser();
            renderDashboard();
        });
    });

    // 테마 체크박스 클릭 토글 즉시 영구 저장
    document.querySelectorAll('#themeFilterContainer .checkbox-chip').forEach(chip => {
        const checkbox = chip.querySelector('input[type="checkbox"]');
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                chip.classList.add('selected');
            } else {
                chip.classList.remove('selected');
            }
            saveSidebarPreferencesToCurrentUser();
            renderDashboard();
        });
    });

    // 필터 및 검색 (검색어 입력 시 120ms 디바운스로 반응성 최적화)
    let searchDebounceTimer = null;
    document.getElementById('searchInput')?.addEventListener('input', () => {
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            renderDashboard();
        }, 120);
    });

    const regionCenterMap = {
        '제주시내(북부)': [33.5066, 126.5282],
        '서부(애월/한림)': [33.4150, 126.3108],
        '동부(성산/구좌)': [33.4584, 126.8990],
        '남부(서귀포/중문)': [33.2541, 126.5000],
        '산간/중산간': [33.3617, 126.5292]
    };

    document.getElementById('regionFilter')?.addEventListener('change', (e) => {
        renderDashboard();
        const selectedReg = e.target.value;
        if (map && regionCenterMap[selectedReg]) {
            const [lat, lon] = regionCenterMap[selectedReg];
            map.flyTo([lat, lon], 11, { duration: 0.8 });
        }
    });

    document.getElementById('typeFilter')?.addEventListener('change', renderDashboard);
    document.getElementById('sortFilter')?.addEventListener('change', renderDashboard);

    // 현위치 GPS 탐색 및 지도 내 위치 이동
    document.getElementById('btnGetMyLoc')?.addEventListener('click', requestCurrentLocation);
    document.getElementById('btnRecenterLoc')?.addEventListener('click', () => {
        if (map && userCurrentLocation) {
            map.flyTo([userCurrentLocation.lat, userCurrentLocation.lon], 12, { duration: 1 });
            if (userLocationMarker) userLocationMarker.openPopup();
        }
    });

    // 새로고침 버튼
    document.getElementById('btnRefresh')?.addEventListener('click', () => {
        updateRealtimeData();
    });

    // 모바일 사이드바 조건 설정 토글 버튼
    const btnMobileSidebarToggle = document.getElementById('btnMobileSidebarToggle');
    const mobileSidebarBackdrop = document.getElementById('mobileSidebarBackdrop');
    const setMobileMenuOpen = (open) => {
        const shouldOpen = Boolean(open && window.matchMedia('(max-width: 768px)').matches);
        document.body.classList.toggle('mobile-menu-open', shouldOpen);
        btnMobileSidebarToggle?.setAttribute('aria-expanded', String(shouldOpen));
        btnMobileSidebarToggle?.setAttribute('aria-label', shouldOpen ? '메뉴 닫기' : '메뉴 열기');
        if (shouldOpen) mobileSidebarBackdrop?.focus({ preventScroll: true });
    };

    btnMobileSidebarToggle?.addEventListener('click', () => {
        setMobileMenuOpen(!document.body.classList.contains('mobile-menu-open'));
    });
    mobileSidebarBackdrop?.addEventListener('click', () => setMobileMenuOpen(false));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && document.body.classList.contains('mobile-menu-open')) {
            setMobileMenuOpen(false);
            btnMobileSidebarToggle?.focus();
        }
    });
    window.matchMedia('(min-width: 769px)').addEventListener('change', (event) => {
        if (event.matches) setMobileMenuOpen(false);
    });
}

// -----------------------------------------------------------------------------
// 7. Gemini AI 챗봇 클라이언트 모듈
// -----------------------------------------------------------------------------
let chatHistory = [];
let geminiApiKey = localStorage.getItem('gemini_api_key') || '';

/**
 * 채팅/마크다운 HTML 정화기: 허용된 태그와 안전한 링크만 남기고 스크립트·이벤트 속성을 제거합니다.
 */
const CHAT_ALLOWED_TAGS = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'CODE', 'PRE', 'BLOCKQUOTE', 'HR', 'A']);
const CHAT_DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'LINK', 'META', 'BASE', 'IMG', 'VIDEO', 'AUDIO', 'SOURCE', 'CANVAS', 'TEMPLATE', 'NOSCRIPT']);

function sanitizeChatHtml(html) {
    const template = document.createElement('template');
    template.innerHTML = String(html || '');

    const walk = (parent) => {
        Array.from(parent.children).forEach(el => {
            const tag = el.tagName.toUpperCase();
            if (CHAT_DROP_TAGS.has(tag)) {
                el.remove();
                return;
            }
            if (!CHAT_ALLOWED_TAGS.has(tag)) {
                walk(el);
                const frag = document.createDocumentFragment();
                while (el.firstChild) frag.appendChild(el.firstChild);
                el.replaceWith(frag);
                return;
            }

            // 허용된 태그에서도 모든 속성은 제거하고, 링크의 안전한 href만 다시 부여
            const rawHref = tag === 'A' ? (el.getAttribute('href') || '').trim() : '';
            Array.from(el.attributes).forEach(attr => el.removeAttribute(attr));
            if (tag === 'A' && /^(https?:\/\/|mailto:)/i.test(rawHref)) {
                el.setAttribute('href', rawHref);
                el.setAttribute('target', '_blank');
                el.setAttribute('rel', 'noopener noreferrer nofollow');
            }
            walk(el);
        });
    };

    walk(template.content);
    return template.innerHTML;
}

/**
 * 챗봇 마크다운 텍스트 파서 (marked.js 라이브러리 및 정밀 정규식 엔진 지원)
 */
function formatChatMarkdown(text) {
    if (!text) return '';

    // 1) marked.js 라이브러리가 로드되어 있으면 사용 (출력은 반드시 sanitizeChatHtml 통과)
    if (typeof marked !== 'undefined') {
        try {
            if (typeof marked.parse === 'function') {
                return sanitizeChatHtml(marked.parse(String(text), { breaks: true, gfm: true }));
            }
            if (typeof marked === 'function') {
                return sanitizeChatHtml(marked(text));
            }
        } catch (e) {
            console.warn('marked.parse error:', e);
        }
    }

    // 2) 고성능 자체 내장 마크다운 파서 Fallback (원문 HTML은 먼저 전부 이스케이프)
    let html = escapeHtml(String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n'));

    // 코드 블록 (```...```) - 위에서 이미 이스케이프됨
    html = html.replace(/```([\s\S]*?)```/g, (match, code) => `<pre><code>${code}</code></pre>`);

    // 인라인 코드 (`...`)
    html = html.replace(/`([^`\n]+)`/g, (match, code) => `<code>${code}</code>`);

    // 제목 (#, ##, ###)
    html = html.replace(/^###[ \t]+(.*)$/gm, '<h4>$1</h4>');
    html = html.replace(/^##[ \t]+(.*)$/gm, '<h3>$1</h3>');
    html = html.replace(/^#[ \t]+(.*)$/gm, '<h2>$1</h2>');

    // 볼드 및 이탤릭 (***, **, *, __, _)
    html = html.replace(/\*\*\*([\s\S]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/__([\s\S]+?)__/g, '<strong>$1</strong>');
    html = html.replace(/\*([^\*\n]+?)\*/g, '<em>$1</em>');
    html = html.replace(/_([^_\n]+?)_/g, '<em>$1</em>');

    // 구분선 (--- 또는 ***)
    html = html.replace(/^[-*_]{3,}[ \t]*$/gm, '<hr>');

    // 인용구 (> ...)
    html = html.replace(/^>[ \t]*(.*)$/gm, '<blockquote>$1</blockquote>');

    // 링크 ([text](url))
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    // 리스트 및 문단 처리
    const lines = html.split('\n');
    let inUl = false;
    let inOl = false;
    let result = '';

    lines.forEach(line => {
        const trimmed = line.trim();
        if (/^[•\-\*]\s+(.*)/.test(trimmed)) {
            if (inOl) { result += '</ol>'; inOl = false; }
            if (!inUl) { result += '<ul>'; inUl = true; }
            result += '<li>' + trimmed.replace(/^[•\-\*]\s+/, '') + '</li>';
        } else if (/^\d+\.\s+(.*)/.test(trimmed)) {
            if (inUl) { result += '</ul>'; inUl = false; }
            if (!inOl) { result += '<ol>'; inOl = true; }
            result += '<li>' + trimmed.replace(/^\d+\.\s+/, '') + '</li>';
        } else {
            if (inUl) { result += '</ul>'; inUl = false; }
            if (inOl) { result += '</ol>'; inOl = false; }
            if (trimmed.length > 0) {
                if (/^<h[1-6]|<blockquote|<pre|<hr|<ul|<ol|<li/.test(trimmed)) {
                    result += trimmed;
                } else {
                    result += '<p>' + trimmed + '</p>';
                }
            }
        }
    });

    if (inUl) result += '</ul>';
    if (inOl) result += '</ol>';

    return sanitizeChatHtml(result || `<p>${html}</p>`);
}

function appendChatMessage(role, content, notice = null) {
    const container = document.getElementById('chatMessages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-msg ${role}`;

    const formattedContent = role === 'bot'
        ? formatChatMarkdown(content)
        : `<p>${escapeHtml(content).replace(/\n/g, '<br>')}</p>`;
    const botIcon = isDocentMode ? '🏛️' : '🍊';
    const avatar = role === 'bot' ? `<div class="msg-avatar">${botIcon}</div>` : '';

    let noticeHtml = '';
    if (notice) {
        noticeHtml = `<div style="margin-top: 8px; font-size: 11px; color: #ea580c; background: #fff7ed; padding: 4px 8px; border-radius: 6px; border: 1px dashed #fed7aa;"><i class="fa-solid fa-circle-info"></i> ${escapeHtml(notice)}</div>`;
    }

    msgDiv.innerHTML = `
        ${avatar}
        <div class="msg-content">
            ${formattedContent}
            ${noticeHtml}
        </div>
    `;

    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

let isDocentMode = localStorage.getItem('gyul_docent_mode') === 'true';

function updateDocentModeUI() {
    const toggleEl = document.getElementById('toggleDocentMode');
    const headerBtn = document.getElementById('btnHeaderDocentToggle');
    const avatarIcon = document.getElementById('chatAvatarIcon');
    const botName = document.getElementById('chatBotName');
    const statusText = document.getElementById('chatStatusText');
    const chatInput = document.getElementById('chatInput');
    const quickChips = document.getElementById('chatQuickChips');
    const fabIcon = document.getElementById('chatFabIcon');
    const fabLabel = document.getElementById('chatFabLabel');
    const msgContainer = document.getElementById('chatMessages');

    if (isDocentMode) {
        document.body.classList.add('docent-mode');
        if (toggleEl) toggleEl.checked = true;
        if (headerBtn) headerBtn.classList.add('active');
        if (avatarIcon) avatarIcon.textContent = '🏛️';
        if (fabIcon) fabIcon.textContent = '🏛️';
        if (fabLabel) fabLabel.textContent = 'AI관광해설자';
        if (botName) botName.textContent = 'AI관광해설자';
        if (statusText) statusText.innerHTML = '<span class="chat-status-dot" style="background:#f59e0b;"></span>문화관광해설 가동 중';
        if (chatInput) chatInput.placeholder = '제주 유적지, 역사, 지질, 설화에 대해 물어보세요...';

        if (msgContainer && chatHistory.length === 0) {
            msgContainer.innerHTML = `
                <div class="chat-msg bot">
                    <div class="msg-avatar">🏛️</div>
                    <div class="msg-content">
                        <p>혼저옵서예! 제주의 역사와 설화를 들려드릴 전문 <strong>AI관광해설자</strong>입니다. 🏛️</p>
                        <p>제주의 유네스코 세계자연유산, 탐라국 전설, 숨겨진 문화유적에 대해 무엇이든 물어보세요!</p>
                    </div>
                </div>
            `;
        }

        if (quickChips) {
            quickChips.innerHTML = `
                <button class="chip-btn" data-prompt="성산일출봉의 지질학적 탄생 비화와 역사적 유래를 해설해줘!">🏛️ 성산일출봉 비화</button>
                <button class="chip-btn" data-prompt="만장굴 용암동굴과 세계 최대 용암석주의 신비를 해설해줘!">📜 만장굴의 신비</button>
                <button class="chip-btn" data-prompt="설문대할망과 한라산, 360개 오름 창조 설화 들려줘!">🗿 설문대할망 설화</button>
                <button class="chip-btn" data-prompt="유네스코 인류무형문화유산 제주 해녀 문화와 숨비소리 이야기 들려줘!">🌊 유네스코 해녀문화</button>
            `;
            attachQuickChipEvents();
        }
    } else {
        document.body.classList.remove('docent-mode');
        if (toggleEl) toggleEl.checked = false;
        if (headerBtn) headerBtn.classList.remove('active');
        if (avatarIcon) avatarIcon.textContent = '🍊';
        if (fabIcon) fabIcon.textContent = '🍊';
        if (fabLabel) fabLabel.textContent = 'AI 여행 가이드';
        if (botName) botName.textContent = '귤이';
        if (statusText) statusText.innerHTML = '<span class="chat-status-dot"></span>실시간 여행 비서';
        if (chatInput) chatInput.placeholder = '제주 여행에 대해 무엇이든 물어보세요...';

        if (msgContainer && chatHistory.length === 0) {
            msgContainer.innerHTML = `
                <div class="chat-msg bot">
                    <div class="msg-avatar">🍊</div>
                    <div class="msg-content">
                        <p>혼저옵서예! 제주 실시간 스마트 여행 가이드 <strong>귤이</strong>입니다. 🍊</p>
                        <p>현재 제주 날씨와 고객님의 연령/취향에 맞추어 여행 코스, 맛집, 숨은 명소를 안내해 드릴게요! 무엇이 궁금하신가요?</p>
                    </div>
                </div>
            `;
        }

        if (quickChips) {
            quickChips.innerHTML = `
                <button class="chip-btn" data-prompt="오늘 실시간 날씨에 딱 맞는 반일 여행 코스 추천해줘!">⛅ 오늘 날씨 코스</button>
                <button class="chip-btn" data-prompt="현지인들이 즐겨 찾는 숨은 찐맛집 추천해줘!">🍜 현지인 맛집</button>
                <button class="chip-btn" data-prompt="사진 찍기 좋은 감성 포토스팟 코스 알려줘!">📸 감성 포토존</button>
                <button class="chip-btn" data-prompt="애월/한림 쪽 드라이브 코스와 카페 추천해줘!">🚗 서부 드라이브</button>
            `;
            attachQuickChipEvents();
        }
    }
}

function setDocentMode(enabled) {
    isDocentMode = !!enabled;
    localStorage.setItem('gyul_docent_mode', isDocentMode ? 'true' : 'false');
    updateDocentModeUI();

    const botMsg = isDocentMode
        ? `🏛️ **[AI관광해설자 모드가 켜졌습니다]**\n\n반갑습니다! 제주의 살아 숨 쉬는 역사와 지질, 옛 설화를 들려드릴 전문 **AI관광해설자**입니다.\n궁금하신 유적지나 명소의 숨은 역사 이야기를 물어보세요!`
        : `🍊 **[일반 여행 큐레이터 모드로 전환되었습니다]**\n\n현재 실시간 날씨와 취향에 딱 맞춘 여행 코스와 맛집을 안내해 드릴게요!`;
    appendChatMessage('bot', botMsg);
}

function attachQuickChipEvents() {
    document.querySelectorAll('.chat-quick-chips .chip-btn').forEach(btn => {
        btn.onclick = () => {
            if (isUserGuestOrNotLoggedIn()) {
                showGuestRestrictedModal();
                return;
            }
            const prompt = btn.dataset.prompt;
            if (prompt) {
                sendChatMessage(prompt);
            }
        };
    });
}

async function sendChatMessage(messageText) {
    const text = messageText.trim();
    if (!text) return;

    // 1) 사용자 메시지 UI 출력
    appendChatMessage('user', text);
    chatHistory.push({ role: 'user', content: text });

    // 2) 타이핑 인디케이터 표시
    const typingIndicator = document.getElementById('chatTyping');
    typingIndicator.classList.remove('hidden');
    const container = document.getElementById('chatMessages');
    container.scrollTop = container.scrollHeight;

    // 3) 현재 실시간 맥락(기상, 사용자 프로필, 큐레이션 순위, 해설사 모드) 추출
    const userAge = parseInt(document.getElementById('userAge').value, 10);
    const userGender = document.querySelector('input[name="userGender"]:checked').value;
    const selectedThemes = Array.from(document.querySelectorAll('#themeFilterContainer input[type="checkbox"]:checked')).map(cb => cb.value);
    const topSpots = Array.from(document.querySelectorAll('.spot-card .spot-name')).slice(0, 5).map(el => el.textContent.trim());

    const context = {
        weather: currentWeather,
        profile: {
            age: `${userAge}대`,
            gender: userGender,
            themes: selectedThemes
        },
        topSpots,
        mode: isDocentMode ? 'docent' : 'curator'
    };

    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: authHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
                message: text,
                history: chatHistory,
                context,
                apiKey: geminiApiKey
            })
        });

        if (res.status === 401) {
            typingIndicator.classList.add('hidden');
            handleExpiredSession();
            return;
        }

        const data = await res.json();
        typingIndicator.classList.add('hidden');

        if (data.success && data.reply) {
            appendChatMessage('bot', data.reply, data.notice);
            chatHistory.push({ role: 'assistant', content: data.reply });
        } else {
            appendChatMessage('bot', data.error || '죄송해요, 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
        }
    } catch (err) {
        typingIndicator.classList.add('hidden');
        appendChatMessage('bot', '네트워크 연결 상태를 확인해 주세요. 잠시 후 다시 시도해 주세요.');
    }
}

function isUserGuestOrNotLoggedIn() {
    return !currentUser || currentUser.isGuest || currentUser.role === 'guest';
}

function showGuestRestrictedModal() {
    const modal = document.getElementById('guestRestrictionModal');
    if (modal) {
        modal.classList.remove('hidden');
    } else {
        if (confirm("🍊 '귤이' AI 맞춤 큐레이터는 회원 전용 기능입니다!\n\n10초 무료 회원가입/로그인 후 귤이와 대화해보시겠습니까?")) {
            openAuthModal('login');
        }
    }
}

function closeGuestRestrictedModal() {
    const modal = document.getElementById('guestRestrictionModal');
    if (modal) modal.classList.add('hidden');
}

function setupChatbot() {
    const chatFabBtn = document.getElementById('chatFabBtn');
    const chatWindow = document.getElementById('chatWindow');
    const btnCloseChat = document.getElementById('btnCloseChat');
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');

    // 해설사 모드 토글 스위치 및 상단 버튼 이벤트
    const toggleDocentSwitch = document.getElementById('toggleDocentMode');
    if (toggleDocentSwitch) {
        toggleDocentSwitch.addEventListener('change', (e) => {
            setDocentMode(e.target.checked);
        });
    }

    const btnHeaderDocent = document.getElementById('btnHeaderDocentToggle');
    if (btnHeaderDocent) {
        btnHeaderDocent.addEventListener('click', () => {
            setDocentMode(!isDocentMode);
        });
    }

    updateDocentModeUI();

    // 챗봇 창 열기/닫기 토글 (게스트 제한 적용)
    chatFabBtn.addEventListener('click', () => {
        if (isUserGuestOrNotLoggedIn()) {
            showGuestRestrictedModal();
            return;
        }
        chatWindow.classList.toggle('hidden');
        if (!chatWindow.classList.contains('hidden')) {
            chatInput.focus();
        }
    });

    btnCloseChat.addEventListener('click', () => {
        chatWindow.classList.add('hidden');
    });

    // 퀵 프롬프트 칩 이벤트 바인딩
    attachQuickChipEvents();

    // 채팅 폼 전송 (게스트 제한 적용)
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (isUserGuestOrNotLoggedIn()) {
            showGuestRestrictedModal();
            return;
        }
        const text = chatInput.value;
        if (text.trim()) {
            chatInput.value = '';
            sendChatMessage(text);
        }
    });
}

// -----------------------------------------------------------------------------
// 8. 사용자 인증(Google 간편가입/로그인) 및 관리자 통계 모듈
// -----------------------------------------------------------------------------
function authHeaders(extra = {}) {
    const token = localStorage.getItem('jeju_token') || '';
    return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

function setAuthSession(data) {
    if (!data || !data.user) return;
    currentUser = data.user;
    localStorage.setItem('jeju_user', JSON.stringify(currentUser));
    if (data.token) localStorage.setItem('jeju_token', data.token);
}

function clearAuthSession() {
    currentUser = null;
    localStorage.removeItem('jeju_user');
    localStorage.removeItem('jeju_token');
}

function handleExpiredSession() {
    clearAuthSession();
    updateAuthUI();
    const chatWindow = document.getElementById('chatWindow');
    if (chatWindow) chatWindow.classList.add('hidden');
    alert('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
    openAuthModal('login');
}

let currentUser = (() => {
    const parsed = safeParseJson(localStorage.getItem('jeju_user'), null);
    return (parsed && typeof parsed === 'object') ? parsed : null;
})();

function showWelcomeChoiceModal() {
    const modal = document.getElementById('welcomeChoiceModal');
    if (modal) modal.classList.remove('hidden');
}

function closeWelcomeChoiceModal() {
    const modal = document.getElementById('welcomeChoiceModal');
    if (modal) modal.classList.add('hidden');
}

function startGuestSession() {
    const guestNum = Math.floor(10000 + Math.random() * 90000);
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const nowStr = `${y}-${m}-${d} ${hh}:${mm}:${ss}`;

    const guestUser = {
        id: `guest_${guestNum}`,
        username: `guest_${guestNum}`,
        name: `여행자 ${guestNum}`,
        email: `guest_${guestNum}@jeju.local`,
        role: 'guest',
        isGuest: true,
        provider: 'guest',
        age: 20,
        gender: 'W',
        companion: '연인/커플',
        themes: ['자연/힐링', '카페/맛집', '해변/포토존'],
        onboardingCompleted: true,
        createdAt: nowStr,
        lastLoginAt: nowStr
    };

    currentUser = guestUser;
    localStorage.setItem('jeju_user', JSON.stringify(currentUser));
    updateAuthUI();
    syncUserPreferencesToSidebar(currentUser);
    closeWelcomeChoiceModal();
    renderDashboard();
}

function updateAuthUI() {
    const container = document.getElementById('userAuthSection');
    if (!container) return;

    if (!currentUser) {
        container.innerHTML = `
            <button id="btnOpenAuthModal" class="btn-auth-action">
                <i class="fa-solid fa-arrow-right-to-bracket"></i>
                <span>로그인 / 회원가입</span>
            </button>
        `;
        document.getElementById('btnOpenAuthModal')?.addEventListener('click', () => openAuthModal('login'));
    } else if (currentUser.isGuest || currentUser.role === 'guest') {
        container.innerHTML = `
            <div class="user-logged-wrap guest-wrap">
                <span class="user-profile-badge guest-badge" title="게스트 둘러보기 모드">
                    <i class="fa-solid fa-user-clock" style="color: #ea580c;"></i>
                    <strong>${escapeHtml(currentUser.name)}</strong>
                    <small style="color: #ea580c; font-weight: 800; margin-left: 2px;">(게스트)</small>
                </span>
                <button id="btnOpenEditProfile" class="btn-profile-edit" title="게스트 여행 취향 설정">
                    <i class="fa-solid fa-sliders"></i> <span>취향 설정</span>
                </button>
                <button id="btnUpgradeFromGuest" class="btn-upgrade-auth" title="정식 회원가입 / 로그인">
                    <i class="fa-solid fa-right-to-bracket"></i> <span>로그인/가입</span>
                </button>
                <button id="btnLogout" class="btn-logout" title="게스트 종료">
                    <i class="fa-solid fa-power-off"></i>
                </button>
            </div>
        `;

        document.getElementById('btnOpenEditProfile')?.addEventListener('click', () => {
            openOnboardingModal(currentUser, true);
        });
        document.getElementById('btnUpgradeFromGuest')?.addEventListener('click', () => {
            openAuthModal('login');
        });
        document.getElementById('btnLogout')?.addEventListener('click', handleLogout);
    } else {
        const isAdmin = currentUser.role === 'admin' || currentUser.id === 'admin';
        const isGoogle = currentUser.provider === 'google';
        const genderLabel = currentUser.gender === 'W' ? '여성' : '남성';
        const ageLabel = currentUser.age ? `${currentUser.age}대` : '';
        const userTag = isAdmin ? '👑 관리자' : (ageLabel ? `${ageLabel}/${genderLabel}` : '');

        container.innerHTML = `
            <div class="user-logged-wrap">
                <span class="user-profile-badge ${isGoogle ? 'google-badge' : ''}" title="로그인된 계정">
                    ${isGoogle ? '<i class="fa-brands fa-google" style="color: #4285F4;"></i>' : '<i class="fa-solid fa-user"></i>'}
                    <strong>${escapeHtml(currentUser.name || currentUser.username)}</strong>
                    ${userTag ? `<small style="opacity: 0.85; margin-left: 2px;">(${escapeHtml(userTag)})</small>` : ''}
                </span>
                <button id="btnOpenEditProfile" class="btn-profile-edit" title="내 프로필 및 여행 취향 수정">
                    <i class="fa-solid fa-user-pen"></i> <span>프로필 수정</span>
                </button>
                ${isAdmin ? `
                    <button id="btnOpenAdminStats" class="btn-admin-dash-btn">
                        <i class="fa-solid fa-chart-pie"></i> <span>사용자 통계</span>
                    </button>
                ` : ''}
                <button id="btnLogout" class="btn-logout" title="로그아웃">
                    <i class="fa-solid fa-right-from-bracket"></i>
                </button>
            </div>
        `;

        document.getElementById('btnOpenEditProfile')?.addEventListener('click', () => {
            openOnboardingModal(currentUser, true);
        });
        document.getElementById('btnOpenAdminStats')?.addEventListener('click', openAdminStatsModal);
        document.getElementById('btnLogout')?.addEventListener('click', handleLogout);
    }
}

function syncUserPreferencesToSidebar(user) {
    if (!user) return;
    if (user.age) {
        const ageSelect = document.getElementById('userAge');
        if (ageSelect) ageSelect.value = user.age.toString();
    }
    if (user.gender) {
        const genderRadio = document.querySelector(`input[name="userGender"][value="${user.gender}"]`);
        if (genderRadio) genderRadio.checked = true;
    }
    const themes = Array.isArray(user.themes) ? user.themes : [];
    document.querySelectorAll('#themeFilterContainer .checkbox-chip').forEach(chip => {
        const cb = chip.querySelector('input[type="checkbox"]');
        if (cb) {
            if (themes.includes(cb.value)) {
                cb.checked = true;
                chip.classList.add('selected');
            } else {
                cb.checked = false;
                chip.classList.remove('selected');
            }
        }
    });
    renderDashboard();
}

function openAuthModal(defaultTab = 'login') {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    switchAuthTab(defaultTab);
}

function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    modal.classList.add('hidden');
    document.getElementById('loginErrorMsg')?.classList.add('hidden');
    document.getElementById('registerErrorMsg')?.classList.add('hidden');

    // 비로그인 상태에서 인증창을 닫으면 로그인 vs 게스트 선택창을 다시 표시
    if (!currentUser) {
        showWelcomeChoiceModal();
    }
}

function switchAuthTab(tab) {
    const tabLogin = document.getElementById('tabBtnLogin');
    const tabReg = document.getElementById('tabBtnRegister');
    const formLogin = document.getElementById('loginForm');
    const formReg = document.getElementById('registerForm');

    if (tab === 'login') {
        tabLogin?.classList.add('active');
        tabReg?.classList.remove('active');
        formLogin?.classList.remove('hidden');
        formReg?.classList.add('hidden');
    } else {
        tabReg?.classList.add('active');
        tabLogin?.classList.remove('active');
        formReg?.classList.remove('hidden');
        formLogin?.classList.add('hidden');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const idOrEmail = document.getElementById('loginId').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const errorBox = document.getElementById('loginErrorMsg');

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idOrEmail, password })
        });
        const data = await res.json();

        if (data.success && data.user && data.token) {
            setAuthSession(data);
            updateAuthUI();
            closeAuthModal();
            syncUserPreferencesToSidebar(currentUser);
            renderDashboard();

            if (currentUser.role === 'admin') {
                alert('👑 시스템 관리자 계정으로 로그인되었습니다.\n상단 [사용자 통계] 버튼을 눌러 회원 지표를 확인하실 수 있습니다!');
            } else {
                alert(`🍊 ${currentUser.name}님, 환영합니다! 저장된 맞춤 여행 프로필과 취향을 불러왔습니다.`);
            }
        } else {
            errorBox.textContent = data.error || '로그인에 실패했습니다.';
            errorBox.classList.remove('hidden');
        }
    } catch (err) {
        errorBox.textContent = '서버 연결 중 오류가 발생했습니다.';
        errorBox.classList.remove('hidden');
    }
}

let emailCodeCooldownTimer = null;

function setEmailCodeStatus(message, type = '') {
    const statusBox = document.getElementById('emailCodeStatusMsg');
    if (!statusBox) return;
    statusBox.classList.remove('success', 'error', 'hidden');
    if (!message) return;
    if (type) statusBox.classList.add(type);
    statusBox.textContent = message;
}

function startEmailCodeCooldown(seconds) {
    const btn = document.getElementById('btnSendEmailCode');
    if (!btn) return;
    if (emailCodeCooldownTimer) clearInterval(emailCodeCooldownTimer);
    let remaining = Math.max(1, parseInt(seconds, 10) || 60);
    btn.disabled = true;
    btn.textContent = `재발송 (${remaining}s)`;
    emailCodeCooldownTimer = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
            clearInterval(emailCodeCooldownTimer);
            emailCodeCooldownTimer = null;
            btn.disabled = false;
            btn.textContent = '인증코드 재발송';
        } else {
            btn.textContent = `재발송 (${remaining}s)`;
        }
    }, 1000);
}

async function handleSendEmailCode() {
    const emailInput = document.getElementById('regEmail');
    const btn = document.getElementById('btnSendEmailCode');
    const codeInput = document.getElementById('regEmailCode');
    const email = emailInput?.value.trim() || '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        setEmailCodeStatus('올바른 이메일 주소를 입력해주세요.', 'error');
        emailInput?.focus();
        return;
    }
    if (btn?.disabled) return;

    if (btn) {
        btn.disabled = true;
        btn.textContent = '발송 중...';
    }
    setEmailCodeStatus('인증코드를 발송하고 있습니다...', '');

    try {
        const res = await fetch('/api/auth/email-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await res.json().catch(() => ({}));

        if (data.success) {
            setEmailCodeStatus(data.message || '인증코드를 보냈습니다. 메일함을 확인해주세요.', 'success');
            startEmailCodeCooldown(data.retryAfter || 60);
            codeInput?.focus();
        } else {
            setEmailCodeStatus(data.error || '인증코드 발송에 실패했습니다.', 'error');
            if (data.retryAfter) {
                startEmailCodeCooldown(data.retryAfter);
            } else if (btn) {
                btn.disabled = false;
                btn.textContent = '인증코드 발송';
            }
            if (data.code === 'ALREADY_REGISTERED') {
                document.getElementById('registerErrorMsg')?.classList.add('hidden');
            }
        }
    } catch (err) {
        setEmailCodeStatus('서버 연결 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.', 'error');
        if (btn) {
            btn.disabled = false;
            btn.textContent = '인증코드 발송';
        }
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const email = document.getElementById('regEmail').value.trim();
    const emailCode = document.getElementById('regEmailCode')?.value.trim() || '';
    const password = document.getElementById('regPassword').value.trim();
    const name = document.getElementById('regName').value.trim();
    const age = parseInt(document.getElementById('regAge').value, 10);
    const gender = document.querySelector('input[name="regGender"]:checked')?.value || 'W';
    const errorBox = document.getElementById('registerErrorMsg');

    // 현재 선택된 테마 필터 가져오기
    const themes = Array.from(document.querySelectorAll('#themeFilterContainer input[type="checkbox"]:checked'))
        .map(cb => cb.value);

    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, name, age, gender, themes, emailCode })
        });
        const data = await res.json();

        if (data.success && data.user && data.token) {
            setAuthSession(data);
            updateAuthUI();
            closeAuthModal();
            syncUserPreferencesToSidebar(currentUser);
            renderDashboard();

            // 이미 가입되어 있던 계정이면 기존 프로필 복원 알림
            if (data.isExisting || currentUser.onboardingCompleted) {
                alert(`🍊 이미 등록된 계정(${currentUser.name || currentUser.email})입니다. 기존에 설정하신 여행자 프로필과 취향 설정을 안전하게 불러왔습니다!`);
            } else {
                // 신규 가입 시 첫 온보딩 모달 오픈
                openOnboardingModal(currentUser);
            }
        } else {
            errorBox.textContent = data.error || '회원가입에 실패했습니다.';
            errorBox.classList.remove('hidden');
            if (data.code === 'EMAIL_CODE_REQUIRED') {
                document.getElementById('regEmailCode')?.focus();
            }
        }
    } catch (err) {
        errorBox.textContent = '서버 통신 중 오류가 발생했습니다.';
        errorBox.classList.remove('hidden');
    }
}

/**
 * JWT 토큰 디코더 (Google ID Token 파싱)
 */
function parseGoogleJwt(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    } catch (e) {
        console.error('Google JWT 파싱 실패:', e);
        return null;
    }
}

/**
 * Google 프로필 정보로 로그인 및 신규 온보딩 연동
 * 서버가 Google 토큰을 직접 검증하므로, 클라이언트는 이메일이 아닌 검증용 토큰을 함께 보냅니다.
 */
async function processGoogleUserProfile(profile, proof = {}) {
    if (!profile || !profile.email) {
        alert('구글 계정 정보를 가져오지 못했습니다.');
        return;
    }

    const age = parseInt(document.getElementById('userAge').value, 10) || 20;
    const gender = document.querySelector('input[name="userGender"]:checked')?.value || 'W';
    const themes = Array.from(document.querySelectorAll('#themeFilterContainer input[type="checkbox"]:checked'))
        .map(cb => cb.value);

    try {
        const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                idToken: proof.idToken || '',
                accessToken: proof.accessToken || '',
                age,
                gender,
                themes
            })
        });
        const data = await res.json();

        if (data.success && data.user && data.token) {
            setAuthSession(data);
            updateAuthUI();
            closeAuthModal();
            syncUserPreferencesToSidebar(currentUser);
            renderDashboard();

            // 신규 회원이거나 온보딩 미완료 시 사용 가이드 및 기본 정보 작성창 오픈!
            if (data.isNew && !currentUser.onboardingCompleted) {
                openOnboardingModal(currentUser);
            } else {
                alert(`🔵 Google 계정(${currentUser.name || currentUser.email})으로 로그인되었습니다. 기존 여행 프로필을 불러왔습니다! 🍊`);
            }
        } else {
            alert(data.error || 'Google 연동 처리에 실패했습니다.');
        }
    } catch (e) {
        alert('서버 연결 중 오류가 발생했습니다.');
    }
}

/**
 * Google ID Token 인증 응답 처리기 (GIS One-Tap / ID Token)
 */
async function handleGoogleCredentialResponse(response) {
    if (!response || !response.credential) return;
    const payload = parseGoogleJwt(response.credential);
    if (payload && payload.email) {
        await processGoogleUserProfile(payload, { idToken: response.credential });
    }
}

/**
 * Google Identity Services & OAuth2 초기화 및 핸들러
 */
const GOOGLE_DEFAULT_CLIENT_ID = '612435353284-cqpkrenvvrin1b1neubtd7igoceurbtj.apps.googleusercontent.com';
let googleClientId = GOOGLE_DEFAULT_CLIENT_ID;
let googleTokenClient = null;

/**
 * 모바일 및 리디렉션 OAuth2 완료 후 URL 해시의 access_token 자동 파싱
 */
async function checkUrlOAuthToken() {
    if (window.location.hash) {
        const hash = window.location.hash.substring(1);
        const params = new URLSearchParams(hash);
        const accessToken = params.get('access_token');
        if (accessToken) {
            window.history.replaceState(null, null, window.location.pathname + window.location.search);
            try {
                const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${accessToken}` }
                });
                const profile = await userInfoRes.json();
                if (profile && profile.email) {
                    await processGoogleUserProfile(profile, { accessToken });
                }
            } catch (err) {
                console.error('Google OAuth URL 토큰 파싱 실패:', err);
            }
        }
    }
}

async function initGoogleIdentity() {
    try {
        await checkUrlOAuthToken();

        const res = await fetch('/api/auth/config');
        const config = await res.json();
        googleClientId = config.googleClientId || GOOGLE_DEFAULT_CLIENT_ID;

        // 1) GIS ID Token 클라이언트 초기화
        if (window.google?.accounts?.id && googleClientId) {
            window.google.accounts.id.initialize({
                client_id: googleClientId,
                callback: handleGoogleCredentialResponse,
                auto_select: false,
                cancel_on_tap_outside: true
            });
        }

        // 2) GIS OAuth2 Token 클라이언트 초기화 (실제 구글 계정 팝업창 연동)
        if (window.google?.accounts?.oauth2 && googleClientId) {
            googleTokenClient = window.google.accounts.oauth2.initTokenClient({
                client_id: googleClientId,
                scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email openid',
                callback: async (tokenResponse) => {
                    if (tokenResponse && tokenResponse.access_token) {
                        try {
                            const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                                headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                            });
                            const profile = await userInfoRes.json();
                            await processGoogleUserProfile(profile, { accessToken: tokenResponse.access_token });
                        } catch (err) {
                            console.error('Google 사용자 정보 조회 실패:', err);
                        }
                    }
                }
            });
        }
    } catch (e) {
        console.log('Google Identity SDK 대기 중...');
    }
}

/**
 * Google 버튼 클릭 핸들러 (실제 Google OAuth2 팝업 또는 표준 모바일 리디렉션)
 */
async function handleGoogleAuth() {
    // 1) GIS Token Client 팝업 시도
    if (googleTokenClient) {
        try {
            googleTokenClient.requestAccessToken({ prompt: 'select_account' });
            return;
        } catch (e) {
            console.warn('Google Token Client 팝업 요청 실패, 웹 리디렉션 시도:', e);
        }
    }

    // 2) 클라이언트 미초기화 시 초기화 후 즉시 요청
    if (window.google?.accounts?.oauth2 && googleClientId) {
        try {
            googleTokenClient = window.google.accounts.oauth2.initTokenClient({
                client_id: googleClientId,
                scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email openid',
                callback: async (tokenResponse) => {
                    if (tokenResponse && tokenResponse.access_token) {
                        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                            headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                        });
                        const profile = await userInfoRes.json();
                        await processGoogleUserProfile(profile, { accessToken: tokenResponse.access_token });
                    }
                }
            });
            googleTokenClient.requestAccessToken({ prompt: 'select_account' });
            return;
        } catch (e) {
            console.warn('Google initTokenClient 즉시 실행 실패:', e);
        }
    }

    // 3) 모바일/인앱브라우저 팝업 차단 환경을 위한 표준 Google OAuth2 웹 브라우저 인증 리디렉션
    const redirectUri = window.location.origin + window.location.pathname;
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(googleClientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${encodeURIComponent('https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email openid')}&prompt=select_account`;
    window.location.href = authUrl;
}

let isOnboardingEditMode = false;

/**
 * 온보딩 및 프로필 수정 모달 제어
 */
function openOnboardingModal(user = currentUser, isEditMode = false) {
    const modal = document.getElementById('onboardingModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    isOnboardingEditMode = isEditMode;

    const modalTitle = document.getElementById('obModalTitle');
    const modalSub = document.getElementById('obModalSub');
    const submitBtnText = document.getElementById('btnSubmitOnboardingText');
    const guideSection = document.querySelector('.onboarding-guide-section');

    if (isEditMode) {
        if (modalTitle) modalTitle.innerHTML = '<i class="fa-solid fa-user-pen" style="color:#ea580c;"></i> 내 여행자 프로필 & 취향 수정';
        if (modalSub) modalSub.textContent = '프로필 정보와 선호 테마를 변경하시면 맞춤 큐레이션 점수가 즉시 재산출됩니다.';
        if (submitBtnText) submitBtnText.textContent = '변경사항 저장하기';
        if (guideSection) guideSection.style.display = 'none';
    } else {
        if (modalTitle) modalTitle.innerHTML = '🍊 제주 스마트 큐레이터 첫 방문을 환영합니다!';
        if (modalSub) modalSub.textContent = '회원 가입이 완료되었습니다. 나만의 여행 취향을 설정하고 30초 핵심 가이드를 확인해보세요.';
        if (submitBtnText) submitBtnText.textContent = '맞춤 제주 여행 시작하기';
        if (guideSection) guideSection.style.display = 'block';
    }

    if (user) {
        const nameInput = document.getElementById('obName');
        const ageSelect = document.getElementById('obAge');
        if (nameInput) nameInput.value = user.name || user.username || '';
        if (ageSelect && user.age) ageSelect.value = user.age.toString();
        if (user.gender) {
            const genderRadio = document.querySelector(`input[name="obGender"][value="${user.gender}"]`);
            if (genderRadio) genderRadio.checked = true;
        }
        if (user.companion) {
            const compSelect = document.getElementById('obCompanion');
            if (compSelect) compSelect.value = user.companion;
        }
        const userThemes = Array.isArray(user.themes) ? user.themes : [];
        document.querySelectorAll('#obThemesContainer .checkbox-chip').forEach(chip => {
            const cb = chip.querySelector('input[type="checkbox"]');
            if (cb) {
                if (userThemes.includes(cb.value)) {
                    cb.checked = true;
                    chip.classList.add('selected');
                } else {
                    cb.checked = false;
                    chip.classList.remove('selected');
                }
            }
        });
    }
}

function closeOnboardingModal() {
    const modal = document.getElementById('onboardingModal');
    if (modal) modal.classList.add('hidden');
}

async function handleOnboardingSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('obName').value.trim();
    const age = parseInt(document.getElementById('obAge').value, 10);
    const gender = document.querySelector('input[name="obGender"]:checked')?.value || 'W';
    const companion = document.getElementById('obCompanion').value;
    const themes = Array.from(document.querySelectorAll('#obThemesContainer input[type="checkbox"]:checked'))
        .map(cb => cb.value);

    // 1) 게스트 사용자일 경우 즉시 로컬 저장 및 UI 반영
    if (currentUser && (currentUser.isGuest || currentUser.role === 'guest')) {
        currentUser.name = name || currentUser.name;
        currentUser.age = age;
        currentUser.gender = gender;
        currentUser.companion = companion;
        currentUser.themes = themes;
        currentUser.onboardingCompleted = true;
        localStorage.setItem('jeju_user', JSON.stringify(currentUser));
        updateAuthUI();
        closeOnboardingModal();
        syncUserPreferencesToSidebar(currentUser);
        renderDashboard();
        alert(`🍊 ${currentUser.name}님의 여행 취향 및 선호 테마가 성공적으로 저장되었습니다!`);
        return;
    }

    // 2) 일반/구글/관리자 정식 회원일 경우 서버 동기화
    try {
        const res = await fetch('/api/auth/profile', {
            method: 'POST',
            headers: authHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
                name,
                age,
                gender,
                companion,
                themes
            })
        });
        if (res.status === 401) {
            closeOnboardingModal();
            handleExpiredSession();
            return;
        }
        const data = await res.json();
        if (data.success && data.user) {
            currentUser = data.user;
            localStorage.setItem('jeju_user', JSON.stringify(currentUser));
            updateAuthUI();
            closeOnboardingModal();
            syncUserPreferencesToSidebar(currentUser);
            renderDashboard();
            if (isOnboardingEditMode) {
                alert(`🍊 ${currentUser.name}님의 프로필 및 선호 테마가 성공적으로 수정되었습니다!`);
            } else {
                alert(`🍊 ${currentUser.name}님을 위한 실시간 맞춤 여행 큐레이션이 준비되었습니다!`);
            }
        } else {
            alert(data.error || '프로필 저장에 실패했습니다.');
        }
    } catch (err) {
        alert('서버 저장 중 오류가 발생했습니다.');
    }
}

function handleLogout() {
    const isGuest = currentUser && (currentUser.isGuest || currentUser.role === 'guest');
    const msg = isGuest ? '게스트 이용을 종료하시겠습니까?' : '로그아웃 하시겠습니까?';
    if (confirm(msg)) {
        clearAuthSession();
        updateAuthUI();
        alert(isGuest ? '게스트 이용이 종료되었습니다.' : '로그아웃 되었습니다.');
        showWelcomeChoiceModal();
    }
}

/**
 * 관리자 통계 모달 열기 및 데이터 렌더링
 */
async function openAdminStatsModal() {
    const modal = document.getElementById('adminStatsModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    await loadAndRenderAdminStats();
}

function closeAdminStatsModal() {
    const modal = document.getElementById('adminStatsModal');
    if (modal) modal.classList.add('hidden');
}

async function loadAndRenderAdminStats() {
    try {
        const res = await fetch(`/api/admin/stats?t=${Date.now()}`, { headers: authHeaders() });
        if (res.status === 401) {
            closeAdminStatsModal();
            handleExpiredSession();
            return;
        }
        const data = await res.json();

        if (!data || !data.success) {
            if (res.status === 403) closeAdminStatsModal();
            alert(data && data.error ? data.error : '통계 데이터를 불러오지 못했습니다.');
            return;
        }

        // 1) KPI 요약 카드
        document.getElementById('kpiTotalUsers').textContent = `${data.summary.totalUsers}명`;
        document.getElementById('kpiTodayActive').textContent = `${data.summary.todayActiveUsers}명`;
        document.getElementById('kpiGoogleUsers').textContent = `${data.summary.googleUsers}명`;
        document.getElementById('kpiLocalUsers').textContent = `${data.summary.localUsers}명`;

        // 2) 연령대별 바 차트
        const ageContainer = document.getElementById('ageChartContainer');
        ageContainer.innerHTML = '';
        const total = Math.max(1, data.summary.totalUsers);

        Object.entries(data.ageDistribution || {}).forEach(([label, count]) => {
            const percent = Math.round((count / total) * 100);
            const row = document.createElement('div');
            row.className = 'bar-row';
            row.innerHTML = `
                <span class="bar-label">${escapeHtml(label)}</span>
                <div class="bar-track">
                    <div class="bar-fill" style="width: ${percent}%;"></div>
                </div>
                <span class="bar-val">${Number(count) || 0}명 (${percent}%)</span>
            `;
            ageContainer.appendChild(row);
        });

        // 3) 성별 비율 바
        const genderContainer = document.getElementById('genderRatioContainer');
        const femaleCount = (data.genderDistribution && data.genderDistribution['여성(W)']) || 0;
        const maleCount = (data.genderDistribution && data.genderDistribution['남성(M)']) || 0;
        const sumGender = femaleCount + maleCount;
        const femalePercent = sumGender > 0 ? Math.round((femaleCount / sumGender) * 100) : 0;
        const malePercent = sumGender > 0 ? (100 - femalePercent) : 0;

        if (sumGender === 0) {
            genderContainer.innerHTML = `<div style="background:#cbd5e1;width:100%;color:#475569;font-size:11px;">등록된 회원 성별 데이터 없음</div>`;
        } else {
            genderContainer.innerHTML = `
                <div class="gender-female" style="width: ${Math.max(15, femalePercent)}%;">여성 ${femalePercent}% (${femaleCount}명)</div>
                <div class="gender-male" style="width: ${Math.max(15, malePercent)}%;">남성 ${malePercent}% (${maleCount}명)</div>
            `;
        }

        // 4) 인기 여행 테마 랭킹
        const themesContainer = document.getElementById('themesRankContainer');
        themesContainer.innerHTML = '';
        if (!data.topThemes || data.topThemes.length === 0) {
            themesContainer.innerHTML = `<div style="font-size:11.5px;color:#94a3b8;padding:8px 0;">아직 등록된 여행 테마 데이터가 없습니다.</div>`;
        } else {
            data.topThemes.slice(0, 5).forEach((item, idx) => {
                const row = document.createElement('div');
                row.className = 'theme-rank-item';
                row.innerHTML = `
                    <span><strong>#${idx + 1}</strong> ${escapeHtml(item.name)}</span>
                    <b>${Number(item.count) || 0}명 (${Number(item.percent) || 0}%)</b>
                `;
                themesContainer.appendChild(row);
            });
        }

        // 5) 최근 가입 회원 목록 테이블
        const tableBody = document.getElementById('adminUsersTableBody');
        tableBody.innerHTML = '';
        const usersList = data.recentUsers || [];
        if (usersList.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center; padding: 24px; color: #94a3b8;">
                        <i class="fa-solid fa-users-slash" style="font-size:20px;margin-bottom:6px;display:block;"></i>
                        등록된 회원이 없습니다.
                    </td>
                </tr>
            `;
        } else {
            usersList.forEach(u => {
                const tr = document.createElement('tr');
                const providerBadge = u.provider === 'google'
                    ? `<span class="provider-pill google"><i class="fa-brands fa-google"></i> Google</span>`
                    : `<span class="provider-pill local">이메일</span>`;
                
                const roleBadge = u.role === 'admin'
                    ? `<span class="role-admin-badge">👑 관리자</span> `
                    : '';

                const themesList = (u.themes || []).map(t => `<span style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:10.5px;margin-right:2px;">${escapeHtml(t)}</span>`).join('');

                const createdLabel = typeof u.createdAt === 'string' ? u.createdAt : '-';
                const loginLabel = typeof u.lastLoginAt === 'string' && u.lastLoginAt.length >= 16 ? u.lastLoginAt.slice(5, 16) : '-';

                tr.innerHTML = `
                    <td>${roleBadge}<strong>${escapeHtml(u.name || '-')}</strong></td>
                    <td><code style="font-size:11px;">${escapeHtml(u.email || '-')}</code></td>
                    <td>${providerBadge}</td>
                    <td>${u.age ? escapeHtml(u.age) + '대' : '-'} / ${u.gender === 'W' ? '여' : (u.gender === 'M' ? '남' : '-')}</td>
                    <td>${themesList || '-'}</td>
                    <td style="font-size:11px;color:#64748b;">${escapeHtml(createdLabel)}</td>
                    <td style="font-size:11px;color:#16a34a;font-weight:600;">${escapeHtml(loginLabel)}</td>
                `;
                tableBody.appendChild(tr);
            });
        }
    } catch (e) {
        console.error('관리자 통계 로드 실패:', e);
    }
}

function setupAuthAndAdmin() {
    updateAuthUI();

    // 탭 전환 및 하단 링크 전환
    document.getElementById('tabBtnLogin')?.addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('tabBtnRegister')?.addEventListener('click', () => switchAuthTab('register'));
    document.getElementById('linkGoToRegister')?.addEventListener('click', () => switchAuthTab('register'));
    document.getElementById('linkGoToLogin')?.addEventListener('click', () => switchAuthTab('login'));

    // 모달 닫기
    document.getElementById('btnCloseAuthModal')?.addEventListener('click', closeAuthModal);
    document.getElementById('authModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'authModal') closeAuthModal();
    });

    // 폼 제출
    document.getElementById('loginForm')?.addEventListener('submit', handleLogin);
    document.getElementById('registerForm')?.addEventListener('submit', handleRegister);
    document.getElementById('btnSendEmailCode')?.addEventListener('click', handleSendEmailCode);
    document.getElementById('regEmailCode')?.addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    });
    document.getElementById('btnGoogleAuth')?.addEventListener('click', handleGoogleAuth);

    // 온보딩 모달 제어 및 테마 칩 토글
    document.getElementById('onboardingForm')?.addEventListener('submit', handleOnboardingSubmit);
    document.getElementById('btnCloseOnboardingModal')?.addEventListener('click', closeOnboardingModal);
    document.getElementById('onboardingModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'onboardingModal') closeOnboardingModal();
    });

    document.querySelectorAll('#obThemesContainer .checkbox-chip').forEach(chip => {
        const checkbox = chip.querySelector('input[type="checkbox"]');
        if (checkbox) {
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) chip.classList.add('selected');
                else chip.classList.remove('selected');
            });
        }
    });

    // 관리자 모달 닫기 및 새로고침
    document.getElementById('btnCloseAdminModal')?.addEventListener('click', closeAdminStatsModal);
    document.getElementById('adminStatsModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'adminStatsModal') closeAdminStatsModal();
    });
    document.getElementById('btnRefreshAdminStats')?.addEventListener('click', loadAndRenderAdminStats);

    // 첫 방문 선택 모달 (로그인 vs 게스트 - 여백 클릭해도 닫히지 않음)
    document.getElementById('btnChoiceLogin')?.addEventListener('click', () => {
        closeWelcomeChoiceModal();
        openAuthModal('login');
    });
    document.getElementById('btnChoiceGuest')?.addEventListener('click', () => {
        startGuestSession();
    });

    // 게스트 귤이 챗봇 제한 안내 모달
    document.getElementById('btnGuestUpgradeAuthModal')?.addEventListener('click', () => {
        closeGuestRestrictedModal();
        openAuthModal('login');
    });
    document.getElementById('btnCloseGuestRestrictionModal')?.addEventListener('click', closeGuestRestrictedModal);
    document.getElementById('guestRestrictionModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'guestRestrictionModal') closeGuestRestrictedModal();
    });
}

// -----------------------------------------------------------------------------
// 9. 앱 시작 (Entry Point)
// -----------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    initMap();
    setupEventListeners();
    setupChatbot();
    setupAuthAndAdmin();
    await initGoogleIdentity();
    await updateRealtimeData();
    if (itinerarySpotIds.length > 0) requestRoadRoute({ fit: activeWorkspaceTab === 'itinerary' });

    // 저장된 로그인 세션이 서버에서 아직 유효한지 확인 (서버 재시작/토큰 만료 대비)
    if (currentUser && !(currentUser.isGuest || currentUser.role === 'guest')) {
        try {
            const meRes = await fetch('/api/auth/me', { headers: authHeaders() });
            if (meRes.ok) {
                const meData = await meRes.json();
                if (meData.success && meData.user) {
                    currentUser = meData.user;
                    localStorage.setItem('jeju_user', JSON.stringify(currentUser));
                } else {
                    clearAuthSession();
                }
            } else if (meRes.status === 401) {
                clearAuthSession();
            }
        } catch (e) {
            // 일시적인 네트워크 오류 시에는 기존 화면을 유지
        }
        updateAuthUI();
    }

    // 자동 사용자 설정 동기화 또는 첫 방문 선택 모달 띄우기
    if (currentUser) {
        syncUserPreferencesToSidebar(currentUser);
    } else {
        showWelcomeChoiceModal();
    }

    // 모바일 회전 및 화면 크기 변경 시 지도 리사이징 보정
    window.addEventListener('resize', () => {
        if (map) {
            map.invalidateSize();
        }
    });
});
