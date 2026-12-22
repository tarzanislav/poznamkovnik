# SPDX-License-Identifier: MPL-2.0
# Maľuje obrázky app/src/obrazky/abstrakcia-*.webp (vzhľad Abstrakcia). Potrebuje numpy, opencv a cairocffi;
# pri zostavení aplikácie sa nespúšťa.
# python3 abstrakcia.py 1920 1200 den sirka-den.png   (aj noc; telefón: 860 1860), potom WebP s kvalitou 80.
# Vlastná abstraktná kompozícia v duchu geometrickej abstrakcie 20. rokov: vrstvy farby s ťahmi štetca,
# lazúrami, mäkkými svätožiarami, tenkými čiernymi líniami a štruktúrou plátna. Nie je to kópia obrazu.
import sys, math, numpy as np, cv2, cairocffi as cairo
W,H,NOC,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]=='noc',sys.argv[4]
SIR=W>H
S=W/1920 if SIR else W/390           # jednotka: šírka 1920 alebo telefón 390
rng=np.random.default_rng(23)
def sum_(sx,sy,okt=5,seed=0,uhol=0.0):
    "fraktálny šum 0..1 s mierkou v bodoch (anizotropný a otočiteľný)"
    r=np.random.default_rng(1000+seed); o=np.zeros((H,W),np.float32); a=1;n=0
    D=int(math.hypot(W,H))+8
    for i in range(okt):
        gx,gy=max(2,int(D/max(sx/2**i,1.2))),max(2,int(D/max(sy/2**i,1.2)))
        g=cv2.resize(r.random((gy+3,gx+3),np.float32),(D,D),interpolation=cv2.INTER_CUBIC)
        if uhol: g=cv2.warpAffine(g,cv2.getRotationMatrix2D((D/2,D/2),uhol,1),(D,D),borderMode=cv2.BORDER_REFLECT)
        y0,x0=(D-H)//2,(D-W)//2; o+=a*g[y0:y0+H,x0:x0+W]; n+=a; a*=.55
    o/=n; lo,hi=np.percentile(o[::4,::4],[1,99]); return np.clip((o-lo)/(hi-lo),0,1).astype(np.float32)
def oklch(L,C,h):
    a=C*math.cos(math.radians(h));b=C*math.sin(math.radians(h))
    l=(L+.3963377774*a+.2158037573*b)**3;m=(L-.1055613458*a-.0638541728*b)**3;s=(L-.0894841775*a-1.291485548*b)**3
    return np.array([4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s],np.float32).clip(0,1)
# paleta: mäta, smaragd, tyrkys, nebeská, kobalt, levanduľa, fialka, ruža; bez žltej
if NOC: P=dict(plocha=(.185,.030,262),plocha2=(.27,.095,265),plocha3=(.25,.080,320),plocha4=(.27,.060,200),mata=(.82,.105,172),smaragd=(.62,.130,160),tyrkys=(.68,.128,205),nebo=(.75,.105,238),kobalt=(.52,.185,264),levandula=(.74,.105,302),fialka=(.50,.170,300),ruza=(.72,.150,358),slivka=(.44,.140,350),list=(.74,.150,148),biela=(.95,.012,220),ciara=(.93,.018,230),tma=(.11,.025,265),rumelka=(.66,.200,30),zlato=(.80,.125,78),modra=(.38,.160,266))
else:   P=dict(plocha=(.962,.007,95),plocha2=(.885,.050,240),plocha3=(.895,.050,345),plocha4=(.905,.045,180),mata=(.84,.095,172),smaragd=(.57,.140,160),tyrkys=(.68,.128,205),nebo=(.76,.105,238),kobalt=(.46,.205,263),levandula=(.74,.105,300),fialka=(.47,.165,300),ruza=(.74,.140,358),slivka=(.41,.130,350),list=(.74,.140,148),biela=(.992,.003,95),ciara=(.115,.012,270),tma=(.135,.016,270),rumelka=(.62,.222,30),zlato=(.82,.150,80),modra=(.34,.150,265))
B={k:oklch(*v) for k,v in P.items()}
f=lambda n:B[n] if isinstance(n,str) else np.asarray(n,np.float32)
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
# ── podklad: maľované oblačné prechody ──
A=np.empty((H,W,3),np.float32); A[:]=B['plocha']
def prelin(farba,maska): A[:]=A*(1-maska[...,None])+f(farba)*maska[...,None]
m=360*S if SIR else 230*S
prelin('plocha2',np.clip(sum_(m*1.6,m*1.3,4,1)*1.9-1.12,0,1)*(.62 if not NOC else .9))
prelin('plocha3',np.clip(sum_(m*1.4,m*1.7,4,2)*1.9-1.16,0,1)*(.58 if not NOC else .85))
prelin('plocha4',np.clip(sum_(m*1.5,m*1.2,4,3)*1.9-1.18,0,1)*(.55 if not NOC else .8))
stetec=[]
for i,u in enumerate((14,-38,58,-71)):
    t1=sum_(95*S if SIR else 40*S,(9 if SIR else 4)*S,4,10+i,u); t2=sum_(70*S if SIR else 30*S,(12 if SIR else 5)*S,4,20+i,u+34); w=sum_(120*S if SIR else 52*S,120*S if SIR else 52*S,3,60+i)
    stetec.append((t1*w+t2*(1-w))*.62+.38*sum_(34*S if SIR else 15*S,30*S if SIR else 13*S,4,70+i))
