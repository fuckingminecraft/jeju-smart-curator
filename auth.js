/**
 * 제주 실시간 스마트 관광 큐레이터 - 회원가입/인증 및 관리자 통계 모듈
 * (Google 간편가입/로그인, 일반 가입, admin 관리자 통계)
 *
 * 보안 원칙
 * - 비밀번호는 scrypt 해시로만 저장합니다. (기존 평문 해시는 로그인 성공 시 자동 전환)
 * - 로그인 성공 시 HMAC 서명 세션 토큰을 발급하고, 서버는 토큰으로 사용자를 식별합니다.
 * - Google 로그인은 클라이언트가 보낸 이메일을 믿지 않고 Google 토큰을 서버에서 검증합니다.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'users.json');
const DEFAULT_GOOGLE_CLIENT_ID = '612435353284-cqpkrenvvrin1b1neubtd7igoceurbtj.apps.googleusercontent.com';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SCRYPT_KEY_LEN = 64;

function getNowString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function createId(prefix) {
    return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(String(password), salt, SCRYPT_KEY_LEN).toString('hex');
    return `scrypt:${salt}:${hash}`;
}

/**
 * 저장된 비밀번호와 입력 비밀번호 비교
 * - scrypt 해시: 타이밍 안전 비교
 * - 과거 평문 저장값: 비교 후 로그인 성공 시 해시로 교체(needsRehash)
 */
function verifyPassword(password, stored) {
    if (typeof stored !== 'string' || stored.length === 0) {
        return { ok: false, needsRehash: false };
    }

    if (stored.startsWith('scrypt:')) {
        const parts = stored.split(':');
        if (parts.length !== 3) return { ok: false, needsRehash: false };
        const salt = parts[1];
        const expected = Buffer.from(parts[2], 'hex');
        if (expected.length !== SCRYPT_KEY_LEN) return { ok: false, needsRehash: false };
        try {
            const actual = crypto.scryptSync(String(password), salt, SCRYPT_KEY_LEN);
            return { ok: crypto.timingSafeEqual(actual, expected), needsRehash: false };
        } catch (e) {
            return { ok: false, needsRehash: false };
        }
    }

    // 레거시 평문 비밀번호 (다음 로그인 시 자동 해시 전환)
    const a = Buffer.from(stored, 'utf8');
    const b = Buffer.from(String(password), 'utf8');
    const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { ok, needsRehash: ok };
}

function toSafeUser(user) {
    const { passwordHash, ...safeUser } = user;
    return safeUser;
}

// 초기 관리자 계정 생성 함수 (더미 사용자 없이 실제 가입자만 누적)
function getInitialData() {
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin';
    return {
        users: [
            {
                id: 'admin',
                username: 'admin',
                passwordHash: hashPassword(adminPassword),
                name: '시스템 관리자',
                email: 'admin@jeju-curator.kr',
                age: 30,
                gender: 'M',
                themes: ['자연/힐링', '문화/전시'],
                role: 'admin',
                provider: 'local',
                onboardingCompleted: true,
                createdAt: getNowString(),
                lastLoginAt: getNowString()
            }
        ],
        accessLogs: []
    };
}

