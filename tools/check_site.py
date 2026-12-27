"""check_site.py: looks for mistakes on the public KnowMyFlight. Run it every few days and after every change.

  pip install --break-system-packages -q playwright && python3 -m playwright install chromium
  python3 -I check_site.py CLONE            (CLONE = a folder holding the gh-pages branch)

It opens the site from that folder in a real browser and checks:
  1. the files: every trip names an airline, airports and a plane the site knows, nothing private is in trips.json,
     every recording in voice/said.json is there, and every file the page loads exists
  2. every plane of every airline (about 2,000): seats are built, none twice, none outside the plane, rows do not overlap,
     every seat has a rating, and no text says undefined or NaN
  3. the voice: every sentence of every plane's tour has a recording, so the phone's own voice is never needed
  4. his checked cabins: every seat a rule names is really on the plane
  5. the calendar: the list of trips on five dates across the year, with the page's clock moved
It prints one line per fault and ends with PASS or FAIL. It changes nothing."""
import sys, os, re, json, csv, threading, http.server, functools, datetime
ROOT = sys.argv[1].rstrip('/') + '/'; bad = []; notes = []
def fault(t, x=''): bad.append((t + (': ' + str(x)[:260] if x != '' else '')))
J = lambda p: json.load(open(ROOT + p, encoding='utf8'))

# 1. the files
T = J('trips.json'); AL = J('data/airlines.json'); PL = J('data/planes.json'); said = J('voice/said.json')
AP = {r['iata']: r for r in csv.DictReader(open(ROOT + 'data/airports.csv', encoding='utf8'))}
alc = {a['c'] for a in AL}; plc = {p['code'] for p in PL}
if len(plc) != len(PL): fault('a plane is listed twice')
for p in PL:
    w = p['geo']['win'][0]
    if not (w[0] < w[1] and w[0] < p['L'] * .4): fault('a plane has its windows in the wrong place', [p['code'], w[:2]])
    if not (8 < p['L'] < 80 and 8 < p['span'] < 82 and 2 < p['H'] < 26 and p.get('name')): fault('a plane has odd sizes', [p['code'], p['L'], p['span'], p['H']])
for a in AL:
    for k, v in (a.get('p') or {}).items():
        if k in ('body', 'belly', 'tail', 'engine', 'let') and not re.fullmatch(r'#[0-9a-fA-F]{6}', str(v)): fault('an airline colour is not a colour', [a['c'], k, v])
for c, r in AP.items():
    if not (-90 <= float(r['lat']) <= 90 and -180 <= float(r['lon']) <= 180 and r['country'] and r['tz']): fault('an airport has a bad place', c)
days = []
for f in T['flights']:
    if set(f) - {'id', 'al', 'from', 'to', 'day', 'plane', 'cab', 'via', 'eg'}: fault('a trip carries more than route, date and plane', sorted(set(f) - {'id', 'al', 'from', 'to', 'day', 'plane', 'cab', 'via', 'eg'}))
    if f['al'] not in alc or f['from'] not in AP or f['to'] not in AP or f['plane'] not in plc: fault('a trip names something the site does not know', f['id'])
    if f.get('cab') and f['cab'] not in T['cabins']: fault('a trip names a cabin that is not there', f['id'])
    if not re.fullmatch(r't-[a-z]{3}-[a-z]{3}-\d{6}', f['id']): fault('a trip has an odd name', f['id'])
    try: d = datetime.date.fromisoformat(f['day']); days.append(d); d.year >= 2027 or fault('a trip is before 2027', f['id'])
    except Exception: fault('a trip has no real date', f['id'])
if days != sorted(days): fault('the trips are out of order')
if re.search(r'\b[A-Z]{2}\d{2,4}\b', json.dumps(T['flights'])): fault('something that looks like a flight number is in trips.json')
have = {f[:-4] for f in os.listdir(ROOT + 'voice') if f.endswith('.mp3')}
if set(said.values()) - have: fault('recordings are listed but missing', len(set(said.values()) - have))
if have - set(said.values()): fault('recordings are there but not listed', len(have - set(said.values())))
small = [f for f in have if os.path.getsize(ROOT + 'voice/' + f + '.mp3') < 2500]
if small: fault('recordings are too short to be speech', small[:5])
html = open(ROOT + 'index.html', encoding='utf8').read()
for src in re.findall(r'(?:src|href)="([^"#:]+)"', html):
    if not os.path.exists(ROOT + src.split('?')[0]): fault('the page loads a file that is not there', src)

