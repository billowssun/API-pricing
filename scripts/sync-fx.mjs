// 欧洲央行参考汇率，经 frankfurter.dev 提供
import { writeFile } from 'node:fs/promises';
const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY', { signal: AbortSignal.timeout(20000) });
if (!res.ok) throw Error('fx ' + res.status);
const { date, rates } = await res.json();
if (!(rates?.CNY > 1 && rates.CNY < 20) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('unexpected fx data');
await writeFile(new URL('../eval-data/fx.json', import.meta.url), JSON.stringify({ date, cny: rates.CNY }) + '\n');
