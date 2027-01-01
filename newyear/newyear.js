// New Year 2027 animations, to try with the real song. Not linked from the timer.
'use strict';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,p)=>a+(b-a)*p,TAU=Math.PI*2;
const E={l:x=>x,o:x=>x>=1?1:(1-2**(-10*x))/(1-2**-10),i:x=>x<=0?0:x>=1?1:2**(10*x-10),io:x=>x<=0?0:x>=1?1:x<.5?2**(20*x-10)/2:(2-2**(-20*x+10))/2,q:x=>x<.5?4*x*x*x:1-(2-2*x)**3/2,b:x=>1+2.4*(x-1)**3+1.4*(x-1)**2};
const seg=(t,a,b,e='l')=>E[e](cl((t-a)/(b-a)));
const rnd=i=>{const x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x)};
const LOOK={red:{bg:'#0a0a0b',fg:'#f4f4f2',ac:'#ff2d2d',dim:'#27272a',mid:'#8b8b90',on:'#0a0a0b'},moss:{bg:'#0f120e',fg:'#eceee4',ac:'#a9b78d',dim:'#262b22',mid:'#8a9180',on:'#0f120e'}};
let C=LOOK.red,X,VW=800,VH=450; // X = 2D context, VW/VH = half of what's visible, in design units
const hex=h=>h[0]==='#'?[1,3,5].map(i=>parseInt(h.substr(i,2),16)):h.match(/\d+/g).slice(0,3).map(Number);
const blend=(a,b,p)=>{const x=hex(a),y=hex(b);return'rgb('+x.map((v,i)=>Math.round(mix(v,y[i],p))).join()+')'};
const at=(x,y,k,r,f)=>{X.save();X.translate(x,y);if(r)X.rotate(r);if(k!==1)X.scale(k,k);f();X.restore()};
const fill=c=>{X.fillStyle=c;X.fillRect(-VW*6,-VH*6,VW*12,VH*12)};
const font=(z,w)=>{X.font=`${w} ${z}px geist, Inter, system-ui, sans-serif`};
function T(s,x,y,z,o={}){const{w=600,c=C.fg,a=1,al='center',ls=0}=o;if(a<=0)return;font(z,w);X.letterSpacing=ls+'px';X.textAlign=al;X.fillStyle=c;const g=X.globalAlpha;X.globalAlpha=g*a;X.fillText(s,x+(al==='center'?ls/2:0),y+z*.355);X.globalAlpha=g;X.letterSpacing='0px'}
const clip=(x,y,w,h,f)=>{X.save();X.beginPath();X.rect(x,y,w,h);X.clip();f();X.restore()};
const circ=(x,y,r,c)=>{if(r<=0)return;X.fillStyle=c;X.beginPath();X.arc(x,y,r,0,TAU);X.fill()};
const arc=(r,a,b,lw,c,cap='butt')=>{if(b-a<=0||r<=0)return;X.strokeStyle=c;X.lineWidth=lw;X.lineCap=cap;X.beginPath();X.arc(0,0,r,a-TAU/4,b-TAU/4);X.stroke()};
const rr=(x,y,w,h,r,c)=>{if(w<=0||h<=0)return;X.fillStyle=c;X.beginPath();X.roundRect(x,y,w,h,Math.max(0,Math.min(r,w/2,h/2)));X.fill()};
const HX=[[0,-9],[7.8,-4.5],[7.8,4.5],[0,9],[-7.8,4.5],[-7.8,-4.5]];
const hexP=k=>{X.beginPath();HX.forEach(([x,y],i)=>i?X.lineTo(x*k,y*k):X.moveTo(x*k,y*k));X.closePath()};
// the logo: outline draws itself (d), right half fills from the bottom (f)
function mark(k,{d=1,f=1,c=C.fg,lw=2.2}={}){if(d>0){hexP(k);X.strokeStyle=c;X.lineWidth=lw*k;X.lineJoin='round';const L=54.1*k;if(d<1){X.setLineDash([L*d,L]);X.stroke();X.setLineDash([])}else X.stroke()}
 if(f>0)clip(0,9*k-18*k*f,9*k,18*k*f,()=>{hexP(k);X.fillStyle=c;X.fill()})}
const DW={};const dw=(ch,z)=>{const k=ch;if(!DW[k]){font(100,600);DW[k]=X.measureText(ch).width/100}return DW[k]*z};
function lay(s,z,tr=0){const a=[...s].map(c=>dw(c,z)+tr),W=a.reduce((x,y)=>x+y,0)-tr;let x=-W/2;return a.map(w=>{const c=x+(w-tr)/2;x+=w;return c})}
// digits that roll from one number to the next; p(i) = progress of digit i
function roll(A,B,p,z,o={}){const{c=C.fg,tr=0,y=0,lp=null}=o,a=lay(A,z,tr),full=lay(B,z,tr),ci=B.indexOf(':'),b=full.filter((_,i)=>i!==ci),bs=B.replace(':','');
 bs.split('').forEach((ch,i)=>{const q=p(i),x=mix(a[i],b[i],lp==null?cl(q):lp),h=z*.98;if(A[i]===ch||q<=0||q>=1){T(q>=1?ch:A[i],x,y,z,{c});return}
  clip(x-z*.6,y-h*.45,z*1.2,h*.9,()=>{T(A[i],x,y-q*h,z,{c});T(ch,x,y+h-q*h,z,{c})})});
 return ci<0?0:full[ci]}
const B=60/85,HIT=8*B,HOLD=3*B,END=HIT+HOLD+1.5; // everything sits on the song's beat: 85 a minute, 2027 hits after two bars
const MENU=['Focus','Short break','Long break'];
// every version lands here: 2027 and a line under it, then the digits roll into your timer
function landing(t,T0){const a=T0+HOLD,z=mix(330,290,seg(t,a,a+.7,'io')),o=seg(t,a-.12,a+.15),hn=seg(t,T0+.12,T0+.7,'o');
 const ui=seg(t,a+.35,a+.95,'o'),lp=seg(t,a,a+.62,'io');
 const pu=1+.022*cl((t-T0)/HOLD)*(1-seg(t,a,a+.6,'io'));X.save();X.scale(pu,pu);const cx=roll('2027','25:00',i=>seg(t,a+i*.07,a+.5+i*.07,'io'),z,{lp,y:0});const col=seg(t,a+.4,a+.65,'o');if(col>0)T(':',cx,-8,z,{a:col});
 if(o<1&&hn>0){const g=X.globalAlpha;clip(-700,150,1400,90,()=>T('Happy new year',0,mix(250,196,hn),40,{w:500,a:(1-o)*cl(hn*4)}));X.globalAlpha=g}
 // the line under 2027 flies up to underline "Focus"
 font(28,500);const ws=MENU.map(s=>X.measureText(s).width),gap=44,W=ws[0]+ws[1]+ws[2]+gap*2,f=seg(t,a,a+.62,'io'),lw=mix(190*seg(t,T0+.2,T0+.75,'o'),ws[0],f);
 const lx=mix(0,-W/2+ws[0]/2,f),ly=mix(250,-184,f);if(lw>1)rr(lx-lw/2,ly-2,lw,4,2,C.ac);
 X.restore();if(ui>0){let x=-W/2;MENU.forEach((s,i)=>{T(s,x,-208+mix(14,0,ui),28,{w:500,al:'left',a:ui,c:i?C.mid:C.fg});x+=ws[i]+gap});
  const g=X.globalAlpha;X.globalAlpha=g*ui;X.fillStyle=C.fg;X.beginPath();const y=214-mix(-14,0,ui);X.moveTo(-15,y-22);X.lineTo(23,y);X.lineTo(-15,y+22);X.closePath();X.lineJoin='round';X.fill();X.globalAlpha=g}}
