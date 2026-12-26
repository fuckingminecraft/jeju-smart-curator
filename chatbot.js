/**
 * chatbot.js - Google Gemini AI 제주 관광 & 문화유적 해설사 챗봇 모듈
 * (실시간 기상 및 사용자 프로필 연동, 문화관광해설사 모드, 모델 자동 폴백, 지능형 답변 생성)
 */

const https = require('https');

const CANDIDATE_MODELS = [
    'gemini-2.0-flash',
    'gemini-1.5-flash-latest',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
    'gemini-pro-latest'
];

function callGeminiAPI(apiKey, userMessage, history = [], context = {}) {
    return new Promise((resolve, reject) => {
        const weatherInfo = context.weather || {};
        const profile = context.profile || {};
        const topSpots = (context.topSpots || []).slice(0, 5).join(', ');
        const isDocentMode = context.mode === 'docent';

        let systemPrompt = '';
        if (isDocentMode) {
            systemPrompt = `당신은 유네스코 3관왕 제주의 깊은 역사와 설화, 지질학적 탄생 비화, 유적을 생생하게 들려주는 전문 'AI관광해설자 🏛️'입니다.
질문받은 제주의 유적지, 명소, 오름, 바다, 마을에 대해 깊이 있는 역사적 배경, 탐라국 전설, 화산 지질학적 형성 과정, 민속 문화(설문대할망, 삼다삼무, 해녀 문화, 돌하르방 등)를 품격 있고 흥미진진한 전문 해설사 어투로 안내해주세요.

[현재 제주 실시간 기상 & 해설 맥락]
- 실시간 제주 기온: ${weatherInfo.temp !== undefined ? weatherInfo.temp + '℃' : '24℃'} (${weatherInfo.condition || '맑음'}, 습도 ${weatherInfo.humidity || 70}%)
- 여행자 프로필: ${profile.age || '20대'} ${profile.gender === 'W' ? '여성' : (profile.gender === 'M' ? '남성' : '')}, 동반자: ${profile.companion || '자유 여행'}
- 주요 유적/명소: ${topSpots || '성산일출봉, 만장굴, 용머리해안, 제주민속촌, 국립제주박물관'}

[해설 가이드라인]
1. 품격 있고 따뜻하며 몰입감 넘치는 전문 해설사 톤("반갑습니다. 오늘 제주의 숨겨진 역사와 이야기를 들려드릴 AI관광해설자입니다 🏛️", "~에 얽힌 흥미로운 역사적 사실을 들려드리겠습니다")으로 답변하세요.
2. 단순한 관광 정보 나열을 넘어, 해당 장소의 '역사적 유래', '지질학적 신비(수성화산, 용암동굴 등)', '탐라국 및 제주의 옛 전설과 문화'를 깊이 있게 풀어주세요.
3. 방문 시 꼭 눈여겨보아야 할 관전 포인트(핵심 유적, 관람 명당, 숨겨진 스토리)를 마크다운과 글머리 기호로 정갈하게 정리해주세요.
4. 필요 시 날씨를 고려한 관람 팁과 주변의 역사문화 탐방 코스를 함께 추천해주세요.`;
        } else {
            systemPrompt = `당신은 제주도 실시간 스마트 관광 큐레이터의 대표 AI 비서 '귤이 🍊'입니다.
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
        }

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
                maxOutputTokens: 1400
            }
        });

        async function tryNextModel(index) {
            if (index >= CANDIDATE_MODELS.length) {
                return reject(new Error('사용 가능한 Gemini 모델을 찾지 못했습니다. API 키 권한을 확인해주세요.'));
            }

            const modelName = CANDIDATE_MODELS[index];
            const safeApiKey = (apiKey || '').trim();

            const options = {
                hostname: 'generativelanguage.googleapis.com',
                port: 443,
                path: `/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(reqBody, 'utf8'),
                    // API 키를 URL 쿼리스트링에 노출하지 않고 헤더로 전달
                    'x-goog-api-key': safeApiKey
                },
                timeout: 60000 
            };

            let isHandled = false; 

            const req = https.request(options, (res) => {
                res.setEncoding('utf8');
                let data = '';
                res.on('error', () => {
                    if (isHandled) return;
                    isHandled = true;
                    tryNextModel(index + 1);
                });
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    if (isHandled) return;
                    isHandled = true;

                    try {
                        const parsed = JSON.parse(data);
                        if (parsed.error) {
                            if (parsed.error.code === 404 || (parsed.error.message && parsed.error.message.includes('not found'))) {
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
    const q = (userMessage || '').toLowerCase();
    const isDocent = context.mode === 'docent';

    if (isDocent) {
        if (q.includes('성산') || q.includes('일출봉')) {
            return `🏛️ **[AI관광해설자의 성산일출봉 역사·지질 해설]**\n\n` +
                   `성산일출봉은 약 **10만 년 전 얕은 바닷속에서 마그마가 분출하며 형성된 전형적인 수성화산(Hydrovolcano)**입니다.\n\n` +
                   `📌 **핵심 해설 포인트**\n` +
                   `1. **세계자연유산의 가치**: 화산재가 층층이 쌓여 굳어진 응회암 지층과 거대한 사발 모양 분화구(직경 약 600m)가 완벽한 원형을 보존하고 있습니다.\n` +
                   `2. **역사적 비화**: 고려 말 삼별초가 여몽연합군에 맞서 마지막 항전을 벌였던 성산포성 터가 남아있으며, 조선시대에는 왜구의 침입을 알리는 중요한 봉수대로 기능했습니다.\n` +
                   `3. **관람 꿀팁**: 분화구 정상의 99개 바위 봉우리는 마치 거대한 성(Castle)과 같아 '성산(城山)'이라 불립니다. 아침 일출 때 바다와 분화구가 황금빛으로 물드는 장관을 놓치지 마세요!`;
        }
        if (q.includes('만장굴') || q.includes('동굴')) {
            return `🏛️ **[AI관광해설자의 만장굴 용암동굴 해설]**\n\n` +
                   `만장굴은 약 **30만~10만 년 전 거문오름에서 흘러나온 현무암질 용암이 굳어지며 형성된 유네스코 세계자연유산**입니다.\n\n` +
                   `📌 **핵심 해설 포인트**\n` +
                   `1. **세계적 규모**: 총 길이 약 7.4km 중 1km 구간이 공개되어 있으며, 동굴 내부는 연중 11~15℃를 유지하는 자연의 경이입니다.\n` +
                   `2. **세계 최대의 용암석주**: 동굴 끝에 위치한 높이 7.6m의 **용암석주(Lava Column)**는 천장에서 흘러내린 용암이 굳어 바닥과 연결된 세계 최대 규모의 지질 유산입니다.\n` +
                   `3. **관람 팁**: 바닥이 고르지 않고 물방울이 떨어지므로 편안한 운동화와 겉옷을 준비하시면 더욱 좋습니다.`;
        }
        if (q.includes('설문대') || q.includes('설화') || q.includes('전설')) {
            return `🏛️ **[AI관광해설자의 제주 창조 설화]**\n\n` +
                   `제주도 설화의 으뜸은 바로 거인 여신 **'설문대할망'** 이야기입니다.\n\n` +
                   `📜 **설문대할망과 한라산의 탄생**\n` +
                   `• 설문대할망은 키가 바다 깊이보다 커서 치마폭에 흙을 퍼 날라 바다 한가운데 제주도를 만들었습니다.\n` +
                   `• 흙을 한 줌씩 집어 던진 것이 제주 전역의 **360여 개 오름**이 되었고, 마지막으로 높이 쌓아 올린 것이 **한라산**이 되었습니다.\n` +
                   `• 한라산 정상이 너무 뾰족하자 할망이 툭 쳐서 꺾어 던진 조각이 서귀포 앞바다의 **산방산**이 되었고, 패인 자리가 **백록담**이 되었다는 매혹적인 설화가 전해집니다.`;
        }
        if (q.includes('해녀') || q.includes('숨비')) {
            return `🏛️ **[AI관광해설자의 유네스코 제주 해녀 문화 해설]**\n\n` +
                   `제주 해녀는 기계 장치 없이 맨몸으로 바다에 들어가 해산물을 채취하는 **유네스코 인류무형문화유산**입니다.\n\n` +
                   `🌊 **해녀 문화의 핵심 가치**\n` +
                   `1. **숨비소리**: 물속에서 참았던 숨을 수면 위로 나오며 내뱉는 휘파람 같은 소리로, 자연과 교감하는 생명의 소리입니다.\n` +
                   `2. **불턱과 공동체**: 물질 전후 불을 쬐며 회의와 기술 전수를 하던 원형 돌담 '불턱'은 제주의 독창적인 평등 공동체 문화입니다.\n` +
                   `3. **바당밭 관리**: 바다를 '밭'으로 여기며 어린 해산물은 채취하지 않는 철저한 생태 보존 지혜를 실천해왔습니다.`;
        }
        return `🏛️ **[AI관광해설자의 제주 역사·문화 안내]**\n\n` +
               `제주는 화산섬의 지질학적 신비와 탐라국 천년의 역사, 그리고 독창적인 민속 설화가 살아 숨 쉬는 보물섬입니다.\n\n` +
               `📜 **추천하는 제주 대표 유적 & 지질 명소**\n` +
               `1. **성산일출봉 & 만장굴**: 유네스코 세계자연유산의 웅장한 수성화산과 용암동굴\n` +
               `2. **용머리해안 & 산방산**: 80만 년 세월이 빚은 해안 사구 퇴적층과 하멜 난파 역사\n` +
               `3. **제주민속촌 & 삼양동 선사유적지**: 탐라 옛 선인들의 초가 가옥과 주거 문화\n` +
               `4. **비자림 & 사려니숲길**: 수백 년 된 비자나무 군락과 신성한 신화의 숲\n\n` +
               `궁금하신 제주의 유적지나 오름, 설화 이름을 말씀해 주시면 자세한 해설을 들려드리겠습니다! 🏛️`;
    }

    // 일반 큐레이터 모드 기본 답변
    return `🍊 **[스마트 큐레이터 귤이의 제주 가이드]**\n\n` +
           `고객님의 실시간 기상 상황과 맞춤 취향에 딱 맞춘 제주 여행 코스를 추천해 드립니다!\n\n` +
           `✨ **오늘의 추천 코스**\n` +
           `• **맑은 날**: 애월 한담해변 산책 → 협재 오션뷰 카페 → 카멜리아힐 포토존\n` +
           `• **흐리거나 비 올 때**: 아르떼뮤지엄 미디어아트 → 빛의 벙커 → 오설록 티뮤지엄\n\n` +
           `더 자세한 일정이나 맛집 추천이 필요하시면 언제든 말씀해 주세요! 🍊`;
}

module.exports = {
    callGeminiAPI,
    generateSmartFallbackReply
};