// 酒镇 · LLM 适配位（可选增强，不是必需）
// Demo 原则：本地引擎永远可用；LLM 用于「锦上添花」——
//   1) 生平代写（简易模式：特性+填空 → 完整 7 段生平）
//   2) 访谈追问（复杂模式：根据已答内容给下一句追问）
//   3) 角色补全（一句话 → 内核三件套）
// 任何失败都会静默回退到本地池子，绝不阻塞 /api/simulate。
// 配置 .env 后自动启用：
//   LLM_API_URL  例如 https://api.openai-next.com（域名即可，自动补 /v1/chat/completions）
//   LLM_API_KEY  你的 API Key
//   LLM_MODEL    例如 kimi-k3（注意：kimi-k3 等推理模型只接受 temperature=1）

import { TRAIT_POOL } from './bio.js';

const TIMEOUT = 150000;

// OpenAI 兼容调用（SSE 流式：推理模型长文常超中转网关 100s 上限，流式持续传输不会被掐）
async function chat(messages, temperature = 1) {
  const key = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL || 'glm-4-flash';
  let url = process.env.LLM_API_URL;
  if (!url || !key) return null;
  if (!/\/chat\/completions\/?$/.test(url)) {
    url = url.replace(/\/+$/, '') + '/v1/chat/completions';
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, temperature, stream: true }),
    });
    if (!resp.ok) {
      const body = await resp.text().catch(() => '');
      console.warn(`[LLM] HTTP ${resp.status} model=${model} body=${body.slice(0, 300)}`);
      return null;
    }
    // 解析 SSE 流，拼接增量内容
    let text = '';
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const m2 = line.match(/^data:\s*(.+)$/);
        if (!m2 || m2[1] === '[DONE]') continue;
        try {
          const j = JSON.parse(m2[1]);
          text += j.choices?.[0]?.delta?.content || '';
        } catch { /* 忽略不完整行 */ }
      }
    }
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) {
      console.warn(`[LLM] 响应无JSON text=${text.slice(0, 200)}`);
      return null;
    }
    return JSON.parse(m[0]);
  } catch (err) {
    console.warn('[LLM] 调用失败，回退本地引擎:', err.message);
    return null; // 静默降级：本地池子兜底
  } finally {
    clearTimeout(timer);
  }
}

// 1) 一句话人设 → 内核三件套（原有能力）
export async function enrichWithLLM(input) {
  const raw = [input.persona, (input.tags || []).join('/')].filter(Boolean).join('；') || input.name || '新居民';
  const parsed = await chat([
    { role: 'system', content: '你是角色编剧，只输出严格JSON。' },
    { role: 'user', content: `你是「酒镇」AI小镇的角色编剧。根据下面的用户输入，为一个刚搬进南昌米酒小镇的新居民补全角色内核。
要求：目标要与镇子有关；秘密要有戏剧张力但不说破；语言习惯要具体可执行。全部用中文，总共不超过80字。
严格返回JSON：{"goal":"...","secret":"...","voice":"..."}

用户输入：${raw}` },
  ]);
  if (!parsed || !parsed.goal || !parsed.secret || !parsed.voice) return null;
  return { goal: parsed.goal, secret: parsed.secret, voice: parsed.voice };
}

// 2) 简易模式：特性 + 填空 → 完整生平（从出生到现在）
export async function generateBiographyLLM(input) {
  // 特性连注脚一起喂给模型，避免只看名字字面编造情节
  const traitText = (input.traits || []).map((n) => {
    const t = TRAIT_POOL.find((x) => x.name === n);
    return t ? `${t.name}（${t.desc}）` : n;
  }).join('；') || '无';
  const thisYear = new Date().getFullYear();
  const parsed = await chat([
    { role: 'system', content: '你是中文人物传记作家。只输出严格JSON，不要输出任何解释或思考过程。' },
    { role: 'user', content: `为南昌米酒小镇「酒镇」的一名新居民写完整生平。
人物线索：姓名${input.name || '无名'}，${input.birthYear || '1990'} 年生，来自「${input.hometown || '某地'}」，TA自己的一句话总结：「${input.oneline || '无'}」。
特性（参考环世界，条数不定，必须全部自然融入生平，不可遗漏；括号内是注脚，按注脚含义化用，不要按名字字面编造情节）：${traitText}。入镇身份标签：${(input.tags || []).join('/') || '新镇民'}。
生平必须覆盖：出生(birth)、少年7-18岁(childhood)、青年至今(youth)、人生转折点(turning)、最低谷(low)、没人知道的秘密(secret)、为什么来酒镇(reason)。
要求：与江西南昌米酒主题贴合；围绕糯米、蒸米、摊凉、拌曲与作坊传习，不使用其他酒种的特定工艺作为米酒事实；特性（3~8 条）要全部织进不同的人生阶段并互相呼应；secret 有戏剧张力但合乎情理；每段 25~70 字；时间只写到今年（${thisYear} 年）为止，绝不虚构未来年份；全部中文，不夹外文单词；不要套话。
严格返回JSON：{"birth":"...","childhood":"...","youth":"...","turning":"...","low":"...","secret":"...","reason":"..."}` },
  ]);
  const KEYS = ['birth', 'childhood', 'youth', 'turning', 'low', 'secret', 'reason'];
  if (!parsed || KEYS.some((k) => !parsed[k])) return null;
  return parsed;
}

// 3) 复杂模式：访谈追问（根据已答内容生成下一句追问）
export async function suggestFollowupLLM(answers, currentField) {
  const known = Object.entries(answers || {}).filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => `${k}:${String(v).slice(0, 60)}`).join('；');
  const parsed = await chat([
    { role: 'system', content: '你是人物访谈记者，只输出严格JSON。' },
    { role: 'user', content: `正在为南昌米酒小镇新居民做生平访谈。已知：${known || '无'}。当前问题字段「${currentField}」。
请给一句针对性的追问（20字内），帮访客回忆细节；再给一个贴合其经历的示例答案（40字内）。
严格返回JSON：{"followup":"...","example":"..."}` },
  ]);
  if (!parsed || !parsed.followup || !parsed.example) return null;
  return parsed;
}
