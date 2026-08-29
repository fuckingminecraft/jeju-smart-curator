/**
 * 제주 실시간 스마트 관광 큐레이터 - 회원가입/인증 및 관리자 통계 모듈
 * (Google 간편가입/로그인, 일반 가입, admin/admin 관리자 통계)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, 'users.json');

// 초기 기본 사용자 및 관리자 계정 생성 함수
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
                createdAt: '2026-08-01 09:00:00',
                lastLoginAt: '2026-08-29 16:30:00'
            },
            {
                id: 'usr_g_101',
                username: 'jeju_traveler',
                passwordHash: '',
                name: '김서연',
                email: 'seoyeon.jeju@gmail.com',
                age: 20,
                gender: 'W',
                themes: ['카페/맛집', '해변/포토존', '문화/전시'],
                role: 'user',
                provider: 'google',
                createdAt: '2026-08-15 14:20:10',
                lastLoginAt: '2026-08-29 11:15:22'
            },
            {
                id: 'usr_g_102',
                username: 'island_explorer',
                passwordHash: '',
                name: '이민호',
                email: 'minho.explorer@gmail.com',
                age: 30,
                gender: 'M',
                themes: ['등산/자연', '자연/힐링'],
                role: 'user',
                provider: 'google',
                createdAt: '2026-08-18 10:05:40',
                lastLoginAt: '2026-08-28 19:40:00'
            },
            {
                id: 'usr_l_103',
                username: 'park_family',
                passwordHash: '1234',
                name: '박준혁',
                email: 'junhyuk@naver.com',
                age: 40,
                gender: 'M',
                themes: ['체험/테마파크', '자연/힐링', '쇼핑/먹거리'],
                role: 'user',
                provider: 'local',
                createdAt: '2026-08-20 16:30:00',
                lastLoginAt: '2026-08-27 15:10:30'
            },
            {
                id: 'usr_l_104',
                username: 'healing_jeju',
                passwordHash: '1234',
                name: '최영희',
                email: 'healing_jeju@daum.net',
                age: 50,
                gender: 'W',
                themes: ['자연/힐링', '문화/전시'],
                role: 'user',
                provider: 'local',
                createdAt: '2026-08-22 09:12:00',
                lastLoginAt: '2026-08-29 08:30:00'
            },
            {
                id: 'usr_g_105',
                username: 'student_jeju',
                passwordHash: '',
                name: '정지훈',
                email: 'jihoon.jeju@gmail.com',
                age: 10,
                gender: 'M',
                themes: ['해변/포토존', '체험/테마파크'],
                role: 'user',
                provider: 'google',
                createdAt: '2026-08-25 18:22:00',
                lastLoginAt: '2026-08-29 14:05:00'
            }
        ],
        accessLogs: [
            { timestamp: '2026-08-29 16:00:00', action: 'visit', count: 124 }
        ]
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
 * 일반 회원가입
 */
function registerUser({ email, password, name, age, gender, themes }) {
    const db = loadDB();
    const cleanEmail = (email || '').trim().toLowerCase();
    
    if (!cleanEmail || !password || !name) {
        return { success: false, error: '이메일, 비밀번호, 이름을 모두 입력해주세요.' };
    }

    if (cleanEmail === 'admin' || db.users.some(u => u.email === cleanEmail || u.username === cleanEmail)) {
        return { success: false, error: '이미 사용 중인 이메일 또는 아이디입니다.' };
    }

    const newUser = {
        id: 'usr_' + Date.now(),
        username: cleanEmail.split('@')[0] || cleanEmail,
        email: cleanEmail,
        passwordHash: password, // 비밀번호
        name: name.trim(),
        age: parseInt(age, 10) || 20,
        gender: gender || 'W',
        themes: Array.isArray(themes) && themes.length > 0 ? themes : ['자연/힐링'],
        role: 'user',
        provider: 'local',
        createdAt: getNowString(),
        lastLoginAt: getNowString()
    };

    db.users.push(newUser);
    saveDB(db);

    const { passwordHash, ...safeUser } = newUser;
    return { success: true, user: safeUser };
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
        // 기존 회원 -> 로그인 처리
        user.lastLoginAt = getNowString();
        if (picture) user.picture = picture;
        saveDB(db);
        const { passwordHash, ...safeUser } = user;
        return { success: true, user: safeUser, isNew: false };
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
 * 사용자 프로필 및 온보딩 정보 업데이트
 */
function updateUserProfile(idOrEmail, { name, age, gender, themes, travelStyle, companion }) {
    const db = loadDB();
    const cleanId = (idOrEmail || '').trim().toLowerCase();
    let user = db.users.find(u => u.id === cleanId || u.email.toLowerCase() === cleanId);
    if (!user) {
        return { success: false, error: '사용자를 찾을 수 없습니다.' };
    }
    if (name) user.name = name.trim();
    if (age) user.age = parseInt(age, 10);
    if (gender) user.gender = gender;
    if (Array.isArray(themes)) user.themes = themes;
    if (travelStyle) user.travelStyle = travelStyle;
    if (companion) user.companion = companion;
    user.onboardingCompleted = true;
    user.lastLoginAt = getNowString();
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
    const adminCount = users.filter(u => u.role === 'admin').length;
    const normalUsers = users.filter(u => u.role !== 'admin');
    
    // 가입 수단별
    const googleUsers = users.filter(u => u.provider === 'google').length;
    const localUsers = users.filter(u => u.provider === 'local').length;

    // 연령대별 분포
    const ageDistribution = {
        '10대': 0, '20대': 0, '30대': 0, '40대': 0, '50대': 0, '60대 이상': 0
    };
    users.forEach(u => {
        const age = u.age || 20;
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
        .map(([name, count]) => ({ name, count, percent: Math.round((count / totalUsers) * 100) || 0 }))
        .sort((a, b) => b.count - a.count);

    // 최근 가입 회원 목록 (비밀번호 제외)
    const recentUsers = [...users]
        .reverse()
        .map(u => ({
            id: u.id,
            name: u.name,
            email: u.email,
            age: u.age,
            gender: u.gender,
            themes: u.themes || [],
            role: u.role,
            provider: u.provider,
            createdAt: u.createdAt,
            lastLoginAt: u.lastLoginAt
        }));

    return {
        success: true,
        summary: {
            totalUsers,
            normalUsersCount: normalUsers.length,
            adminCount,
            googleUsers,
            localUsers,
            todayActiveUsers: Math.max(1, Math.round(totalUsers * 0.7)),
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
