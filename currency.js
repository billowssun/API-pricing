// 美元报价可以按最近一次同步的汇率折算成人民币。没有汇率数据时只显示美元。
const KEY = 'currency';
let fx = null, want = 'usd';
try { want = localStorage.getItem(KEY) || 'usd'; } catch {}

export const currency = { sign: '$', rate: 1, code: 'usd' };

function apply() {
  const cny = want === 'cny' && fx;
  Object.assign(currency, cny ? { sign: '¥', rate: fx.cny, code: 'cny' } : { sign: '$', rate: 1, code: 'usd' });
}

export async function loadRate() {
  try {
    const res = await fetch('./eval-data/fx.json', { signal: AbortSignal.timeout(12000) });
    const data = await res.json();
    if (!(data.cny > 1) || !data.date) return false;
    fx = data;
    apply();
    return true;
  } catch { return false; }
}

export function toggleCurrency() {
  want = want === 'cny' ? 'usd' : 'cny';
  try { localStorage.setItem(KEY, want); } catch {}
  apply();
}

export const buttonText = () => currency.code === 'cny' ? '改看美元' : '改看人民币';
export const rateNote = () => currency.code === 'cny'
  ? `人民币由美元报价折算，1 美元 = ${fx.cny} 元（${fx.date}，欧洲央行参考汇率），不含税费和支付手续费。` : '';