// the days of 2026: your real hours when this page can see them, made-up ones otherwise
const YEAR=(()=>{const key=i=>{const d=new Date(2026,0,1+i);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};let m=[],real=false;
 try{const rd=k=>JSON.parse(localStorage.getItem('focus-timer:'+k))||{},o={};for(const e of rd('stats:v1').log||[]){const d=new Date(e.t),k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;o[k]=(o[k]||0)+(+e.min||0)}
  for(const[k,v]of Object.entries(rd('widgets:v1').focusLog||{}))o[k]=Math.max(o[k]||0,+v||0);const h=rd('hackatime:v1');if(h.user&&h.of===h.user)for(const[k,v]of Object.entries(h.days||{}))o[k]=Math.max(o[k]||0,Math.floor(Object.values(v).reduce((a,s)=>a+(+s||0),0)/60));
  for(let i=0;i<365;i++)m.push(o[key(i)]||0);real=m.some(v=>v>0)}catch{}
 if(!real)m=Array.from({length:365},(_,i)=>{const r=(i+3)%7>4?.75:1,v=rnd(i+3)*r*(.55+.45*Math.sin(i/365*9+1)**2+.25*i/365);return v<.16?0:Math.round(v*330)});
 const s=m.filter(v=>v>0).sort((a,b)=>a-b),top=s[Math.floor(s.length*.92)]||60;let run=0,best=0;for(const v of m){run=v>0?run+1:0;best=Math.max(best,run)}
 return{real,v:m.map(x=>x?cl(x/top,.22,1):0),hours:Math.round(m.reduce((a,b)=>a+b,0)/60),best,days:s.length}})();
let CNT={};const once=(k,v)=>CNT[k]??=v; // a counting number stays sharp: one value for the whole frame
const PX=28,DAY=YEAR.v.map((v,i)=>{const d=i+3;return{i,v,x:(Math.floor(d/7)-26)*PX,y:(d%7-3)*PX}}); // Jan 1 2026 was a Thursday
const MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),CUM=[31,59,90,120,151,181,212,243,273,304,334,365];
const PD=330*.72/14;let fitted=false;
// which day goes to which square of 2027
function fitDays(){if(fitted)return;fitted=true;const g={2:(x,y)=>y<2||(y>5&&y<8)||y>11||(x>7&&y<7)||(x<2&&y>6),0:(x,y)=>y<2||y>11||x<2||x>7,7:(x,y)=>y<2||(x>7&&y<5)||(Math.abs(x-(8.3-(y-4)*.52))<1.1&&y>3)},L=lay('2027',330),tg=[];
 [2,0,2,7].forEach((d,k)=>{for(let y=0;y<14;y++)for(let x=0;x<10;x++)if(g[d](x,y)&&!((x===0||x===9)&&(y===0||y===13)))tg.push({x:L[k]+(x-4.5)*PD*(d===7?.96:1),y:(y-6.5)*PD})});
 const by=(a,b)=>a.x-b.x||a.y-b.y,s=[...DAY].sort(by);tg.sort(by);const st=s.length/tg.length;tg.forEach((q,i)=>s[Math.floor(i*st)].g=q)}
// 2027 lands: shock rings, a shake, then it becomes the timer
function slam(t,from=3.6){const q=t-HIT,p=seg(q,0,.24,'o');fill(blend(C.ac,C.bg,seg(q,0,.16,'o')));
 for(let i=0;i<3;i++){const r=seg(q,i*.06,.75+i*.06,'o');if(r<1&&r>0){X.globalAlpha=(1-r)*.7;X.strokeStyle=i?C.fg:C.ac;X.lineWidth=mix(26,0,r)+.5;X.beginPath();X.arc(0,0,mix(80,VW*1.2,r),0,TAU);X.stroke();X.globalAlpha=1}}
 const sh=q>.07?1-seg(q,.07,.42):0,f=Math.floor(q*60);at((rnd(f)-.5)*20*sh,(rnd(9+f)-.5)*20*sh,mix(from,1,p),0,()=>landing(t,HIT))}
