"""Records every spoken line with the open Kokoro-82M voice model (Apache 2.0) and writes the packs assets/voice/v*.mp3 + js/voicelines.js.
pip install kokoro-onnx soundfile ; needs kokoro-v1.0.onnx and voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx releases) and ffmpeg.
usage: make_voices.py MODEL VOICES [--all] [--part I N]      (only missing lines are recorded unless --all; no real person's voice is copied)"""
import sys,json,subprocess,pathlib,re,numpy as np,soundfile as sf,tempfile
from kokoro_onnx import Kokoro
R=pathlib.Path(__file__).resolve().parents[2];OUT=R/'tools/voices/clips';PACK=R/'assets/voice';IDX=R/'js/voicelines.js'
# voice mix, speaking speed, pitch (playback ratio: >1 smaller and higher, <1 bigger and deeper), extra ffmpeg filter
CAST={
 'narr':({'af_heart':1},.80,1,''),'mom':({'af_heart':1},.80,1,''),
 'wren':({'af_heart':.6,'af_bella':.4},1.0,1.22,''),
 'bram':({'am_michael':.65,'em_alex':.35},.90,.90,'equalizer=f=140:t=q:w=1:g=3'),'bram2':None,
 'juniper':({'bf_emma':1},.88,.93,''),'pip':({'am_puck':1},1.0,1.25,''),'moose':({'am_fenrir':1},.90,.84,'equalizer=f=120:t=q:w=1:g=3'),
 'tinwick':({'bm_george':.6,'bm_fable':.4},.94,1.04,'aecho=.8:.6:9|17:.30|.18'),'buttons':({'af_nicole':.25,'bf_isabella':.75},.92,1.12,''),
 'quill':({'am_puck':1},.86,1.10,'')}
SAY={'corazón':'kˌoɹɑsˈoʊn','horchata':'ɔɹtʃˈɑɾə','Pozole':'posˈoʊleɪ','pozole':'posˈoʊleɪ','elote':'ɛlˈoʊɾeɪ','Dilophosaurus':'daɪlˌoʊfəsˈɔːɹəs'}
def vid(w,t):
    h=2166136261
    for c in w+'|'+t:h=((h^ord(c))*16777619)&0xffffffff
    s='';d='0123456789abcdefghijklmnopqrstuvwxyz'
    while h:s=d[h%36]+s;h//=36
    return s or '0'
def clean(t):
    t=t.strip('"').replace('HALT','Halt').replace('THUMP','Thump');return re.sub(r'\.\.\.\s*','... ',t).strip()
def after_pause(a,sr):
    fr=int(.02*sr);q=[np.abs(a[i:i+fr]).max()<.012 for i in range(0,len(a)-fr,fr)];i=int(.5/.02)
    while i<len(q) and not all(q[i:i+6]):i+=1
    while i<len(q) and q[i]:i+=1
    assert i<len(q)-8,'no pause found';return a[max(0,i-2)*fr:]
def main():
    m,v=sys.argv[1:3];K=Kokoro(m,v);L=json.loads(subprocess.check_output(['node',str(R/'tools/voices/collect.mjs')]))
    part=sys.argv[sys.argv.index('--part')+1:][:2] if '--part' in sys.argv else (0,1);unpack()
    for n,(w,t) in enumerate(L):
        if n%int(part[1])!=int(part[0]):continue
        f=OUT/(vid(w,t)+'.mp3')
        if f.exists() and '--all' not in sys.argv:continue
        mix,sp,pi,fx=CAST[w];st=sum(K.get_voice_style(k)*a for k,a in mix.items());lang='en-gb' if next(iter(mix))[0]=='b' else 'en-us'
        ph=K.tokenizer.phonemize(clean(t),lang)
        for k,p in SAY.items():
            if k in t:ph=ph.replace(K.tokenizer.phonemize(k,lang).strip(),p)
        if t.startswith('A! A is'):ph=ph.replace('! ɐ ','! ˈeɪ ')
        lead=w=='narr' and re.match(r'\w+!( |$)',t)  # a very short first word gets a stray 'uh' in front: say it after a lead-in, then cut that away
        if lead:ph='hˈɪɹ ɪt kˈʌmz... '+ph
        a,sr=K.create(ph,voice=st,speed=sp/pi,lang=lang,is_phonemes=True)
        if lead:a=after_pause(a,sr)
        with tempfile.NamedTemporaryFile(suffix='.wav') as x:
            sf.write(x.name,a,sr)
            af=[f'asetrate={int(sr*pi)},aresample=24000','silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04','areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.10,areverse',fx,'highpass=f=70','loudnorm=I=-17:TP=-2:LRA=9','aresample=24000']
            subprocess.run(['ffmpeg','-y','-loglevel','error','-i',x.name,'-af',','.join(q for q in af if q),'-ac','1','-b:a','48k','-map_metadata','-1',str(f)],check=True)
    if '--part' not in sys.argv:index(L)
def unpack():
    """single clips are a local cache; bring them back from the packs when missing"""
    OUT.mkdir(exist_ok=True)
    if any(OUT.glob('*.mp3')) or not IDX.exists():return
    for k,(d,n,o,l) in json.loads(IDX.read_text().split('VOX=')[1].rstrip().rstrip(';')).items():(OUT/(k+'.mp3')).write_bytes((PACK/f'v{n}.mp3').read_bytes()[o:o+l])
def index(L):
    """joins the clips into packs of about 260 KB in story order, so the game makes few downloads"""
    D={};P=[b'']
    for w,t in L:
        k=vid(w,t);f=OUT/(k+'.mp3');b=f.read_bytes()
        if k in D:continue
        if len(P[-1])+len(b)>260000:P.append(b'')
        D[k]=[round(float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(f)])),2),len(P)-1,len(P[-1]),len(b)];P[-1]+=b
    PACK.mkdir(exist_ok=True)
    for f in PACK.glob('v*.mp3'):f.unlink()
    for n,b in enumerate(P):(PACK/f'v{n}.mp3').write_bytes(b)
    IDX.write_text('// written by tools/voices/make_voices.py: [seconds, pack, first byte, bytes] of each recorded line\nexport const VOX='+json.dumps(D,separators=(',',':'))+';\n');print(len(D),'lines',round(sum(d[0] for d in D.values())),'s',len(P),'packs')
if __name__=='__main__':main()
