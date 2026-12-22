// SPDX-License-Identifier: MPL-2.0
// Výpočet obrázkov app/src/obrazky/vychod-*.webp (vzhľad Východ slnka). Nie je to fotografia ani cudzie dielo.
// gcc -O3 -march=native -ffast-math -fopenmp vychod.c -o vychod -lm
// ./vychod 1920 1200 660 1650 1.9 1770 1.6 0 15 sirka-den.ppm 34 .0175
// ./vychod 1920 1200 660 1650 1.9 1770 -3.2 1 52 sirka-noc.ppm 0 .02
// ./vychod 860 1860 212 926 2.6 612 1.9 0 15 vyska-den.ppm 40 .032
// ./vychod 860 1860 212 926 2.6 612 -3.0 1 52 vyska-noc.ppm 0 .04
// Potom uložiť ako WebP s kvalitou 80. Pri zostavení aplikácie sa nespúšťa.
// Východ slnka nad hmlistým údolím: fyzikálny rozptyl (Rayleigh, Mie, ozón) + procedurálne oblaky a hrebene.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float r,g,b;}V;
static inline V v(float r,float g,float b){V a={r,g,b};return a;}
static inline V add(V a,V b){return v(a.r+b.r,a.g+b.g,a.b+b.b);}
static inline V mul(V a,float s){return v(a.r*s,a.g*s,a.b*s);}
static inline V mx(V a,V b,float t){return v(a.r+(b.r-a.r)*t,a.g+(b.g-a.g)*t,a.b+(b.b-a.b)*t);}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float ss(float a,float b,float x){float t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static inline float hs(int x,int y,int s){unsigned h=x*374761393u+y*668265263u+s*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.f;}
static float ns(float x,float y,int s){int i=floorf(x),j=floorf(y);float a=x-i,b=y-j;a=a*a*a*(a*(a*6-15)+10);b=b*b*b*(b*(b*6-15)+10);
 float p=hs(i,j,s),q=hs(i+1,j,s),r=hs(i,j+1,s),t=hs(i+1,j+1,s);return p+(q-p)*a+(r-p)*b+(p-q-r+t)*a*b;}
static float fbm(float x,float y,int o,int s){float a=.5,t=0,n=0;for(int i=0;i<o;i++){t+=a*ns(x,y,s+i*17);n+=a;a*=.5;float X=x*1.6f+y*1.2f,Y=-x*1.2f+y*1.6f;x=X+3.1f;y=Y+1.7f;}return t/n;}
static float f1(float x,int o,int s,float g){float a=1,t=0,n=0;for(int i=0;i<o;i++){t+=a*(ns(x,i*7.3f,s+i*31)-.5f);n+=a;a*=g;x*=2.03f;x+=11.3f;}return t/n;}
// ── obloha ──
#define RE 6360e3f
#define RA 6440e3f
static const float BR[3]={5.8e-6f,13.5e-6f,33.1e-6f},BO[3]={.65e-6f,1.88e-6f,.085e-6f};static float BM=12e-6f;
static float isph(float oy,float dy,float R){float b=oy*dy,c=oy*oy-R*R,d=b*b-c;if(d<0)return -1;return -b+sqrtf(d);}
static int zem(float px,float py,float pz,V d){float b=px*d.r+py*d.g+pz*d.b,c=px*px+py*py+pz*pz-RE*RE;if(b>0)return 0;return b*b-c>0;}
static float oz(float h){return cl(1-fabsf(h-25e3f)/15e3f,0,1);}
static V sky(V d,V s){float t=isph(RE+400,d.g,RA);int N=28,M=10;float st=t/N,odr=0,odm=0,odo=0;double S[3]={0},Q[3]={0};
 float mu=d.r*s.r+d.g*s.g+d.b*s.b,g=.78f,pr=3/(16*M_PI)*(1+mu*mu),pm=3/(8*M_PI)*((1-g*g)*(1+mu*mu))/((2+g*g)*powf(1+g*g-2*g*mu,1.5f));
 for(int i=0;i<N;i++){float k=(i+.5f)*st,px=d.r*k,py=RE+400+d.g*k,pz=d.b*k,r=sqrtf(px*px+py*py+pz*pz),h=r-RE;if(h<0)h=0;
  float hr=expf(-h/7994)*st,hm=expf(-h/1200)*st,ho=oz(h)*st;odr+=hr;odm+=hm;odo+=ho;if(zem(px,py,pz,s))continue;
  float b=px*s.r+py*s.g+pz*s.b,c=r*r-RA*RA,tl=-b+sqrtf(b*b-c),sl=tl/M,lr=0,lm=0,lo=0;
  for(int j=0;j<M;j++){float q=(j+.5f)*sl,x=px+s.r*q,y=py+s.g*q,z=pz+s.b*q,H=sqrtf(x*x+y*y+z*z)-RE;if(H<0)H=0;lr+=expf(-H/7994)*sl;lm+=expf(-H/1200)*sl;lo+=oz(H)*sl;}
  for(int c2=0;c2<3;c2++){float a=expf(-(BR[c2]*(odr+lr)+BM*1.1f*(odm+lm)+BO[c2]*(odo+lo)));S[c2]+=a*hr;Q[c2]+=a*hm;}}
 return v(S[0]*BR[0]*pr+Q[0]*BM*pm,S[1]*BR[1]*pr+Q[1]*BM*pm,S[2]*BR[2]*pr+Q[2]*BM*pm);}
int W,H;static float YH,F,EZ,SX,SE;static int NOC;static float SY;static float EXPO;
static V smer(float x,float y){float dx=(x-W*.5f)/F,e=(YH-y)/F*EZ;if(e<.002f)e=.002f;float n=1/sqrtf(1+dx*dx+e*e);return v(dx*n,e*n,n);}
static float hus(float u,float w){ // hustota oblakov: vrstva altokumulov s pruhmi
 float a=fbm(u*.55f+4,w*.22f+2,4,5),b=fbm(u*1.7f+a*2.2f,w*.75f+a*1.6f,6,21),c=fbm(u*5.f+b*2,w*2.2f,4,61);return ss(.44f,.78f,a*.55f+b*.52f+c*.10f-.02f);}
static float hreben(int k,float x,float s,float A,int strom,float px){float u=x*s+k*37.7f;float h=f1(u,9,100+k*13,.5f)*2.f;float r=1-fabsf(f1(u*1.3f+5,6,300+k*7,.52f))*3.2f;h=h*.62f+r*.32f;
 float y=-h*A;
 if(strom)y-=px*(.34f*ns(x/px*1.7f,k*3.f,71)+.30f*ns(x/px*4.1f,k*5.f,72)+.22f*ns(x/px*9.f,k,73));
 return y;}
static float film(float x){x=x<0?0:x;return (x*(2.51f*x+.03f))/(x*(2.43f*x+.59f)+.14f);}
int main(int c,char**a){ // W H horizont ohnisko nasobokVysky slnkoX slnkoVyska noc expo subor
 W=atoi(a[1]);H=atoi(a[2]);YH=atof(a[3]);F=atof(a[4]);EZ=atof(a[5]);SX=atof(a[6]);SE=atof(a[7]);NOC=atoi(a[8]);EXPO=atof(a[9]);SY=atof(a[11]);
 float sdx=(SX-W*.5f)/F,el=SE*M_PI/180;V s=v(sinf(atanf(sdx))*cosf(el),sinf(el),cosf(atanf(sdx))*cosf(el));
 V*I=malloc(sizeof(V)*W*H);
 // farba oparu pri horizonte pre každý stĺpec
 V*op=malloc(sizeof(V)*W);for(int x=0;x<W;x++)op[x]=mul(sky(smer(x,YH-F/EZ*.03f),s),EXPO);
 V horna=mul(sky(v(0,.55f,.83f),s),EXPO);
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){V C;float dy=YH-y;
  if(y<YH+4||NOC){V d=smer(x,y);V o=mul(sky(d,s),EXPO);float mu=d.r*s.r+d.g*s.g+d.b*s.b,ang=acosf(cl(mu,-1,1));
   float e=d.g/sqrtf(d.r*d.r+d.b*d.b);float sy=YH-SY,uh=sqrtf((x-SX)*(x-SX)+(y-sy)*(y-sy))/F;
   if(NOC){float q=hs(x,y,777),j=hs(x,y,778);if(q>.99935f)o=add(o,mul(v(.8f,.86f,1),(.10f+.5f*j*j)*ss(.05f,.5f,e)*1.f));}
   // oblaky v perspektíve
   float t=1/(e+.075f),u=d.r*t*2.1f+3.3f,w=t*1.55f;float den=hus(u,w);
   float dirx=(s.r/s.b-d.r/d.b);float den2=hus(u+.11f*tanhf(dirx*3.f),w+.22f);
   float lit=cl(.5f+(den-den2)*2.6f,0,1);float okraj=den*(1-den)*4;
   float bl=expf(-ang*(NOC?1.6f:2.1f));
   V svet=mul(mx(op[x],v(1.0f,.50f,.36f),NOC?.25f:.45f),(NOC?.55f:.62f)+1.15f*bl),tien=mx(mul(o,.62f),NOC?v(.035f,.035f,.07f):v(.23f,.20f,.31f),.55f);
   V ob=mx(tien,svet,cl(lit*.72f+okraj*.35f*bl+.12f,0,1));float al=den*ss(.0f,.09f,e)*(.86f);
   o=mx(o,ob,al);
   // slnko a svätožiara; oblaky ho čiastočne zakrývajú
   float pol=atof(a[12]);float kot=1-ss(pol*.96f,pol*1.03f,uh);float pr=1-al*.55f;
   if(NOC){float q=(x-SX)/F,vz=fmaxf(0,(YH-y)/(float)YH);float z1=expf(-q*q/.10f)*expf(-vz*4.2f),z2=expf(-q*q/.55f)*expf(-vz*3.0f);float pr=1-al*.35f;
    o=add(o,mul(v(1.15f,.60f,.34f),1.05f*z1*pr));o=add(o,mul(v(.62f,.27f,.24f),.42f*z2*pr));o=add(o,mul(v(1.f,.55f,.38f),al*(.55f*z1+.22f*z2)));}
   if(SE>0){o=add(o,mul(v(1.f,.80f,.50f),kot*3.4f*pr));o=add(o,mul(v(1.f,.50f,.22f),(.75f*expf(-uh/(pol*1.7f))+.26f*expf(-uh/(pol*6.f)))*pr));}
   C=o;} else C=NOC?I[((int)YH-1>0?(int)YH-1:0)*W+x]:op[x];
  I[y*W+x]=C;}
 // hrebene odzadu dopredu
 int K=W>H?8:7;float sk=W/780.f;float vys=H-YH;
 for(int k=0;k<K;k++){float z=k/(float)(K-1);float zak=YH+vys*(W>H?(.02f+.90f*powf(z,1.45f)):(.012f+.86f*powf(z,1.75f)));float A=(W>H?24.f:20.f)*sk*(1+z*(W>H?5.2f:5.5f));float s1=(W>H?.0052f:.0066f)/sk*(1-.52f*z);
  int strom=z>.5f;float px=(W>H?5.f:6.f)*sk*(1+(z-.5f)*4.2f);float dal=YH+vys*(W>H?(.02f+.90f*powf((k+1)/(float)(K-1),1.45f)):(.012f+.86f*powf((k+1)/(float)(K-1),1.75f)));
  #pragma omp parallel for schedule(dynamic,8)
  for(int x=0;x<W;x++){float ry=zak+hreben(k,x,s1,A,strom,px),ry2=zak+hreben(k,x+.5f,s1,A,strom,px);ry=(ry+ry2)*.5f;float hl0=zak+hreben(k,x,s1,A,0,px);
   float ang=fabsf((x-SX)/F),bl=expf(-ang*2.4f);V opar=mx(mul(op[x],NOC?.75f:.80f),NOC?v(.075f,.060f,.115f):mul(add(horna,v(.10f,.03f,.12f)),1.15f),NOC?.50f:.36f);opar=add(opar,mul(v(.55f,.22f,.10f),bl*(NOC?.26f:.26f)*(1-z*.6f)));if(NOC)opar=add(opar,mul(v(.60f,.27f,.17f),expf(-ang*ang/.12f)*.42f*(1-z*.75f)));
   V tma=NOC?v(.010f,.011f,.022f):v(.050f,.042f,.070f);float hust=powf(1-z,1.25f)*.93f+.02f;
   for(int y=ry<0?0:(int)ry;y<H;y++){float cov=cl(y+1-ry,0,1);if(cov<=0)continue;float hl=(y-hl0);float dl=hl/(dal-zak+A*1.2f+1);
    float tx=fbm(x*.021f/sk*(1.6f-z)+k*9,y*.034f/sk*(1.6f-z),6,400+k)-.5f;float g1=3.f*sk,l=cl((fbm((x+g1)*.012f/sk+k*9,(y-hl0*.6f)*.024f/sk,6,700+k)-fbm((x-g1)*.012f/sk+k*9,(y-hl0*.6f)*.024f/sk,6,700+k))*7.f*tanhf((SX-x)/(.25f*W)),-1,1);
    V tel=mul(tma,1+tx*1.3f+l*.8f);tel=add(tel,mul(opar,cl(.11f+l*.13f+tx*.14f,0,.34f)*(1-z*.62f)));
    V c2=mx(tel,opar,cl(hust,0,1));
    float hm=ss(.05f,1.05f,dl+.42f*(fbm(x*.0042f/sk+k*5.1f,y*.0125f/sk+k,5,500+k)-.5f));V mh=mul(opar,1.03f);c2=mx(c2,mh,cl(hm*(.90f-.62f*z),0,.95f));
    V*p=&I[y*W+x];*p=mx(*p,c2,cov);}}}
 // žiara okolo jasných miest
 {int R=(int)(26*sk);V*T=malloc(sizeof(V)*W*H),*B=malloc(sizeof(V)*W*H);for(int i=0;i<W*H;i++){V q=I[i];float m=fmaxf(q.r,fmaxf(q.g,q.b)),w=cl((m-1.0f)/1.0f,0,1);B[i]=mul(q,w);}
  for(int it=0;it<3;it++){
   #pragma omp parallel for
   for(int y=0;y<H;y++){V u=v(0,0,0);for(int x=-R;x<=R;x++)u=add(u,B[y*W+(int)cl(x,0,W-1)]);for(int x=0;x<W;x++){T[y*W+x]=mul(u,1.f/(2*R+1));u=add(u,B[y*W+(int)cl(x+R+1,0,W-1)]);u=add(u,mul(B[y*W+(int)cl(x-R,0,W-1)],-1));}}
   #pragma omp parallel for
   for(int x=0;x<W;x++){V u=v(0,0,0);for(int y=-R;y<=R;y++)u=add(u,T[(int)cl(y,0,H-1)*W+x]);for(int y=0;y<H;y++){B[y*W+x]=mul(u,1.f/(2*R+1));u=add(u,T[(int)cl(y+R+1,0,H-1)*W+x]);u=add(u,mul(T[(int)cl(y-R,0,H-1)*W+x],-1));}}}
  for(int i=0;i<W*H;i++)I[i]=add(I[i],mul(B[i],.55f));}
 FILE*o=fopen(a[10],"wb");fprintf(o,"P6\n%d %d\n255\n",W,H);unsigned char*r=malloc(W*3);
 for(int y=0;y<H;y++){for(int x=0;x<W;x++){V q=I[y*W+x];float zr=(hs(x,y,9)-.5f)*1.6f/255;float R=film(q.r),G=film(q.g),B=film(q.b);
   float l=.3f*R+.59f*G+.11f*B;{float m=fmaxf(R,G),zl=cl((fminf(R,G)-B)/(m+.05f),0,1);G-=G*zl*(NOC?.10f:.27f);B+=(m-B)*zl*(NOC?.10f:.34f);float t=.5f-.5f*cosf(M_PI*cl(l,0,1));R*=1+.03f*t;B*=1+.05f*(1-t);l=.3f*R+.59f*G+.11f*B;}
   float sat=NOC?1.08f:1.10f;R=l+(R-l)*sat;G=l+(G-l)*sat;B=l+(B-l)*sat;
   R=powf(cl(R,0,1),1/2.2f)+zr;G=powf(cl(G,0,1),1/2.2f)+zr;B=powf(cl(B,0,1),1/2.2f)+zr;r[x*3]=cl(R*255+.5f,0,255);r[x*3+1]=cl(G*255+.5f,0,255);r[x*3+2]=cl(B*255+.5f,0,255);}fwrite(r,3,W,o);}
 fclose(o);return 0;}
