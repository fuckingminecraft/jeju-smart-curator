# 🍊 제주 실시간 스마트 관광 큐레이터 (Jeju Smart Tourism Curator)

[![Node.js Version](https://img.shields.io/badge/Node.js-v18%2B-339933?logo=node.js)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900?logo=leaflet)](https://leafletjs.com/)
[![Gemini AI](https://img.shields.io/badge/Gemini_AI-2.5_Flash-4285F4?logo=google)](https://aistudio.google.com/)
[![KMA ASOS](https://img.shields.io/badge/KMA-Weather_API-005BAA)](https://apihub.kma.go.kr/)

> **기상청 위성·ASOS API × 권역별 실시간 혼잡도 × 인구통계 융합 쾌적도 연산 엔진 × Google Gemini AI 맞춤 여행 챗봇 '귤이 🍊'**

---

## 📌 프로젝트 소개 (Overview)

**제주 실시간 스마트 관광 큐레이터**는 제주도의 **기상청 실시간 기상 관측 데이터**(제주·고산·성산·서귀포 4대 관측소), 도로 교통 및 혼잡도, 그리고 여행자의 **인구통계(연령, 성별, 선호 테마)**를 실시간으로 결합 분석하여 제주도 대표 관광지 25곳의 **실시간 쾌적도 점수(0~100점)**를 연산하고 최적의 여행지를 맞춤 추천하는 웹 대시보드입니다.

우측 하단의 **AI 여행 비서 '귤이 🍊'**(Google Gemini)가 현재 제주의 실시간 날씨와 사용자 취향에 맞추어 맞춤형 여행 코스와 맛집을 대화형으로 안내합니다.

---

## ✨ 주요 기능 (Key Features)

1. **🌤️ 제주 4대 관측소 실시간 기상청 ASOS 연동**
   - 제주 북부(184), 서부 고산(185), 동부 성산(188), 남부 서귀포(189) 관측소 데이터 실시간 수집
   - 기온, 습도, 전운량(구름량), 날씨 영향도 실시간 표시
   - 날씨 상태에 따른 역동적 GIF 애니메이션 전환 (`sunny.gif`, `clouds.gif`, `rainny.gif`)

2. **📊 다차원 쾌적도 연산 엔진 (100점 만점 Comfort Scoring Engine)**
   - `기본 환경 (60%)`: 실시간 기상 적합도 (35%) + 권역별 쾌적·혼잡도 (25%)
   - `개인 맞춤 가산점 (40%)`: 선호 테마 일치 (+15점) + GPS 기준 거리별 (+10~0점) + 연령대 매칭 (+6점) + 성별 매칭 (+4점) + 동반자 매칭 (+5점)
   - 점수 등급별 색상 티어링 (85점 이상: 진한 초록 / 75~84점: 연초록 / 60~74점: 주황 / 60점 미만: 회색)

3. **🗺️ 인터랙티브 Leaflet 지도 & 대표 이미지 팝업**
   - 제주 전역 25개 관광지 점수 마커 표시 및 카드 하이라이트 연동
   - 마커 및 카드 클릭 시 **대표 이미지 썸네일** + **`[네이버 지도 내비 길찾기]`** + **`[상세정보]`** 원클릭 연동
   - 상단 여백 보정 및 자동 카메라 패닝으로 사진과 팝업이 잘림 없이 100% 온전하게 노출
   - `images/` 폴더에 관광지명 사진을 넣으면 자동으로 지도 팝업에 할당되는 스마트 이미지 서빙

4. **🍊 Gemini AI 제주 여행 챗봇 '귤이' & 🏛️ 'AI관광해설자' 모드**
   - **일반 모드**: 실시간 날씨 + 사용자 프로필 + 쾌적도 순위 Top 5를 주입한 초개인화 맞춤 코스 추천
   - **AI관광해설자 모드**: 유네스코 세계자연유산, 탐라국 전설, 화산 지질학, 설문대할망 설화, 해녀 문화 전문 해설
   - 최신 모델 자동 폴백 체인 (`gemini-2.0-flash` → `gemini-1.5-flash-latest` → `gemini-1.5-flash` → `gemini-1.5-pro`)
   - 마크다운 문법(글머리 기호, 굵은 글씨, 인용구 등) 정밀 렌더링 지원

5. **🔐 회원가입, Google OAuth2 간편 로그인 및 프로필 보존**
   - Google One-Tap / OAuth2 간편가입 및 일반 가입 지원
   - 재가입 시도 시에도 기존에 설정된 여행자 프로필과 취향 설정을 100% 안전하게 자동 복원
   - 관리자 계정(`admin`, 초기 비밀번호는 `ADMIN_PASSWORD` 환경변수 또는 기본 `admin`) 및 실시간 회원 통계 지표 대시보드 제공
   - 비밀번호는 scrypt 해시로 저장, 로그인 시 서명된 세션 토큰 발급, 관리자 통계·프로필 수정·챗봇은 서버에서 로그인 권한 검증

6. **⚡ Zero External Dependency**
   - 외부 무거운 프레임워크 없이 **순수 Node.js 내장 모듈**만으로 구동 (`npm install` 불필요)

---

## 🏛️ 시스템 아키텍처 (Architecture)

```
[ 기상청 ASOS API ]      [ Google Gemini API ]
        │                          │
        ▼ (HTTPS)                  ▼ (HTTPS)
┌──────────────────────────────────────────────┐
│       Node.js Local Server (server.js)       │
│  - /api/weather : 기상청 프록시 및 관측치 파싱    │
│  - /api/chat    : Gemini 챗봇 연동 (chatbot.js)│
│  - /api/auth/*  : 회원가입, 로그인, 관리자 통계 │
│  - /api/spot-image : 스마트 로컬 이미지 서빙    │
│  - 정적 파일 서빙 (HTML/CSS/JS/images)         │
└──────────────────────┬───────────────────────┘
                       ▼ (HTTP JSON)
┌──────────────────────────────────────────────┐
│           웹 브라우저 클라이언트 UI            │
│  - index.html   : 대시보드 & 챗봇 UI 레이아웃   │
│  - app.js       : 쾌적도 엔진 & Leaflet 지도   │
│  - styles.css   : 반응형 & 디자인 테마 시스템    │
└──────────────────────────────────────────────┘
│  - styles.css   : 반응형 & 디자인 테마 시스템    │
└──────────────────────────────────────────────┘
```

---

## 📁 프로젝트 파일 구조 (File Structure)

```
tripdata/
├── .env.example          # API 키 환경변수 템플릿
├── .gitignore            # Git 제외 설정 (.env 보호)
├── package.json          # Node.js 패키지 정보
├── start.bat             # Windows 원클릭 실행 배치 파일
├── server.js             # Node.js 백엔드 서버
├── chatbot.js            # Gemini AI 챗봇 모듈
├── index.html            # 메인 웹 페이지
├── app.js                # 프론트엔드 로직 (DB, 지도, 연산)
├── styles.css            # 전체 CSS 스타일시트
├── project_overview.html # 프로젝트 전체 개요서 (인쇄/PDF용)
├── README.md             # 프로젝트 안내 문서
├── animation/            # 날씨 애니메이션 GIF
│   ├── sunny.gif
│   ├── clouds.gif
│   └── rainny.gif
└── images/               # 관광지 대표 이미지 폴더
    └── (관광지명.jpg 또는 id.jpg 이미지 파일)
```

---

## 🚀 시작하기 (Getting Started)

### 1. 사전 준비 (Prerequisites)
- [Node.js](https://nodejs.org/) v18.0.0 이상 설치

### 2. 프로젝트 다운로드 & 설정
```bash
# 1) 저장소 복제
git clone https://github.com/YOUR_USERNAME/jeju-smart-curator.git
cd jeju-smart-curator

# 2) 환경변수 설정 파일 생성
cp .env.example .env
```

### 3. API 키 설정 (`.env`)
`.env` 파일을 열고 본인의 API 키를 입력합니다:
```env
# 기상청 API 허브 (https://apihub.kma.go.kr/)
KMA_AUTH_KEY=your_kma_key_here

# Google AI Studio (https://aistudio.google.com/app/apikey)
GEMINI_API_KEY=your_gemini_api_key_here

# 세션 토큰 서명 키 (운영 환경 필수 권장)
SESSION_SECRET=replace_with_a_long_random_secret

# 관리자 초기 비밀번호 (미설정 시 admin)
ADMIN_PASSWORD=replace_with_a_strong_admin_password

# 이메일 회원가입 인증코드 발송 (Brevo 또는 Resend 중 하나만 설정)
# Brevo: API 키 발급 + 발신자 이메일 인증 필요 (https://app.brevo.com)
# Resend: API 키 발급 + 인증된 도메인의 발신 주소 필요 (https://resend.com)
BREVO_API_KEY=
RESEND_API_KEY=
EMAIL_FROM=no-reply@your-verified-domain.com
EMAIL_FROM_NAME=제주, 오늘

PORT=3000
```
> 💡 *Gemini API 키가 없어도 챗봇은 스마트 오프라인 추천 모드로 정상 동작합니다.*
> ✉️ *이메일 인증 발송 키가 없으면 이메일 회원가입은 인증코드 발송 단계에서 안내 메시지를 표시하며, Google 간편로그인은 그대로 동작합니다.*

### 4. 실행 (Run)

- **Windows**: `start.bat` 더블 클릭
- **터미널**:
```bash
npm start
# 또는
node server.js
```

브라우저에서 `http://localhost:3000`으로 접속합니다.

---

## 📍 수록 관광지 (25개소)

| 권역 | 관광지명 | 카테고리 | 유형 | 이미지 파일명 예시 |
|---|---|---|---|---|
| **서부(애월/한림)** | 아르떼뮤지엄 제주 | 문화/전시 | 실내 | `아르떼뮤지엄.jpg` / `arte.jpg` |
| | 협재·금능 해수욕장 | 해변/포토존 | 야외 | `협재해수욕장.jpg` / `hyeopjae.jpg` |
| | 애월 한담해변 카페거리 | 카페/맛집 | 복합 | `한담해변.jpg` / `handam.jpg` |
| | 오설록 티뮤지엄 | 카페/맛집 | 복합 | `오설록.jpg` / `osulloc.jpg` |
| | 한림공원 | 자연/힐링 | 복합 | `한림공원.jpg` / `hallim.jpg` |
| **동부(성산/구좌)** | 성산일출봉 | 자연/힐링 | 야외 | `성산일출봉.jpg` / `seongsan.jpg` |
| | 섭지코지 | 해변/포토존 | 야외 | `섭지코지.jpg` / `seopji.jpg` |
| | 우도 | 자연/힐링 | 야외 | `우도.jpg` / `udo.jpg` |
| | 빛의 벙커 | 문화/전시 | 실내 | `빛의벙커.jpg` / `bunker.jpg` |
| | 아쿠아플라넷 제주 | 체험/테마파크 | 실내 | `아쿠아플라넷.jpg` / `aquaplanet.jpg` |
| | 사려니숲길 | 자연/힐링 | 야외 | `사려니숲길.jpg` / `saryeoni.jpg` |
| | 비자림 | 자연/힐링 | 야외 | `비자림.jpg` / `bijarim.jpg` |
| | 만장굴 | 자연/힐링 | 실내 | `만장굴.jpg` / `manjang.jpg` |
| | 스누피가든 | 체험/테마파크 | 복합 | `스누피가든.jpg` / `snoopy.jpg` |
| **남부(서귀포/중문)** | 카멜리아 힐 | 자연/힐링 | 야외 | `카멜리아 힐.jpg` / `camellia.jpg` |
| | 중문 주상절리대 | 자연/힐링 | 야외 | `주상절리.jpg` / `jusangjeolli.jpg` |
| | 천지연폭포 | 자연/힐링 | 야외 | `천지연폭포.jpg` / `cheonjiyeon.jpg` |
| | 정방폭포 | 자연/힐링 | 야외 | `정방폭포.jpg` / `jeongbang.jpg` |
| | 신화월드 테마파크 | 체험/테마파크 | 복합 | `신화월드.jpg` / `shinhwa.jpg` |
| | 제주민속촌 | 문화/전시 | 야외 | `제주민속촌.jpg` / `folk_village.jpg` |
| | 용머리해안 | 자연/힐링 | 야외 | `용머리해안.jpg` / `yongmeori.jpg` |
| **제주시내(북부)** | 국립제주박물관 | 문화/전시 | 실내 | `국립제주박물관.jpg` / `museum.jpg` |
| | 동문재래시장 (야시장) | 쇼핑/먹거리 | 실내 | `동문재래시장.jpg` / `dongmun.jpg` |
| | 이호테우 해수욕장 | 해변/포토존 | 야외 | `이호테우.jpg` / `ihotewoo.jpg` |
| **산간/중산간** | 한라산 영실코스 | 등산/자연 | 야외 | `한라산.jpg` / `yeongsil.jpg` |

---

## 📄 라이선스 (License)

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