const dot=(t,a)=>circ(0,0,8*seg(t,a,a+.1,'o')*(1-.45*Math.sin(seg(t,a,HIT)*TAU*2)**2)*(1-seg(t,HIT-.1,HIT,'i')),C.ac);
// close-ups of the timer. Each one draws itself for p = 0..1, whatever the size it is given
const BIG=(s,f=1.8,h=1.7)=>{font(100,800);return Math.min(VW*f/X.measureText(s).width*100,VH*h)};
const S={
 clock:p=>{fill(C.bg);at(mix(40,-60,p),0,mix(2.5,2.75,p),0,()=>{X.translate(-90,0);T('25',-190,0,420,{w:700});T('00',390,0,420,{w:700,c:C.dim});X.globalAlpha=p<.5?1:.25;circ(102,-62,32,C.ac);circ(102,62,32,C.ac);X.globalAlpha=1})},
 heat:p=>{fill(C.bg);at(mix(120,-120,p),0,mix(2.1,2.3,p),-.2,()=>{const w=Math.ceil(VW/110)+3,h=Math.ceil(VH/110)+2;for(let c=-w;c<=w;c++)for(let r=-h;r<=h;r++){const v=YEAR.v[((c+20)*7+r+370)%365],wv=Math.exp(-(((c+r*.4)-mix(-w,w,p))**2)/12);rr(c*54-23,r*54-23,46,46,9,blend(blend(C.dim,C.ac,v*.9),C.fg,wv*.95))}})},
 bars:p=>{fill(C.ac);const h=[.5,.72,.4,.86,.62,1,.78];at(0,0,mix(1.02,1.08,p),0,()=>h.forEach((v,i)=>{const g=seg(p,i*.05,.45+i*.05,'o'),H=VH*1.72*v*g,w=VW*.17;rr((i-3)*VW*.27-w/2,VH*.94-H,w,H,14,C.on)}))},
 ring:p=>{fill(C.bg);at(-VW*.28,VH*.3,mix(2.2,2.35,p),0,()=>{for(let k=0;k<5;k++){const n=27,r=110+k*40;for(let i=0;i<n;i++){const a=i/n*TAU+(k%2?-1:1)*mix(0,.7,E.q(p))+k;arc(r,a,a+TAU/n*.8,26,rnd(i+k*50)>.34?(k===1?C.ac:C.fg):C.dim)}}})},
 dots:p=>{fill(C.bg);at(0,0,mix(1.9,2.05,p),0,()=>{for(let r=-2;r<3;r++){const q=seg(p,(r+2)*.07,.55+(r+2)*.09,'q');X.strokeStyle=C.mid;X.lineWidth=5;X.beginPath();X.moveTo(-460,r*88);X.lineTo(mix(-460,460,q),r*88);X.stroke();for(let i=-5;i<6;i++){const on=i/10+.5<=q+1e-3;circ(i*88,r*88,on?17:7,on?(r?C.fg:C.ac):C.dim)}}})},
 logo:p=>{fill(C.fg);at(0,0,1,mix(-1.1,0,E.o(p)),()=>mark(mix(44,34,E.o(p))*Math.min(1,VW/480),{c:C.on}))},
 locked:p=>{fill(C.fg);T('LOCKED',mix(60,-16,E.o(p)),0,BIG('LOCKED',1.86),{w:800,c:C.on})},
 in:p=>{fill(C.ac);T('IN',0,0,BIG('IN',1.6,2.1)*mix(1.12,1,E.o(p)),{w:800,c:C.on})},
 tick:p=>{fill(C.bg);const z=Math.min(900,VH*2.1);at(mix(20,-20,p),0,1,0,()=>{T('2',-z*.33,0,z,{w:700});const q=seg(p,.06,.5,'b');X.save();X.beginPath();X.rect(0,-VH,VW*2,VH*2);X.clip();T('5',z*.33,-q*z*1.02,z,{w:700});T('4',z*.33,z*1.02-q*z*1.02,z,{w:700,c:C.ac});X.restore()})},
 play:p=>{fill(C.ac);at(0,0,mix(.82,1,E.o(p)),0,()=>{const z=VH*.62;X.fillStyle=C.on;X.strokeStyle=C.on;X.lineJoin='round';X.lineWidth=z*.16;X.beginPath();X.moveTo(-z*.55,-z*.72);X.lineTo(z*.8,0);X.lineTo(-z*.55,z*.72);X.closePath();X.fill();X.stroke()})}};
const punch=(t,a,f)=>at(0,0,1+.05*(1-seg(t-a,0,.16,'o')),0,f);
// run a list of [beat, shot] up to beat `to`
function cutsTo(L,t,to){let i=L.length-1;while(i&&L[i][0]*B>t+1e-6)i--;const a=L[i][0]*B,b=(i+1<L.length?L[i+1][0]:to)*B;punch(t,a,()=>L[i][1]((t-a)/(b-a)))}

const A1=[[0,S.clock],[1,S.heat],[2,S.bars],[3,S.ring],[3.5,S.dots],[4,S.locked],[4.5,S.in],[5,S.tick],[5.5,S.logo],...['2021','2022','2023','2024','2025','2026'].map((y,i)=>[6+i/6,()=>{fill(C.bg);T(y,0,0,mix(.38,.78,i/5)*Math.min(800,VW*1.05),{w:700,c:i===5?C.ac:C.fg})}]),[7,()=>fill(C.bg)]];
const CUTS1={tag:'2A',name:'Close-ups',say:'The one you liked, on the new beat, with new shots: a second ticking over and the years flying by.',poster:3*B+.1,cuts:A1.map(s=>s[0]*B).concat(HIT),extra:[0,1,2,3,4,5].map(i=>[(6+i/6)*B,'tick',i/6]),
 draw(t){if(t>=HIT)return slam(t);cutsTo(A1,t,8);if(t>=7*B)dot(t,7*B)}};

// words only, each one slides up from behind an edge
const line=(s,y,z,p,o={})=>clip(-VW*2,y-z*.42,VW*4,z*.84,()=>T(s,0,y+z*.9*(1-seg(p,0,.26,'o')),z,{w:800,...o}));
const two=(a,b,bg,ink,hot)=>p=>{fill(bg);const za=BIG(a,1.82,1.15),zb=BIG(b,1.82,.62),h=(za*.74+zb*.74+VH*.1);at(0,0,mix(1,1.035,p),0,()=>{line(a,-h/2+za*.37,za,p,{c:ink});line(b,h/2-zb*.37,zb,cl(p-.07),{c:hot})})};
const wall=(s,col,sp)=>p=>{fill(C.bg);const z=VH*.44;font(z,800);const w=X.measureText(s+' ').width;for(let r=-3;r<4;r++){const x=(r%2?-1:1)*mix(0,sp,p)*w;for(let k=-4;k<5;k++)T(s,x+k*w+(r%2?w/2:0),r*z*.82,z,{w:800,c:r===0?C.fg:C.dim})}};
const A2=()=>[[0,wall('2026','',.5)],[1,two('365','DAYS',C.ac,C.on,C.on)],[2,p=>two(String(once('w',Math.round(YEAR.hours*seg(p,0,.7,'o')))),'HOURS',C.bg,C.fg,C.ac)(p)],[3,two(String(YEAR.best),'DAYS IN A ROW',C.fg,C.on,C.on)],[4,S.locked],[4.5,S.in],[5,two('RUN IT','BACK',C.bg,C.fg,C.ac)],[6,p=>{wall('2027','',1.1)(E.q(p)*.9)}],[7,()=>fill(C.bg)]];
let A2L;const CUTS2={tag:'2B',name:'Words',say:'Only huge type, one line per beat, with your own numbers for 2026.',poster:1.6*B,cuts:[0,1,2,3,4,4.5,5,6,7,8].map(x=>x*B),extra:[[5*B,'stab',5],[6*B,'swish',.6]],
 draw(t){if(t>=HIT)return slam(t);A2L??=A2();cutsTo(A2L,t,8);if(t>=7*B)dot(t,7*B)}};

