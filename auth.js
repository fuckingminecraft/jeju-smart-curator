/**
 * 제주 실시간 스마트 관광 큐레이터 - 회원가입/인증 및 관리자 통계 모듈
 * (Google 간편가입/로그인, 일반 가입, admin/admin 관리자 통계)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, 'users.json');

// 초기 관리자 계정 생성 함수 (더미 사용자 없이 실제 가입자만 누적)
function getInitialData() {
    return {
        users: [
            {
                id: 'admin',
                username: 'admin',
                passwordHash: 'admin', // 관리자 기본 비밀번호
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
            const content = fs.readFileSync(DB_FILE, 'utf-8');
            return JSON.parse(content);
        }
    } catch (e) {
        console.error('DB 파일 읽기 오류, 초기화 진행:', e.message);
    }
    const initial = getInitialData();
    saveDB(initial);
    return initial;
}

// DB 파일 저장
function saveDB(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
        console.error('DB 파일 저장 실패:', e.message);
    }
}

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

/**
 * 일반 회원가입 (이미 등록된 계정인 경우 기존 프로필을 완벽 보존하여 자동 로그인)
 */
function registerUser({ email, password, name, age, gender, themes, companion }) {
    const db = loadDB();
    const cleanEmail = (email || '').trim().toLowerCase();
    const inputPw = (password || '').trim();
    
    if (!cleanEmail || !inputPw) {
        return { success: false, error: '이메일과 비밀번호를 입력해주세요.' };
    }

    if (cleanEmail === 'admin') {
        return { success: false, error: 'admin 아이디는 관리자 전용입니다.' };
    }

    // 이미 가입된 사용자인지 확인
    const existingUser = db.users.find(u => u.email.toLowerCase() === cleanEmail || (u.username && u.username.toLowerCase() === cleanEmail));
    if (existingUser) {
        // 비밀번호 검증 (기존 비밀번호가 설정된 경우)
        if (existingUser.passwordHash && existingUser.passwordHash !== inputPw) {
            return { success: false, error: '이미 등록된 계정입니다. 해당 계정의 올바른 비밀번호를 입력해주세요.' };
        }
        // 비밀번호 일치 -> 기존 프로필(이름, 연령, 성별, 테마 등) 완벽 보존 후 로그인 처리
        existingUser.lastLoginAt = getNowString();
        saveDB(db);
        const { passwordHash, ...safeUser } = existingUser;
        return { success: true, user: safeUser, isExisting: true, isNew: false };
    }

    // 신규 회원 생성
    const newUser = {
        id: 'usr_' + Date.now(),
        username: cleanEmail.split('@')[0] || cleanEmail,
        email: cleanEmail,
        passwordHash: inputPw,
        name: (name || cleanEmail.split('@')[0] || '제주 여행자').trim(),
        age: parseInt(age, 10) || 20,
        gender: gender || 'W',
        themes: Array.isArray(themes) && themes.length > 0 ? themes : ['자연/힐링', '카페/맛집', '해변/포토존'],
        companion: companion || '혼자',
        role: 'user',
        provider: 'local',
        onboardingCompleted: false,
        createdAt: getNowString(),
        lastLoginAt: getNowString()
    };

    db.users.push(newUser);
    saveDB(db);

    const { passwordHash, ...safeUser } = newUser;
    return { success: true, user: safeUser, isExisting: false, isNew: true };
}

/**
 * 로그인 (일반 사용자 및 admin/admin 관리자)
 */
function loginUser(idOrEmail, password) {
    const db = loadDB();
    const cleanId = (idOrEmail || '').trim().toLowerCase();
    const inputPw = (password || '').trim();

    // 1. 관리자 계정 특별 체크 (id: admin, pw: admin)
    if ((cleanId === 'admin' || cleanId === 'admin@jeju-curator.kr') && inputPw === 'admin') {
        const adminUser = db.users.find(u => u.id === 'admin') || {
            id: 'admin',
            username: 'admin',
            name: '시스템 관리자',
            email: 'admin@jeju-curator.kr',
            age: 30,
            gender: 'M',
            themes: ['자연/힐링', '문화/전시'],
            role: 'admin',
            provider: 'local'
        };
        adminUser.lastLoginAt = getNowString();
        saveDB(db);

        const { passwordHash, ...safeAdmin } = adminUser;
        return { success: true, user: safeAdmin };
    }

    // 2. 일반 사용자 조회
    const user = db.users.find(u => u.email.toLowerCase() === cleanId || (u.username && u.username.toLowerCase() === cleanId));
    if (!user) {
        return { success: false, error: '존재하지 않는 사용자 계정입니다.' };
    }

    if (user.passwordHash !== inputPw) {
        return { success: false, error: '비밀번호가 올바르지 않습니다.' };
    }

    user.lastLoginAt = getNowString();
    saveDB(db);

    const { passwordHash, ...safeUser } = user;
    return { success: true, user: safeUser };
}

