"""Draws the toy weapon sounds from scratch (no recordings): pops, foomps, plinks, pews, boings, wind-up clicks.
usage: make_toys.py   (needs numpy, soundfile, ffmpeg) -> assets/audio/t_*.mp3"""
import numpy as np,soundfile as sf,subprocess,tempfile,pathlib
R=pathlib.Path(__file__).resolve().parents[2]/'assets/audio';S=44100;rng=np.random.default_rng(7)
T=lambda d:np.arange(int(S*d))/S
def tone(f,d,a=.004,k=6,h=(1,)):
    """f: function of time (0..1) giving Hz; k: how fast it fades; h: overtone levels"""
    t=T(d);ph=2*np.pi*np.cumsum(f(t/d))/S
    return sum(v*np.sin(ph*(i+1)) for i,v in enumerate(h))*np.minimum(1,t/a)*np.exp(-k*t/d)
def bell(f,d,k=7):t=T(d);return sum(v*np.sin(2*np.pi*f*m*t)*np.exp(-k*q*t/d) for m,v,q in((1,1,1),(2.76,.35,1.8),(5.4,.12,3)))*np.minimum(1,t/.002)
def air(d,lo,hi,k=5):
    n=rng.standard_normal(int(S*d));F=np.fft.rfft(n);q=np.fft.rfftfreq(len(n),1/S);n=np.fft.irfft(F*np.exp(-((np.log2(np.maximum(q,1))-np.log2((lo*hi)**.5))/(.5*np.log2(hi/lo)))**2),len(n))
    t=T(d)[:len(n)];return n/np.abs(n).max()*np.minimum(1,t/.012)*np.exp(-k*t/d)
def mix(*p):
    o=np.zeros(max(int(S*w)+len(x) for w,v,x in p))
    for w,v,x in p:i=int(S*w);o[i:i+len(x)]+=v*x
    return o
wob=lambda a,b,r,m:(lambda u:(a+(b-a)*u)*(1+m*(1-u)*np.sin(2*np.pi*r*u)))
O={
 't_pop':mix((0,1,tone(lambda u:420+1300*u**.6,.085,.003,3)),(0,.12,air(.03,1500,5000))),
 't_foomp':mix((0,1,tone(lambda u:130+330*np.sin(np.pi*u**.7),.26,.01,3,(1,.25))),(0,.35,air(.28,300,1500,4)),*[(.09+.035*i,.16,bell(f,.22)) for i,f in enumerate((1319,1568,1976,2349))]),
 't_plink':mix((0,.8,bell(1568,.5)),(.0,.55,tone(lambda u:500+1500*u,.24,.01,2)),(.11,.35,bell(2349,.45))),
 't_pew':mix((0,.8,tone(lambda u:1700*np.exp(-2.1*u)+260,.2,.003,3,(1,.18))),(.04,.2,bell(2637,.25))),
 't_boing':mix((0,1,tone(wob(210,330,7,.34),.5,.004,4,(1,.4,.15)))),
 't_zip':mix((0,.8,tone(lambda u:500+1700*u**1.6,.17,.006,2,(1,.12))),(0,.3,air(.18,900,4000))),
 't_sparkle':mix(*[(.045*i,.6,bell(f,.4)) for i,f in enumerate((1047,1319,1568,2093,2637))]),
 't_poof':mix((0,1,tone(lambda u:260-150*u,.5,.012,4,(1,.3))),(0,.7,air(.6,150,1400,4)),*[(.1+.05*i,.2,bell(f,.4)) for i,f in enumerate((784,988,1175,1568,1976))]),
 't_tock':mix((0,1,tone(lambda u:920-120*u,.07,.001,6,(1,.3))),(0,.15,air(.02,2000,6000))),
 't_wind':mix(*[(.055*i,.7,tone(lambda u,f=640+45*i:f-60*u,.045,.001,6,(1,.4))) for i in range(6)]),
 't_ding':mix((0,.8,bell(1319,.6)),(.08,.7,bell(1760,.7)))}
for n,a in O.items():
    a=np.concatenate([a/np.abs(a).max()*.8,np.zeros(400)]);a[-900:]*=np.linspace(1,0,900)
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        sf.write(f.name,a,S);subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f.name,'-ac','1','-b:a','80k','-map_metadata','-1',str(R/(n+'.mp3'))],check=True)
print(len(O),'sounds')