// the screen keeps splitting: 1, 2, 4, 9, 16 pieces, then they flip into 2026 and shrink away
const pane=(x,y,w,h,f)=>{if(w<2||h<2)return;const a=VW,b=VH,k=Math.max(.1,Math.min(1,Math.max(w/1500,h/840)));X.save();X.beginPath();X.rect(x,y,w,h);X.clip();X.translate(x+w/2,y+h/2);X.scale(k,k);VW=w/2/k;VH=h/2/k;f();VW=a;VH=b;X.restore()};
const SP=['clock','bars','heat','logo','dots','ring','in','tick','play','bars','heat','play','dots','logo','tick','clock'],GR=[[1,1],[2,1],[2,2],[3,3],[4,4]];
const CUTS3={tag:'2C',name:'Split screen',say:'The screen splits on every beat, 1, 2, 4, 9, 16, all moving at once, then it all snaps into one.',poster:3.3*B,cuts:[0,HIT],extra:[[5*B,'swish',.5],[5.5*B,'tick',.2],[5.75*B,'tick',.5],[6.5*B,'swish',.4]],
 draw(t){if(t>=HIT)return slam(t);const b=t/B,g=Math.min(4,Math.floor(b)),q=g?seg(t-g*B,0,.3,'o'):1,G=GR[g],P=GR[Math.max(0,g-1)],ed=(i,k)=>mix(Math.min(1,i/P[k]),Math.min(1,i/G[k]),q),gap=mix(g>1?5:g?5:0,g?6:0,q);fill(C.bg);
  const full=()=>{fill(C.ac);T('2026',0,0,Math.min(430,VW*.7),{c:C.on})},shr=seg(t,6.45*B,7*B,'i');
  const k0=1+.03*(1-seg(t-Math.floor(b)*B,0,.18,'o'));at(0,0,k0,0,()=>{for(let r=0;r<G[1];r++)for(let c=0;c<G[0];c++){const x=(ed(c,0)*2-1)*VW,y=(ed(r,1)*2-1)*VH,w=(ed(c+1,0)-ed(c,0))*2*VW,h=(ed(r+1,1)-ed(r,1))*2*VH,id=SP[(r*4+c)%16],turn=seg(t,5*B+(r+c)*.035,5*B+.34+(r+c)*.035,'io');
   const p=((t/B)*.9+(r*4+c)*.19)%1;X.save();if(shr>0){const s=1-E.i(cl(shr*1.25-.05*((r+c)%3)));X.scale(1,1);X.translate((x+w/2)*s,(y+h/2)*s);X.scale(s,s);X.translate(-(x+w/2),-(y+h/2))}
   const gg=gap*(1-turn);if(turn<1)clip(x+gg/2,y+gg/2,w-gg,h-gg,()=>{X.translate(0,-turn*h);pane(x+gg/2,y+gg/2,w-gg,h-gg,()=>S[id](p))});
   if(turn>0)clip(x-.5,y-.5,w+1,h+1,()=>{X.translate(0,(1-turn)*h);full()});X.restore()}});
  if(t>7*B)dot(t,7*B)}};
// the year as a heatmap. a: starts filling, f: full, k: bursts, h: stops hanging in the air
function yearFlat(t,{a,f,k,h}){fitDays();fill(C.bg);const u=cl((t-a)/(f-a)),fl=E.q(u)*.5+u*.5,day=fl*365,fx=(Math.floor((day+3)/7)-26)*PX,fit=Math.min(1,(VW*2-70)/(53*PX)),o=seg(t,mix(a,f,.45),f+.12,'q'),tilt=1-o;
 const inn=seg(t,h,HIT-.03,'i'),z=mix(3.5,fit,o)*(1-.06*seg(t,f,k,'q')),fly=t>=k,zz=fly?mix(z,1,seg(t,k,h,'o')):z;
 X.save();X.transform(1,-.2*tilt,.34*tilt,1-.22*tilt,0,0);X.scale(zz,zz);X.translate(-fx*(1-o)+tilt*17,0);
 const b=fly?seg(t,k,k+.34,'o')+.12*cl((t-k)/(h-k)):0;
 for(const q of DAY){const on=cl(day-q.i),hot=on>0&&t<f+.1?1-cl((day-q.i)/6):0;let x=q.x,y=q.y,w=22,c=blend(C.dim,C.ac,on*q.v*.95),rot=0,al=1,rad=5;if(hot>0){c=blend(c,C.fg,hot*.95);w*=1+.28*hot}
  if(fly){const an=Math.atan2(q.y*3,q.x+.01)+(rnd(q.i)-.5)*1.6,d=(140+rnd(q.i+7)*420)*b,bx=q.x+Math.cos(an)*d,by=q.y+Math.sin(an)*d*.8;rot=(rnd(q.i+5)-.5)*5*b*(1-inn)+(t-k)*(rnd(q.i+2)-.5)*1.2*(1-inn);
   if(q.g){x=mix(bx,q.g.x,inn);y=mix(by,q.g.y,inn);w=mix(22*(1+.5*rnd(q.i+3)*b),PD+.7,inn);c=blend(c,C.fg,cl(inn*1.6));rad=mix(5,0,inn)}else{x=bx*(1+inn*1.6);y=by*(1+inn*1.6);al=1-inn;if(al<=.01)continue}}
  X.globalAlpha=al;if(rot){X.save();X.translate(x,y);X.rotate(rot);rr(-w/2,-w/2,w,w,rad,c);X.restore()}else rr(x-w/2,y-w/2,w,w,rad,c)}X.globalAlpha=1;X.restore();
 const la=seg(t,a,a+.25)*(1-seg(t,k-.16,k-.02));if(la>0){const m=CUM.findIndex(c=>day<c),y=Math.min(VH-54,mix(VH-54,170,o)),x=mix(-VW+64,-53*PX*fit/2,o);T(once('m',MON[m<0?11:m]),x,y,44,{al:'left',a:la});T(once('d',Math.round(day))+' days',-x,y,44,{al:'right',w:500,c:C.mid,a:la})}}
const ticks=(a,f,n)=>Array.from({length:n},(_,i)=>{const u=i/n;return[a+(f-a)*(u+(1-u)*u*.35),'tick',u*.8]});
const land=t=>slam(t,1.22);
const Y1={tag:'3A',name:'Days',say:'The one you liked, but now the days blow apart, hang in the air for a second, and get sucked into 2027.',poster:6.9*B,cuts:[HIT],extra:[...ticks(0,5.4*B,42),[6*B,'clap'],[6*B,'swish',.5],[7.2*B,'rise',.55]],draw(t){t>=HIT?land(t):yearFlat(t,{a:0,f:5.45*B,k:6*B,h:7.2*B})}};

