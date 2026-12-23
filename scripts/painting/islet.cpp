// Models a small lake islet and lays brush strokes on its surfaces, in 3D.
// Output: one 20-byte record per stroke, ordered by when the painter gets to it.
#include "core.h"
static float U(){static unsigned s=12345;s^=s<<13;s^=s>>17;s^=s<<5;return (s&0xffffff)/16777216.f;}
static float Rn(float a,float b){return a+(b-a)*U();}
enum{ROCK=0,FIR=1,GRASS=2,LEAF=3,WOOD=4,WATER=5,GLINT=6};
struct St{V p,n,t,c;float len,wid,ao;float lit[8];int kind,layer;float score;};
static vector<St> O;
static V rgb(int h){return V((h>>16)&255,(h>>8)&255,h&255)/255.f;}
static float rock(V p,bool fine=true){float d=1e9;for(auto&s:S)d=min(d,sdS(s,p,fine));return d;}
static int which(V p){float d=1e9;int k=0;for(size_t i=0;i<S.size();i++){float e=sdS(S[i],p,true);if(e<d){d=e;k=i;}}return k;}
static V nrm(V p,float e=.006f){V a(1,-1,-1),b(-1,-1,1),c(-1,1,-1),d(1,1,1);return norm(a*rock(p+a*e)+b*rock(p+b*e)+c*rock(p+c*e)+d*rock(p+d*e));}
struct Tree{V b;float H,R,h0;V lean;float gap;int seed;};static vector<Tree> T;
static float treeR(const Tree&t,float f){if(f<t.h0||f>1)return 0;float g=(f-t.h0)/(1-t.h0);return t.R*powf(1-g,.82f)*ss(-.03f,.10f,g+.02f);}
static V trunk(const Tree&t,float f){return t.b+V(0,t.H*f,0)+t.lean*(f*f);}
// how much sun gets past the trees along a ray
static float past(V o,V d,int self){float tr=1;for(size_t i=0;i<T.size();i++){float m=0;for(int k=1;k<=26;k++){float s=k*.10f;V q=o+d*s;float f=(q.y-T[i].b.y)/T[i].H;if(f<0||f>1)continue;V c=trunk(T[i],f);float r=sqrtf((q.x-c.x)*(q.x-c.x)+(q.z-c.z)*(q.z-c.z)),R=treeR(T[i],f)*.86f;if(R>0)m+=.10f*ss(R,R*.45f,r);}
  tr*=expf(-m*((int)i==self?5.5f:7.5f));}return tr;}
static V LD[8];
static float shRock(V o,V l){float r=1,t=.02f;for(int i=0;i<46;i++){float h=rock(o+l*t,false);r=min(r,10*h/t);if(r<.01f)return 0;t+=cl(h*.8f,.015f,.25f);if(t>4)break;}r=cl(r);return r*r*(3-2*r);}
static float aoRock(V p,V n){float s=0,w=1,tot=0;for(int i=0;i<6;i++){float h=.025f+.09f*i*(1+.2f*i);s+=w*cl((h-rock(p+n*h,false))/h);tot+=w;w*=.8f;}float a=1-s/tot;return cl(a*a*1.05f);}
static void light(St&s,float wrap,int self=-1){for(int i=0;i<8;i++){float nl=(dot(s.n,LD[i])+wrap)/(1+wrap);s.lit[i]=nl<=0?0:cl(nl*shRock(s.p+s.n*.03f,LD[i])*past(s.p+s.n*.02f,LD[i],self));}}
static float topY(float x,float z){float y=1.6f;for(int i=0;i<200;i++){float d=rock(V(x,y,z));if(d<.002f)return y;y-=max(.002f,d*.6f);if(y<-.2f)return -9;}return y;}
static V jit(V c,float v,float h){float b=1+Rn(-v,v);return V(cl(c.x*b*(1+Rn(-h,h))),cl(c.y*b*(1+Rn(-h,h)*.6f)),cl(c.z*b*(1+Rn(-h,h))));}
static V F0(-.46f,1.75f,.1f); // where the eye goes first
static float focus(V p){V d=(p-F0)*V(.80f,.40f,.40f);return max(0.f,len(d)*1.05f+(fbm(p*1.9f+V(9),3)-.5f)*.9f);}
static V tang(V n,V d){d=d-n*dot(d,n);return norm(d);}