mrak=sum_((90 if SIR else 42)*S,(80 if SIR else 38)*S,5,30); zrno=sum_(3*max(S,1),3*max(S,1),2,40)
A*=(1+(.035 if not NOC else .12)*(stetec[0]-.5)+(.040 if not NOC else .16)*(mrak-.5))[...,None]
vyska=np.zeros((H,W),np.float32)   # hrúbka farby pre svetlo na ťahoch
def maska(kresli,rozmaz=0,hrana=1.0):
    s=cairo.ImageSurface(cairo.FORMAT_A8,W,H); c=cairo.Context(s); c.set_antialias(cairo.ANTIALIAS_BEST); c.scale(S,S); c.set_source_rgba(1,1,1,1); kresli(c); s.flush()
    a=np.frombuffer(bytes(s.get_data()),np.uint8).reshape(H,s.get_stride())[:,:W].astype(np.float32)/255
    if hrana:   # ručne vedený okraj: jemné zvlnenie
        k=hrana*max(S,1)*1.15; a=cv2.remap(a,(XX+(N1-.5)*2*k).astype(np.float32),(YY+(N2-.5)*2*k).astype(np.float32),cv2.INTER_LINEAR)
    if rozmaz: a=cv2.GaussianBlur(a,(0,0),rozmaz*S)
    return a
N1=sum_(26*max(S,1),26*max(S,1),3,50);N2=sum_(26*max(S,1),26*max(S,1),3,51)
poc=[0]
def farba(kresli,f1,f2=None,smer=(0,0,1,1),kryt=.92,lazura=False,ziara=0,ziara_f=None,rozmaz=0,struktura=1.0,hrana=1.0):
    "položí jeden tvar: prechod f1→f2 po osi smer, ťahy štetca, nerovný okraj, voliteľná svätožiara"
    global A,vyska
    if not lazura and not rozmaz: kryt=.999 if (f1 in ('tma','ciara') or kryt>=.95) else kryt
    a=maska(kresli,rozmaz,hrana); i=poc[0]; poc[0]+=1; st=stetec[i%4]
    if ziara:
        g=cv2.GaussianBlur(a,(0,0),ziara*S); z=np.clip(g*(1-a)*(1.25 if NOC else 1.0),0,1)[...,None]
        zf=f(ziara_f if ziara_f is not None else f1); A=A*(1-z*.75)+zf*z*.75
    c1=f(f1);c2=f(f2) if f2 is not None else c1*(.90 if not NOC else .82)
    x0,y0,x1,y1=[v*S for v in smer]; d=(x1-x0)**2+(y1-y0)**2+1e-6
    t=np.clip(((XX-x0)*(x1-x0)+(YY-y0)*(y1-y0))/d+(st-.5)*.16+(mrak-.5)*.16,0,1)[...,None]
    col=c1*(1-t)+c2*t; col=col*(1+struktura*(.20*(st-.5)+.13*(mrak-.5)+.05*(zrno-.5)))[...,None]
    k=np.clip(kryt*(1-.16*struktura*(1-st)*(mrak*.8+.2)),0,1)
    if lazura: col=A*(.10+.90*col) if not NOC else 1-(1-A)*(1-col*.80)
    al=(a*k)[...,None]; A=A*(1-al)+col*al
    vyska=vyska*(1-a*.7)+a*(.35+.65*st)*struktura
