/**
 * chatbot.js - Google Gemini AI 제주 관광 챗봇 모듈
 * (실시간 기상 및 사용자 프로필 연동, 모델 자동 폴백, 지능형 답변 생성)
 */

const https = require('https');

const CANDIDATE_MODELS = [
    
    'gemini-flash-lite-latest',
    'gemini-flash-latest'
];

function callGeminiAPI(apiKey, userMessage, history = [], context = {}) {
    return new Promise((resolve, reject) => {
        const weatherInfo = context.weather || {};
        const profile = context.profile || {};
        const topSpots = (context.topSpots || []).slice(0, 5).join(', ');

        const systemPrompt = `당신은 제주도 실시간 스마트 관광 큐레이터의 대표 AI 비서 '귤이 🍊'입니다.
현재 제주도의 실시간 기상 관측 정보와 사용자의 프로필에 맞추어 가장 쾌적하고 유용한 맞춤형 제주 여행 코스, 맛집, 관광 팁을 친절하게 안내해주세요.

[현재 제주 실시간 기상 & 사용자 맥락]
- 실시간 제주 기온: ${weatherInfo.temp !== undefined ? weatherInfo.temp + '℃' : '24℃'}
- 하늘 상태 및 구름량: ${weatherInfo.cloudStatus || '맑음'} (전운량 ${weatherInfo.cloudTotal !== undefined ? weatherInfo.cloudTotal + '/10할' : '3/10할'})
- 기상 상태: ${weatherInfo.condition || '맑음'} (습도 ${weatherInfo.humidity || 70}%)
- 여행자 연령/성별: ${profile.age || '20대'} ${profile.gender === 'W' ? '여성' : (profile.gender === 'M' ? '남성' : '')}
- 여행자 선호 테마: ${Array.isArray(profile.themes) ? profile.themes.join(', ') : '자연/힐링, 카페/맛집'}
- 현재 알고리즘 최고 추천 스팟: ${topSpots || '애월 한담해변, 아르떼뮤지엄, 비자림'}

[답변 가이드]
1. 친절하고 생동감 넘치는 어조("혼저옵서예! 🍊", "~를 추천해 드려요!")로 답변하세요.
2. 현재 날씨(맑음, 구름, 비 등)와 이동 동선, 소요 시간, 주변 맛집을 구체적으로 포함하세요.
3. 보기 편하게 마크다운(글머리 기호, 굵은 글씨 등)을 활용하고 적절한 이모지를 넣어주세요.
4. 필요 시 실내/야외 대안이나 주차/포토스팟 꿀팁도 덧붙여주세요.`;

        const contents = [];
        const recentHistory = history.slice(-6);
        recentHistory.forEach(h => {
            if (h.role && h.content) {
                contents.push({
                    role: h.role === 'user' ? 'user' : 'model',
                    parts: [{ text: h.content }]
                });
            }
        });

        contents.push({
            role: 'user',
            parts: [{ text: userMessage }]
        });

        const reqBody = JSON.stringify({
            systemInstruction: {
                parts: [{ text: systemPrompt }]
            },
            contents,
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1200
            }
        });

        async function tryNextModel(index) {
            if (index >= CANDIDATE_MODELS.length) {
                return reject(new Error('사용 가능한 Gemini 모델을 찾지 못했습니다. API 키 권한을 확인해주세요.'));
            }

            const modelName = CANDIDATE_MODELS[index];
            
            // 🛠 FIX 1: API 키 양옆의 숨겨진 공백 및 줄바꿈 문자 완벽 제거
            const safeApiKey = (apiKey || '').trim();

            const options = {
                hostname: 'generativelanguage.googleapis.com',
                port: 443,
                path: `/v1beta/models/${modelName}:generateContent?key=${safeApiKey}`,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(reqBody, 'utf8') // 한글 인코딩 사이즈 명시
                },
                // 🛠 FIX 2: LLM 응답을 기다릴 수 있도록 Timeout을 60초(60000ms)로 연장
                timeout: 60000 
            };

            // 🛠 FIX 3: 이벤트 중복 실행 방지용 플래그
            let isHandled = false; 

            const req = https.request(options, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    if (isHandled) return;
                    isHandled = true;

                    try {
                        const parsed = JSON.parse(data);
                        if (parsed.error) {
                            if (parsed.error.code === 404 || (parsed.error.message && parsed.error.message.includes('not found'))) {
                                // 어떤 사유로 404가 떴는지 정확한 에러 메시지 출력
                                console.warn(`[Gemini] ${modelName} 404 에러 (사유: ${parsed.error.message}) -> 다음 모델 시도 중...`);
                                return tryNextModel(index + 1);
                            }
                            return reject(new Error(parsed.error.message || 'Gemini API 오류 발생'));
                        }

                        const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (!text) {
                            return reject(new Error('AI 응답 생성 결과가 비어있습니다.'));
                        }
                        resolve(text);
                    } catch (e) {
                        reject(new Error('Gemini API 응답 파싱 실패: ' + e.message));
                    }
                });
            });

            req.on('error', (err) => {
                if (isHandled) return;
                isHandled = true;
                
                console.warn(`[Gemini] ${modelName} 네트워크 오류:`, err.message);
                tryNextModel(index + 1);
            });

            req.on('timeout', () => {
                if (isHandled) return;
                isHandled = true;
                
                console.warn(`[Gemini] ${modelName} 응답 시간 초과 (Timeout) -> 다음 모델 시도 중...`);
                req.destroy();
                tryNextModel(index + 1);
            });

            req.write(reqBody, 'utf8');
            req.end();
        }

        tryNextModel(0);
    });
}

function generateSmartFallbackReply(userMessage, context = {}) {
    // (기존 코드와 동일하게 유지하시면 됩니다)
    // ...
}

module.exports = {
    callGeminiAPI,
    generateSmartFallbackReply
};