# 2 to 5, in a browser
SWEEP = r"""async()=>{const C=Core,AL=Object.values(C.db.airlines),bad=[],dev=[],phone={},gone=new Set(),junk=/undefined|NaN|\bnull\b|\[object|Infinity/;let n=0,seats=0,steps=0,nowhy=0,nogood=0;
const said=await(await fetch('voice/said.json')).json(),heard=t=>said[t]?1:0;
const bits=t=>{let k=0;for(const s of(t.match(/[^.!?]+[.!?]+/g)||[t]).map(x=>x.trim())){const m=/^(\d+) seats, (.+)$/.exec(s),L=m?[m[1]+' seats.',m[2]]:[s];for(let i=0;i<L.length;i++){if(heard(L[i]))k++;else if(!(m&&i===0))return 0;else gone.add(+m[1])}}return k};
const look=(tag,x,p)=>{const L=x.seats;seats+=L.length;if(new Set(L.map(s=>s.id)).size!==L.length)bad.push(tag+': the same seat twice');
 const rows={},back=p.geo.win[0][1]+(p.geo.tailEng?.4:1.6);let past=0;for(const s of L){if(!(Number.isInteger(s.level)&&s.level>=1&&s.level<=5))bad.push(tag+' '+s.id+': rating '+s.level);if(!Array.isArray(s.why)||junk.test(s.why.join(' ')))bad.push(tag+' '+s.id+': reasons '+JSON.stringify(s.why));if(Array.isArray(s.why)&&!s.why.length)nowhy++;if(!(s.z>=0&&s.pos>0&&s.pos<p.L))bad.push(tag+' '+s.id+': outside the plane at '+s.pos);if(x.c.est&&!s.up&&s.pos>back+1)past=Math.max(past,s.pos-back);const k=s.di+'|'+(s.up?1:0),R=rows[k]=rows[k]||{};R[s.row]=Math.min(R[s.row]==null?1e9:R[s.row],s.z)}
 if(past)bad.push(tag+': seats sit '+past.toFixed(1)+' m behind the last window');
 for(const k in rows){const R=Object.keys(rows[k]).map(Number).sort((a,b)=>a-b);for(let i=1;i<R.length;i++){const g=rows[k][R[i]]-rows[k][R[i-1]];if(!(g>.5))bad.push(tag+': rows '+R[i-1]+' and '+R[i]+' are '+g.toFixed(2)+' m apart')}}
 for(const c of x.classes||[])if(!L.some(s=>s.sec===c))bad.push(tag+': no seats in '+c);if(!L.some(s=>s.level>=4))nogood++;
 for(const st of Words.TOUR(p,{seats:App.seatsOn?App.seatsOn(x):L.length,classes:x.classes,seat:''})){steps++;const w=st[1]+'. '+st[2];if(junk.test(w))bad.push(tag+': the tour says '+w.slice(0,90));if(!heard(w)&&!bits(w))phone[w]=(phone[w]||0)+1}};
for(const a of AL)for(const code of Object.keys(a.f||{})){const p=C.db.planes[code];if(!p)continue;const tag=a.c+' '+code;let x;try{x=App.make({no:(a.i||'XX')+'1',al:a.c,from:'LHR',to:Layout.isWide(code)?'JFK':'FRA',day:'2027-03-04',time:'10:00',plane:code,id:'z'+n})}catch(e){bad.push(tag+': '+e.message);continue}n++;if(!x||!x.seats||!x.seats.length){bad.push(tag+': no seats');continue}
 const want=(x.opts||[]).map(q=>q[1]+q[2]+q[3]+q[4]+q[5]).filter(Boolean);if(want.length){const got=App.seatsOn?App.seatsOn(x):x.seats.length,d=Math.min(...want.map(w=>Math.abs(w-got)));dev.push([d/want[0],d,tag,got,want.join('/')])}look(tag,x,p);if(n%150===0)await new Promise(r=>setTimeout(r))}
/* his own trips, on the cabins that were checked by hand */
const T=await(await fetch('trips.json')).json(),cab=[],exp=s=>{const o=[];for(const t of String(s||'').split(/\s+/).filter(Boolean)){const m=/^(\d+)(?:-(\d+))?([A-Z]*)$/.exec(t);if(!m){o.push({odd:t});continue}for(let r=+m[1];r<=+(m[2]||m[1]);r++)o.push({r,l:m[3],span:!!m[2]})}return o},seen={};
for(const f of T.flights){let x;try{x=App.make(f)}catch(e){bad.push(f.id+': '+e.message);continue}if(!x){bad.push(f.id+': will not open');continue}look(f.id,x,x.p);const c=T.cabins[f.cab];if(!c||seen[f.cab])continue;seen[f.cab]=1;if(x.c.est)bad.push(f.id+': the checked cabin '+f.cab+' is not the one shown');
 const rows=new Set(x.seats.map(s=>s.row)),free=x.c.free||[],has=id=>x.byId[id]||free.includes(id),tag='cabin '+f.cab;const phys=c.decks.reduce((a,d)=>a+exp(d.rows).length*d.blocks.join('').length,0)-exp(c.missing).reduce((a,e)=>a+e.l.length,0),told=App.seatsOn?App.seatsOn(x):x.seats.length;if(phys!==told)bad.push(tag+': the tour says '+told+' seats, the plane has '+phys);cab.push([f.cab,told,(x.opts||[]).map(q=>q[1]+q[2]+q[3]+q[4]+q[5]).join('/'),x.p.code]);
 (c.rules||[]).forEach((r,i)=>{for(const e of exp(r[0])){if(e.odd){bad.push(tag+': rule '+(i+1)+' has '+e.odd);continue}if(!rows.has(e.r)){if(!e.span)bad.push(tag+': rule '+(i+1)+' names row '+e.r+', which is not on the plane');continue}for(const l of e.l)if(!has(e.r+l))bad.push(tag+': rule '+(i+1)+' names seat '+e.r+l+', which is not on the plane')}});
 for(const e of exp(c.missing)){if(e.odd||!rows.has(e.r))bad.push(tag+': missing names '+(e.odd||e.r));else for(const l of e.l)if(x.byId[e.r+l])bad.push(tag+': '+e.r+l+' is drawn but listed as missing')}
 for(const k of['nowin','offwin'])for(const e of exp(c[k])){if(e.odd)bad.push(tag+': '+k+' has '+e.odd);else for(const l of e.l){const s=x.byId[e.r+l];if(!s)bad.push(tag+': '+k+' names '+e.r+l+', which is not on the plane');else if(!s.win&&x.seats.some(q=>q.row===s.row&&q.side===s.side&&q.win))bad.push(tag+': '+k+' names '+e.r+l+', which is not a window seat')}}
 for(const r of c.exits||[])if(!rows.has(+r))bad.push(tag+': exit row '+r+' is not on the plane')}
dev.sort((a,b)=>b[0]-a[0]);return{n,seats,steps,nowhy,nogood,bad:[...new Set(bad)].slice(0,40),many:bad.length,off:dev.filter(d=>d[0]>.04&&d[1]>6).length,worst:dev.slice(0,8).map(d=>d.slice(2).join(' ')),phone:Object.entries(phone).sort((a,b)=>b[1]-a[1]).slice(0,12).map(e=>e[1]+'x '+e[0].slice(0,150)),phones:Object.keys(phone).length,gone:[...gone].sort((a,b)=>a-b),cab}}"""
CLOCK = "(()=>{const T=%d,D=Date;class F extends D{constructor(...a){a.length?super(...a):super(T)}static now(){return T}};window.Date=F})()"
READY = "()=>window.App&&(document.querySelector('#shade').classList.contains('up')||document.body.classList.contains('nostage')&&document.querySelector('#view h1'))"
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-gpu', '--disable-3d-apis'])
    def page(clock=None):
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='en-GB', timezone_id='Europe/London', reduced_motion='reduce'); g = c.new_page(); errs = []
        g.on('pageerror', lambda e: errs.append('the page broke: ' + str(e)[:240])); g.on('console', lambda m: m.type == 'error' and 'ERR_' not in m.text and errs.append('the page reported: ' + m.text[:240]))
        g.on('response', lambda r: r.status >= 400 and errs.append(f'{r.status} for {r.url[-80:]}'))
        g.route('https://troyhill07.github.io/Departures/**', lambda r: r.fulfill(body='<main id="board">board</main>', content_type='text/html'))
        if clock: g.add_init_script(CLOCK % clock)
        g.goto(U); g.wait_for_function(READY, timeout=90000); g.wait_for_timeout(900); return c, g, errs
    c, g, errs = page(); r = g.evaluate(SWEEP)
    if g.locator('#egs .dep.trips button').count():
        g.locator('#egs .dep.trips button').first.tap(); g.wait_for_timeout(1500); t = g.inner_text('#view'); m = re.search(r'The sun is mostly[^.]*\.|in daylight|in the dark|in twilight|with the sun low', t)
        if m: fault('a trip with no time still gives advice that depends on the time', m.group(0))
        if '––:––' not in t: fault('a trip shows a time')
    c.close()
    for x in r['bad']: fault(x)
    if r['many'] > len(r['bad']): fault('and more of the same', r['many'] - len(r['bad']))
    if r['phones']: fault('tour sentences with no recording, so the phone voice would read them', [r['phones'], r['phone'][:4]])
    for x in errs: fault(x)
    print(f"{r['n']} planes of airlines, {r['seats']} seats, {r['steps']} tour steps")
    print('seat counts with no recording (the number is skipped, by design):', len(r['gone']), r['gone'][:6], '...' if len(r['gone']) > 6 else '')
    print('built seat count far from the airline\'s own figure:', r['off'], '| worst:', r['worst'][:5]); print('planes with no good seat marked:', r['nogood'], '| seats with no reason given:', r['nowhy'])
    print('his cabins (name, seats drawn, airline figure, plane):', r['cab'])
    # 5. the calendar
    last = max(days) if days else datetime.date(2027, 1, 1); first = min(days) if days else last
    for d in sorted({first - datetime.timedelta(days=20), first, first + datetime.timedelta(days=5), first + datetime.timedelta(days=150), last, last + datetime.timedelta(days=40)}):
        c, g, errs = page(int(datetime.datetime(d.year, d.month, d.day, 12).timestamp() * 1000)); t = g.inner_text('#view'); rows = g.locator('#egs .dep.trips button'); n = rows.count(); r0 = ' '.join(rows.first.inner_text().split()) if n else ''
        left = [f for f in T['flights'] if datetime.date.fromisoformat(f['day']) >= d]; k = (datetime.date.fromisoformat(left[0]['day']) - d).days if left else 0; lab = datetime.date.fromisoformat(left[0]['day']).strftime('%-d %b').upper() if left else ''
        if re.search(r'undefined|NaN|null|Invalid|-\d+ d\b', t): fault(f'on {d} the first page says something broken', re.search(r'.{30}(undefined|NaN|null|Invalid|-\d+ d\b).{20}', t, re.S).group(0))
        if 'See your seat before you fly' not in t or g.locator('#code').count() != 1: fault(f'on {d} the flight search is not on the first page')
        if n and not left: fault(f'on {d} trips are still listed after the last one', r0)
        if left and not n: fault(f'on {d} no trip is listed though {len(left)} are still to come')
        if left and n and not (r0.startswith(lab) and r0.endswith(f'{k} d' if k else 'Today')): fault(f'on {d} the next flight should read {lab} ... ' + (f'{k} d' if k else 'Today'), r0)
        if g.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1"): fault(f'on {d} the page scrolls sideways')
        for x in errs: fault(f'on {d} ' + x)
        print(d, '|', n, 'rows |', r0[:70] or t.replace('\n', ' ')[:70]); c.close()
    b.close()
print('PASS' if not bad else f'FAIL, {len(bad)} faults'); [print(' -', x) for x in bad[:45]]; sys.exit(bool(bad))
