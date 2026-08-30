/**
 * 제주 실시간 스마트 관광 큐레이터 - Node.js 로컬 웹 서버
 * 기상청 API 허브 (제주 ASOS 관측소) 및 Gemini AI 챗봇 모듈(chatbot.js) 연동
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// 챗봇 모듈 분리 호출
const { callGeminiAPI, generateSmartFallbackReply } = require('./chatbot');

// 회원가입 및 관리자 통계 모듈 연동
const { registerUser, loginUser, googleAuth, updateUserProfile, getAdminStats } = require('./auth');

// .env 파일 자동 로드 함수 (외부 패키지 없이 내장 구현)
function loadEnvFile() {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf-8');
        envContent.split('\n').forEach(line => {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
                const [key, ...vals] = trimmed.split('=');
                const val = vals.join('=').trim().replace(/^["'](.*)["']$/, '$1');
                if (!process.env[key.trim()]) {
                    process.env[key.trim()] = val;
                }
            }
        });
    }
}
loadEnvFile();

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = __dirname;

// 기상청 API 허브 인증키 (.env에서 로드)
const KMA_AUTH_KEY = process.env.KMA_AUTH_KEY || 'AZCxybxnQkaQscm8Z2JGgA';

// 제주도 전용 관측 지점 정의 (184 제주, 185 고산, 188 성산, 189 서귀포)
const JEJU_STATIONS = [
    { stn: '184', name: '제주(북부)', region: '제주시내(북부)' },
    { stn: '185', name: '고산(서부)', region: '서부(애월/한림)' },
    { stn: '188', name: '성산(동부)', region: '동부(성산/구좌)' },
    { stn: '189', name: '서귀포(남부)', region: '남부(서귀포/중문)' }
];

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

/**
 * 단일 기상관측소 관측 라인 파싱
 */
function parseKmaStationLine(line, stationMeta) {
    const tokens = line.trim().split(/\s+/);
    const tm = tokens[0];
    const stn = tokens[1];

    const wind = parseFloat(tokens[3]) >= 0 ? parseFloat(tokens[3]) : 0.0;
    const temp = parseFloat(tokens[11]) !== -9.0 ? parseFloat(tokens[11]) : 24.0;
    const hum = parseFloat(tokens[13]) >= 0 ? parseFloat(tokens[13]) : 60.0;
    const rainRaw = parseFloat(tokens[15]);
    const rain = rainRaw >= 0 ? rainRaw : 0.0;
    const snowRaw = parseFloat(tokens[21]);
    const snow = snowRaw >= 0 ? snowRaw : 0.0;

    // 구름량 파싱 (165~169 전운량, 170~174 중하층운량)
    const caTotRaw = parseInt(line.substring(165, 169).trim(), 10);
    const caMidRaw = parseInt(line.substring(170, 174).trim(), 10);
    const cloudTotal = !isNaN(caTotRaw) && caTotRaw >= 0 ? caTotRaw : 0;
    const cloudMid = !isNaN(caMidRaw) && caMidRaw >= 0 ? caMidRaw : 0;

    let cloudStatus = "맑음";
    if (cloudTotal >= 9) {
        cloudStatus = "매우흐림";
    } else if (cloudTotal >= 6) {
        cloudStatus = "흐림";
    } else {
        cloudStatus = "맑음";
    }

    let condition = cloudStatus;
    if (rain > 0) {
        condition = '비/호우';
    } else if (wind >= 14.0) {
        condition = '강풍/태풍';
    } else if (snow > 0) {
        condition = '대설/결빙';
    }

    return {
        stn,
        name: stationMeta.name,
        region: stationMeta.region,
        tm,
        temp: parseFloat(temp.toFixed(1)),
        wind: parseFloat(wind.toFixed(1)),
        rain: parseFloat(rain.toFixed(1)),
        humidity: parseFloat(hum.toFixed(1)),
        cloudTotal,
        cloudMid,
        cloudStatus,
        condition
    };
}

/**
 * 제주도 4개 지점만 타깃으로 실시간 기상 데이터 수집
 */