def ciara(body,sirka=2.2,f1='ciara',kryt=.999,zuz=True,hrana=.5):
    "línia ťahaná štetcom: mierne premenlivá hrúbka a krytie"
    def k(c):
        n=len(body)
        if zuz and n==2:
            (x0,y0),(x1,y1)=body; L=math.hypot(x1-x0,y1-y0); nx,ny=-(y1-y0)/L,(x1-x0)/L; w0,w1=sirka*.62,sirka*.36
            c.move_to(x0+nx*w0,y0+ny*w0);c.line_to(x1+nx*w1,y1+ny*w1);c.line_to(x1-nx*w1,y1-ny*w1);c.line_to(x0-nx*w0,y0-ny*w0);c.close_path();c.fill()
        else:
            c.set_line_width(sirka);c.set_line_cap(cairo.LINE_CAP_ROUND);c.set_line_join(cairo.LINE_JOIN_ROUND);c.move_to(*body[0]);[c.line_to(*b) for b in body[1:]];c.stroke()
    farba(k,f1,f1,(0,0,1,1),kryt,struktura=.35,hrana=hrana)
def obluk(x,y,r,a0,a1,sirka=2.2,f1='ciara',kryt=.999):
    farba(lambda c:(c.set_line_width(sirka),c.set_line_cap(cairo.LINE_CAP_ROUND),c.arc(x,y,r,math.radians(a0),math.radians(a1)),c.stroke()),f1,f1,(0,0,1,1),kryt,struktura=.35,hrana=.5)
kr=lambda x,y,r:(lambda c:(c.arc(x,y,r,0,7),c.fill()))
pol=lambda *b:(lambda c:(c.move_to(*b[0]),[c.line_to(*q) for q in b[1:]],c.close_path(),c.fill()))
def vysek(x,y,r0,r1,a0,a1): return lambda c:(c.arc(x,y,r1,math.radians(a0),math.radians(a1)),c.arc_negative(x,y,r0,math.radians(a1),math.radians(a0)),c.close_path(),c.fill())
def planeta(x,y,r,vonk,str_,jadro,stred,ziara_f):
    farba(kr(x,y,r),vonk,B[vonk]*.80,(x-r,y-r,x+r,y+r),.95,ziara=r*.42,ziara_f=ziara_f)
    farba(kr(x+r*.09,y-r*.07,r*.70),str_,B[str_]*.82,(x+r*.6,y-r*.6,x-r*.5,y+r*.6),.95)
    farba(kr(x+r*.17,y-r*.13,r*.43),jadro,B[jadro]*.85,(x-r*.3,y-r*.4,x+r*.5,y+r*.3),.96,ziara=r*.07,ziara_f='biela')
    farba(kr(x+r*.24,y-r*.19,r*.17),stred,None,(x,y-r*.3,x+r*.4,y),.97)
    obluk(x,y,r*1.005,0,360,1.5 if SIR else 1.0,kryt=.8); obluk(x,y,r*1.20,200,395,1.3 if SIR else .8,kryt=.75)
