"""voice.py: records George for the PUBLIC KnowMyFlight (branch gh-pages, folder voice/).
The page looks a sentence up in voice/said.json by its exact words on the page and plays voice/<name>.mp3. Anything not in that
list is read by the phone's own voice, which sounds like a machine, so every sentence the tours can say should be here:
each plane's tour ("The nose. Two pilots sit..."), the seat-tour sentences, "The cabin.", "186 seats.", "3-3 across, with one aisle.",
"Green is good, red is bad." and "From the front: Business, Economy.".

  pip install --break-system-packages -q kokoro-onnx soundfile numpy
  B=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0; mkdir -p M
  curl -sL -o M/kokoro.onnx $B/kokoro-v1.0.fp16.onnx; curl -sL -o M/voices.bin $B/voices-v1.0.bin     (177464787 and 28214398 bytes)
  python3 -I voice.py CLONE M "A new sentence, exactly as the page shows it." ["Another."]
  python3 -I voice.py CLONE M --file texts.json        (a JSON list of sentences)
Then commit and push gh-pages. Sentences already recorded are skipped.

How he was made to sound like a person (27 December 2026). Keep these, so new clips match the rest:
70% bm_george + 30% bm_fable, 0.92 speed (about 150 words a minute), the pause after each sentence stretched to about half a second,
numbers and units said as words ("one point nine metres"), rumble cut, a little warmth, loudness matched, 64 kbps mono."""
import json,re,subprocess,sys,os,hashlib,numpy as np,soundfile as sf
CLONE,M=sys.argv[1].rstrip('/')+'/',sys.argv[2]; A=sys.argv[3:]; TEXTS=json.load(open(A[1],encoding='utf8')) if A and A[0]=='--file' else A
VOICE=[('bm_george',.7),('bm_fable',.3)];SPEED=.92
W='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split();T='twenty thirty forty fifty sixty seventy eighty ninety'.split()
def num(n):
    n=int(n);return W[n] if n<20 else T[n//10-2]+('-'+W[n%10] if n%10 else '') if n<100 else W[n//100]+' hundred'+(' and '+num(n%100) if n%100 else '') if n<1000 else num(n//1000)+' thousand'+((' and ' if n%1000<100 else ' ')+num(n%1000) if n%1000 else '')
def nth(n):
    w=num(n);a,b=(w.rsplit('-',1)+[''])[:2] if '-' in w else ('',w);o={'one':'first','two':'second','three':'third','five':'fifth','eight':'eighth','nine':'ninth','twelve':'twelfth'}.get(b) or (b[:-1]+'ieth' if b.endswith('y') else b+'th');return a+'-'+o if a else o
UNIT={'m':('metre','metres'),'cm':('centimetre','centimetres'),'km':('kilometre','kilometres'),'kg':('kilo','kilos'),'mm':('millimetre','millimetres')}
def ear(t):
    t=t.replace('’',"'")
    for a,b in {'Łódź':'Woodge','Gdańsk':'Gdansk','KLM':'K L M','Jet2':'Jet Two','km/h':'kilometres an hour','Wi-Fi':'wifi',' above across':' above'}.items(): t=t.replace(a,b)
    t=re.sub(r'\b7([0-8])7\b',lambda m:'seven '+W[int(m[1])]+' seven',t)                                   # 737, 747, 787
    t=re.sub(r'\b(\d)-(\d)-(\d)\b',lambda m:f'{W[int(m[1])]}, {W[int(m[2])]}, {W[int(m[3])]}',t)             # 3-4-3 seats across
    t=re.sub(r'\b(\d)-(\d)\b',lambda m:f'{W[int(m[1])]} and {W[int(m[2])]}',t)                                # 3-3
    t=re.sub(r'\b(\d{1,2})([A-K])\b',lambda m:num(m[1])+(' eh' if m[2]=='A' else ' '+m[2]),t)                 # seat 10A: "eh" makes him say the letter
    t=re.sub(r'£(\d+)',lambda m:num(m[1])+' pounds',t); t=re.sub(r'\b(\d+)(?:st|nd|rd|th)\b',lambda m:nth(m[1]),t)
    dec=lambda s:num(s.split('.')[0])+(' point '+' '.join(W[int(c)] for c in s.split('.')[1]) if '.' in s else '')
    t=re.sub(r'\b(\d+(?:\.\d+)?)[ -]?(cm|km|kg|mm|m)\b',lambda m:dec(m[1])+' '+UNIT[m[2]][0 if m[1]=='1' else 1],t)  # 1.9 m, 36 m, 78 cm
    t=re.sub(r'\b(\d+(?:\.\d+)?)-inch\b',lambda m:dec(m[1])+' inch',t); t=re.sub(r'(\d+(?:\.\d+)?) ?%',lambda m:dec(m[1])+' per cent',t)
    t=re.sub(r'\b\d+\.\d+\b',lambda m:dec(m[0]),t)
    return re.sub(r'\d+',lambda m:num(m[0]),t)

def breathe(a,sr,lo=.2,scale=1.7,cap=.62,floor=.42):
    """stretch each pause between sentences. A pause is 0.2 s or more of near silence inside the clip."""
    hop=int(sr*.01); n=len(a)//hop; rms=np.sqrt((a[:n*hop].reshape(n,hop)**2).mean(1)); sil=rms<.012*rms.max()
    first=int(np.argmax(~sil)); last=n-int(np.argmax(~sil[::-1])); out=[a[:first*hop]]; i=first
    while i<last:
        if not sil[i]:
            j=i
            while j<last and not sil[j]: j+=1
            out.append(a[i*hop:j*hop]); i=j
        else:
            j=i
            while j<last and sil[j]: j+=1
            d=(j-i)*.01; seg=a[i*hop:j*hop]
            if d>=lo:
                want=min(cap,max(floor,d*scale)); extra=int((want-d)*sr)
                if extra>0: m=len(seg)//2; seg=np.concatenate([seg[:m],np.zeros(extra,dtype=a.dtype),seg[m:]])
            out.append(seg); i=j
    out.append(a[last*hop:]); return np.concatenate(out)
CHAIN='highpass=f=70,equalizer=f=170:t=q:w=0.9:g=1.5,equalizer=f=3200:t=q:w=1.2:g=1.5,equalizer=f=7200:t=q:w=2:g=-1.5,acompressor=threshold=-21dB:ratio=2:attack=12:release=160:makeup=1.5,loudnorm=I=-16:TP=-1.5:LRA=11'
P=CLONE+'voice/said.json'; said=json.load(open(P,encoding='utf8')); k=None; made=0
for t in TEXTS:
    if t in said and os.path.exists(CLONE+'voice/'+said[t]+'.mp3'): continue
    if not k:
        from kokoro_onnx import Kokoro; k=Kokoro(M+'/kokoro.onnx',M+'/voices.bin'); voice=sum(k.get_voice_style(n)*w for n,w in VOICE)
    i='s-'+hashlib.md5(t.encode()).hexdigest()[:8]; a,sr=k.create(ear(t),voice=voice,speed=SPEED,lang='en-gb'); a=breathe(a.astype('float32'),sr)
    a=np.concatenate([np.zeros(int(sr*.06),dtype='float32'),a,np.zeros(int(sr*.28),dtype='float32')]); sf.write(M+'/x.wav',a,sr)
    subprocess.run(['ffmpeg','-y','-v','error','-i',M+'/x.wav','-af',CHAIN,'-ar','24000','-ac','1','-b:a','64k',CLONE+'voice/'+i+'.mp3'],check=True)
    said[t]=i; json.dump(said,open(P,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':')); made+=1; print(i,'|',ear(t),flush=True)
print(made,'recorded,',len(said),'in the list')
