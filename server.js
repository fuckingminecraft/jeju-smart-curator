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

// 회원가입, 세션 인증, 관리자 통계, Google 토큰 검증 모듈
const {
    registerUser,
    requestEmailCode,
    isEmailVerificationAvailable,
    getEmailVerificationProvider,
    loginUser,
    googleAuth,
    updateUserProfile,
    getAdminStats,
    verifyGoogleProof,
    getUserByToken
} = require('./auth');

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
const PUBLIC_DIR = path.resolve(__dirname);
const MAX_BODY_BYTES = 200 * 1024;
const DEFAULT_GOOGLE_CLIENT_ID = '612435353284-cqpkrenvvrin1b1neubtd7igoceurbtj.apps.googleusercontent.com';

// 이메일 인증코드 요청 IP 제한 (10분에 10회)
const EMAIL_CODE_IP_WINDOW_MS = 10 * 60 * 1000;
const EMAIL_CODE_IP_MAX = 10;
const emailCodeIpBuckets = new Map();

function getClientIp(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0].trim();
    }
    return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkEmailCodeIpLimit(ip) {
    const now = Date.now();
    let bucket = emailCodeIpBuckets.get(ip);
    if (!bucket || now - bucket.start >= EMAIL_CODE_IP_WINDOW_MS) {
        bucket = { start: now, count: 0 };
        emailCodeIpBuckets.set(ip, bucket);
    }
    if (bucket.count >= EMAIL_CODE_IP_MAX) {
        return { allowed: false, retryAfter: Math.max(1, Math.ceil((EMAIL_CODE_IP_WINDOW_MS - (now - bucket.start)) / 1000)) };
    }
    bucket.count += 1;
    return { allowed: true };
}

// 기상청 API 허브 인증키 (.env 또는 Render 환경변수에서 로드, 소스에 하드코딩하지 않음)
const KMA_AUTH_KEY = process.env.KMA_AUTH_KEY || '';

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
    '.ico': 'image/x-icon',
    '.webp': 'image/webp'
};

// 정적 서비스 허용 목록 (users.json, .env, .git, 서버 소스 등은 절대 공개하지 않음)
const PUBLIC_STATIC_FILES = new Set([
    '/index.html',
    '/app.js',
    '/styles.css',
    '/redesign.css',
    '/project_overview.html'
]);
const PUBLIC_STATIC_DIRS = ['/images/', '/animation/'];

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

function parseFiniteNumber(value, fallback) {
    const n = typeof value === 'number' ? value : parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
}

function escapeXml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
    })[ch]);
}

/**
 * 단일 기상관측소 관측 라인 파싱 (누락/이상값은 안전한 기본값으로 보정)
 */