def sach(x,y,a,b,nx,ny,uhol,farby):
    ca,sa=math.cos(math.radians(uhol)),math.sin(math.radians(uhol))
    def T(i,j): u,v=i*a+j*b*.28,j*b; return (x+u*ca-v*sa,y+u*sa+v*ca)
    n=0
    for j in range(ny):
        for i in range(nx):
            fr=farby[(i*2+j*3+(i*j)%2)%len(farby)]
            if (i+j)%2==0 and fr: farba(pol(T(i,j),T(i+1,j),T(i+1,j+1),T(i,j+1)),fr,None,(*T(i,j),*T(i+1,j+1)),.95,hrana=.7)
    w=1.6 if SIR else .9
    for i in range(nx+1): ciara([T(i,0),T(i,ny)],w,kryt=.8)
    for j in range(ny+1): ciara([T(0,j),T(nx,j)],w,kryt=.8)
def duha(x,y,r,hr,a0,a1,farby):
    for i,fr in enumerate(farby): farba(vysek(x,y,r-hr*(i+1),r-hr*i,a0,a1),fr,None,(x-r,y-r,x+r,y+r),.94,hrana=.6)
def vejar(x,y,r,a0,a1,n,w):
    for i in range(n):
        a=math.radians(a0+(a1-a0)*i/(n-1)); ciara([(x,y),(x+r*math.cos(a)*(1-.12*(i%2)),y+r*math.sin(a)*(1-.12*(i%2)))],w,kryt=.85)
def vlna(x,y,l,amp,n,uhol,w,fr='ciara'):
    ca,sa=math.cos(math.radians(uhol)),math.sin(math.radians(uhol)); b=[]
    for i in range(121):
        t=i/120;u=l*t;v=amp*math.sin(t*n*2*math.pi)*(1-.35*t); b.append((x+u*ca-v*sa,y+u*sa+v*ca))
    ciara(b,w,fr,zuz=False)
def hviezdica(x,y,r,w):
    for u in (0,45,90,135): a=math.radians(u+12); ciara([(x-r*math.cos(a),y-r*math.sin(a)),(x+r*math.cos(a),y+r*math.sin(a))],w)
def pasy(x,y,sir,vys,uhol,farby):
    ca,sa=math.cos(math.radians(uhol)),math.sin(math.radians(uhol)); X=0
    T=lambda u,v:(x+u*ca-v*sa,y+u*sa+v*ca)
    for i,fr in enumerate(farby):
        w=sir*(.6+.8*((i*7)%5)/4)
        if fr: farba(pol(T(X,0),T(X+w,0),T(X+w,vys),T(X,vys)),fr,None,(*T(X,0),*T(X+w,vys)),.95,hrana=.7)
        X+=w
def srp(x,y,r,posun,fr,uhol=0):
    def k(c): c.push_group();c.arc(x,y,r,0,7);c.fill();c.set_operator(cairo.OPERATOR_DEST_OUT);c.arc(x+posun*math.cos(math.radians(uhol)),y+posun*math.sin(math.radians(uhol)),r*.92,0,7);c.fill();c.pop_group_to_source();c.paint()
    farba(k,fr,None,(x-r,y-r,x+r,y+r),.95)