int main(int c,char**v){
 // rock: a main mass, two shelves, and what the lake left around it
 auto B=rgb(0x6C6F72),W=rgb(0xB7B1A6),Li=rgb(0xB9A24C);V G=rgb(0x5C656C),G2=rgb(0x969B98);
 mk(V(0,.02f,0),V(1.50f,.50f,.96f),.18f,.0f,-.04f,15,15,.022f,.030f,B,W,Li,.35f,0,.25f);
 mk(V(-.44f,.42f,-.08f),V(.92f,.46f,.66f),-.35f,.03f,.06f,11,14,.02f,.032f,G,W,Li,.3f,0,.6f);
 mk(V(.86f,.14f,.22f),V(.72f,.36f,.56f),.5f,.05f,-.12f,24,13,.02f,.030f,B,W,Li,.3f,0,.2f);
 mk(V(1.95f,-.06f,.62f),V(.36f,.20f,.28f),.4f,.1f,.1f,58,9,.06f,0,G,W,Li,.3f,0,0);
 mk(V(-1.86f,-.05f,.52f),V(.42f,.21f,.33f),-.4f,.0f,-.1f,66,9,.06f,0,G,G2,Li,.3f,0,0);
 mk(V(2.42f,-.07f,.18f),V(.20f,.12f,.17f),.9f,.1f,0,72,8,.08f,0,B,W,Li,.3f,0,0);
 mk(V(-1.45f,-.07f,1.12f),V(.22f,.13f,.19f),.2f,.1f,0,83,8,.08f,0,B,W,Li,.3f,0,0);
 mk(V(.75f,-.06f,1.30f),V(.30f,.14f,.22f),.6f,0,0,91,8,.08f,0,G,W,Li,.3f,0,0);
 mk(V(-2.35f,-.06f,-.30f),V(.24f,.14f,.2f),.6f,0,0,37,8,.08f,0,B,G2,Li,.3f,0,0);
 for(int i=0;i<8;i++){float a=i*6.2831853f/8,e=36*3.14159f/180;LD[i]=norm(V(sinf(a)*cosf(e),sinf(e),cosf(a)*cosf(e)));}
 auto tree=[&](float x,float z,float H,float R,float h0,V lean,float gap,int seed){float y=topY(x,z);T.push_back({V(x,y-.03f,z),H,R,h0,lean,gap,seed});};
 tree(-.50f,-.06f,2.12f,.47f,.17f,V(.05f,0,.02f),.10f,3);
 tree(-.16f,-.26f,1.70f,.38f,.14f,V(.03f,0,-.02f),.16f,5);
 tree(-.90f,-.10f,1.52f,.34f,.10f,V(-.05f,0,.02f),.14f,8);
 tree(.20f,.04f,1.18f,.30f,.08f,V(.05f,0,.02f),.10f,13);
 tree(-.66f,.30f,.74f,.22f,.05f,V(0,0,.03f),.05f,21);
 tree(.56f,-.22f,.86f,.23f,.07f,V(.03f,0,0),.1f,34);
 tree(-1.22f,.12f,.50f,.16f,.04f,V(-.02f,0,0),.05f,55);

 // ---- rock strokes, coarse to fine
 {struct L{float r,len,wid;int n;};L ls[4]={{.24f,.62f,.30f,4000},{.105f,.27f,.125f,14000},{.052f,.135f,.058f,60000},{.034f,.095f,.038f,160000}};
  for(int l=0;l<4;l++){vector<V> kept;float cs=ls[l].r;auto key=[&](V p){return make_pair((long)floorf(p.x/cs)*73856093L^(long)floorf(p.y/cs)*19349663L^(long)floorf(p.z/cs)*83492791L,0);};
   vector<vector<int>> grid(1<<16);auto hh=[&](int a,int b,int d){return (unsigned)(a*73856093^b*19349663^d*83492791)&0xffff;};
   for(int i=0;i<ls[l].n;i++){int k=(int)(U()*U()*S.size()*1.0f);if(U()<.35f)k=(int)(U()*3);const Stone&s=S[k];float z=Rn(-.35f,1),a=U()*6.2832f,rr=sqrtf(max(0.f,1-z*z));V d(rr*cosf(a)*s.r.x,z*s.r.y,rr*sinf(a)*s.r.z);V o=s.c+d*1.6f;V dir=norm(d*-1);float t=0;bool hit=false;for(int j=0;j<90;j++){float e=sdS(s,o+dir*t,true);if(e<.0012f){hit=true;break;}t+=max(.0012f,e*.6f);if(t>4)break;}if(!hit)continue;V p=o+dir*t;if(p.y<-.015f)continue;bool in=false;for(size_t j=0;j<S.size();j++)if((int)j!=k&&sdS(S[j],p)<-.004f)in=true;if(in)continue;
    int X=floorf(p.x/cs),Y=floorf(p.y/cs),Z=floorf(p.z/cs);bool ok=true;for(int A=-1;A<=1&&ok;A++)for(int B2=-1;B2<=1&&ok;B2++)for(int C=-1;C<=1&&ok;C++)for(int id:grid[hh(X+A,Y+B2,Z+C)])if(len(kept[id]-p)<cs*(l==1&&p.y<.30f?.62f:1.f)){ok=false;break;}if(!ok)continue;grid[hh(X,Y,Z)].push_back(kept.size());kept.push_back(p);
    St q;q.p=p;q.kind=ROCK;q.layer=l;q.n=nrm(p,l<1?.05f:l==1?.026f:l==2?.014f:.008f);
    V w=toL(s,p)*(1.f/s.sz);float f1=fbm(w*1.4f+V(s.seed+2),4),f2=fbm(w*4.2f+V(s.seed+8),4);V col=mix(s.a,s.b,ss(.38f,.62f,f1));col=col*(.80f+.40f*f2);
    if(s.band>0){float bd=sinf(w.y*9.f+fbm(w*1.1f+V(s.seed),3)*5.f);col=mix(col,col*V(.72f,.75f,.82f),s.band*ss(.3f,.9f,bd));}
    float cr=s.crack>0?crackF(s,toL(s,p)):0;if(l>1)col=col*(1-.70f*cr);
    {float v1=fabsf(fbm(V(p.x*2.6f+p.z*1.1f,p.y*.55f,p.z*2.6f-p.x*.6f)+V(61),3)-.5f);col=col*(1-.55f*ss(.030f,.004f,v1)*ss(.75f,.3f,q.n.y));float pl=vn(p*2.2f+V(13));col=col*(.80f+.40f*pl);}float rust=ss(.55f,.70f,fbm(p*2.1f+V(41),4));col=mix(col,rgb(0xA97B52),.20f*rust);
    float moss=ss(.44f,.58f,fbm(p*2.4f+V(5),4)+.14f*q.n.y)*ss(.62f,.88f,q.n.y)*ss(.20f,.36f,p.y);col=mix(col,mix(rgb(0x525F30),rgb(0x8C8B48),f2),.9f*moss);
    float wet=ss(.10f,.015f,p.y+(f2-.5f)*.10f);col=col*mix(V(1),V(.40f,.42f,.42f),wet);col=mix(col,rgb(0x4E5232),.35f*wet);
    q.c=jit(col,l==0?.05f:.09f,.03f);
    float ang=fbm(p*1.3f+V(17),2)*7.f;V h=tang(q.n,V(cosf(ang*.35f),.25f*sinf(ang),sinf(ang*.35f)));if(q.n.y<.35f&&U()<.35f)h=tang(q.n,V(.2f,-1,.1f));{float wl=ss(.20f,.03f,p.y);h=tang(q.n,norm(mix(h,V(cosf(fbm(p*2.f,2)*3.f),0,-.3f),wl)));}q.t=h;
    float sc=Rn(.75f,1.25f)*(k>2?(l==0?.36f:l==1?.62f:.85f):1);if(l==0)sc*=mixf(.5f,1.f,ss(.02f,.26f,p.y+(k>2?.2f:0)));q.len=ls[l].len*sc;q.wid=ls[l].wid*sc*Rn(.9f,1.2f);q.ao=aoRock(p,q.n);light(q,.08f);
    float fo=focus(p);q.score=k>2?(l==0?.10f:l==1?.12f:l==2?.17f:.34f)+.36f*fo:l==0?.004f*U():l==1?.010f+.16f*fo+.02f*U():l==2?.05f+.60f*fo:.12f+.72f*fo;O.push_back(q);}
   fprintf(stderr,"rock %d: %zu\n",l,kept.size());}}

 // ---- firs: a dark mass first, then the boughs, then the light on their tips
 for(size_t ti=0;ti<T.size();ti++){Tree&t=T[ti];float big=t.H/2.3f;V dk=rgb(0x1E2F2B),md=rgb(0x33503F),lt=rgb(0x7A8850);if(ti%3==1){dk=rgb(0x1D3034);md=rgb(0x2F4D4C);lt=rgb(0x6C8468);}if(ti==3){md=rgb(0x3D5438);lt=rgb(0x8E9150);}
  auto put=[&](V p,V n,V dir,float L,float w,V col,int layer,float ao,float score){St q;q.p=p;q.n=norm(n);q.t=norm(dir);q.len=L;q.wid=w;q.c=col;q.kind=FIR;q.layer=layer;q.ao=ao;light(q,.35f,ti);q.score=score;O.push_back(q);};
  int nT=10+22*big;for(int i=0;i<nT;i++){float f=(i+.5f)/nT;V p=trunk(t,f*.97f);St q;q.p=p;q.n=norm(V(Rn(-1,1),0,Rn(-1,1)));q.t=norm(trunk(t,f+.02f)-trunk(t,f));q.len=t.H/nT*2.0f;q.wid=.060f*big*(1-f*.8f)+.008f;q.c=jit(rgb(0x5A4636),.12f,.04f);q.kind=WOOD;q.layer=2;q.ao=.5f;light(q,.2f,ti);q.score=.02f+.05f*f;O.push_back(q);}
  int n0=60*big+14;for(int i=0;i<n0;i++){float f=mixf(t.h0,.86f,powf(U(),1.25f));float R=treeR(t,f)*Rn(.0f,.50f),a=U()*6.2832f;V r(cosf(a),0,sinf(a));put(trunk(t,f)+r*R,r+V(0,.25f,0),V(r.x*.55f,-1,r.z*.55f),(.30f*big+.05f)*(1-.55f*f),(.13f*big+.02f)*(1-.7f*f),jit(dk,.12f,.05f),0,.55f,.006f*U());}
  float y=t.h0;int whorl=0;unsigned rs=t.seed*977;while(y<.985f){float g=(y-t.h0)/(1-t.h0);int nb=7-(int)(g*2.5f);float off=rnd(rs)*6.28f;float Rm=treeR(t,y);
   for(int b=0;b<nb;b++){if(rnd(rs)<t.gap)continue;float a=off+b*6.2832f/nb+(rnd(rs)-.5f)*.7f;float lr=rnd(rs);float L=Rm*(.50f+.55f*lr+.42f*lr*lr*lr)+.014f;V r(cosf(a),0,sinf(a));V sd(-r.z,0,r.x);V o=trunk(t,y);float droop=.42f-.75f*g+(rnd(rs)-.5f)*.25f;float tint=rnd(rs);
     auto at=[&](float s){return o+r*(L*s)+V(0,-L*droop*s*s*1.05f+L*.20f*powf(s,4.f)+L*.10f*s,0);};
     int k=max(2,(int)(L/(.046f)));for(int i=0;i<k;i++){float s=(i+.35f+U()*.5f)/k;V p=at(s),d=norm(at(s+.06f)-p);
       for(int side=-1;side<=1;side++){if(side&&s<.12f)continue;float spread=(1-s*.75f)*L*.40f;V p2=p+sd*(side*spread*Rn(.25f,.9f))+V(0,-fabsf((float)side)*spread*.22f,0);V dir=d+sd*(side*Rn(.5f,1.05f))+V(0,-.18f*fabsf((float)side)-Rn(0,.22f),0);
        V n=norm(r*.55f+V(0,.85f,0)+sd*(side*.45f)+V(Rn(-.2f,.2f),0,Rn(-.2f,.2f)));float tip=ss(.35f,1.f,s)*.62f+.25f*g+.18f*(tint-.5f);V col=mix(dk,md,cl(.25f+s*.95f));col=mix(col,lt,cl(tip)*.55f);if(tint>.9f)col=mix(col,rgb(0xA99A4A),.25f);
        float ao=cl(.30f+.70f*s+.15f*g);float fo=focus(p2);int lay=side==0?2:(U()<.6f?3:2);
        put(p2,n,dir,(lay==2?.150f:.098f)*(.55f+.55f*big)*Rn(.7f,1.25f)*(1-.35f*g),(lay==2?.047f:.027f)*(.6f+.5f*big)*Rn(.75f,1.25f),jit(col,.10f,.05f),lay,ao,(lay==2?.02f+.62f*fo:.09f+.72f*fo)+.05f*U());}}}
   y+=(.036f+.026f*rnd(rs))*(1.15f-.55f*g)*(.55f/ (.25f+.75f*big))*.62f+.004f;whorl++;}
  // leader
  for(int i=0;i<3;i++)put(trunk(t,.965f+.013f*i),V(0,.3f,1),V(Rn(-.05f,.05f),1,0),.07f*big+.02f,.016f*big+.004f,jit(md,.1f,.03f),2,.9f,.03f+.01f*i);
 }
 size_t nf=O.size();fprintf(stderr,"after firs %zu\n",nf);

 // ---- a vine maple that has turned, and low scrub
 auto bush=[&](float x,float z,float R,float H,int n,V a,V b2,V c2,int stems){float y=topY(x,z);if(y<0)return;V o(x,y,z);
  for(int i=0;i<stems;i++){float an=U()*6.28f;for(int k=0;k<5;k++){float s=k/5.f;St q;q.p=o+V(cosf(an)*R*.5f*s,H*.62f*s,sinf(an)*R*.5f*s);q.t=norm(V(cosf(an)*R*.5f,H*.62f,sinf(an)*R*.5f));q.n=norm(V(cosf(an),.2f,sinf(an)));q.len=H*.2f;q.wid=.012f;q.c=jit(rgb(0x6B5442),.1f,.03f);q.kind=WOOD;q.layer=2;q.ao=.7f;light(q,.2f);q.score=.04f+.02f*U();O.push_back(q);}}
  for(int i=0;i<n;i++){int lay=i<n*.06f?0:i<n*.35f?2:3;float z2=Rn(-.35f,1),an=U()*6.28f,rr=sqrtf(1-z2*z2),rad=(lay==0?.55f:powf(U(),.4f));V d(rr*cosf(an),z2,rr*sinf(an));float cl2=fbm(d*2.2f+V(x*7,z*5,3),3);if(lay&&cl2<.42f)continue;St q;q.p=o+V(0,H*.60f,0)+d*V(R,H*.48f,R)*(rad*(.75f+.6f*(cl2-.3f)));q.n=norm(d*V(1,1.2f,1)+V(0,.35f,0));q.t=norm(V(Rn(-1,1),Rn(-.6f,.5f),Rn(-1,1)));float s=lay==0?R*.8f:lay==2?.062f:.040f;q.len=s*Rn(.7f,1.3f);q.wid=s*Rn(.42f,.62f);q.c=jit(mix(a,mix(b2,c2,U()),cl(.15f+rad*(.5f+.5f*d.y)+Rn(-.2f,.2f))),.10f,.05f);q.kind=LEAF;q.layer=lay;q.ao=cl(.35f+.6f*rad*(.6f+.4f*d.y));light(q,.35f);float fo=focus(q.p);q.score=lay==0?.006f*U():lay==2?.02f+.30f*fo:.08f+.5f*fo;O.push_back(q);}};
 bush(.70f,.20f,.27f,.52f,900,rgb(0x7A2A1E),rgb(0xC4562A),rgb(0xE09A48),5);
 bush(.98f,.02f,.18f,.30f,420,rgb(0x7E4422),rgb(0xC97C34),rgb(0xDDB058),3);
 for(int i=0;i<16;i++){float x=Rn(-1.25f,1.25f),z=Rn(-.55f,.62f);float y=topY(x,z);if(y<.22f)continue;bush(x,z,Rn(.08f,.16f),Rn(.08f,.17f),150,rgb(0x35482A),rgb(0x5F7436),rgb(0x93994A),0);}
 // ---- grass where the rock holds soil
 int tuft=0;for(int i=0;i<2600&&tuft<230;i++){float x=Rn(-1.5f,1.6f),z=Rn(-.9f,.95f);float y=topY(x,z);if(y<.12f)continue;V p(x,y,z);V n=nrm(p,.03f);float m=fbm(p*2.4f+V(5),4)+.14f*n.y;if(n.y<.72f||m<.51f)continue;tuft++;int nb=8+U()*9;V base=mix(rgb(0x66703A),rgb(0xBFA964),U());float h=Rn(.06f,.15f);
   for(int k=0;k<nb;k++){float a=U()*6.28f;V d(cosf(a)*.42f,1,sinf(a)*.42f);St q;V b0=p+V(cosf(a)*.03f,0,sinf(a)*.03f);q.len=h*Rn(.7f,1.3f);q.t=norm(d);q.p=b0+q.t*(q.len*.42f);q.n=norm(V(cosf(a)*.4f,1,sinf(a)*.4f));q.wid=Rn(.010f,.017f);q.c=jit(mix(rgb(0x4B5630),base,U()),.12f,.05f);q.kind=GRASS;q.layer=3;q.ao=.8f;light(q,.4f);q.score=.10f+.66f*focus(p)+.05f*U();O.push_back(q);}}
 fprintf(stderr,"islet total %zu (tufts %d)\n",O.size(),tuft);
 size_t islet=O.size();

 // ---- water: long flat dabs; the renderer turns them to face the viewer
 {struct L{float r,len,wid,R;int n;};L ls[4]={{.40f,1.35f,.62f,3.35f,5000},{.18f,.72f,.27f,3.75f,20000},{.105f,.50f,.135f,3.9f,60000},{.080f,.34f,.080f,3.9f,90000}};
  for(int l=0;l<4;l++){vector<V> kept;float cs=ls[l].r;vector<vector<int>> g(1<<16);auto hh=[&](int a,int b){return (unsigned)(a*73856093^b*19349663)&0xffff;};
   for(int i=0;i<ls[l].n;i++){float a=U()*6.2832f,r=sqrtf(U())*ls[l].R;V p(cosf(a)*r,0,sinf(a)*r);float edge=ls[l].R*(.80f+.34f*(fbm(V(cosf(a)*2.4f,l*.35f,sinf(a)*2.4f)+V(23),3)-.5f)*2.f+.08f);if(r>edge)continue;float rd=rock(p,false);if(rd<-.05f)continue;int X=floorf(p.x/cs),Z=floorf(p.z/cs);bool ok=true;for(int A=-1;A<=1&&ok;A++)for(int B2=-1;B2<=1&&ok;B2++)for(int id:g[hh(X+A,Z+B2)])if(len(kept[id]-p)<cs){ok=false;break;}if(!ok)continue;g[hh(X,Z)].push_back(kept.size());kept.push_back(p);
    St q;q.p=p;q.n=V(0,1,0);q.t=V(1,0,0);q.kind=WATER;q.layer=l;float d=fbm(V(p.x*.8f,3,p.z*.8f),3);V deep=rgb(0x2B5A62),mid=rgb(0x4F8288),pale=rgb(0xB4CDCB);V col=mix(deep,mid,ss(.38f,.62f,d));col=mix(col,pale,.85f*ss(1.1f,3.5f,r+(d-.5f)*1.6f));float sh=ss(.34f,.0f,rd);col=mix(col,rgb(0x7E8A5C),.55f*sh);col=mix(col,rgb(0x3F4A38),.5f*ss(.06f,0,rd));
    q.c=jit(col,.07f,.04f);q.len=ls[l].len*Rn(.6f,1.35f);q.wid=ls[l].wid*Rn(.7f,1.2f);q.ao=cl(.45f+.9f*rd);light(q,0);float fo=r/ls[l].R+(fbm(V(p.x*1.1f,7,p.z*1.1f),3)-.5f)*.8f;
    q.score=l==0?(fo<.46f?.008f*U():.05f+.75f*fo):l==1?(.03f+.62f*fo+(fo>.8f?.30f:0)):l==2?.10f+.80f*fo:.20f+.80f*fo;O.push_back(q);}
   fprintf(stderr,"water %d: %zu\n",l,kept.size());}
  for(int i=0;i<900;i++){float a=U()*6.2832f,r=sqrtf(U())*3.3f;V p(cosf(a)*r,0,sinf(a)*r);float rd=rock(p,false);if(rd<.02f)continue;St q;q.p=p;q.n=V(0,1,0);q.t=V(1,0,0);q.kind=GLINT;q.layer=3;q.c=V(1);q.len=Rn(.08f,.30f);q.wid=Rn(.012f,.024f);q.ao=1;for(int k=0;k<8;k++)q.lit[k]=1;q.score=.12f+.5f*r/3.3f+.1f*U();O.push_back(q);}}

 sort(O.begin(),O.end(),[](const St&a,const St&b){return a.score<b.score;});
 FILE*f=fopen(v[1],"wb");auto i16=[&](float x){short s=(short)lrintf(max(-4.f,min(3.999f,x))*8192);fwrite(&s,2,1,f);};auto u8=[&](float x){unsigned char b=(unsigned char)lrintf(cl(x)*255);fwrite(&b,1,1,f);};
 auto oct=[&](V n){float s=fabsf(n.x)+fabsf(n.y)+fabsf(n.z);float x=n.x/s,y=n.y/s;if(n.z<0){float a=(1-fabsf(y))*(x<0?-1:1),b=(1-fabsf(x))*(y<0?-1:1);x=a;y=b;}u8(x*.5f+.5f);u8(y*.5f+.5f);};
 for(auto&s:O){i16(s.p.x);i16(s.p.y);i16(s.p.z);oct(s.n);oct(s.t);u8(s.c.x);u8(s.c.y);u8(s.c.z);u8(sqrtf(s.len/1.8f));u8(sqrtf(s.wid/.8f));unsigned char k=s.kind|(s.layer<<3)|((int)lrintf(cl(s.ao)*7)<<5);fwrite(&k,1,1,f);for(int i=0;i<8;i+=2){unsigned char b=(int)lrintf(cl(s.lit[i])*15)|((int)lrintf(cl(s.lit[i+1])*15)<<4);fwrite(&b,1,1,f);}}
 fclose(f);fprintf(stderr,"strokes %zu (islet %zu), %.0f KB\n",O.size(),islet,O.size()*20/1024.f);}