function parseKmaStationLine(line, stationMeta) {
    if (typeof line !== 'string') return null;
    const tokens = line.trim().split(/\s+/);
    const tm = tokens[0];
    const stn = tokens[1];
    if (!tm || !/^\d{8,14}$/.test(tm) || !stn) return null;

    const windRaw = parseFiniteNumber(tokens[3], -1);
    const wind = windRaw >= 0 ? windRaw : 0.0;
    const tempRaw = parseFiniteNumber(tokens[11], -9.0);
    const temp = tempRaw !== -9.0 ? tempRaw : 24.0;
    const humRaw = parseFiniteNumber(tokens[13], -1);
    const hum = humRaw >= 0 ? humRaw : 60.0;
    const rainRaw = parseFiniteNumber(tokens[15], -1);
    const rain = rainRaw >= 0 ? rainRaw : 0.0;
    const snowRaw = parseFiniteNumber(tokens[21], -1);
    const snow = snowRaw >= 0 ? snowRaw : 0.0;

    // 구름량 파싱 (165~169 전운량, 170~174 중하층운량)
    const caTotRaw = parseInt(String(line).substring(165, 169).trim(), 10);
    const caMidRaw = parseInt(String(line).substring(170, 174).trim(), 10);
    const cloudTotal = Number.isFinite(caTotRaw) && caTotRaw >= 0 ? Math.min(10, caTotRaw) : 0;
    const cloudMid = Number.isFinite(caMidRaw) && caMidRaw >= 0 ? Math.min(10, caMidRaw) : 0;

    let cloudStatus = '맑음';
    if (cloudTotal >= 9) {
        cloudStatus = '매우흐림';
    } else if (cloudTotal >= 6) {
        cloudStatus = '흐림';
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
        if (!KMA_AUTH_KEY) {
            reject(new Error('KMA_AUTH_KEY가 설정되지 않았습니다.'));
            return;
        }

        const promises = JEJU_STATIONS.map(stnItem => {
            return new Promise((resStn) => {
                const url = `https://apihub.kma.go.kr/api/typ01/url/kma_sfctm2.php?stn=${encodeURIComponent(stnItem.stn)}&help=0&authKey=${encodeURIComponent(KMA_AUTH_KEY)}`;
                let settled = false;
                const finish = (value) => {
                    if (!settled) {
                        settled = true;
                        resStn(value);
                    }
                };

                const req = https.get(url, { timeout: 3500 }, (resp) => {
                    let raw = '';
                    resp.setEncoding('utf8');
                    resp.on('data', chunk => { raw += chunk; });
                    resp.on('error', () => finish(null));
                    resp.on('end', () => {
                        if (resp.statusCode !== 200) return finish(null);
                        const lines = raw.split(/\r?\n/).filter(l => !l.startsWith('#') && l.trim().length > 0);
                        if (lines.length > 0) {
                            finish(parseKmaStationLine(lines[0], stnItem));
                        } else {
                            finish(null);
                        }
                    });
                });
                req.on('error', () => finish(null));
                req.on('timeout', () => {
                    req.destroy();
                    finish(null);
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
            const formattedTime = tmStr.length >= 12
                ? `${tmStr.slice(0, 4)}-${tmStr.slice(4, 6)}-${tmStr.slice(6, 8)} ${tmStr.slice(8, 10)}:${tmStr.slice(10, 12)}`
                : tmStr;

            resolve({
                success: true,
                source: '기상청 API 허브 (제주 관측소 ASOS)',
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

// 기상청 관측소 과호출 방지용 인메모리 캐시 (45초) + 동시 요청 병합
let cachedWeatherData = null;
let lastWeatherFetchTime = 0;
let inFlightWeatherFetch = null;
const WEATHER_CACHE_TTL_MS = 45 * 1000;

async function getCachedJejuWeather() {
    const now = Date.now();
    if (cachedWeatherData && (now - lastWeatherFetchTime < WEATHER_CACHE_TTL_MS)) {
        return cachedWeatherData;
    }
    if (!inFlightWeatherFetch) {
        inFlightWeatherFetch = fetchJejuWeather()
            .then(data => {
                cachedWeatherData = data;
                lastWeatherFetchTime = Date.now();
                return data;
            })
            .finally(() => {
                inFlightWeatherFetch = null;
            });
    }
    return inFlightWeatherFetch;
}

/* --------------------------------------------------------------------------
 * HTTP helpers
 * ------------------------------------------------------------------------ */
function sendJson(res, status, data) {
    if (res.headersSent) return;
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(data));
}

function readBody(req, maxBytes = MAX_BODY_BYTES) {
    return new Promise((resolve, reject) => {
        let body = '';
        let size = 0;
        let settled = false;
        const fail = (statusCode, message) => {
            if (settled) return;
            settled = true;
            const err = new Error(message);
            err.statusCode = statusCode;
            reject(err);
        };

        req.setEncoding('utf8');
        req.on('data', chunk => {
            if (settled) return;
            size += Buffer.byteLength(chunk, 'utf8');
            if (size > maxBytes) {
                fail(413, '요청 본문이 너무 큽니다.');
                return;
            }
            body += chunk;
        });
        req.on('end', () => {
            if (settled) return;
            settled = true;
            resolve(body);
        });
        req.on('error', () => fail(400, '요청을 읽는 중 오류가 발생했습니다.'));
    });
}

async function readJsonBody(req) {
    const raw = await readBody(req);
    try {
        const parsed = JSON.parse(raw || '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            const err = new Error('잘못된 요청 형식입니다.');
            err.statusCode = 400;
            throw err;
        }
        return parsed;
    } catch (e) {
        if (e.statusCode) throw e;
        const err = new Error('잘못된 JSON 형식입니다.');
        err.statusCode = 400;
        throw err;
    }
}

function getBearerToken(req) {
    const header = req.headers['authorization'] || '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    return match ? match[1].trim() : '';
}

/**
 * Authorization 헤더의 세션 토큰으로 사용자 인증. 실패 시 응답을 보내고 null 반환
 */
function requireUser(req, res, { adminOnly = false } = {}) {
    const user = getUserByToken(getBearerToken(req));
    if (!user) {
        sendJson(res, 401, { success: false, error: '로그인이 필요합니다. 다시 로그인해주세요.' });
        return null;
    }
    if (adminOnly && user.role !== 'admin') {
        sendJson(res, 403, { success: false, error: '관리자 권한이 필요합니다.' });
        return null;
    }
    return user;
}

function sanitizeString(value, maxLen) {
    return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function sanitizeChatContext(rawContext) {
    const ctx = (rawContext && typeof rawContext === 'object' && !Array.isArray(rawContext)) ? rawContext : {};
    const rawWeather = (ctx.weather && typeof ctx.weather === 'object') ? ctx.weather : {};
    const rawProfile = (ctx.profile && typeof ctx.profile === 'object') ? ctx.profile : {};

    const weather = {};
    if (Number.isFinite(Number(rawWeather.temp))) weather.temp = Number(rawWeather.temp);
    if (Number.isFinite(Number(rawWeather.humidity))) weather.humidity = Number(rawWeather.humidity);
    if (Number.isFinite(Number(rawWeather.cloudTotal))) weather.cloudTotal = Number(rawWeather.cloudTotal);
    weather.condition = sanitizeString(rawWeather.condition, 20);
    weather.cloudStatus = sanitizeString(rawWeather.cloudStatus, 20);

    const profile = {
        age: sanitizeString(rawProfile.age, 10),
        gender: rawProfile.gender === 'M' ? 'M' : (rawProfile.gender === 'W' ? 'W' : ''),
        companion: sanitizeString(rawProfile.companion, 20),
        themes: Array.isArray(rawProfile.themes)
            ? rawProfile.themes.filter(t => typeof t === 'string').slice(0, 10).map(t => t.slice(0, 30))
            : []
    };

    return {
        weather,
        profile,
        topSpots: Array.isArray(ctx.topSpots)
            ? ctx.topSpots.filter(s => typeof s === 'string').slice(0, 5).map(s => s.slice(0, 80))
            : [],
        mode: ctx.mode === 'docent' ? 'docent' : 'curator'
    };
}

function isAllowedStaticPath(reqPath) {
    if (reqPath.includes('\0') || reqPath.includes('\\') || reqPath.includes('..')) return false;
    if (PUBLIC_STATIC_FILES.has(reqPath)) return true;
    return PUBLIC_STATIC_DIRS.some(dir => reqPath.startsWith(dir) && reqPath.length > dir.length);
}

/**
 * /api/spot-image 전용: 관광지 대표 이미지 탐색
 */
function serveSpotImage(req, res, query) {
    const queryParams = new URLSearchParams(query || '');
    const id = sanitizeString(queryParams.get('id') || '', 40);
    const name = sanitizeString(queryParams.get('name') || '', 80);
    const cleanName = name.replace(/\s+/g, '').replace(/[\(\)·]/g, '');
    const aliases = Object.prototype.hasOwnProperty.call(SPOT_ALIASES, id) ? SPOT_ALIASES[id] : [];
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
                if (cleanName && (cleanName.includes(base) || base.includes(cleanName))) {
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

    // 일치하는 이미지가 없을 경우 깔끔한 SVG 플레이스홀더 반환 (이름은 XML 이스케이프)
    const placeholderName = escapeXml(name || id || '관광지');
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
}

/**
 * 메인 요청 처리기
 */
async function handleRequest(req, res) {
    const method = req.method || 'GET';
    const rawUrl = req.url || '/';
    const qIndex = rawUrl.indexOf('?');
    const rawPath = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
    const query = qIndex >= 0 ? rawUrl.slice(qIndex + 1) : '';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    let reqPath;
    try {
        reqPath = decodeURIComponent(rawPath);
    } catch (e) {
        sendJson(res, 400, { success: false, error: '잘못된 URL입니다.' });
        return;
    }

    // 1) 제주도 기상청 실시간 API 엔드포인트 (인메모리 캐시 적용)
    if (reqPath === '/api/weather' && method === 'GET') {
        try {
            const weatherData = await getCachedJejuWeather();
            sendJson(res, 200, weatherData);
        } catch (err) {
            console.error('제주 기상 데이터 수신 오류:', err.message);
            // 가짜 관측값을 successful 응답으로 내려보내지 않고, 클라이언트가 Open-Meteo 대체 API로 넘어가게 함
            sendJson(res, 503, {
                success: false,
                error: '기상청 실시간 데이터를 불러올 수 없습니다.'
            });
        }
        return;
    }

    // 2) Gemini AI 제주 관광 챗봇 엔드포인트 (/api/chat) - 로그인 회원 전용
    if (reqPath === '/api/chat' && method === 'POST') {
        const user = requireUser(req, res);
        if (!user) return;

        const payload = await readJsonBody(req);
        const userMessage = sanitizeString(payload.message, 2001);
        if (!userMessage) {
            sendJson(res, 400, { success: false, error: '메시지를 입력해주세요.' });
            return;
        }
        if (userMessage.length > 2000) {
            sendJson(res, 400, { success: false, error: '메시지는 2000자 이내로 입력해주세요.' });
            return;
        }

        const history = Array.isArray(payload.history)
            ? payload.history
                .filter(h => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
                .map(h => ({ role: h.role, content: h.content.slice(0, 4000) }))
                .slice(-6)
            : [];
        const context = sanitizeChatContext(payload.context);
        const bodyApiKey = typeof payload.apiKey === 'string' ? payload.apiKey.trim() : '';
        const headerApiKey = typeof req.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'].trim() : '';
        const apiKey = bodyApiKey || headerApiKey || process.env.GEMINI_API_KEY || '';

        if (apiKey.length < 10) {
            const fallbackReply = generateSmartFallbackReply(userMessage, context);
            sendJson(res, 200, {
                success: true,
                reply: fallbackReply,
                isFallback: true,
                notice: 'Gemini API 키를 등록하시면 Google 최신 AI의 심층 맞춤 답변을 실시간으로 받으실 수 있습니다! 🔑'
            });
            return;
        }

        try {
            const geminiReply = await callGeminiAPI(apiKey, userMessage, history, context);
            sendJson(res, 200, { success: true, reply: geminiReply, isFallback: false });
        } catch (err) {
            console.error('Gemini API 연동 에러:', err.message);
            sendJson(res, 502, { success: false, error: 'AI 응답 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' });
        }
        return;
    }

    // 3-1) 이메일 인증코드 발송 엔드포인트 (/api/auth/email-code)
    if (reqPath === '/api/auth/email-code' && method === 'POST') {
        const limit = checkEmailCodeIpLimit(getClientIp(req));
        if (!limit.allowed) {
            res.setHeader('Retry-After', String(limit.retryAfter));
            sendJson(res, 429, { success: false, error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.', retryAfter: limit.retryAfter });
            return;
        }
        const payload = await readJsonBody(req);
        const result = await requestEmailCode({ email: payload.email });
        const status = result.status || (result.success ? 200 : 400);
        const response = { ...result };
        delete response.status;
        if (status === 429 && result.retryAfter) res.setHeader('Retry-After', String(result.retryAfter));
        sendJson(res, status, response);
        return;
    }

    // 3) 회원가입 엔드포인트 (/api/auth/register)
    if (reqPath === '/api/auth/register' && method === 'POST') {
        const payload = await readJsonBody(req);
        const result = registerUser({
            email: payload.email,
            password: payload.password,
            name: payload.name,
            age: payload.age,
            gender: payload.gender,
            themes: payload.themes,
            companion: payload.companion,
            emailCode: payload.emailCode || payload.code
        });
        sendJson(res, result.success ? 200 : 400, result);
        return;
    }

    // 4) 로그인 엔드포인트 (/api/auth/login)
    if (reqPath === '/api/auth/login' && method === 'POST') {
        const payload = await readJsonBody(req);
        const result = loginUser(payload.idOrEmail || payload.email || payload.username, payload.password);
        sendJson(res, result.success ? 200 : 400, result);
        return;
    }

    // 5) Google 간편가입 / 로그인 엔드포인트 (/api/auth/google) - 서버에서 Google 토큰 검증
    if (reqPath === '/api/auth/google' && method === 'POST') {
        const payload = await readJsonBody(req);
        const verified = await verifyGoogleProof({ idToken: payload.idToken, accessToken: payload.accessToken });
        if (!verified.success) {
            sendJson(res, 401, { success: false, error: verified.error || 'Google 인증에 실패했습니다.' });
            return;
        }
        const result = googleAuth(verified.profile, { age: payload.age, gender: payload.gender, themes: payload.themes });
        sendJson(res, result.success ? 200 : 400, result);
        return;
    }

    // 6) 내 프로필 조회 (/api/auth/me) 및 업데이트 (/api/auth/profile) - 로그인한 본인만
    if (reqPath === '/api/auth/me' && method === 'GET') {
        const user = requireUser(req, res);
        if (!user) return;
        sendJson(res, 200, { success: true, user });
        return;
    }
    if (reqPath === '/api/auth/profile' && method === 'POST') {
        const user = requireUser(req, res);
        if (!user) return;
        const payload = await readJsonBody(req);
        const result = updateUserProfile(user.id, payload);
        sendJson(res, result.success ? 200 : 400, result);
        return;
    }

    // 7) 관리자 사용자 통계 엔드포인트 (/api/admin/stats) - 관리자만
    if (reqPath === '/api/admin/stats' && method === 'GET') {
        const admin = requireUser(req, res, { adminOnly: true });
        if (!admin) return;
        sendJson(res, 200, getAdminStats());
        return;
    }

    // 8) 인증 설정 정보 엔드포인트 (/api/auth/config)
    if (reqPath === '/api/auth/config' && method === 'GET') {
        sendJson(res, 200, {
            googleClientId: process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID,
            emailVerification: {
                available: isEmailVerificationAvailable(),
                provider: getEmailVerificationProvider()
            }
        });
        return;
    }

    // 9) 관광지 이미지 스마트 서빙 엔드포인트 (/api/spot-image?id=...&name=...)
    if (reqPath === '/api/spot-image' && method === 'GET') {
        serveSpotImage(req, res, query);
        return;
    }

    // 10) 정적 파일 서비스 (허용된 파일/디렉터리만)
    if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { success: false, error: '허용되지 않은 요청 방식입니다.' });
        return;
    }

    const staticPath = reqPath === '/' ? '/index.html' : reqPath;
    if (!isAllowedStaticPath(staticPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
    }

    const filePath = path.resolve(PUBLIC_DIR, '.' + staticPath);
    if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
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
        if (method === 'HEAD') {
            res.end();
            return;
        }
        fs.createReadStream(filePath).on('error', () => res.destroy()).pipe(res);
    });
}

const server = http.createServer((req, res) => {
    handleRequest(req, res).catch(err => {
        const status = err.statusCode || 500;
        if (status >= 500) console.error('서버 요청 처리 오류:', err);
        if (!res.headersSent) {
            sendJson(res, status, {
                success: false,
                error: status === 413 ? '요청 본문이 너무 큽니다.'
                    : status === 400 ? (err.message || '잘못된 요청입니다.')
                    : '서버 오류가 발생했습니다.'
            });
        } else {
            res.end();
        }
    });
});

if (require.main === module) {
    server.listen(PORT, () => {
        const url = `http://localhost:${PORT}`;
        console.log('========================================================');
        console.log('🍊 제주 실시간 스마트 관광 큐레이터 웹 서버 구동 완료');
        console.log(`📍 기상청 관측소: 제주도 4대 지점(184, 185, 188, 189) 연동`);
        console.log(`🤖 Gemini AI 챗봇 모듈 (chatbot.js) 로드 완료`);
        const mailProvider = getEmailVerificationProvider();
        console.log(mailProvider
            ? `✉️ 이메일 인증코드 발송: ${mailProvider} 연동됨`
            : '✉️ 이메일 인증코드 발송: 미설정 (BREVO_API_KEY 또는 RESEND_API_KEY 필요)');
        console.log(`🌐 서버 주소: ${url}`);
        console.log('※ 서버를 종료하려면 [Ctrl + C]를 누르세요.');
        console.log('========================================================');

        // 로컬에서 직접 실행할 때만 기본 브라우저를 엽니다. (Render 등 서버 환경에서는 열지 않음)
        if (!process.env.RENDER && process.env.NODE_ENV !== 'production') {
            const startCmd = process.platform === 'win32' ? `start "" "${url}"` : (process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`);
            exec(startCmd, () => {});
        }
    });
}

module.exports = { server, parseKmaStationLine, fetchJejuWeather };
