import {BOARDS, benchmarkRows} from './benchmarks-data.js';
const $ = id => document.getElementById(id);
const el = (tag, value, cls) => {
  const e = document.createElement(tag);
  if (value !== undefined) e.textContent = value;
  if (cls) e.className = cls;
  return e;
};
const hashBoard = () => Object.hasOwn(BOARDS, location.hash.slice(1)) ? location.hash.slice(1) : 'text';
const usd = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:6});
let key = hashBoard(), models = [], snapshot = null, pending = true;
const views = Object.entries(BOARDS).map(([id,board]) => {
  const button = el('button', board.label,'tab');
  button.type = 'button';
  button.addEventListener('click', () => {
    key = id;
    history.replaceState(null, '', '#' + id);
    render();
  });
  $('dimensions').append(button);
  return [id,button];
});
function render() {
  const board = BOARDS[key];
  for (const [id,button] of views) button.setAttribute('aria-current', id === key ? 'true' : 'false');
  const source = el('a','Arena 原榜');
  source.href = board.source;
  $('benchmark').replaceChildren(board.scope + ' · ' + board.date + ' · ',source);
  const rows = benchmarkRows(board,models,$('query').value,$('order').value);
  const nodes = rows.map(row => {
    const tr = el('tr');
    const name = el('td', row.name, 'name');
    if (row.config) name.append(el('span',row.config,'meta'));
    tr.append(el('td', '#' + row.rank, 'num dim'), name,
      el('td', row.input === null ? '—' : usd.format(row.input),'num'),
      el('td', row.output === null ? '—' : usd.format(row.output),'num'));
    return tr;
  });
  if (!nodes.length) {
    const tr = el('tr'), cell = el('td','没有匹配模型，试试型号或厂商。','empty');
    cell.colSpan = 4;
    tr.append(cell);
    nodes.push(tr);
  }
  $('records').replaceChildren(...nodes);
  $('status').textContent = '选录 ' + rows.length + ' 个模型 · ' + (pending ? '载入价格中' : snapshot
    ? '价格快照 ' + snapshot + '（OpenRouter）· — 未匹配报价'
    : '暂时无法读取价格；榜单仍可查看');
}
$('query').addEventListener('input',render);
$('order').addEventListener('change',render);
window.addEventListener('hashchange', () => {key = hashBoard(); render();});
render();
try {
  const response = await fetch('./models.json',{cache:'no-cache'});
  if (!response.ok) throw Error('Price snapshot unavailable');
  const data = await response.json();
  if (!Array.isArray(data.models) || !/^\d{4}-\d{2}-\d{2}/.test(data.updated ?? '')) throw Error('Invalid price snapshot');
  models = data.models;
  snapshot = data.updated.slice(0,10);
} catch {} finally {
  pending = false;
  render();
}
