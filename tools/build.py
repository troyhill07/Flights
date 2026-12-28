"""build.py SRC OUT: builds the PUBLIC KnowMyFlight (GitHub Pages) from a full copy of Troy's live site.
   SRC = folder with every live file (mine.json included). OUT = clone of github troyhill07/Flights, branch gh-pages.
   In: the tool (lookup, 3D seats, planes, classes, seat-tour voice) and his trips as examples.
   Out: mine.json, hotels, his seats and notes, per-flight advice clips, his name on the passport, films, tools, and the flight number and times of any flight that has not landed.
   Run it again after he books, moves or flies a flight, then check it in a browser, then commit and push OUT."""
import sys,os,re,json,shutil,glob
from datetime import datetime,timezone
SRC,OUT=[a.rstrip('/')+'/' for a in sys.argv[1:3]]
HOME='GB'; AIRPORTS=SRC+'data/airports.csv'
for f in os.listdir(OUT):
    if f not in('.git','voice'): (shutil.rmtree if os.path.isdir(OUT+f) else os.remove)(OUT+f)
for f in 'index.html style.css airframe.js sky.js stage.js layout.js cabin.js seat3d.js fit.js core.js words.js globe.js views.js labels.js keys.js world.js passport.js book.js app.js icon-180.png icon-512.png'.split(): shutil.copy(SRC+f,OUT+f)
os.makedirs(OUT+'data/codes'); os.makedirs(OUT+'g')
for f in 'planes.json airlines.json airports.csv countries.json below.json below.png world.json'.split(): shutil.copy(SRC+'data/'+f,OUT+'data/'+f)
for f in glob.glob(SRC+'data/codes/*.csv'): shutil.copy(f,OUT+'data/codes/')
# George's recordings. The public site has many more than his own (every plane's tour, the cabin sentences, seat counts), and they live
# in the public repository itself: voice/ is kept across a rebuild. Pass a third folder to replace it with a newer set.
VOICE=(sys.argv[3].rstrip('/')+'/') if len(sys.argv)>3 else ''
if VOICE or not os.path.exists(OUT+'voice/said.json'):
    shutil.rmtree(OUT+'voice',ignore_errors=True); shutil.copytree(VOICE or SRC+'voice',OUT+'voice')
_said=json.load(open(OUT+'voice/said.json',encoding='utf8')); assert all(os.path.exists(OUT+'voice/'+v+'.mp3') for v in _said.values()),'a recording named in voice/said.json is missing'
for f in os.listdir(OUT+'voice'):
    if f.endswith('.mp3') and f[:-4] not in set(_said.values()): os.remove(OUT+'voice/'+f)        # a clip nobody asks for any more
for f in glob.glob(SRC+'g/*'):
    if not os.path.basename(f).startswith('m-'): shutil.copy(f,OUT+'g/')      # m-<flight>-<date> pictures belong to his own flights
P=[p for p in json.load(open(SRC+'data/places.json',encoding='utf8')) if not p['id'].startswith('m-')]
json.dump(P,open(OUT+'data/places.json','w',encoding='utf8'),ensure_ascii=False)
# his trips, as examples
M=json.load(open(SRC+'mine.json',encoding='utf8')); now=datetime.now(timezone.utc); T=[]; cabs=set()
CC={l.split(',')[0]:l.split(',')[2] for l in open(AIRPORTS,encoding='utf8').read().split('\n')[1:] if l.count(',')>3}   # airport -> country
G=[]; g=[]
for f in sorted([f for f in M['flights'] if f.get('dep') and f.get('arr') and f['dep'][:4]>='2027'],key=lambda f:datetime.fromisoformat(f['dep'])):
    g.append(f)
    if CC.get(f['to'])==HOME: G.append(g); g=[]        # a trip ends when a flight lands back in his own country
