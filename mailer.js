/**
 * 이메일 인증코드 발송 모듈 (외부 패키지 없이 HTTPS API 사용)
 *
 * 지원 제공자 (둘 중 하나만 설정하면 됩니다)
 *  - Brevo  : BREVO_API_KEY + EMAIL_FROM(발신자로 인증된 이메일)
 *  - Resend : RESEND_API_KEY + EMAIL_FROM(인증된 도메인의 발신 이메일)
 *
 * EMAIL_FROM 은 "제주, 오늘 <no-reply@example.com>" 형식도 허용합니다.
 * EMAIL_FROM_NAME 으로 표시 이름을 따로 지정할 수 있습니다.
 */

const https = require('https');

const REQUEST_TIMEOUT_MS = 12000;

// 테스트 전용 캡처 저장소 (NODE_ENV !== 'production' && EMAIL_TRANSPORT === 'capture' 일 때만 사용)
const capturedEmails = [];

function parseSender(raw, fallbackName) {
    const value = String(raw || '').trim();
    const match = /^(.*)<([^<>]+)>$/.exec(value);
    if (match) {
        return {
            name: (match[1].trim().replace(/^["']|["']$/g, '') || fallbackName).slice(0, 60),
            email: match[2].trim()
        };
    }
    return { name: fallbackName.slice(0, 60), email: value };
}

function getMailConfig() {
    const fromName = String(process.env.EMAIL_FROM_NAME || '제주, 오늘').trim() || '제주, 오늘';
    const sender = parseSender(process.env.EMAIL_FROM || process.env.MAIL_FROM || '', fromName);
    const replyTo = String(process.env.EMAIL_REPLY_TO || '').trim();

    if (process.env.BREVO_API_KEY && sender.email) {
        return { provider: 'brevo', apiKey: process.env.BREVO_API_KEY.trim(), sender, replyTo };
    }
    if (process.env.RESEND_API_KEY && sender.email) {
        return { provider: 'resend', apiKey: process.env.RESEND_API_KEY.trim(), sender, replyTo };
    }
    return null;
}

function isCaptureMode() {
    return process.env.NODE_ENV !== 'production' && process.env.EMAIL_TRANSPORT === 'capture';
}

function isMailConfigured() {
    return isCaptureMode() || Boolean(getMailConfig());
}

function getMailProvider() {
    if (isCaptureMode()) return 'capture';
    const config = getMailConfig();
    return config ? config.provider : null;
}

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
}

function postJson(url, headers, body) {
    return new Promise((resolve, reject) => {
        let target;
        try {
            target = new URL(url);
        } catch (e) {
            reject(new Error('이메일 발송 URL이 올바르지 않습니다.'));
            return;
        }

        const data = JSON.stringify(body);
        const req = https.request({
            protocol: target.protocol,
            hostname: target.hostname,
            port: target.port || 443,
            path: target.pathname + target.search,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data, 'utf8'),
                'Accept': 'application/json',
                ...headers
            },
            timeout: REQUEST_TIMEOUT_MS
        }, (res) => {
            let raw = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { raw += chunk; });
            res.on('end', () => {
                let parsed = null;
                try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { /* 응답이 JSON이 아닐 수 있음 */ }
                resolve({ statusCode: res.statusCode, body: parsed, raw });
            });
        });

        req.on('timeout', () => {
            req.destroy(new Error('이메일 발송 요청 시간이 초과되었습니다.'));
        });
        req.on('error', (err) => reject(err));
        req.end(data);
    });
}