function fetchJejuWeather() {
    return new Promise((resolve, reject) => {
        const promises = JEJU_STATIONS.map(stnItem => {
            return new Promise((resStn) => {
                const url = `https://apihub.kma.go.kr/api/typ01/url/kma_sfctm2.php?stn=${stnItem.stn}&help=0&authKey=${KMA_AUTH_KEY}`;
                const req = https.get(url, { timeout: 3500 }, (resp) => {
                    let raw = '';
                    resp.on('data', chunk => raw += chunk);
                    resp.on('end', () => {
                        const lines = raw.trim().split('\n').filter(l => !l.startsWith('#') && l.trim().length > 0);
                        if (lines.length > 0) {
                            resStn(parseKmaStationLine(lines[0], stnItem));
                        } else {
                            resStn(null);
                        }
                    });
                });
                req.on('error', () => resStn(null));
                req.on('timeout', () => {
                    req.destroy();
                    resStn(null);
                });
            });
        });

        Promise.all(promises).then(results => {
            const validResults = results.filter(r => r !== null);
            if (validResults.length === 0) {
                return reject(new Error('제주도 기상 관측소 응답이 없습니다.'));
            }

            const stations = {};
            validResults.forEach(item => {
                stations[item.stn] = item;
            });

            const baseObs = stations['184'] || validResults[0];
            const tmStr = baseObs.tm;
            const formattedTime = `${tmStr.slice(0,4)}-${tmStr.slice(4,6)}-${tmStr.slice(6,8)} ${tmStr.slice(8,10)}:${tmStr.slice(10,12)}`;

            resolve({
                success: true,
                source: "기상청 API 허브 (제주 관측소 ASOS)",
                obsTime: formattedTime,
                temp: baseObs.temp,
                rain: baseObs.rain,
                wind: baseObs.wind,
                humidity: baseObs.humidity,
                cloudTotal: baseObs.cloudTotal,
                cloudStatus: baseObs.cloudStatus,
                condition: baseObs.condition,
                stations
            });
        }).catch(reject);
    });
}

// 기상청 관측소 과호출 방지용 인메모리 캐시 (45초)
let cachedWeatherData = null;
let lastWeatherFetchTime = 0;
const WEATHER_CACHE_TTL_MS = 45 * 1000;

async function getCachedJejuWeather() {
    const now = Date.now();
    if (cachedWeatherData && (now - lastWeatherFetchTime < WEATHER_CACHE_TTL_MS)) {
        return cachedWeatherData;
    }
    const freshData = await fetchJejuWeather();
    cachedWeatherData = freshData;
    lastWeatherFetchTime = now;
    return freshData;
}

