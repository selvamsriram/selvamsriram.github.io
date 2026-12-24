#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
#include <string>
using namespace std;
struct V{float x,y,z; V(float a=0):x(a),y(a),z(a){} V(float a,float b,float c):x(a),y(b),z(c){}};
static inline V operator+(V a,V b){return V(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V operator-(V a,V b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V operator*(V a,V b){return V(a.x*b.x,a.y*b.y,a.z*b.z);} static inline V operator*(V a,float s){return V(a.x*s,a.y*s,a.z*s);} static inline V operator/(V a,V b){return V(a.x/b.x,a.y/b.y,a.z/b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline float len(V a){return sqrtf(dot(a,a));} static inline V norm(V a){return a*(1.f/(len(a)+1e-9f));}
static inline V cross(V a,V b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float cl(float x,float a=0,float b=1){return x<a?a:x>b?b:x;} static inline float mixf(float a,float b,float t){return a+(b-a)*t;} static inline V mix(V a,V b,float t){return a+(b-a)*t;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
static inline float smin(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k);return mixf(b,a,h)-k*h*(1-h);} static inline float smax(float a,float b,float k){return -smin(-a,-b,k);}
static inline float h1(int x,int y,int z){unsigned n=x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u;n=(n^(n>>13))*1274126177u;n^=n>>16;return (n&0xffffff)/16777216.f;}
static float vn(V p){int X=floorf(p.x),Y=floorf(p.y),Z=floorf(p.z);float fx=p.x-X,fy=p.y-Y,fz=p.z-Z;fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);fz=fz*fz*fz*(fz*(fz*6-15)+10);
 #define H(a,b,c) h1(X+a,Y+b,Z+c)
 float a=mixf(mixf(H(0,0,0),H(1,0,0),fx),mixf(H(0,1,0),H(1,1,0),fx),fy),b=mixf(mixf(H(0,0,1),H(1,0,1),fx),mixf(H(0,1,1),H(1,1,1),fx),fy);return mixf(a,b,fz);}
static float fbm(V p,int o){float s=0,a=.5,n=0;for(int i=0;i<o;i++){s+=a*vn(p);n+=a;p=V(p.x*2.03f+7.1f,p.y*2.01f+3.7f,p.z*2.02f+1.3f);a*=.5;}return s/n;}

struct Stone{V c,r;float m[9];float seed;vector<V> pn;vector<float> pd;float sz,facet,crack;V a,b,lich;float lichA,moss,band;};
static vector<Stone> S;  // the islet's three masses, then the loose stones
static float rnd(unsigned&s){s=s*1664525u+1013904223u;return (s>>8)/16777216.f;}
static void mk(V c,V r,float yaw,float pitch,float roll,int seed,int np,float facet,float crack,V a,V b,V lich,float lichA,float moss,float band){
 Stone s;s.c=c;s.r=r;s.seed=seed*17.3f;s.sz=cbrtf(r.x*r.y*r.z);s.facet=facet;s.crack=crack;s.a=a;s.b=b;s.lich=lich;s.lichA=lichA;s.moss=moss;s.band=band;
 float cy=cosf(yaw),sy=sinf(yaw),cp=cosf(pitch),sp=sinf(pitch),cr=cosf(roll),sr=sinf(roll);
 float Ry[9]={cy,0,sy,0,1,0,-sy,0,cy},Rx[9]={1,0,0,0,cp,-sp,0,sp,cp},Rz[9]={cr,-sr,0,sr,cr,0,0,0,1};float t[9];
 auto mm=[](float*A,float*B,float*C){for(int i=0;i<3;i++)for(int j=0;j<3;j++){C[i*3+j]=0;for(int k=0;k<3;k++)C[i*3+j]+=A[i*3+k]*B[k*3+j];}};
 mm(Ry,Rx,t);mm(t,Rz,s.m);
 unsigned q=seed*7919u+13;for(int i=0;i<8;i++)rnd(q);
 for(int i=0;i<np;i++){float z=rnd(q)*2-1,a=rnd(q)*6.2832f;z*=.85f;float rr=sqrtf(1-z*z);V n=norm(V(rr*cosf(a)/r.x,z/r.y,rr*sinf(a)/r.z));
  V nr=n*r;float sup=len(nr);s.pn.push_back(n);s.pd.push_back(sup*(.80f+.13f*rnd(q)));}
 S.push_back(s);}
static inline V toL(const Stone&s,V p){V d=p-s.c;return V(s.m[0]*d.x+s.m[3]*d.y+s.m[6]*d.z,s.m[1]*d.x+s.m[4]*d.y+s.m[7]*d.z,s.m[2]*d.x+s.m[5]*d.y+s.m[8]*d.z);}
static float crackF(const Stone&s,V q){V w=q*(1.0f/s.sz);float n=fbm(w*.75f+V(s.seed),3)-.5f;float m=fbm(w*.6f+V(s.seed+40),2)-.5f;float a=ss(.0075f,.0f,fabsf(n))*ss(.02f,.12f,m);float n2=fbm(V(w.x*.5f+s.seed+9,w.y*1.4f,w.z*.5f),3)-.5f;float b=ss(.006f,0,fabsf(n2))*ss(.03f,.14f,-m);return max(a,b*.8f);}
static float sdS(const Stone&s,V p,bool fine=true){V q=toL(s,p);float R=max(s.r.x,max(s.r.y,s.r.z));float d0=len(q)-R*1.12f;if(d0>.35f)return d0;
 V e(fabsf(q.x/s.r.x),fabsf(q.y/s.r.y),fabsf(q.z/s.r.z));float n=2.5f;float k=powf(powf(e.x,n)+powf(e.y,n)+powf(e.z,n),1/n);float mr=min(s.r.x,min(s.r.y,s.r.z));float d=(k-1)*mr*.95f;
 for(size_t i=0;i<s.pn.size();i++)d=smax(d,dot(q,s.pn[i])-s.pd[i],s.facet*s.sz);
 V w=q*(1.f/s.sz);d+=(fbm(w*1.6f+V(s.seed),2)-.5f)*.16f*s.sz;
 if(fine&&d<.12f){d+=(fbm(w*6.f+V(s.seed+5),4)-.5f)*.05f*s.sz;if(s.crack>0)d+=s.crack*s.sz*crackF(s,q);}
 return d;}
