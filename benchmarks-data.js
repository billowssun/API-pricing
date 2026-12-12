// Selected human-vote rows. Preserve the original rank, configuration and date.
const row = (rank, name, config, id) => ({rank,name,config,id});
export const BOARDS = {
  text: {
    label: '文本对话', scope: '人类盲测偏好 · 文本对话', date: '2026-11-22', source: 'https://arena.ai/leaderboard/chat/text',
    rows: [
      row(1,'Gemini 4 Carbon','High','google/gemini-4-carbon'),
      row(2,'Gemini 4 Argon','High','google/gemini-4-argon'),
      row(3,'Gemini 4 Neon','xHigh','google/gemini-4-neon'),
      row(4,'Muse Wonder','Max','meta/muse-wonder'),
      row(5,'Claude Opus 5.5','High','anthropic/claude-opus-5.5'),
      row(8,'Claude Fable 5.2','Max','anthropic/claude-fable-5.2'),
      row(11,'Gemini 3.8 Flash','High','google/gemini-3.8-flash'),
    ],
  },
  webdev: {
    label: '网页开发', scope: '人类盲测偏好 · 生成可交互网页', date: '2026-12-10', source: 'https://arena.ai/leaderboard/code/webdev',
    rows: [
      row(1,'Claude Opus 5.5','Max','anthropic/claude-opus-5.5'),
      row(2,'Claude Fable 5.2','xHigh','anthropic/claude-fable-5.2'),
      row(3,'GPT-6.2 Astra','Max','openai/gpt-6.2-astra'),
      row(4,'Claude Sonnet 5.5','xHigh','anthropic/claude-sonnet-5.5'),
      row(6,'Gemini 4 Neon','xHigh','google/gemini-4-neon'),
      row(7,'Gemini 4 Carbon','High','google/gemini-4-carbon'),
      row(8,'GPT-6.2 Sol','Max','openai/gpt-6.2-sol'),
      row(11,'Qwen4 Max','xHigh','qwen/qwen4-max'),
      row(12,'MiniMax M4','','minimax/minimax-m4'),
    ],
  },
  vision: {
    label: '图片理解', scope: '人类盲测偏好 · 看图回答，不是生成图片', date: '2026-11-25', source: 'https://arena.ai/leaderboard/chat/vision',
    rows: [
      row(1,'Claude Fable 5','High','anthropic/claude-fable-5'),
      row(2,'Claude Fable 5.2','Max','anthropic/claude-fable-5.2'),
      row(3,'Claude Opus 4.7','','anthropic/claude-opus-4.7'),
      row(6,'Qwen3.8 Max','','qwen/qwen3.8-max'),
      row(11,'Claude Opus 5.5','High','anthropic/claude-opus-5.5'),
      row(12,'Gemini 3.8 Flash','High','google/gemini-3.8-flash'),
    ],
  },
};
const price = v => Number.isFinite(v) && v >= 0 ? v : null;
export function benchmarkRows(board, models, query = '', order = 'rank') {
  const catalog = new Map(models.filter(m => m.category === 'text').map(m => [m.id,m]));
  const q = query.toLowerCase().trim();
  const key = order === 'input' || order === 'output' ? order : 'rank';
  return board.rows.map(entry => {
    const found = catalog.get(entry.id);
    return {...entry, provider:found?.provider ?? '', input:price(found?.input), output:price(found?.output)};
  }).filter(x => [x.name,x.config,x.id,x.provider].join(' ').toLowerCase().includes(q))
    .sort((a,b) => a[key] == null ? (b[key] == null ? a.rank-b.rank : 1) : b[key] == null ? -1 : (a[key]-b[key] || a.rank-b.rank));
}
