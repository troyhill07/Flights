"""update.py: refreshes Troy's trips on the PUBLIC KnowMyFlight, https://troyhill07.github.io/Flights/
(GitHub troyhill07/Flights, branch gh-pages). His Instagram links to it, so anyone can read it.

Run it after he books, moves or cancels a flight, and after a trip ends:
  1. add_repo troyhill07/Flights with push access and clone it. Copy this file out of the clone, then `git checkout gh-pages`.
  2. python3 -I update.py MINE.json CLONE [DATA]      MINE.json = the live mine.json of his own site. DATA = a folder
     holding the live data/airlines.json, data/planes.json and data/airports.csv: pass it when a flight has a new airline or plane.
  3. If it says PASS: git add -A, commit, git push origin gh-pages. A minute later check
     https://troyhill07.github.io/Flights/trips.json has the new flight.
It rewrites CLONE/trips.json and nothing else (plus those three data files when DATA is given).

Rules he set, 27 December 2026. Keep them:
  - Only flights from 2027 on. A 2027 flight moves to "Flown" on the page by itself once it has landed.
  - A flight to come shows route, date and plane only: no flight number, times, seat, class or note. After it has landed,
    the next run adds its number and times.
  - No hotels, no passport page, no prices, never a booking reference. His name is on the list of trips only.
  - The fourth tab is Trips: every flight on one page, with a link to his Departures Board.
The public site's own code is a patched copy of his site made that day. tools/build.py (branch main) rebuilds all of it from a
full copy of the live files, and is only needed when the tool itself should change."""
import sys,os,re,json,shutil
from datetime import datetime,timezone
MINE,OUT=sys.argv[1],sys.argv[2].rstrip('/')+'/'; DATA=(sys.argv[3].rstrip('/')+'/') if len(sys.argv)>3 else ''
assert os.path.exists(OUT+'index.html') and os.path.exists(OUT+'trips.json'),'CLONE is not the gh-pages branch of troyhill07/Flights'
M=json.load(open(MINE,encoding='utf8')); now=datetime.now(timezone.utc); T=[]; cabs=set()
for f in [*M.get('flown',[]),*M['flights']]:
    if not f.get('dep') or not f.get('arr'): continue
    if f['dep'][:4]<'2027': continue   # he wants nothing from before 2027 on the public list
    dep,arr=f['dep'],f['arr']; landed=datetime.fromisoformat(arr)<now
    t={'id':f"t-{f['from']}-{f['to']}-{dep[5:7]}{dep[8:10]}{dep[2:4]}".lower(),'al':f['al'],'from':f['from'],'to':f['to'],'day':dep[:10]}
    for k in('plane','cab','via'):
        if f.get(k): t[k]=f[k]
    if landed: t.update(eg=2,time=dep[11:16],end=arr[11:16]); t.update({'no':f['no']} if f.get('no') else {})
    else: t['eg']=1
    if t.get('cab'): cabs.add(t['cab'])
    T.append(t)
assert len({t['id'] for t in T})==len(T)
C=M['more'].get('cabins',{})
NOS=[f['no'] for f in M['flights'] if f.get('no')]
def clean(o):   # sources that name one of his flights (a guide's page about that flight) come out
    if isinstance(o,dict): return {k:clean(v) for k,v in o.items() if not(isinstance(v,str) and any(n in v for n in NOS))}   # and so do notes such as "this flight is timetabled as a 777"
    if isinstance(o,list):
        if len(o)==2 and all(isinstance(x,str) for x in o) and any(n in o[0]+o[1] for n in NOS): return None
        return [x for x in map(clean,o) if x is not None]
    return o
json.dump({'flights':T,'cabins':clean({k:C[k] for k in sorted(cabs) if k in C}),'board':clean(M['more'].get('board',{}))},open(OUT+'trips.new','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
# check before it replaces the live list
txt=open(OUT+'trips.new',encoding='utf8').read(); J=json.loads(txt); bad=[]
fut=[f for f in M['flights'] if f.get('arr') and datetime.fromisoformat(f['arr'])>now]
if [f['no'] for f in fut if f.get('no') and re.search(r'\b'+re.escape(f['no'])+r'\b',txt)]: bad.append('a flight number of a flight to come')
if any(set(t)-{'id','al','from','to','day','plane','cab','via','eg'} for t in J['flights'] if t['eg']==1): bad.append('extra details on a flight to come')
if any(t['day']<'2027' for t in J['flights']): bad.append('a flight from before 2027')
if [s['hotel'] for s in M['more'].get('stays',[]) if s.get('hotel') and s['hotel'] in txt]: bad.append('a hotel')
if [1 for f in M['flights'] if f.get('note') and len(f['note'])>1 and f['note'][1][:45] in txt]: bad.append('one of his notes')
if re.search(r'"(seat|sec|planb|note|ref|pnr|price)"\s*:',json.dumps(J['flights'])): bad.append('a private field')
if bad: os.remove(OUT+'trips.new'); print('FAIL, nothing changed:',', '.join(bad)); sys.exit(1)
old=json.load(open(OUT+'trips.json',encoding='utf8'))['flights']; os.replace(OUT+'trips.new',OUT+'trips.json')
if DATA:
    for f in('airlines.json','planes.json','airports.csv'): shutil.copy(DATA+f,OUT+'data/'+f)
a,b={t['id'] for t in old},{t['id'] for t in T}
print('PASS',len(T),'flights,',sum(t['eg']==1 for t in T),'to come | added',sorted(b-a) or 'none','| removed',sorted(a-b) or 'none','| first',min(t['day'] for t in T),'last',max(t['day'] for t in T))