// the year as a city: every day is a tower as tall as its hours
function city(L,yaw,pit,zoom,cx,cy){const cs=Math.cos(yaw),sn=Math.sin(yaw),sp=Math.sin(pit),cp=Math.cos(pit);X.save();X.scale(zoom,zoom);const Ri=(x,y)=>[(x-cx)*cs-(y-cy)*sn,(x-cx)*sn+(y-cy)*cs];
 const lx=VW/zoom+60,ly=VH/zoom+260,Q=[];for(const b of L){const[p,q]=Ri(b.x,b.y);if(Math.abs(p)>lx||Math.abs(q*sp)>ly)continue;Q.push([q,p,b])}Q.sort((a,b)=>a[0]-b[0]);
 const poly=(P,c)=>{X.fillStyle=c;X.beginPath();P.forEach((v,i)=>i?X.lineTo(v[0],v[1]):X.moveTo(v[0],v[1]));X.closePath();X.fill()};
 for(const[q,p,b]of Q){const w=b.w/2,K=[[-w,-w],[w,-w],[w,w],[-w,w]].map(([x,y])=>[x*cs-y*sn,x*sn+y*cs]),up=b.h*cp,S_=(k,z)=>[p+K[k][0],(q+K[k][1])*sp-z];
  if(up>.6)for(let i=0;i<4;i++){const j=(i+1)%4,nx=(K[i][0]+K[j][0])/b.w,ny=(K[i][1]+K[j][1])/b.w;if(ny<=.02)continue;poly([S_(i,up),S_(j,up),S_(j,0),S_(i,0)],blend(C.bg,b.c,.2+.38*cl(.5+nx*.6)))}
  poly([S_(0,up),S_(1,up),S_(2,up),S_(3,up)],b.c)}X.restore()}
const Y2={tag:'3B',name:'Skyline',say:'Your year as a city. Every day is a tower as tall as its hours, then the city rebuilds itself as 2027 and the camera flies over it.',poster:2.6*B,cuts:[HIT],extra:[...ticks(0,4.6*B,36),[5*B,'clap'],[5*B,'swish',.4],[6.5*B,'swish',.5],[7*B,'rise',B*.95]],
 draw(t){if(t>=HIT)return land(t);fitDays();fill(C.bg);const u=cl(t/(4.7*B)),day=(E.q(u)*.35+u*.65)*372,fx=(day/7-26)*PX,o=seg(t,3*B,5*B,'q'),drop=seg(t,5*B,5*B+.2,'i'),mv=seg(t,5.15*B,6.35*B,'io'),top=seg(t,7*B,HIT-.02,'io'),fit=Math.min(1,VW/780);
  const L=[];for(const q of DAY){const g=seg(day-q.i,0,11,'b')*(day>q.i?1:0),hot=day>q.i?1-cl((day-q.i)/8):0;let x=q.x,y=q.y,h=(6+q.v*175)*g*(1-drop),w=24,c=blend(blend(C.dim,C.ac,g>0?q.v:0),C.fg,hot*.8);
   if(mv>0){if(q.g){const d=seg(mv,.25*rnd(q.i),.75+.25*rnd(q.i),'q');x=mix(x,q.g.x,d);y=mix(y,q.g.y,d);w=mix(w,PD+.5,d);c=blend(c,C.fg,d);h+=(Math.sin(d*Math.PI)*70)+seg(t,6.3*B+(q.g.x+400)*.00028,6.3*B+.34+(q.g.x+400)*.00028,'b')*(62+34*rnd(q.i+4))*(1-seg(t,7.3*B,HIT-.04,'q'))}else{w*=1-mv;if(w<1)continue}}
   L.push({x,y,w,h:Math.max(0,h),c})}
  const yaw=mix(mix(mix(-.62,-.42,u),-.34,o),0,top)+(mv>0?.16*(1-top)*seg(t,5*B,7*B,'q'):0),pit=mix(mix(.55,.62,o),Math.PI/2,top);
  city(L,yaw,pit,mix(mix(mix(2.5,1.02*fit,o),1.3*fit,mv),1,top),mix(fx*(1-o)-40*(1-o),0,mv),0);
  const la=seg(t,0,.2)*(1-seg(t,4.7*B,5*B));if(la>0){const m=CUM.findIndex(c=>day<c);T(once('m',MON[m<0?11:m]),-VW+64,VH-58,44,{al:'left',a:la});T(once('h',Math.round(YEAR.hours*cl(day/365)))+' hours',VW-64,VH-58,44,{al:'right',w:500,c:C.mid,a:la})}}};

// the year around the clock: one bar per day, the hand goes round once
const Y3={tag:'3C',name:'Ring',say:'Your year goes once around the clock, one bar per day. Then it collapses into a dot and 2027 blows it back out.',poster:4.9*B,cuts:[HIT],extra:[...ticks(0,4.4*B,48),[5*B,'stab',5],[6*B,'stab',7],[6.3*B,'swish',.5]],
 draw(t){const after=t-HIT;if(after>=0){land(t);if(after<.9){const e=E.o(cl(after/.9));for(const q of DAY){const a=q.i/365*TAU-TAU/4,r=mix(60,VW*1.35,e)*(1+.25*rnd(q.i)),l=(30+150*q.v)*(1-e);if(l<1)continue;X.strokeStyle=q.v>.5?C.ac:C.mid;X.lineWidth=3;X.globalAlpha=1-e;X.beginPath();X.moveTo(Math.cos(a)*r,Math.sin(a)*r);X.lineTo(Math.cos(a)*(r+l),Math.sin(a)*(r+l));X.stroke()}X.globalAlpha=1}return}
  fill(C.bg);const u=cl(t/(4.5*B)),f=E.q(u)*.55+u*.45,day=f*366,ha=f*TAU-TAU/4,o=seg(t,2.2*B,4.6*B,'q'),c=seg(t,6.15*B,6.95*B,'i'),fit=Math.min(1.1,VW/410),bt=t>4.5*B?1+.035*(1-seg(t%B,0,.25,'o')):1,z=mix(3.1,fit,o)*bt*(1-c*.2),R=210*(1-c);
  X.save();X.rotate((1-o)*.12+c*2.4);X.scale(z,z);X.translate(-Math.cos(ha)*255*(1-o),-Math.sin(ha)*255*(1-o));
  for(const q of DAY){const a=q.i/365*TAU-TAU/4,g=day>q.i?seg(day-q.i,0,9,'b'):0,hot=day>q.i?1-cl((day-q.i)/9):0,l=(9+(q.v*135)*g)*(1-c),cx=Math.cos(a),cy=Math.sin(a);X.strokeStyle=blend(blend(C.dim,C.ac,g>0?q.v:0),C.fg,hot);X.lineWidth=2.6*(1-c*.6);X.lineCap='round';X.beginPath();X.moveTo(cx*R,cy*R);X.lineTo(cx*(R+l),cy*(R+l));X.stroke()}
  if(u<1){const r0=196,r1=372;X.strokeStyle=C.fg;X.lineWidth=3.4;X.beginPath();X.moveTo(Math.cos(ha)*r0,Math.sin(ha)*r0);X.lineTo(Math.cos(ha)*r1,Math.sin(ha)*r1);X.stroke()}
  X.restore();const ca=seg(t,3.75*B,4.3*B)*(1-c);if(ca>0)at(0,0,fit*bt*(1-c*.6),0,()=>{T(String(once('h',Math.round(YEAR.hours*cl(day/365)))),0,-16,132,{a:ca});T('hours in 2026',0,72,26,{w:500,c:C.mid,a:ca})});
  if(t>6.9*B)dot(t,6.9*B)}};