/**
 * Google 원클릭 간편 회원가입 / 로그인
 */
function googleAuth({ email, name, picture, age, gender, themes }) {
    const db = loadDB();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail) {
        return { success: false, error: '구글 이메일 정보가 유효하지 않습니다.' };
    }

    let user = db.users.find(u => u.email.toLowerCase() === cleanEmail);

    if (user) {
        // 기존 회원 -> 로그인 처리 (기존 프로필 완벽 보존)
        user.lastLoginAt = getNowString();
        if (picture) user.picture = picture;
        saveDB(db);
        const { passwordHash, ...safeUser } = user;
        return { success: true, user: safeUser, isNew: false, isExisting: true };
    }

    // 신규 회원 -> 구글 정보 기반 자동 가입
    const newUser = {
        id: 'usr_g_' + Date.now(),
        username: cleanEmail.split('@')[0],
        email: cleanEmail,
        passwordHash: '',
        name: name || cleanEmail.split('@')[0] || '구글 여행자',
        picture: picture || '',
        age: parseInt(age, 10) || 20,
        gender: gender || 'W',
        themes: Array.isArray(themes) && themes.length > 0 ? themes : ['자연/힐링', '카페/맛집', '해변/포토존'],
        role: 'user',
        provider: 'google',
        onboardingCompleted: false,
        createdAt: getNowString(),
        lastLoginAt: getNowString()
    };

    db.users.push(newUser);
    saveDB(db);

    const { passwordHash, ...safeUser } = newUser;
    return { success: true, user: safeUser, isNew: true };
}

/**
 * 사용자 프로필 및 온보딩 정보 업데이트 (ID/Email/Username 복합 매칭 및 무중단 동기화)
 */
function updateUserProfile(idOrEmail, payload = {}) {
    const db = loadDB();
    const { id, email, username, name, age, gender, themes, travelStyle, companion, role, provider } = payload;
    
    const targetId = (id || idOrEmail || '').toString().trim().toLowerCase();
    const targetEmail = (email || idOrEmail || '').toString().trim().toLowerCase();
    const targetUsername = (username || idOrEmail || '').toString().trim().toLowerCase();

    let user = db.users.find(u => 
        (u.id && u.id.toString().toLowerCase() === targetId) ||
        (u.email && u.email.toLowerCase() === targetEmail) ||
        (u.username && u.username.toLowerCase() === targetUsername)
    );

    // 만약 서버 재시작 또는 호스팅 환경 등으로 메모리/DB에 유저가 없는 경우 즉시 자동 복원/생성
    if (!user) {
        const finalEmail = targetEmail || `${targetUsername || 'user_' + Date.now()}@jeju-curator.kr`;
        user = {
            id: id || `usr_${Date.now()}`,
            username: username || targetUsername || finalEmail.split('@')[0],
            passwordHash: '',
            name: (name || targetUsername || '제주 여행자').trim(),
            email: finalEmail,
            age: parseInt(age, 10) || 20,
            gender: gender || 'W',
            themes: Array.isArray(themes) ? themes : ['자연/힐링'],
            role: (targetUsername === 'admin' || targetId === 'admin') ? 'admin' : (role || 'user'),
            provider: provider || (finalEmail.includes('gmail') ? 'google' : 'local'),
            companion: companion || '혼자',
            onboardingCompleted: true,
            createdAt: getNowString(),
            lastLoginAt: getNowString()
        };
        db.users.push(user);
    } else {
        if (name) user.name = name.trim();
        if (age) user.age = parseInt(age, 10);
        if (gender) user.gender = gender;
        if (Array.isArray(themes)) user.themes = themes;
        if (travelStyle) user.travelStyle = travelStyle;
        if (companion) user.companion = companion;
        user.onboardingCompleted = true;
        user.lastLoginAt = getNowString();
    }

    saveDB(db);

    const { passwordHash, ...safeUser } = user;
    return { success: true, user: safeUser };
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
            createdAt: u.createdAt || getNowString(),
            lastLoginAt: u.lastLoginAt || getNowString()
        }));

    // 오늘 실제 로그인/활동 사용자 수 (실제 타임스탬프 기준)
    const todayStr = getNowString().slice(0, 10);
    const todayActiveUsers = users.filter(u => u.lastLoginAt && u.lastLoginAt.startsWith(todayStr)).length;

    return {
        success: true,
        summary: {
            totalUsers,
            normalUsersCount: normalUsers.length,
            adminCount,
            googleUsers,
            localUsers,
            todayActiveUsers: Math.max(1, todayActiveUsers),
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
    getAdminStats
};