// DB 파일 로드
function loadDB() {
    try {
        if (fs.existsSync(DB_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
            if (parsed && typeof parsed === 'object' && Array.isArray(parsed.users)) {
                return parsed;
            }
            console.error('DB 파일 형식이 올바르지 않아 초기화합니다.');
        }
    } catch (e) {
        console.error('DB 파일 읽기 오류, 초기화 진행:', e.message);
    }
    const initial = getInitialData();
    saveDB(initial);
    return initial;
}

// DB 파일 저장 (임시 파일에 쓴 뒤 교체해 중간 손상 방지)
function saveDB(data) {
    try {
        const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
        fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
        fs.renameSync(tmpFile, DB_FILE);
    } catch (e) {
        console.error('DB 파일 저장 실패:', e.message);
    }
}

/* --------------------------------------------------------------------------
 * 세션 토큰 (HMAC-SHA256 서명, 서버 비밀키는 환경변수 또는 DB에 보관)
 * ------------------------------------------------------------------------ */
function getSessionSecret(db) {
    if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
    if (!db.sessionSecret) {
        db.sessionSecret = crypto.randomBytes(32).toString('hex');
        saveDB(db);
    }
    return db.sessionSecret;
}

function base64UrlEncode(input) {
    return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function signPayload(payload, secret) {
    return crypto.createHmac('sha256', secret).update(payload).digest('base64')
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function issueToken(user, db) {
    const database = db || loadDB();
    const payload = base64UrlEncode(JSON.stringify({ uid: String(user.id), exp: Date.now() + SESSION_TTL_MS }));
    const signature = signPayload(payload, getSessionSecret(database));
    return `${payload}.${signature}`;
}

/**
 * Authorization: Bearer <token> 값에서 사용자를 복원합니다. 실패 시 null
 */
function getUserByToken(token) {
    if (typeof token !== 'string') return null;
    const dot = token.indexOf('.');
    if (dot <= 0 || dot === token.length - 1) return null;

    const payload = token.slice(0, dot);
    const signature = token.slice(dot + 1);

    const db = loadDB();
    const expected = signPayload(payload, getSessionSecret(db));
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    let data;
    try {
        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
        data = JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'));
    } catch (e) {
        return null;
    }
    if (!data || typeof data.uid !== 'string' || typeof data.exp !== 'number') return null;
    if (data.exp < Date.now()) return null;

    const user = (db.users || []).find(u => String(u.id) === data.uid);
    return user ? toSafeUser(user) : null;
}

/* --------------------------------------------------------------------------
 * 회원가입 / 로그인
 * ------------------------------------------------------------------------ */
/**
 * 일반 회원가입 (이미 등록된 계정 + 올바른 비밀번호면 기존 프로필을 보존하여 로그인)
 */
function registerUser({ email, password, name, age, gender, themes, companion } = {}) {
    const db = loadDB();
    const cleanEmail = (typeof email === 'string' ? email : '').trim().toLowerCase();
    const inputPw = (typeof password === 'string' ? password : '').trim();

    if (!cleanEmail || !inputPw) {
        return { success: false, error: '이메일과 비밀번호를 입력해주세요.' };
    }
    if (inputPw.length < 4) {
        return { success: false, error: '비밀번호는 4자 이상으로 설정해주세요.' };
    }
    if (inputPw.length > 128) {
        return { success: false, error: '비밀번호가 너무 깁니다.' };
    }
    if (cleanEmail === 'admin' || cleanEmail === 'admin@jeju-curator.kr') {
        return { success: false, error: 'admin 아이디는 관리자 전용입니다.' };
    }

    const existingUser = db.users.find(u =>
        String(u.email || '').toLowerCase() === cleanEmail ||
        String(u.username || '').toLowerCase() === cleanEmail
    );

    if (existingUser) {
        if (!existingUser.passwordHash) {
            return { success: false, error: 'Google 간편로그인으로 가입된 계정입니다. Google 로그인을 이용해주세요.' };
        }
        const check = verifyPassword(inputPw, existingUser.passwordHash);
        if (!check.ok) {
            return { success: false, error: '이미 등록된 계정입니다. 비밀번호가 올바르지 않습니다.' };
        }
        if (check.needsRehash) existingUser.passwordHash = hashPassword(inputPw);
        existingUser.lastLoginAt = getNowString();
        saveDB(db);
        return { success: true, user: toSafeUser(existingUser), token: issueToken(existingUser, db), isExisting: true, isNew: false };
    }

    const newUser = {
        id: createId('usr'),
        username: cleanEmail.split('@')[0] || cleanEmail,
        email: cleanEmail,
        passwordHash: hashPassword(inputPw),
        name: (typeof name === 'string' && name.trim() ? name.trim() : (cleanEmail.split('@')[0] || '제주 여행자')).slice(0, 40),
        age: parseInt(age, 10) || 20,
        gender: gender === 'M' ? 'M' : 'W',
        themes: pickInitialThemes(themes),
        companion: typeof companion === 'string' && companion.trim() ? companion.trim().slice(0, 20) : '혼자',
        role: 'user',
        provider: 'local',
        onboardingCompleted: false,
        createdAt: getNowString(),
        lastLoginAt: getNowString()
    };

    db.users.push(newUser);
    saveDB(db);

    return { success: true, user: toSafeUser(newUser), token: issueToken(newUser, db), isExisting: false, isNew: true };
}

/**
 * 로그인 (일반 사용자 및 관리자 모두 저장된 해시로 검증)
 */
function loginUser(idOrEmail, password) {
    const db = loadDB();
    const cleanId = (typeof idOrEmail === 'string' ? idOrEmail : '').trim().toLowerCase();
    const inputPw = (typeof password === 'string' ? password : '').trim();

    if (!cleanId || !inputPw) {
        return { success: false, error: '아이디(이메일)와 비밀번호를 입력해주세요.' };
    }

    const user = db.users.find(u =>
        String(u.email || '').toLowerCase() === cleanId ||
        String(u.username || '').toLowerCase() === cleanId
    );
    if (!user) {
        return { success: false, error: '존재하지 않는 사용자 계정입니다.' };
    }
    if (!user.passwordHash) {
        return { success: false, error: 'Google 간편로그인으로 가입된 계정입니다. Google 로그인을 이용해주세요.' };
    }

    const check = verifyPassword(inputPw, user.passwordHash);
    if (!check.ok) {
        return { success: false, error: '비밀번호가 올바르지 않습니다.' };
    }
    if (check.needsRehash) user.passwordHash = hashPassword(inputPw);

    user.lastLoginAt = getNowString();
    saveDB(db);

    return { success: true, user: toSafeUser(user), token: issueToken(user, db) };
}

/**
 * Google 간편 회원가입 / 로그인 (반드시 verifyGoogleProof로 검증된 프로필만 전달)
 */
function googleAuth(profile = {}, { age, gender, themes } = {}) {
    const db = loadDB();
    const cleanEmail = (typeof profile.email === 'string' ? profile.email : '').trim().toLowerCase();

    if (!cleanEmail) {
        return { success: false, error: '구글 이메일 정보가 유효하지 않습니다.' };
    }

    const picture = typeof profile.picture === 'string' ? profile.picture.slice(0, 500) : '';
    const name = typeof profile.name === 'string' ? profile.name.trim().slice(0, 40) : '';
    let user = db.users.find(u => String(u.email || '').toLowerCase() === cleanEmail);

    if (user) {
        user.lastLoginAt = getNowString();
        if (picture) user.picture = picture;
        saveDB(db);
        return { success: true, user: toSafeUser(user), token: issueToken(user, db), isNew: false, isExisting: true };
    }

    const newUser = {
        id: createId('usr_g'),
        username: cleanEmail.split('@')[0],
        email: cleanEmail,
        passwordHash: '',
        name: name || cleanEmail.split('@')[0] || '구글 여행자',
        picture,
        age: parseInt(age, 10) || 20,
        gender: gender === 'M' ? 'M' : 'W',
        themes: pickInitialThemes(themes),
        role: 'user',
        provider: 'google',
        onboardingCompleted: false,
        createdAt: getNowString(),
        lastLoginAt: getNowString()
    };

    db.users.push(newUser);
    saveDB(db);

    return { success: true, user: toSafeUser(newUser), token: issueToken(newUser, db), isNew: true };
}

function pickInitialThemes(themes) {
    const cleaned = sanitizeThemes(themes);
    return cleaned.length > 0 ? cleaned : ['자연/힐링', '카페/맛집', '해변/포토존'];
}

function sanitizeThemes(themes) {
    if (!Array.isArray(themes)) return [];
    return themes
        .filter(t => typeof t === 'string')
        .map(t => t.trim())
        .filter(Boolean)
        .map(t => t.slice(0, 30))
        .filter((t, i, arr) => arr.indexOf(t) === i)
        .slice(0, 10);
}

/**
 * 사용자 프로필 및 온보딩 정보 업데이트 (세션으로 확인된 본인 계정만 수정)
 * role, provider, email, id 등 권한 관련 필드는 절대 클라이언트 값으로 바꾸지 않습니다.
 */
function updateUserProfile(userId, payload = {}) {
    const db = loadDB();
    const user = db.users.find(u => String(u.id) === String(userId));
    if (!user) {
        return { success: false, error: '사용자를 찾을 수 없습니다.' };
    }

    const { name, age, gender, themes, travelStyle, companion } = payload || {};
    if (typeof name === 'string' && name.trim()) user.name = name.trim().slice(0, 40);
    if (age !== undefined && age !== null && age !== '') {
        const parsedAge = parseInt(age, 10);
        if (Number.isFinite(parsedAge) && parsedAge >= 1 && parsedAge <= 120) user.age = parsedAge;
    }
    if (gender === 'W' || gender === 'M') user.gender = gender;
    if (Array.isArray(themes)) user.themes = sanitizeThemes(themes);
    if (typeof travelStyle === 'string' && travelStyle.trim()) user.travelStyle = travelStyle.trim().slice(0, 40);
    if (typeof companion === 'string' && companion.trim()) user.companion = companion.trim().slice(0, 20);
    user.onboardingCompleted = true;
    user.lastLoginAt = getNowString();

    saveDB(db);
    return { success: true, user: toSafeUser(user) };
}

/* --------------------------------------------------------------------------
 * Google 토큰 서버 검증
 * ------------------------------------------------------------------------ */
function httpsGetJson(url, headers = {}) {
    return new Promise((resolve) => {
        const req = https.get(url, { headers, timeout: 5000 }, (resp) => {
            let raw = '';
            resp.setEncoding('utf8');
            resp.on('data', chunk => { raw += chunk; });
            resp.on('end', () => {
                if (resp.statusCode !== 200) return resolve(null);
                try {
                    resolve(JSON.parse(raw));
                } catch (e) {
                    resolve(null);
                }
            });
        });
        req.on('error', () => resolve(null));
        req.on('timeout', () => {
            req.destroy();
            resolve(null);
        });
    });
}

/**
 * Google ID 토큰 또는 OAuth2 액세스 토큰을 Google 서버에서 검증합니다.
 */
async function verifyGoogleProof({ idToken, accessToken } = {}) {
    const expectedAud = process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID;
    const invalid = { success: false, error: 'Google 인증 정보를 확인할 수 없습니다. 다시 시도해주세요.' };

    if (typeof idToken === 'string' && idToken.trim()) {
        const info = await httpsGetJson('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken.trim()));
        if (!info || String(info.aud || '') !== expectedAud) return invalid;
        const iss = String(info.iss || '');
        if (iss && iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') return invalid;
        const verified = info.email_verified === true || info.email_verified === 'true' || info.verified_email === true;
        if (!info.email || !verified) return { success: false, error: '이메일이 확인된 Google 계정만 이용할 수 있습니다.' };
        return { success: true, profile: { email: String(info.email), name: info.name || '', picture: info.picture || '' } };
    }

    if (typeof accessToken === 'string' && accessToken.trim()) {
        const token = accessToken.trim();
        const info = await httpsGetJson('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token));
        if (!info || String(info.aud || info.audience || '') !== expectedAud) return invalid;
        if (info.expires_in !== undefined && Number(info.expires_in) <= 0) return invalid;
        const profile = await httpsGetJson('https://www.googleapis.com/oauth2/v3/userinfo', { Authorization: `Bearer ${token}` });
        const verified = profile && (profile.email_verified === true || profile.email_verified === 'true');
        if (!profile || !profile.email || !verified) return invalid;
        return { success: true, profile: { email: String(profile.email), name: profile.name || '', picture: profile.picture || '' } };
    }

    return { success: false, error: 'Google 인증 정보가 없습니다.' };
}

/**
 * 관리자용 사용자 통계 데이터 집계
 */
function getAdminStats() {
    const db = loadDB();
    const users = db.users || [];

    const totalUsers = users.length;
    const adminCount = users.filter(u => u.role === 'admin' || u.id === 'admin' || u.username === 'admin').length;
    const normalUsers = users.filter(u => u.role !== 'admin' && u.id !== 'admin' && u.username !== 'admin');

    // 가입 수단별
    const googleUsers = users.filter(u => u.provider === 'google').length;
    const localUsers = users.filter(u => u.provider === 'local' || !u.provider).length;

    // 연령대별 분포
    const ageDistribution = {
        '10대': 0, '20대': 0, '30대': 0, '40대': 0, '50대': 0, '60대 이상': 0
    };
    users.forEach(u => {
        const age = parseInt(u.age, 10) || 20;
        if (age < 20) ageDistribution['10대']++;
        else if (age < 30) ageDistribution['20대']++;
        else if (age < 40) ageDistribution['30대']++;
        else if (age < 50) ageDistribution['40대']++;
        else if (age < 60) ageDistribution['50대']++;
        else ageDistribution['60대 이상']++;
    });

    // 성별 분포
    const genderDistribution = {
        '여성(W)': users.filter(u => u.gender === 'W').length,
        '남성(M)': users.filter(u => u.gender === 'M').length
    };

    // 선호 테마 순위
    const themeCounts = {};
    users.forEach(u => {
        if (Array.isArray(u.themes)) {
            u.themes.forEach(t => {
                themeCounts[t] = (themeCounts[t] || 0) + 1;
            });
        }
    });

    const sortedThemes = Object.entries(themeCounts)
        .map(([name, count]) => ({ name, count, percent: Math.round((count / Math.max(1, totalUsers)) * 100) || 0 }))
        .sort((a, b) => b.count - a.count);

    // 최근 가입 회원 목록 (비밀번호 제외)
    const recentUsers = [...users]
        .reverse()
        .map(u => ({
            id: u.id || u.username,
            name: u.name || u.username || '여행자',
            email: u.email || '-',
            age: parseInt(u.age, 10) || 20,
            gender: u.gender || 'W',
            themes: Array.isArray(u.themes) ? u.themes : [],
            companion: u.companion || '혼자',
            role: u.role || (u.id === 'admin' ? 'admin' : 'user'),
            provider: u.provider || 'local',
            createdAt: u.createdAt || '-',
            lastLoginAt: u.lastLoginAt || '-'
        }));

    // 오늘 실제 로그인/활동 사용자 수 (실제 타임스탬프 기준, 값을 임의로 보정하지 않음)
    const todayStr = getNowString().slice(0, 10);
    const todayActiveUsers = users.filter(u => typeof u.lastLoginAt === 'string' && u.lastLoginAt.startsWith(todayStr)).length;

    return {
        success: true,
        summary: {
            totalUsers,
            normalUsersCount: normalUsers.length,
            adminCount,
            googleUsers,
            localUsers,
            todayActiveUsers,
            generatedAt: getNowString()
        },
        ageDistribution,
        genderDistribution,
        topThemes: sortedThemes,
        recentUsers
    };
}

module.exports = {
    registerUser,
    loginUser,
    googleAuth,
    updateUserProfile,
    getAdminStats,
    verifyGoogleProof,
    getUserByToken
};