if SIR:
    # aury a veľké priesvitné plochy
    farba(kr(330,930,300),'nebo','kobalt',(80,700,560,1180),.42 if not NOC else .55,rozmaz=60)
    farba(kr(1640,300,330),'ruza','levandula',(1400,60,1900,560),.34 if not NOC else .5,rozmaz=70)
    farba(pol((980,-40),(1500,-40),(1216,560),(1030,640)),'levandula','nebo',(1000,0,1250,600),.62,lazura=True)
    farba(pol((1240,1240),(1960,655),(1980,1240)),'smaragd','mata',(1300,1200,1980,760),.70,lazura=True)
    farba(pol((-40,300),(420,120),(300,520),(-40,610)),'mata','nebo',(0,200,360,520),.55,lazura=True)
    # hlavná planéta so žiarou
    farba(kr(1690,240,186),'tma',None,(1500,60,1880,430),.96,ziara=95,ziara_f='rumelka' if not NOC else 'ruza')
    farba(kr(1699,232,150),'kobalt','modra',(1560,90,1840,380),.97); farba(kr(1716,214,103),'rumelka','ruza',(1620,120,1810,310),.96,ziara=10,ziara_f='nebo')
    farba(kr(1730,200,62),'levandula','fialka',(1690,150,1790,250),.97); farba(kr(1742,190,26),'zlato','biela',(1725,170,1765,215),.97,ziara=8,ziara_f='biela')
    obluk(1690,240,222,192,408,2.6); obluk(1690,240,240,205,330,6.5); farba(vysek(1690,240,258,286,150,236),'smaragd','tyrkys',(1450,80,1600,420),.95); farba(vysek(1690,240,258,286,240,262),'fialka',None,(1600,0,1700,40),.95); farba(vysek(1690,240,258,286,266,288),'rumelka',None,(1690,0,1830,40),.95)
    # trojuholníky
    farba(pol((58,866),(206,452),(436,822)),'tyrkys','smaragd',(70,860,400,520),.90,ziara=34,ziara_f='mata'); farba(pol((170,920),(342,548),(505,890)),'rumelka','ruza',(200,900,480,600),.88,lazura=True)
    ciara([(58,866),(206,452),(436,822),(58,866)],3.0,zuz=False); farba(kr(236,716,52),'modra','kobalt',(190,670,280,770),.97,ziara=16,ziara_f='biela'); farba(kr(246,704,21),'biela',None,(230,690,260,720),.98); farba(kr(249,701,8),'tma',None,(0,0,1,1),.98)
    # dlhé línie
    ciara([(-30,925),(1960,70)],8.5); ciara([(505,-30),(1300,1230)],4.2); ciara([(1960,980),(860,-30)],2.4); ciara([(-20,215),(1010,1230)],2.6); ciara([(-20,238),(760,1000)],1.4)
    # šachovnica
    sach(1000,78,52,48,7,4,-13,['tma','rumelka','biela','kobalt','smaragd','levandula','tma','nebo','ruza'])
    # oblúky
    duha(1170,660,205,28,196,352,['tma','kobalt','nebo','biela','mata','smaragd']); obluk(1170,660,224,186,362,3.4); ciara([(925,676),(1430,640)],7.0)
    for i in range(8): ciara([(958+i*22,704+i*.6),(990+i*22,776+i*.6)],3.4)
    # polkruhy na priamke
    ciara([(1385,900),(1890,716)],6.0); farba(vysek(1528,848,0,82,160,340),'rumelka','ruza',(1450,770,1600,850),.96,ziara=24,ziara_f='ruza'); farba(vysek(1706,783,0,82,-20,160),'modra','kobalt',(1640,780,1770,870),.96)
    farba(kr(1822,890,38),'fialka','ruza',(1790,860,1850,920),.96,ziara=22,ziara_f='levandula'); obluk(1822,890,58,10,300,2.4); obluk(1822,890,70,200,280,5.0)
    # planéta vľavo dole, vejár
    farba(kr(196,1046,112),'smaragd','tyrkys',(90,940,300,1150),.96,ziara=44,ziara_f='nebo'); farba(kr(206,1036,78),'biela','nebo',(150,980,270,1100),.96); farba(kr(212,1030,46),'fialka','slivka',(170,990,250,1070),.97); farba(kr(220,1022,17),'zlato',None,(0,0,1,1),.97); obluk(196,1046,130,190,350,2.4); obluk(196,1046,146,210,300,6.0)
    vejar(830,1010,262,-58,34,9,3.2); farba(vysek(830,1010,0,72,90,270),'tma',None,(760,950,830,1080),.97,ziara=20,ziara_f='nebo'); farba(vysek(830,1010,0,72,-90,90),'ruza','rumelka',(830,950,905,1080),.97); obluk(830,1010,284,-62,38,4.6); obluk(830,1010,304,-46,16,2.0)
    # pásy, hviezdica, srpky, vlnovky
    pasy(560,508,34,58,-24,['kobalt',None,'tma','rumelka','mata',None,'fialka','nebo']); pasy(1480,560,22,120,-68,['tma','nebo',None,'smaragd','ruza'])
    hviezdica(668,232,40,3.0); farba(kr(668,232,12),'rumelka',None,(0,0,1,1),.97); srp(486,300,48,22,'modra',-30); srp(1396,420,40,18,'fialka',140)
    vlna(520,1100,260,22,4,-10,5.0); vlna(1480,1120,320,18,5,-6,4.0,'fialka'); vlna(520,430,230,15,4,-24,3.6,'rumelka')
    for i in range(6): farba(kr(300+i*38,86+i*13,13-i*1.4),['tma','kobalt','rumelka','smaragd','fialka','ruza'][i],None,(0,0,1,1),.97)
    for x,y,r,fr,z in ((905,330,30,'kobalt','nebo'),(1322,476,17,'tma','rumelka'),(620,770,28,'smaragd','mata'),(1330,1070,34,'levandula','levandula'),(88,360,18,'rumelka','ruza'),(1876,560,24,'fialka','levandula'),(700,628,12,'tma','nebo'),(470,1000,16,'rumelka','ruza')): farba(kr(x,y,r),fr,None,(x-r,y-r,x+r,y+r),.97,ziara=r*.95,ziara_f=z)
    ciara([(330,330),(420,292),(396,384),(492,346)],6.0,zuz=False)
