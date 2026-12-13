"""Update public CC BY 4.0 Arena snapshots, all overall rows, atomically per file.
Requires pyarrow (python -m pip install pyarrow). Run: python scripts/sync-arena.py
"""
import argparse, concurrent.futures, io, json, math, os, pathlib, urllib.request
import pyarrow.parquet as pq

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/resolve/main/'
BOARDS = dict(text=200, webdev=80, vision=80, text_to_image=25, text_to_video=20, agent=40, coding=40)

def number(x, decimals=1):
    return round(x, decimals) if isinstance(x, (float, int)) and math.isfinite(x) else None

def fetch(kind, local):
    is_agent = kind in ('agent', 'coding')
    config = 'agent_capability' if is_agent else kind
    category = 'code' if kind == 'coding' else 'overall'
    if local:
        data = (local / (config + '.parquet')).read_bytes()
    else:
        url = BASE + config + '/latest-00000-of-00001.parquet'
        with urllib.request.urlopen(url, timeout=30) as r:
            data = r.read(4_000_000)
    table = pq.read_table(io.BytesIO(data), filters=[('category', '=', category)])
    records = []
    dates = set()
    keys = set()
    for r in table.to_pylist():
        name, org = r['model_name'], r['organization']
        if not name or (org, name, r['rank']) in keys:
            raise ValueError(f'{kind}: missing or duplicate row')
        dates.add(r['leaderboard_publish_date'])
        keys.add((org, name, r['rank']))
        fields = ('index_score','index_score_ci_lower','index_score_ci_upper','session_count') if is_agent else ('rating','rating_lower','rating_upper','vote_count')
        records.append([name, org, number(r['rank'],0), *[number(r[f]) for f in fields[:3]], number(r[fields[3]],0), r['license']])
    p = ROOT / 'eval-data' / (kind+'.json')
    old = json.loads(p.read_text()) if p.exists() else {}
    if len(dates) != 1 or len(records) < max(BOARDS[kind], len(old.get('rows',[]))*0.7):
        raise ValueError(f'{kind}: incomplete snapshot, no files changed')
    date = dates.pop()
    if not date or date < old.get('date',''):
        raise ValueError(f'{kind}: invalid or older date')
    return p, dict(date=date, rows=records)

if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--parquet-dir',type=pathlib.Path)
    args=parser.parse_args()
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        snapshots=list(ex.map(lambda kind: fetch(kind,args.parquet_dir),BOARDS))
    for path, value in snapshots:
        path.parent.mkdir(exist_ok=True)
        tmp=path.with_suffix('.tmp')
        tmp.write_text(json.dumps(value, ensure_ascii=False, separators=(',',':'))+'\n')
        os.replace(tmp,path)
        print(path.name, value['date'],len(value['rows']))
