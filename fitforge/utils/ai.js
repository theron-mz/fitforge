// AI 能力封装：体态分析建议 + 训练计划生成
// 基于 WorkBuddy 免密钥大模型，收集 SSE 分片后解析 JSON
const { cloud } = require('./cloud')

let cachedModelId = null

async function pickModel() {
    if (cachedModelId) return cachedModelId
    const models = await cloud.llm.models.list()
    const usable = (models || []).filter((m) => m.disabled !== true)
    if (!usable.length) throw new Error('暂无可用模型')
    cachedModelId = usable[0].id
    return cachedModelId
}

// 收集流式输出为完整文本；每条 create 都必须带 system 首消息
// imageDataUrl 可选：传入 base64 data URL 时以多模态消息发给视觉模型
async function collect(systemPrompt, userPrompt, jsonMode, imageDataUrl) {
    const model = await pickModel()
    let userContent = userPrompt
    if (imageDataUrl) {
        userContent = [
            { type: 'text', text: userPrompt },
            { type: 'image_url', image_url: { url: imageDataUrl } },
        ]
    }
    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
    ]
    const params = { model, messages, stream: true, temperature: 0.4 }
    if (jsonMode) params.response_format = { type: 'json_object' }
    let text = ''
    for await (const chunk of cloud.llm.chat.completions.create(params)) {
        const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta
        if (delta && delta.content) text += delta.content
    }
    return text
}

function parseJSON(text) {
    if (!text) throw new Error('模型未返回内容')
    const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
    try {
        return JSON.parse(cleaned)
    } catch (e) {
        const start = cleaned.indexOf('{')
        const end = cleaned.lastIndexOf('}')
        if (start >= 0 && end > start) {
            try { return JSON.parse(cleaned.slice(start, end + 1)) } catch (e2) { /* fallthrough */ }
        }
        throw new Error('AI 返回格式异常，请重试')
    }
}

// 体态与训练效果分析（支持传入照片 base64 做视觉判断）
async function analyzePosture(profile, photoInfo, imageDataUrl) {
    const system = '你是资深健身教练与体态评估师。结合照片与用户客观数据给出严谨、可执行的分析。不要编造医学诊断，涉及疼痛建议就医。只输出 JSON。'
    const p = profile || {}
    const user = [
        '请基于以下信息做体态与训练效果分析。',
        imageDataUrl ? '请仔细观察附带的照片，从可见的姿态、肌肉发展、对称性等角度分析。' : '未提供照片，请仅基于数据推断，并在 summary 中说明判断依据有限。',
        '身体数据：身高' + (p.height || '未提供') + 'cm，体重' + (p.weight || '未提供') + 'kg，体脂率' + (p.body_fat || '未提供') + '%。',
        '训练背景：目标' + (p.goal || '未填写') + '，经验' + (p.experience || '未填写') + '，每周训练' + (p.weekly_days || '未填写') + '天，单次' + (p.session_minutes || '未填写') + '分钟，强度' + (p.intensity || '未填写') + '。',
        '伤病史：' + (p.injury === '有' ? (p.injury_detail || '有伤病史但未说明') : '无') + '。',
        '照片信息：' + (photoInfo || '无'),
        '输出 JSON，字段：score(0-100数字), bmi(数字或null), summary(总体评价字符串,60字内), posture(体态问题数组,每项{category:string,detail:string}), advice(训练建议数组,字符串), caution(风险提示字符串)。只输出 JSON。',
    ].join('\n')
    let parsed
    try {
        parsed = await collect(system, user, true, imageDataUrl)
    } catch (e) {
        // 视觉调用失败时降级为纯文本分析，保证主流程可用
        parsed = await collect(system, user.replace('请仔细观察附带的照片，从可见的姿态、肌肉发展、对称性等角度分析。', '照片分析暂不可用，请基于数据推断。'), true)
    }
    const result = parseJSON(parsed)
    if (result.bmi == null && p.height && p.weight) {
        const h = Number(p.height) / 100
        result.bmi = Math.round((Number(p.weight) / (h * h)) * 10) / 10
    }
    if (result.score == null) result.score = 60
    return result
}

// 生成个性化训练计划
async function generatePlan(profile, analysis) {
    const system = '你是资深健身教练，擅长制定安全、可落地的训练计划。动作需覆盖用户目标与训练天数，尊重伤病史。只输出 JSON。'
    const p = profile || {}
    const a = analysis || {}
    const user = [
        '请制定一份个性化训练计划。',
        '用户画像：目标' + (p.goal || '增肌') + '，经验' + (p.experience || '新手') + '，每周可练' + (p.weekly_days || 3) + '天，单次' + (p.session_minutes || 45) + '分钟，强度' + (p.intensity || '中等') + '。',
        '伤病史：' + (p.injury === '有' ? (p.injury_detail || '有伤病史') : '无') + '，制定时务必规避相关部位动作。',
        '体态分析结论：' + (a.summary || '无') + '；建议：' + JSON.stringify(a.advice || []) + '。',
        '输出 JSON，字段：title(字符串), goal(字符串), weeks(数字4), days_per_week(数字), overview(字符串,80字内), days(数组,长度等于每周训练天数,每项{day:string,focus:string,moves:数组,每项{name:string,sets:string,reps:string,rest:string,tip:string}}), notes(字符串数组)。动作名称使用常见健身房标准动作。只输出 JSON。',
    ].join('\n')
    const result = parseJSON(await collect(system, user, true))
    const days = Number(p.weekly_days || 3)
    if (!Array.isArray(result.days)) result.days = []
    result.days = result.days.slice(0, days)
    result.days_per_week = result.days.length || days
    result.title = result.title || (p.goal || '增肌') + ' · ' + result.days_per_week + '天训练计划'
    return result
}

module.exports = { analyzePosture, generatePlan }