const M1=[[0,S.clock],[1,S.bars],[1.5,S.logo],[2,S.ring],[2.5,S.dots],[3,S.locked],[3.5,S.in]];
const MIXED={tag:'2+3',name:'Both',say:'One bar of hard cuts, then your year fills in, blows apart, hangs there, and slams into 2027.',poster:3.1*B,cuts:M1.map(s=>s[0]*B).concat(4*B,HIT),extra:[...ticks(4*B,6*B,26),[6.5*B,'clap'],[6.5*B,'swish',.45],[7.3*B,'rise',.48]],
 draw(t){if(t>=HIT)return slam(t,1.5);if(t<4*B)return cutsTo(M1,t,4);yearFlat(t,{a:4*B-.3,f:6.05*B,k:6.5*B,h:7.3*B})}};
const ALL=[MIXED,CUTS1,CUTS2,CUTS3,Y1,Y2,Y3];
// the beat they share when the song isn't on: slow boom-bap
for(const v of ALL){const g=[[0,'bed',7.6*B]];for(let i=0;i<7;i++){if([0,2,4,6].includes(i))g.push([i*B,'kick'],[i*B,'bass',0],[(i+.25)*B,'bass',0]);else g.push([i*B,'clap'],[(i+.5)*B,'bass',i===5?3:-2]);if(i===1||i===5)g.push([(i+.5)*B,'kick'],[(i+.75)*B,'kick']);g.push([i*B,'hat'],[(i+.56)*B,'hat'])}
 g.push([0,'stab',0],[2*B,'stab',3],[4*B,'stab',0],[6*B,'rise',1.9*B],[HIT,'boom'],[HIT,'chord',0],[HIT,'clap'],[HIT+B,'clap'],[HIT+1.5*B,'kick'],[HIT+2*B,'kick'],[HIT+2*B,'chord',5],[HIT+.56*B,'hat'],[HIT+1.56*B,'hat'],[HIT+2.5*B,'hat']);v.fx=g.concat(v.extra);v.end=END;v.land=HIT}
// every sound is made from scratch here, no files
const Snd=(()=>{let A,out,live=[],noise;
 const setup=ctx=>{const o=ctx.createGain(),c=ctx.createDynamicsCompressor(),m=ctx.createGain();o.gain.value=.62;c.threshold.value=-12;c.ratio.value=6;c.attack.value=.003;c.release.value=.16;m.gain.value=.8;
  const n=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd(i)*2-1;
  const ir=ctx.createBuffer(2,ctx.sampleRate*1.8,ctx.sampleRate);for(let k=0;k<2;k++){const e=ir.getChannelData(k);for(let i=0;i<e.length;i++)e[i]=(rnd(i+k*9e5)*2-1)*(1-i/e.length)**3.2}
  const rv=ctx.createConvolver(),rg=ctx.createGain();rv.buffer=ir;rg.gain.value=.3;rv.connect(rg).connect(c);o.connect(c);c.connect(m).connect(ctx.destination);return{o,rv,n}};
 const play1=(ctx,b,at,n,x,keep)=>{const env=(v,a,d,to=b.o,wet=0)=>{const g=ctx.createGain();g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(v,at+a);g.gain.exponentialRampToValueAtTime(.0001,at+a+d);g.connect(to);if(wet){const w=ctx.createGain();w.gain.value=wet;g.connect(w).connect(b.rv)}return g};
  const osc=(ty,f0,f1,ft,g,d)=>{const o=ctx.createOscillator();o.type=ty;o.frequency.setValueAtTime(f0,at);if(f1)o.frequency.exponentialRampToValueAtTime(f1,at+ft);o.connect(g);o.start(at);o.stop(at+d);keep.push(o)};
  const nz=(ty,f0,f1,q,g,d)=>{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();s.buffer=b.n;s.loop=true;f.type=ty;f.Q.value=q;f.frequency.setValueAtTime(f0,at);if(f1)f.frequency.exponentialRampToValueAtTime(f1,at+d);s.connect(f).connect(g);s.start(at,rnd(at*99)*1.5);s.stop(at+d);keep.push(s)};
  const note=k=>55*2**(k/12);
  if(n==='kick'){osc('sine',165,44,.09,env(1,.002,.3),.35);nz('highpass',2500,0,1,env(.12,.001,.012),.03)}
  else if(n==='sub')osc('sine',62,38,.8,env(.8,.01,1,b.o,.3),1.1);
  else if(n==='clap'){nz('bandpass',1700,1300,.9,env(.55,.001,.13,b.o,.35),.2);nz('bandpass',1900,0,1.2,env(.3,.012,.07,b.o,.2),.12)}
  else if(n==='hat')nz('highpass',8500,0,1,env(.13,.001,.04),.06);
  else if(n==='tick'){const u=x??.5;osc('square',1500+900*u,900+500*u,.012,env(.055+.05*u,.001,.022,b.o,.15),.04)}
  else if(n==='swish')nz('bandpass',500,5200,1.1,env(.2,x*.6,x*.4,b.o,.3),x);
  else if(n==='rise'){const g=ctx.createGain();g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.34,at+x*.97);g.gain.linearRampToValueAtTime(0,at+x);g.connect(b.o);nz('bandpass',300,7000,1.4,g,x);osc('sawtooth',55,220,x,(()=>{const h=ctx.createGain();h.gain.value=.16;h.connect(g);return h})(),x)}
  else if(n==='boom'){osc('sine',120,31,.35,env(1.1,.003,1.3,b.o,.4),1.5);nz('lowpass',2600,120,.7,env(.5,.002,.5,b.o,.6),.6);osc('sine',165,44,.09,env(.8,.002,.3),.35)}
  else if(n==='stab'){for(const[m,v]of[[0,.3],[12,.17],[19,.08]]){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(1900,at);f.frequency.exponentialRampToValueAtTime(220,at+.22);f.Q.value=5;f.connect(env(v,.003,.26,b.o,.2));osc('sawtooth',note(x+m),0,0,f,.35)}}
  else if(n==='bass'){const f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=3;f.frequency.setValueAtTime(520,at);f.frequency.exponentialRampToValueAtTime(130,at+.1);f.connect(env(.26,.003,.1));osc('sawtooth',note(x),0,0,f,.13);osc('sine',note(x),0,0,f,.13)}
  else if(n==='bed'){const g=ctx.createGain();g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(.05,at+x*.3);g.gain.linearRampToValueAtTime(.11,at+x*.98);g.gain.linearRampToValueAtTime(0,at+x);g.connect(b.o);nz('lowpass',160,900,.8,g,x);osc('sawtooth',55.3,0,0,(()=>{const f=ctx.createBiquadFilter(),h=ctx.createGain();h.gain.value=1.1;f.type='lowpass';f.frequency.setValueAtTime(110,at);f.frequency.exponentialRampToValueAtTime(520,at+x);h.connect(f).connect(g);return h})(),x)}
  else if(n==='chord')for(const m of[0,7,12,15,19,22]){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(2600,at);f.frequency.exponentialRampToValueAtTime(500,at+1.5);f.connect(env(.085,.006,1.7,b.o,.7));osc('triangle',note(x+24+m),0,0,f,1.9);osc('sawtooth',note(x+24+m)*1.004,0,0,(()=>{const h=ctx.createGain();h.gain.value=.22;h.connect(f);return h})(),1.9)}};
 const all=v=>{const a=v.land+HOLD;return v.fx.concat([0,1,2,3].map(i=>[a+.16+i*.07,'tick',.2+i*.25]),[[a,'swish',.4],[a+.6,'kick'],[a+.6,'stab',0]])};
 return{stop(){live.forEach(o=>{try{o.stop()}catch{}});live=[];if(out){out.o.disconnect();out=null}},
  start(v,from){this.stop();A??=new(window.AudioContext||window.webkitAudioContext)();A.resume();out=setup(A);const t0=A.currentTime+.08;for(const[t,n,x]of all(v))if(t>=from-.02)play1(A,out,t0+Math.max(0,t-from),n,x,live);return 80+((A.outputLatency||0)*1000)},
  async render(v){const c=new OfflineAudioContext(2,44100*(v.end+1),44100),b=setup(c);for(const[t,n,x]of all(v))play1(c,b,t+.001,n,x,[]);const r=await c.startRendering();return[...r.getChannelData(0)]}}})();
