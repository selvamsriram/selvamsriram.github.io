# Draws the paper figures as static SVG. One dab is one thing counted.
import random
random.seed(4)
DABS=['M1 1.6C2.2.7 4.4.5 5.6 1.2 6.2 4.8 6 9.6 5.4 13.2 4 14.2 1.8 14 .7 13.1.2 9.4.3 5 1 1.6Z','M.8 1.2C2.4.4 4.8.8 5.8 1.7 6 5.2 6.2 9.8 5.5 12.9 4.3 14 2 14.1 1 13.4.4 9.8.2 4.6.8 1.2Z','M1.2.9C2.8.5 4.6.7 5.5 1.4 6.1 5 5.7 9.4 5.6 13.3 3.9 14.1 2.2 13.8.6 13 .5 9.2.4 4.4 1.2.9Z']
defs='<svg class="defs" width="0" height="0" aria-hidden="true"><defs>'+''.join(f'<path id="d{i}" d="{d}"/>' for i,d in enumerate(DABS))+'</defs></svg>'
def dab(x,y,cls='',w=1,last=[0]):
    i=random.choice([k for k in range(3) if k!=last[0]]); last[0]=i
    c=f' class="{cls}"' if cls else ''
    if w<1: return f'<svg x="{x:g}" y="{y:g}" width="{6.2*w:.2f}" height="15" viewBox="0 0 {6.2*w:.2f} 15"><use href="#d{i}"{c}/></svg>'
    return f'<use href="#d{i}" x="{x:g}" y="{y:g}"{c}/>'
def t(x,y,s,cls='',a=''):
    at=(f' class="{cls}"' if cls else '')+(f' text-anchor="{a}"' if a else '')
    return f'<text x="{x:g}" y="{y:g}"{at}>{s}</text>'
def svg(h,label,body): return f'<svg viewBox="0 0 340 {h}" role="img" aria-label="{label}">{"".join(body)}</svg>'
def count(x,y,n,cls='',step=10):
    k=int(n); out=[dab(x+i*step,y,cls) for i in range(k)]
    if n-k>.02: out.append(dab(x+k*step,y,cls,n-k))
    return out
F={}
# CITECHOICE: table 2, effect of structured rendering with 95% intervals. Each row has its own scale; zero is shared.
b=['<path d="M128 6V86" class="zero"/>',t(128,106,'No effect','a','middle')]
for y,name,m,lo,hi,label,cls in [(24,'Times cited',.50,.20,.84,'+0.50','k'),(64,'Cited at all',4.5,-1.4,10.4,'+4.5 pts','f')]:
    X=lambda v: 128+v*140/hi
    b.append(t(0,y+5,name)); b.append(f'<path d="M{X(lo):.1f} {y}H{X(hi):.1f}" class="ci {cls}"/><circle cx="{X(m):.1f}" cy="{y}" r="5" class="{cls}"/>'); b.append(t(340,y+5,label,'v','end'))