function buildVerificationEmail(code, expiresMinutes, recipientEmail) {
    const safeCode = escapeHtml(code);
    const subject = `[제주, 오늘] 이메일 인증코드 ${code}`;
    const text = [
        '제주, 오늘 회원가입을 위한 이메일 인증코드입니다.',
        '',
        `인증코드: ${code}`,
        `유효시간: ${expiresMinutes}분`,
        '',
        '본인이 요청하지 않았다면 이 메일을 무시해주세요. 인증코드를 다른 사람에게 알려주지 마세요.'
    ].join('\n');

    const html = `<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:28px 16px;background:#f2f5f4;font-family:'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif;color:#182522;">
  <div style="max-width:460px;margin:0 auto;background:#ffffff;border:1px solid #dce5e1;border-radius:18px;padding:30px 26px;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:1.4px;color:#147d70;font-weight:700;">JEJU, TODAY</p>
    <h1 style="margin:0 0 18px;font-size:22px;line-height:1.35;color:#182522;">제주, 오늘 이메일 인증</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.7;color:#40524b;">${escapeHtml(recipientEmail)} 주소로 회원가입 인증을 요청하셨습니다. 아래 6자리 인증코드를 회원가입 화면에 입력해주세요.</p>
    <div style="margin:0 0 18px;padding:18px 12px;text-align:center;background:#e0f2ed;border-radius:14px;">
      <span style="display:inline-block;font-size:32px;letter-spacing:8px;font-weight:800;color:#0d645a;padding-left:8px;">${safeCode}</span>
    </div>
    <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#40524b;">이 인증코드는 <strong>${expiresMinutes}분</strong> 동안만 유효합니다.</p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:#61716b;">본인이 요청하지 않았다면 이 메일을 무시해주세요. 인증코드를 다른 사람과 공유하지 마세요.</p>
  </div>
</body>
</html>`;

    return { subject, text, html };
}

/**
 * 6자리 이메일 인증코드를 실제로 발송합니다.
 * @param {string} to 수신 이메일
 * @param {string} code 6자리 인증코드
 * @param {{expiresMinutes?: number}} options
 */
async function sendVerificationCodeEmail(to, code, { expiresMinutes = 10 } = {}) {
    const email = String(to || '').trim().toLowerCase();

    if (process.env.NODE_ENV !== 'production' && process.env.EMAIL_TRANSPORT === 'capture') {
        capturedEmails.push({ to: email, code: String(code), expiresMinutes, sentAt: Date.now() });
        return { success: true, id: `capture_${capturedEmails.length}`, provider: 'capture' };
    }

    const config = getMailConfig();
    if (!config) {
        const err = new Error('이메일 발송 서비스가 설정되지 않았습니다. (BREVO_API_KEY 또는 RESEND_API_KEY 필요)');
        err.code = 'MAIL_NOT_CONFIGURED';
        throw err;
    }

    const { subject, text, html } = buildVerificationEmail(code, expiresMinutes, email);
    let result;

    if (config.provider === 'brevo') {
        const body = {
            sender: { name: config.sender.name, email: config.sender.email },
            to: [{ email }],
            subject,
            htmlContent: html,
            textContent: text
        };
        if (config.replyTo) body.replyTo = { email: config.replyTo };
        result = await postJson('https://api.brevo.com/v3/smtp/email', {
            'api-key': config.apiKey
        }, body);
    } else {
        const from = config.sender.name ? `${config.sender.name} <${config.sender.email}>` : config.sender.email;
        const body = { from, to: [email], subject, html, text };
        if (config.replyTo) body.reply_to = config.replyTo;
        result = await postJson('https://api.resend.com/emails', {
            'Authorization': `Bearer ${config.apiKey}`
        }, body);
    }

    if (result.statusCode >= 200 && result.statusCode < 300) {
        const id = result.body && (result.body.messageId || result.body.id) || '';
        return { success: true, id: String(id), provider: config.provider };
    }

    const detail = result.body && (result.body.message || result.body.error || result.body.code);
    const err = new Error(`이메일 발송 실패 (${config.provider} ${result.statusCode}${detail ? ': ' + String(detail).slice(0, 200) : ''})`);
    err.code = 'MAIL_SEND_FAILED';
    throw err;
}

function takeCapturedEmails() {
    return capturedEmails.splice(0);
}

module.exports = {
    sendVerificationCodeEmail,
    isMailConfigured,
    getMailProvider,
    getMailConfig,
    takeCapturedEmails,
    buildVerificationEmail
};