const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-gemini-api-key');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    const urlParts = req.url.split('?');
    let reqPath = decodeURI(urlParts[0]);
    req.setEncoding('utf8');

    // 1) 제주도 기상청 실시간 API 엔드포인트 (인메모리 캐시 적용)
    if (reqPath === '/api/weather') {
        try {
            const weatherData = await getCachedJejuWeather();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(weatherData));
        } catch (err) {
            console.error('제주 기상 데이터 수신 오류 (Fallback 적용):', err.message);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: false,
                source: "제주 기상청 (오프라인 모드)",
                obsTime: new Date().toLocaleTimeString('ko-KR'),
                temp: 24.0,
                rain: 0.0,
                wind: 3.2,
                humidity: 65.0,
                cloudTotal: 3,
                cloudStatus: "맑음",
                condition: "맑음",
                stations: {}
            }));
        }
        return;
    }

    // 2) Gemini AI 제주 관광 챗봇 엔드포인트 (/api/chat)
    if (reqPath === '/api/chat' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
            try {
                const payload = JSON.parse(body || '{}');
                const userMessage = payload.message || '';
                const history = payload.history || [];
                const context = payload.context || {};
                const apiKey = payload.apiKey || req.headers['x-gemini-api-key'] || process.env.GEMINI_API_KEY;

                if (!userMessage.trim()) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, error: '메시지를 입력해주세요.' }));
                    return;
                }

                if (!apiKey || apiKey.trim().length < 10) {
                    const fallbackReply = generateSmartFallbackReply(userMessage, context);
                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({
                        success: true,
                        reply: fallbackReply,
                        isFallback: true,
                        notice: "Gemini API 키를 등록하시면 Google 최신 AI의 심층 맞춤 답변을 실시간으로 받으실 수 있습니다! 🔑"
                    }));
                    return;
                }

                const geminiReply = await callGeminiAPI(apiKey.trim(), userMessage, history, context);
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: true, reply: geminiReply, isFallback: false }));
            } catch (err) {
                console.error('Gemini API 연동 에러:', err.message);
                res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: err.message || 'AI 응답 생성 중 오류가 발생했습니다.' }));
            }
        });
        return;
    }

    // 3) 회원가입 엔드포인트 (/api/auth/register)
    if (reqPath === '/api/auth/register' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const payload = JSON.parse(body || '{}');
                const result = registerUser(payload);
                res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify(result));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: '잘못된 요청 형식입니다.' }));
            }
        });
        return;
    }

    // 4) 로그인 엔드포인트 (/api/auth/login) - 일반 로그인 및 admin/admin 지원
    if (reqPath === '/api/auth/login' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const payload = JSON.parse(body || '{}');
                const result = loginUser(payload.idOrEmail || payload.email || payload.username, payload.password);
                res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify(result));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: '로그인 처리 중 오류가 발생했습니다.' }));
            }
        });
        return;
    }

    // 5) Google 원클릭 간편가입 / 로그인 엔드포인트 (/api/auth/google)
    if (reqPath === '/api/auth/google' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const payload = JSON.parse(body || '{}');
                const result = googleAuth(payload);
                res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify(result));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: '구글 인증 처리 중 오류가 발생했습니다.' }));
            }
        });
        return;
    }

    // 6) 사용자 프로필 및 온보딩 정보 업데이트 (/api/auth/profile)
    if (reqPath === '/api/auth/profile' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const payload = JSON.parse(body || '{}');
                const result = updateUserProfile(payload.id || payload.email, payload);
                res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify(result));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: '프로필 저장 처리 중 오류가 발생했습니다.' }));
            }
        });
        return;
    }

    // 7) 관리자 사용자 통계 엔드포인트 (/api/admin/stats)
    if (reqPath === '/api/admin/stats' && req.method === 'GET') {
        const result = getAdminStats();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
        return;
    }

    // 7) 인증 설정 정보 엔드포인트 (/api/auth/config)
    if (reqPath === '/api/auth/config' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            googleClientId: process.env.GOOGLE_CLIENT_ID || ''
        }));
        return;
    }

    // 7) 관광지 이미지 스마트 서빙 엔드포인트 (/api/spot-image?id=...&name=...)
    if (reqPath === '/api/spot-image') {
        const queryParams = new URLSearchParams(urlParts[1] || '');
        const id = (queryParams.get('id') || '').trim();
        const name = (queryParams.get('name') || '').trim();
        const cleanName = name.replace(/\s+/g, '').replace(/[\(\)·]/g, '');

        const SPOT_ALIASES = {
            'arte': ['아르떼뮤지엄', '아르떼'],
            'bunker': ['빛의벙커', '빛의 벙커'],
            'aquaplanet': ['아쿠아플라넷', '아쿠아'],
            'saryeoni': ['사려니숲길', '사려니'],
            'bijarim': ['비자림'],
            'hyeopjae': ['해수욕장', '협재', '금능', '협재해수욕장'],
            'handam': ['한담해변', '한담', '애월한담', '한담카페거리'],
            'camellia': ['카멜리아 힐', '카멜리아힐', '카멜리아'],
            'jusangjeolli': ['중문 주상절리대', '주상절리대', '주상절리'],
            'yeongsil': ['한라산', '영실코스', '영실', '한라산영실코스'],
            'museum': ['국립제주박물관', '제주박물관', '박물관'],
            'dongmun': ['동문야시장', '동문시장', '동문재래시장', '야시장'],
            'snoopy': ['스누피가든', '스누피'],
            'shinhwa': ['신화월드', '신화테마파크', '신화월드테마파크'],
            'seongsan': ['성산일출봉', '성산', '일출봉'],
            'seopji': ['섭지코지'],
            'udo': ['우도'],
            'manjang': ['만장굴'],
            'cheonjiyeon': ['천지연폭포', '천지연'],
            'jeongbang': ['정방폭포', '정방'],
            'osulloc': ['오설록', '오셜록', '오설록티뮤지엄', '오셜록티뮤지엄'],
            'hallim': ['한림공원', '한림'],
            'ihotewoo': ['이호테우', '이호테우해수욕장', '이호'],
            'folk_village': ['제주민속촌', '민속촌'],
            'yongmeori': ['용머리해안', '용머리']
        };

        const aliases = SPOT_ALIASES[id] || [];
        const imagesDir = path.join(PUBLIC_DIR, 'images');
        let foundPath = null;

        if (fs.existsSync(imagesDir)) {
            const availableFiles = fs.readdirSync(imagesDir);

            // 1차: 직접 파일명 및 별칭 일치
            const directNames = [name, cleanName, id, ...aliases];
            for (const d of directNames) {
                if (!d) continue;
                for (const file of availableFiles) {
                    const parsed = path.parse(file);
                    const base = parsed.name;
                    const cleanBase = base.replace(/\s+/g, '').replace(/[\(\)·]/g, '');
                    if (base === d || cleanBase === d.replace(/\s+/g, '')) {
                        const full = path.join(imagesDir, file);
                        if (fs.existsSync(full) && fs.statSync(full).size > 0) {
                            foundPath = full;
                            break;
                        }
                    }
                }
                if (foundPath) break;
            }

            // 2차: 부분 문자열 포함 일치
            if (!foundPath) {
                for (const file of availableFiles) {
                    const base = path.parse(file).name.replace(/\s+/g, '');
                    if (cleanName.includes(base) || base.includes(cleanName)) {
                        const full = path.join(imagesDir, file);
                        if (fs.existsSync(full) && fs.statSync(full).size > 0) {
                            foundPath = full;
                            break;
                        }
                    }
                    for (const a of aliases) {
                        const cleanA = a.replace(/\s+/g, '');
                        if (base.includes(cleanA) || cleanA.includes(base)) {
                            const full = path.join(imagesDir, file);
                            if (fs.existsSync(full) && fs.statSync(full).size > 0) {
                                foundPath = full;
                                break;
                            }
                        }
                    }
                    if (foundPath) break;
                }
            }
        }

        if (foundPath) {
            const ext = path.extname(foundPath).toLowerCase();
            const contentType = MIME_TYPES[ext] || 'image/jpeg';
            res.writeHead(200, {
                'Content-Type': contentType,
                'Cache-Control': 'no-cache'
            });
            fs.createReadStream(foundPath).pipe(res);
            return;
        }

        // 일치하는 이미지가 없을 경우 깔끔한 SVG 플레이스홀더 반환
        const placeholderName = name || id || '관광지';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200">
            <defs>
                <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#ea580c"/>
                    <stop offset="100%" stop-color="#f97316"/>
                </linearGradient>
            </defs>
            <rect width="400" height="200" fill="url(#g)"/>
            <circle cx="200" cy="85" r="35" fill="rgba(255,255,255,0.2)"/>
            <text x="200" y="93" font-family="'Pretendard', sans-serif" font-size="28" fill="#ffffff" text-anchor="middle">🍊</text>
            <text x="200" y="145" font-family="'Pretendard', sans-serif" font-size="16" font-weight="bold" fill="#ffffff" text-anchor="middle">${placeholderName}</text>
            <text x="200" y="170" font-family="'Pretendard', sans-serif" font-size="11" fill="rgba(255,255,255,0.8)" text-anchor="middle">images 폴더에 이미지 추가 시 즉시 반영</text>
        </svg>`;
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
        res.end(svg);
        return;
    }

    // 4) 정적 파일 서비스
    if (reqPath === '/') {
        reqPath = '/index.html';
    }

    const filePath = path.join(PUBLIC_DIR, reqPath);

    if (!filePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, { 'Content-Type': contentType });
        fs.createReadStream(filePath).pipe(res);
    });
});

server.listen(PORT, () => {
    const url = `http://localhost:${PORT}`;
    console.log('========================================================');
    console.log('🍊 제주 실시간 스마트 관광 큐레이터 웹 서버 구동 완료');
    console.log(`📍 기상청 관측소: 제주도 4대 지점(184, 185, 188, 189) 연동`);
    console.log(`🤖 Gemini AI 챗봇 모듈 (chatbot.js) 로드 완료`);
    console.log(`🌐 서버 주소: ${url}`);
    console.log('※ 서버를 종료하려면 [Ctrl + C]를 누르세요.');
    console.log('========================================================');

    const startCmd = process.platform === 'win32' ? `start ${url}` : (process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`);
    exec(startCmd, () => {});
});