if g: G.append(g)
for g in G:
    if datetime.fromisoformat(g[-1]['arr'])<now: continue          # the trip is over: he wants it off the public list
    for f in g:
        dep=f['dep']; t={'id':f"t-{f['from']}-{f['to']}-{dep[5:7]}{dep[8:10]}{dep[2:4]}".lower(),'al':f['al'],'from':f['from'],'to':f['to'],'day':dep[:10]}
        for k in('plane','cab','via'):
            if f.get(k): t[k]=f[k]
        t['eg']=1                                                  # route, date and plane only: never a flight number or a time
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
json.dump({'flights':T,'cabins':clean({k:C[k] for k in sorted(cabs) if k in C}),'board':clean(M['more'].get('board',{}))},open(OUT+'trips.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
open(OUT+'edition.js','w',encoding='utf8').write("/* edition.js: the public KnowMyFlight. The tool works for anyone and starts empty. trips.json lists the builder's own trips as examples: no flight number or time until a flight has landed. */\nwindow.EDITION = { key: 'kmf-public', ground: 'g/', home: 'alps', trips: 'trips.json', egName: 'Troy', egHome: 'GB', egBoard: 'https://troyhill07.github.io/Departures/' };\n")
def sub(f,pairs):
    s=open(OUT+f,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:70]); s=s.replace(a,b)
    open(OUT+f,'w',encoding='utf8').write(s)
sub('app.js',[
 ("if (ED.mine) { const m = await C.J(ED.mine); base = [...(m.flown || []), ...m.flights]; ED.been = m.been; Object.assign(ED, m.more || {}) }",
  "if (ED.mine) { const m = await C.J(ED.mine); base = [...(m.flown || []), ...m.flights]; ED.been = m.been; Object.assign(ED, m.more || {}) } /* example trips: they can be opened, but they are not the visitor's flights and stamp nothing */ if (ED.trips) { const m = await C.J(ED.trips); ED.cabins = m.cabins; ED.board = m.board; ED.eg = m.flights; m.flights.forEach(f => { seen[f.id] = f }) }"),
 ("const home = () => {","const egs = t => ED.eg && ED.eg.length ? V.egs(ED.eg.map(make).filter(Boolean), t, ED.egName || '') : ''; const home = () => {"),
 ("</section>${shelf()}${ED.extra || ''}${foot()}`); show(","</section>${egs(t)}${shelf()}${ED.extra || ''}${foot()}`); show("),
 ("</div></section>${l.length ? `<section class=\"band walled\"><h2>Flown</h2>","</div></section>${egs(t)}${l.length ? `<section class=\"band walled\"><h2>Flown</h2>"),
 (" hop: e => { const [no, al, from, to] = e.dataset.v.split('|');"," eg: e => { location.hash = '#f-' + e.dataset.v }, hop: e => { const [no, al, from, to] = e.dataset.v.split('|');"),
])
sub('views.js',[
 ("<b>${C.hm(x.dep, x.A.tz)}</b>","<b>${x.f.eg === 1 ? '––:––' : C.hm(x.dep, x.A.tz)}</b>"),
 ("<b>${C.hm(x.arr, x.B.tz)}</b>","<b>${x.f.eg === 1 ? '––:––' : C.hm(x.arr, x.B.tz)}</b>"),
 ("${x.est && x.dep > now ? '<p class=\"small\">The landing time is worked out from the distance. Your booking has the exact one.</p>' : ''}",
  "${x.f.eg === 1 ? '<p class=\"small\">A real trip: the route, date and plane are real. The flight number and times are left out, so the light is drawn for a 10:00 take-off.</p>' : x.est && x.dep > now ? '<p class=\"small\">The landing time is worked out from the distance. Your booking has the exact one.</p>' : ''}"),
 ("return { pass, room6,",
  "/* the builder's own trips, as examples to open */ const egs = (L, now, who) => { const day = x => C.fmt(x.dep, x.A.tz, { day: 'numeric', month: 'short' }).toUpperCase().replace('SEPT', 'SEP'), left = x => { const n = Math.floor((x.dep - now) / 864e5); return n > 0 ? n + ' d' : 'Soon' }, row = x => `<button type=\"button\" data-do=\"eg\" data-v=\"${E(x.id)}\"><b>${day(x)}</b><span>${E(short(x.A.name))} to ${E(short(x.B.name))}<small>${E(x.al.n)} · ${E(x.p.name)}${x.f.eg === 2 && x.no ? ' · ' + E(x.no) : ''}</small></span><i>${x.arr < now ? 'Flown' : left(x)}</i></button>`, up = L.filter(x => x.arr >= now), done = L.filter(x => x.arr < now).reverse(), box = (l, k) => `<div class=\"dep trips\" role=\"group\" aria-label=\"${k}\">${l.map(row).join('')}</div>`; if (!L.length) return ''; return `<section class=\"band walled\" id=\"egs\"><h2>${who ? E(poss(who)) + ' next flights' : 'Flights to look at'}</h2><p class=\"small\">Real routes, dates and planes. Tap one to see the plane and its best seats. Flight numbers and times stay off until after landing.</p>${up.length ? box(up.slice(0, 6), 'Next flights') : ''}${up.length > 6 ? `<details class=\"more\"><summary>Show the other ${up.length - 6}</summary>${box(up.slice(6), 'Later flights')}</details>` : ''}${done.length ? `<h3>Flown</h3>${box(done, 'Flown')}` : ''}</section>` }; return { egs, pass, room6,"),
])
# no passport on the public site: out of the menu, off the first page, and its addresses go back to the start
def swap(f,pairs):
    t=open(OUT+f,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(f,a[:60],t.count(a)); t=t.replace(a,b)
    open(OUT+f,'w',encoding='utf8').write(t)
swap('views.js',[(", ['passport', 'pass', 'Passport']]",", ['trips', 'trips', 'Trips']]"),
 ("const ICON = { pass:","const ICON = { trips: '<path d=\"M5 19.500c3.500-9.500 10.500-1 14-10.500\"/><circle cx=\"5\" cy=\"19.500\" r=\"1.700\"/><circle cx=\"19\" cy=\"9\" r=\"1.700\"/>', pass:"),
 ("const shelf = o => `<section class=\"band f shelf\">","const shelf = o => '', shelf0 = o => `<section class=\"band f shelf\">"),
 ("${s ? `<a class=\"btn alt sm\" href=\"#passport\">See the passport</a>` : ''}",""),
 ("your height, the name on your passport and your last four look-ups","your height and your last four look-ups"),
 ("Pictures, passports and videos you make are yours to post. Please do not pass them off as real travel documents.","Pictures you make are yours to post.")])
EGS='/* the builder\'s own trips, as examples to open. A trip ends when a flight lands back in the home country, and its flights leave the list then */ const egs = (L, now, who, all, home) => { const day = x => C.fmt(x.dep, x.A.tz, { day: \'numeric\', month: \'short\' }).toUpperCase().replace(\'SEPT\', \'SEP\'), /* with no time given, a flight counts as still to come until its day is over, and the days left are counted on the calendar */ timed = x => x.f.dep || x.f.time, end = x => timed(x) ? x.arr : new Date(+C.zoned(x.f.day, \'23:59\', x.A.tz) + 6e4), left = x => { const n = timed(x) ? Math.floor((x.dep - now) / 864e5) : Math.round((Date.parse(x.f.day) - Date.parse(C.iso(new Date(+now), x.A.tz))) / 864e5); return n > 0 ? n + \' d\' : timed(x) ? \'Soon\' : \'Today\' }, row = x => `<button type="button" data-do="eg" data-v="${E(x.id)}"><b>${day(x)}</b><span>${E(short(x.A.name))} to ${E(short(x.B.name))}<small>${E(x.al.n)} · ${E(x.p.name)}</small></span><i>${end(x) < now ? \'Flown\' : left(x)}</i></button>`, T = []; let g = []; L.forEach(x => {   /* in the order given: with no times, two flights on one day cannot be sorted here */ g.push(x); if (x.B.cc === home) { T.push(g); g = [] } }); if (g.length) T.push(g); const vis = T.filter(g => end(g[g.length - 1]) >= now).flat(), up = vis.filter(x => end(x) >= now), box = (l, k) => `<div class="dep trips" role="group" aria-label="${k}">${l.map(row).join(\'\')}</div>`, H = all ? \'h1\' : \'h2\'; if (!vis.length) return \'\'; return `<section class="band walled" id="egs"><${H}>${who ? E(poss(who)) + \' next flights\' : \'Flights to look at\'}</${H}><p class="small">Real routes, dates and planes. Tap one to see the plane and its best seats. Flight numbers and times are left out, and a trip leaves this list when it ends.</p>${all ? box(vis, \'Flights\') : box(up.slice(0, 6), \'Next flights\') + (up.length > 6 ? `<details class="more"><summary>Show the other ${up.length - 6}</summary>${box(up.slice(6), \'Later flights\')}</details>` : \'\')}${all ? `<p class="row"><a class="btn alt" href="https://troyhill07.github.io/Departures/">See the year on the departures board</a></p>` : \'\'}</section>` }; /* his departures board, shown live from its own page, so a change to the board shows here with nothing else to do */ const board = (who, src) => `<section class="band walled" id="tripboard"><h1>${who ? E(poss(who)) + \' departures\' : \'Departures\'}</h1><p class="small">Every trip to come, on a live departures board. It changes by itself when a trip is booked or ends. Tap a row for more.</p><iframe id="boardframe" title="${who ? E(poss(who)) + \' departures board\' : \'Departures board\'}" src="${E(src)}"></iframe><p class="row"><a class="btn alt" href="${E(src)}">Open the board on its own</a></p></section>`; return { egs, board, pass, room6,'
t=open(OUT+'views.js',encoding='utf8').read(); a=t.index("/* the builder's own trips, as examples to open */ const egs = "); b=t.index('return { egs, pass, room6,')+len('return { egs, pass, room6,'); open(OUT+'views.js','w',encoding='utf8').write(t[:a]+EGS+t[b:])
swap('app.js',[("const egs = t => ED.eg && ED.eg.length ? V.egs(ED.eg.map(make).filter(Boolean), t, ED.egName || '') : '';","const egs = (t, all) => ED.eg && ED.eg.length ? V.egs(ED.eg.map(make).filter(Boolean), t, ED.egName || '', all, ED.egHome || 'GB') : '', /* the board is a page of its own on the same site, so this page can read its height and show all of it with no second scroll bar */ fitBoard = () => { const f = document.querySelector('#boardframe'); if (!f) return; const fit = () => { try { const d = f.contentDocument, h = d && Math.ceil([...d.body.children].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0) + d.documentElement.scrollTop) + 18; if (h > 300) f.style.height = h + 'px' } catch (e) { /* opened from another address: it keeps the height the page gives it */ } }; f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body) } catch (e) { } }) };"),
 ("else if (h === 'classes') { stageOn(0);","else if (h === 'trips') { stageOn(0); title('Trips'); put(V.board(ED.egName || '', ED.egBoard) + foot()); fitBoard() } else if (h === 'classes') { stageOn(0);"),
 ("classes: 'classes', log: 'passport'","classes: 'classes', trips: 'trips', log: 'passport'"),
 ("const go = async (keep) => {","const go = async (keep) => { if (/^#(log|passport|hotels|world|world-hotels|keyring)$/.test(location.hash)) history.replaceState(null, '', '#home');")])
h=open(OUT+'index.html',encoding='utf8').read(); h=re.sub(r'<title>[^<]*</title>','<title>KnowMyFlight: see your seat before you fly</title>',h)
h=re.sub(r'(<meta name="description" content=")[^"]*(")',r'\1Type a flight number to see the plane in 3D, the view from the window and every seat rated from excellent to bad.\2',h); open(OUT+'index.html','w',encoding='utf8').write(h)
h=open(OUT+'index.html',encoding='utf8').read(); h=re.sub(r'(<meta name="claude:search" content=")[^"]*(")',r'\1KnowMyFlight, a flight app. Type a flight number to see the plane in 3D over real satellite ground, the view from your seat, every seat rated in five colours and all the cabin classes compared. Also called a seat map or seat guide.\2',h); open(OUT+'index.html','w',encoding='utf8').write(h)
c=open(OUT+'style.css',encoding='utf8').read(); open(OUT+'style.css','w',encoding='utf8').write(c.replace("/* Troy's KnowMyFlight.","/* KnowMyFlight.",1)+"\n/* the departures board on the Trips page */\n#boardframe{display:block;width:100%;height:min(86svh,920px);min-height:520px;border:0;border-radius:14px;background:#101216}\n")
open(OUT+'.nojekyll','w').write('')
open(OUT+'README.md','w',encoding='utf8').write("# KnowMyFlight\n\nSee your seat before you fly: https://troyhill07.github.io/Flights/\n\nType a flight number to see the plane in 3D, the view from the window and every seat rated from excellent to bad. Flights you add are saved in your own browser only.\n\nGround pictures: NASA and Copernicus Sentinel. Country outlines: Natural Earth. Seat ratings are worked out from published seat guides, credited on each flight's page.\n")
n=sum(len(fs) for _,_,fs in os.walk(OUT) if '.git' not in _); mb=sum(os.path.getsize(os.path.join(r,f)) for r,_,fs in os.walk(OUT) for f in fs if '/.git' not in r)/1e6
print('public copy:',n,'files',round(mb,1),'MB |',len(T),'trips,',sum(t['eg']==1 for t in T),'to come |',len(P),'places | Troy in index:',len(re.findall('Troy|booked',h)))