F['citechoice']=svg(110,'Structured text adds 0.50 citations per answer, 95% interval 0.20 to 0.84. The chance of being cited at all rises 4.5 points, interval minus 1.4 to 10.4, which includes zero.',b)
# Search APIs: overlap of correct answers, figure 4
b=[];y=6
for name,n,cls in [('All three',10,''),('Two',12,''),('Only one',22,'k'),('None',56,'q')]:
    b.append(t(0,y+12,name)); 
    for r in range(0,n,19): b+=[dab(76+i*10,y+(r//19)*19,cls) for i in range(min(19,n-r))]
    rows=(n+18)//19; b.append(t(340,y+12,str(n),'v','end')); y+=rows*19+9
F['search']=svg(y-6,'Of 100 questions, 10 were answered correctly with all three search APIs, 12 with two, 22 with only one and 56 with none.',b)
# Eval-pair matrix: table 2, F1
M=[('GPT',[85.3,79.7,82.4]),('Grok',[83.4,79.9,85.8]),('Gemini',[87.8,81.4,87.9])]; b=[t(0,14,'Judge'),t(208,14,'Answers written by','','middle')]
for j,(n,_) in enumerate(M): b.append(t(118+j*90,38,n,'s','middle'))
for i,(n,row) in enumerate(M):
    yy=50+i*38; b.append(t(0,yy+21,n,'s'))
    for j,v in enumerate(row):
        o=(v-78)/11; b.append(f'<rect x="{76+j*90}" y="{yy}" width="84" height="32" rx="2" class="cell" style="--o:{.10+.42*o:.2f}"/>')
        if i==j: b.append(f'<rect x="{77+j*90}" y="{yy+1}" width="82" height="30" rx="1.5" class="ring"/>')
        b.append(t(118+j*90,yy+21,f'{v}','v','middle'))
F['matrix']=svg(166,'F1 of three judges on answers from three models. Same-model cells average 84.4, the others 83.4.',b)
# ProfileFoundry: rows per profile, table 6
b=[];y=6
for name,n in [('Life events',7.09),('Relationships',5.19),('Addresses',1.67),('Social handles',1.35),('Jobs',1.12)]:
    b.append(t(0,y+12,name)); b+=[dab(112+i*18,y,'') for i in range(int(n))]
    b.append(dab(112+int(n)*18,y,'',n-int(n))); b.append(t(340,y+12,f'{n:.2f}','v','end')); y+=27
F['profile']=svg(y-8,'The average synthetic person has 7.09 life events, 5.19 relationships, 1.67 addresses, 1.35 social handles and 1.12 jobs.',b)
# PANORAMA by content type: table 1, 1x against 25x
b=[];X=lambda v:112+v*2.75
b+= [t(X(0),12,'0%','a'),t(X(68),12,'68%','a','middle')]; y=26
for name,a,z,cls in [('Classified ads',4,68,'k'),('Blog and news comments',8,56,''),('Forum posts',4,52,''),('Reviews',16,52,''),('Social posts',12,28,'')]:
    one,_,two=name.rpartition(' '); long=len(name)>16; y+=4*long                 # too long for its column: two lines, and a little more room
    b.append(f'<text x="0" y="{y+4:g}">{one} <tspan x="0" dy="14">{two}</tspan></text>' if long else t(0,y+11,name)); b.append(f'<path d="M{X(a):.1f} {y+6.6}H{X(z):.1f}" class="span {cls}"/><circle cx="{X(a):.1f}" cy="{y+6.6}" r="3" class="q"/><circle cx="{X(z):.1f}" cy="{y+6.6}" r="4.6" class="{cls or "f"}"/>'); y+=26+4*long
F['panorama']=svg(y-6,'Share of passages recalled after 1 and 25 repeats: classified ads 4 to 68 percent, blog and news comments 8 to 56, forum posts 4 to 52, reviews 16 to 52, social posts 12 to 28.',b)
# A Good Hunch: figure 3b, sessions whose first turn holds a gold number (strict), against chance, by model in order of price
b=[];y=6;X=lambda v:112+v*2.75
for name,chance,seen in [('GPT-6 Luna',4.65,34.40),('GPT-6.1 Terra',9.38,54.13),('GPT-6.2 Sol',10.19,61.07),('GPT-6.2 Astra',9.24,60.53)]:
    b.append(t(0,y+11,name)); b.append(f'<path d="M{X(chance):.1f} {y+6.6:g}H{X(seen):.1f}" class="span"/><circle cx="{X(chance):.1f}" cy="{y+6.6:g}" r="3" class="q"/><circle cx="{X(seen):.1f}" cy="{y+6.6:g}" r="4.6" class="k"/>'); b.append(t(340,y+11,f'{seen:.0f}%','v','end')); y+=26
F['hunch']=svg(y-6,'Share of sessions whose first queries hold a number from the answer, against chance: GPT-6 Luna 34 percent against 5, GPT-6.1 Terra 54 against 9, GPT-6.2 Sol 61 against 10, GPT-6.2 Astra 61 against 9.',b)
if __name__ == '__main__':
    import sys
    print(F[sys.argv[1]])