// your own copy of the song: it stays in this browser and is never uploaded. It answers like YouTube's player does
const Own={db:()=>new Promise((y,n)=>{const r=indexedDB.open('newyear',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)}),
 async put(f){const d=await this.db();await new Promise((y,n)=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(f,'song');t.oncomplete=y;t.onerror=()=>n(t.error)});d.close();localStorage.setItem('newyear:file',f.name||'song')},
 async get(){const d=await this.db(),f=await new Promise((y,n)=>{const r=d.transaction('f').objectStore('f').get('song');r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});d.close();if(!f)throw 0;return f},
 player:f=>new Promise((y,n)=>{const a=new Audio(),u=URL.createObjectURL(f);a.preload='auto';a.onerror=()=>{URL.revokeObjectURL(u);n(a.error)};a.onloadedmetadata=()=>y({own:true,length:a.duration,getPlayerState:()=>a.paused||a.ended||a.seeking||a.readyState<3?2:1,getCurrentTime:()=>a.currentTime,setVolume:v=>{a.volume=v/100},unMute(){a.muted=false},seekTo:t=>{a.currentTime=t},playVideo(){a.play().catch(()=>{})},pauseVideo(){a.pause()},destroy(){a.pause();a.removeAttribute('src');URL.revokeObjectURL(u)}});a.src=u})};
const $=s=>document.querySelector(s),cv=$('#cv'),off=document.createElement('canvas'),SONG=document.body.dataset.song==='1';let cur=0,t=0,t0=0,on=false,snd=true,blur=7,slow=0,src=SONG?'song':'beat',last=0;
const D=cv.getContext('2d',{alpha:false}),O=off.getContext('2d',{alpha:false});
function size(c=cv){const r=c.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2400/r.width,2);const w=Math.max(2,Math.round(r.width*k)),h=Math.max(2,Math.round(r.height*k));if(c.width!==w||c.height!==h){c.width=w;c.height=h}}
function scene(ctx,v,t){if(ctx!==O)CNT={};const w=ctx.canvas.width,h=ctx.canvas.height,s=w>h?Math.min(w/1500,h/840):w/960;X=ctx;VW=w/2/s;VH=h/2/s;ctx.setTransform(s,0,0,s,w/2,h/2);ctx.globalAlpha=1;ctx.textBaseline='alphabetic';v.draw(Math.max(0,t))}
// several moments per frame, averaged: the blur a real camera would have
function frame(v,t,n){CNT={};if(n<2){scene(D,v,t);return}if(off.width!==cv.width||off.height!==cv.height){off.width=cv.width;off.height=cv.height}let cut=0;for(const c of v.cuts)if(c<=t+1e-6)cut=Math.max(cut,c);
 D.setTransform(1,0,0,1,0,0);for(let i=0;i<n;i++){scene(O,v,Math.max(cut,t-i*.0095/n));D.globalAlpha=1/(i+1);D.drawImage(off,0,0)}D.globalAlpha=1}
const ui=()=>{$('#pg i').style.transform=`scaleX(${cl(t/END)})`;document.body.classList.toggle('on',on)};
const draw=()=>{size();frame(ALL[cur],t>0?t:ALL[cur].poster,1)};
function tick(now){if(!on)return;const dt=now-last;last=now;if(dt>24&&dt<200){if(++slow>12&&blur>1){blur=blur>4?4:blur>2?2:1;slow=0}}else slow=Math.max(0,slow-.2);
 if(src==='song'){const s=Song.now();if(s==null){requestAnimationFrame(tick);return}const want=s-(Song.hit-HIT);if(Math.abs(want-t)>.15)t=want;else t+=dt/1000+(want-t-dt/1000)*.08}else t=(now-t0)/1000;
 if(t>=END){t=END;on=false;if(src==='song')Song.fade()}if(t>=0)frame(ALL[cur],t,blur);ui();if(on)requestAnimationFrame(tick)}