else:
    farba(kr(40,330,150),'nebo','kobalt',(-60,220,160,440),.40 if not NOC else .5,rozmaz=30); farba(kr(360,600,170),'ruza','levandula',(300,450,400,740),.42 if not NOC else .5,rozmaz=34); farba(kr(300,60,90),'ruza','levandula',(220,0,390,130),.30 if not NOC else .45,rozmaz=22)
    farba(pol((128,-10),(250,-10),(214,140),(166,196)),'levandula','nebo',(150,0,220,180),.62,lazura=True); farba(pol((-10,540),(150,470),(120,700),(-10,730)),'mata','nebo',(0,500,120,700),.55,lazura=True)
    # pás hore
    farba(kr(318,52,41),'tma',None,(280,10,360,90),.97,ziara=20,ziara_f='rumelka' if not NOC else 'ruza'); farba(kr(320,50,33.5),'kobalt','modra',(290,20,350,80),.97); farba(kr(324,46,23),'rumelka','ruza',(304,28,344,66),.97,ziara=3,ziara_f='nebo'); farba(kr(327,43,13.5),'levandula','fialka',(318,34,340,56),.97); farba(kr(329.5,41,5.6),'zlato','biela',(0,0,1,1),.97,ziara=2,ziara_f='biela')
    obluk(318,52,49,200,410,1.0); obluk(318,52,54,206,322,2.0); farba(vysek(318,52,58.5,66,150,232),'smaragd','tyrkys',(250,10,300,100),.95); farba(vysek(318,52,58.5,66,236,258),'fialka',None,(0,0,1,1),.95)
    farba(pol((12,96),(46,8),(100,84)),'tyrkys','smaragd',(16,94,86,24),.92,ziara=9,ziara_f='mata'); farba(pol((42,104),(82,24),(120,98)),'rumelka','ruza',(46,100,108,34),.88,lazura=True); ciara([(12,96),(46,8),(100,84),(12,96)],1.3,zuz=False)
    farba(kr(58,62,12),'modra','kobalt',(48,52,68,74),.97,ziara=4,ziara_f='biela'); farba(kr(60.5,59.5,5),'biela',None,(0,0,1,1),.98); farba(kr(61,59,2),'tma',None,(0,0,1,1),.98)
    ciara([(-10,120),(400,2)],2.8); ciara([(104,-10),(300,420)],1.4); ciara([(400,196),(-10,6)],.9)
    sach(146,8,14,13,6,3,-11,['tma','rumelka','biela','kobalt','smaragd','levandula','nebo','ruza']); duha(196,106,34,5.4,194,350,['tma','kobalt','nebo','biela','mata','smaragd']); obluk(196,106,38.5,186,358,1.4); ciara([(146,110),(250,99)],2.6)
    for i in range(5): ciara([(222+i*5,112),(229+i*5,128)],1.3)
    vlna(116,70,40,3.6,3.5,-14,1.6,'rumelka'); farba(kr(254,24,5),'tma',None,(0,0,1,1),.97,ziara=4,ziara_f='rumelka'); farba(kr(262,96,6),'fialka','ruza',(256,90,268,102),.97,ziara=4,ziara_f='levandula'); farba(kr(128,22,4),'fialka',None,(0,0,1,1),.97); farba(kr(376,112,5),'smaragd',None,(0,0,1,1),.97)
    # ďalej pod kartami
    ciara([(-10,500),(400,650)],1.6); ciara([(20,860),(370,480)],2.6)
    sach(4,236,21,19,5,4,-14,['tma','rumelka','biela','kobalt','smaragd','levandula','nebo','ruza']); duha(306,258,62,9.4,190,350,['tma','kobalt','nebo','biela','mata','smaragd']); obluk(306,258,69,184,356,2.0); ciara([(222,272),(392,244)],3.4)
    farba(kr(356,470,58),'smaragd','tyrkys',(300,420,410,530),.96,ziara=22,ziara_f='nebo'); farba(kr(361,465,40),'biela','nebo',(330,440,390,500),.96); farba(kr(364,462,23),'fialka','slivka',(345,445,385,480),.97); farba(kr(368,458,8.5),'zlato',None,(0,0,1,1),.97)
    farba(kr(30,640,52),'tma',None,(0,600,80,690),.97,ziara=22,ziara_f='kobalt'); farba(kr(33,637,42),'kobalt','modra',(0,600,70,680),.97); farba(kr(38,632,27),'rumelka','ruza',(15,610,60,655),.97); farba(kr(42,628,12),'zlato','biela',(0,0,1,1),.97)
    vejar(40,420,112,-40,44,7,1.6); farba(vysek(40,420,0,30,90,270),'tma',None,(12,392,42,448),.97); farba(vysek(40,420,0,30,-90,90),'ruza','rumelka',(40,392,70,448),.97); obluk(40,420,121,-46,48,2.2)
    farba(pol((250,826),(330,640),(404,806)),'tyrkys','smaragd',(260,820,380,660),.90); farba(pol((210,850),(290,700),(350,850)),'rumelka','ruza',(220,840,340,720),.85,lazura=True); ciara([(250,826),(330,640),(404,806),(250,826)],1.8,zuz=False); vlna(50,780,150,8,5,-8,2.2,'fialka')
    pasy(150,560,13,26,-20,['kobalt',None,'tma','rumelka','mata']); srp(376,190,14,6,'modra',160)
    for x,y,r,fr in ((8,190,8,'rumelka'),(200,360,12,'smaragd'),(180,660,14,'levandula'),(380,560,9,'fialka'),(384,320,8,'rumelka')): farba(kr(x,y,r),fr,None,(x-r,y-r,x+r,y+r),.97,ziara=r,ziara_f=fr)

# ── svetlo na ťahoch, plátno, jemný tieň k okraju ──
v=cv2.GaussianBlur(vyska,(0,0),max(.7*S,.7)); gx=cv2.Sobel(v,cv2.CV_32F,1,0,ksize=3);gy=cv2.Sobel(v,cv2.CV_32F,0,1,ksize=3)
A*=(1+np.clip(-(gx*.6+gy*.8)*.10,-.10,.12))[...,None]
per=2.6 if SIR else 3.0; pl=(np.sin(XX*2*math.pi/per+N1*3)*.5+np.sin(YY*2*math.pi/per+N2*3)*.5)*(.6+.8*zrno)
A*=(1+(.012 if not NOC else .020)*pl+(.020 if not NOC else .035)*(zrno-.5))[...,None]
A=np.clip(A,0,1); srgb=np.where(A<=.0031308,12.92*A,1.055*np.power(A,1/2.4)-.055)
cv2.imwrite(OUT,(np.clip(srgb,0,1)[...,::-1]*255+.5).astype(np.uint8))