function play(from=0){let lag=0;Snd.stop();size();t=from;on=true;last=performance.now();if(src==='song'){if(!Song.start(Song.hit-HIT+from)){on=false;ui();return}}else{if(snd)try{lag=Snd.start(ALL[cur],from)}catch{}t0=last+lag-from*1000}frame(ALL[cur],from,1);ui();requestAnimationFrame(tick)}
function stop(){on=false;Snd.stop();Song?.stop();ui()}
function pick(i,go){cur=i;document.querySelectorAll('.v').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));$('#say').textContent=ALL[i].say;if(go)play();else{stop();t=0;draw();ui()}}
function thumbs(){document.querySelectorAll('.v canvas').forEach((c,i)=>{size(c);scene(c.getContext('2d',{alpha:false}),ALL[i],ALL[i].poster)})}
ALL.forEach((v,i)=>{const b=document.createElement('button');b.className='v';b.innerHTML='<canvas></canvas><span><b></b><em></em></span>';b.querySelector('b').textContent=v.tag;b.querySelector('em').textContent=v.name;b.onclick=()=>pick(i,true);$('#vs').append(b)});
const toggle=()=>on?stop():play(t>0&&t<END?t:0);$('#play').onclick=()=>play();cv.onclick=toggle;
$('#col').onclick=e=>{C=C===LOOK.red?LOOK.moss:LOOK.red;e.target.textContent=C===LOOK.red?'Red':'Moss';A2L=null;thumbs();if(!on)draw()};
const big=x=>{document.body.classList.toggle('big',x);if(x)document.documentElement.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen();setTimeout(()=>{if(!on)draw();else size()},80)};
$('#big').onclick=()=>{big(true);setTimeout(()=>play(),350)};$('#x').onclick=()=>big(false);document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)big(false)});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.key==='Escape')big(false);else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();if(Song?.finding)Song.mark();else toggle()}else if(/^[1-7]$/.test(e.key))pick(e.key-1,true)});
const pg=$('#pg'),scrub=e=>{const r=pg.getBoundingClientRect();stop();t=Math.max(.001,cl((e.clientX-r.left)/r.width)*END);size();frame(ALL[cur],t,blur);ui()};pg.onpointerdown=e=>{pg.setPointerCapture(e.pointerId);scrub(e);pg.onpointermove=scrub};pg.onpointerup=()=>pg.onpointermove=null;
addEventListener('resize',()=>{thumbs();if(!on)draw();else size()});

// the real song, straight from YouTube. The picture follows the song's own clock
const Song=SONG&&(()=>{const WONT='YouTube won’t play that one here. Paste another link to the song.';let p,ready=false,failed=false,lastV=-1,offs=[],ft;const mm=s=>`${Math.floor(s/60)}:${(s%60).toFixed(2).padStart(5,'0')}`,id=()=>localStorage.getItem('newyear:video')||'x7bvO24s-C0';
 const HK=()=>p?.own?'newyear:hit-file':'newyear:hit',saved=()=>+localStorage.getItem(HK())||+localStorage.getItem('newyear:hit')||197.65;const o={hit:saved(),finding:false};
 const show=m=>{$('#at').textContent=mm(o.hit);$('#note').textContent=m??(ready?'':'Loading the song…')};
 const set=h=>{o.hit=cl(h,HIT+.3,590);localStorage.setItem(HK(),o.hit.toFixed(3));show('')};
 const make=()=>{if(p?.own)return;p=new YT.Player('yt',{width:'100%',height:'100%',videoId:id(),playerVars:{controls:1,playsinline:1,rel:0,iv_load_policy:3,fs:0,disablekb:1,origin:location.origin},events:{onReady:()=>{ready=true;show('')},onError:()=>{failed=WONT;if(on)stop();show(failed)}}})};
 const tube=()=>{if(window.YT?.Player)return make();window.onYouTubeIframeAPIReady=make;const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{failed='YouTube didn’t load. Check your connection or ad blocker.';show(failed)};document.head.append(s)};
 const box=()=>{const n=localStorage.getItem('newyear:file');document.body.classList.toggle('own',!!p?.own);$('#file').textContent=p?.own?'Use YouTube instead':'Use my own song file';$('#fname').textContent=p?.own?n:''};
 const own=f=>Own.player(f).then(a=>{if(on)stop();o.finding=false;p?.destroy?.();p=a;ready=true;failed=false;offs=[];o.hit=saved();if(o.hit>a.length)o.hit=Math.max(HIT+.3,a.length-12);box();show('')});
 if(localStorage.getItem('newyear:file'))Own.get().then(own).catch(()=>{localStorage.removeItem('newyear:file');tube()});else tube();
 // YouTube only says where it is a few times a second: keep the freshest answers and count on from there
 const now=()=>{if(!ready||p.getPlayerState?.()!==1)return null;const v=p.getCurrentTime(),n=performance.now()/1000;if(v!==lastV){if(Math.abs(v-lastV)>2)offs=[];lastV=v;offs.push(n-v);if(offs.length>10)offs.shift()}return offs.length>1?n-Math.min(...offs):null};
 const go=at=>{clearInterval(ft);offs=[];lastV=-1;p.setVolume(100);p.unMute();p.seekTo(Math.max(0,at),true);p.playVideo()};
 Object.assign(o,{now,start(at){if(!ready||failed){show(failed||'One second, the song is still loading.');return false}o.finding=false;$('#find').textContent='Find the moment';go(at-.4);return true},
  stop(){clearInterval(ft);if(ready&&!o.finding)p.pauseVideo?.()},
  fade(){let v=100;ft=setInterval(()=>{v-=5;if(v<=0){clearInterval(ft);p.pauseVideo()}else p.setVolume(v)},90)},
  find(){if(!ready||failed)return show(failed||'One second, the song is still loading.');if(o.finding)return o.mark();on=false;o.finding=true;ui();$('#find').textContent='2027 hits now';show('Listen, and press it (or Space) right on the big beat. You can skip around in the player.');const w=()=>{if(!o.finding)return;now();requestAnimationFrame(w)};go(o.hit-10);w()},
  mark(){const h=now()??p.getCurrentTime();o.finding=false;$('#find').textContent='Find the moment';set(h);play()},
  nudge(d){set(o.hit+d);play()},
  link(u){const m=u.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);if(!m)return show('That doesn’t look like a YouTube link.');localStorage.setItem('newyear:video',m[1]);failed=false;show('');p?.cueVideoById(m[1])}});
 $('#find').onclick=()=>o.find();$('#early').onclick=()=>o.nudge(-.05);$('#late').onclick=()=>o.nudge(.05);$('#bar0').onclick=()=>o.nudge(-4*B);$('#bar1').onclick=()=>o.nudge(4*B);$('#link').onchange=e=>{o.link(e.target.value);e.target.value=''};$('#file').onclick=()=>{if(p?.own){localStorage.removeItem('newyear:file');location.reload()}else $('#pick').click()};$('#pick').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await own(f)}catch{return show('That file won’t play here. Try an MP3.')}try{await Own.put(f);box()}catch{show('It plays now, but this browser couldn’t keep it for the timer.')}};show();return o})()||null;
if(!SONG)$('#snd').onclick=e=>{snd=!snd;e.target.textContent=snd?'Sound on':'Sound off';if(!snd)Snd.stop();else if(on)play(t)};
document.fonts.load('600 100px geist').then(()=>Promise.all(['500','700','800'].map(w=>document.fonts.load(w+' 100px geist')))).finally(()=>{for(const k in DW)delete DW[k];fitted=false;thumbs();pick(0)});
