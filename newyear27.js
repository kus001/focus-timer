/* New Year 2027: one bar of hard cuts, your 2026 day by day, then 2027 turns into the timer.
   Only fetched in January, the first time the timer is opened (see welcome.js). "Ongoing Thing" by 20syl plays from YouTube. */
(() => {
'use strict';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,p)=>a+(b-a)*p,TAU=Math.PI*2;
const E={l:x=>x,o:x=>x>=1?1:(1-2**(-10*x))/(1-2**-10),i:x=>x<=0?0:x>=1?1:2**(10*x-10),io:x=>x<=0?0:x>=1?1:x<.5?2**(20*x-10)/2:(2-2**(-20*x+10))/2,q:x=>x<.5?4*x*x*x:1-(2-2*x)**3/2,b:x=>1+2.4*(x-1)**3+1.4*(x-1)**2};
const seg=(t,a,b,e='l')=>E[e](cl((t-a)/(b-a)));
const rnd=i=>{const x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x)};
const LOOK={red:{bg:'#0a0a0b',fg:'#f4f4f2',ac:'#ff2d2d',dim:'#27272a',mid:'#8b8b90',on:'#0a0a0b'}};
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
// where the real timer is right now, in the animation's own units: every character, its size and color
let GOAL=null;
function aim(){const k=VW*2/innerWidth,e=document.querySelector('#clock .time'),s=(e?.textContent||'').trim(),L=[];GOAL={};
 const u=(x,y)=>[(x-innerWidth/2)*k,(y-innerHeight/2)*k],m=document.querySelector('#modes .mode.active')?.getBoundingClientRect();
 if(m?.width&&document.body.dataset.shape==='ink'){const[x,y]=u(m.left+m.width/2,m.bottom-3);GOAL.line={x,y,w:(m.width-8)*k,h:2*k,c:getComputedStyle(document.body).getPropertyValue('--accent').trim()}}
 if(!e||!/^[\d:]{4,8}$/.test(s))return;const w=document.createTreeWalker(e,4),g=document.createRange();let p;
 while(w.nextNode())for(let i=0;i<w.currentNode.length;i++){const ch=w.currentNode.data[i];if(!/[\d:]/.test(ch))continue;g.setStart(w.currentNode,i);g.setEnd(w.currentNode,i+1);const b=g.getBoundingClientRect();if(!b.width||b.top<0||b.bottom>innerHeight)return;const[x,y]=u(b.left+b.width/2,b.top+b.height/2);L.push({ch,x,y});p=w.currentNode.parentElement}
 const cs=getComputedStyle(p),z=parseFloat(cs.fontSize)*(p.currentCSSZoom||1)*k;if(L.length===s.length)Object.assign(GOAL,{s,L,z,c:cs.color})}
// 2027 and a line under it, then the digits roll into the real timer, each one in its real spot
function landing(t,T0){const a=T0+HOLD,hn=seg(t,T0+.12,T0+.7,'o'),f=seg(t,a,a+.75,'io');if(t>=a&&!GOAL)aim();const G=GOAL||{},o=seg(t,a-.12,a+.15),lw0=190*seg(t,T0+.2,T0+.75,'o');
 const fit=Math.min(1,VW/480),z0=330*fit,from=lay('2027',z0),pu=1+.022*cl((t-T0)/HOLD)*(1-f);X.save();X.scale(pu,pu);
 if(!G.L||f<=0)[...'2027'].forEach((c,i)=>T(c,from[i],0,z0));
 else{const five=G.s.length===5&&G.s[2]===':',z1=five?z0:Math.min(z0,VW*1.8/(lay(G.s,1).at(-1)*2+.6)),z=mix(z0,G.z,f),zn=mix(z1,G.z,f),c=blend(C.fg,G.c,f),to=lay(G.s,z1),cy=mix(0,G.L[0].y,f),cx=mix(0,(G.L[0].x+G.L.at(-1).x)/2,f);
  const slide=(ch,x,y,zz,q,up)=>{const h=zz*.98;if(q<=0||q>=1){if((q>=1)===up)T(ch,x,y,zz,{c});return}clip(x-zz*.6,y-h*.45,zz*1.2,h*.9,()=>T(ch,x,y+(up?h:0)-q*h,zz,{c}))};
  [...'2027'].forEach((ch,i)=>{const q=five?seg(t,a+i*.07,a+.5+i*.07,'io'):f;slide(ch,mix(from[i],five?G.L[i<2?i:i+1].x:cx+from[i]*z/z0,f),cy,z,q,false)});
  G.L.forEach((l,i)=>{const d=five?(i<2?i:i-1):0;if(five&&i===2)return T(':',mix(to[i],l.x,f),mix(-8*fit,l.y,f),zn,{c,a:seg(t,a+.4,a+.65,'o')});slide(l.ch,mix(to[i],l.x,f),mix(0,l.y,f),zn,five?seg(t,a+d*.07,a+.5+d*.07,'io'):f,true)})}
 if(o<1&&hn>0)clip(-700,150,1400,90,()=>T('Happy new year',0,mix(250,196,hn),40,{w:500,a:(1-o)*cl(hn*4)}));
 const L=G.line,lw=L?mix(lw0,L.w,f):lw0*(1-f);if(lw>1)rr(mix(0,L?.x||0,f)-lw/2,mix(250,L?.y??250,f)-2,lw,L?mix(4,L.h,f):4,2,L&&/^#[\da-f]{6}$/i.test(L.c)?blend(C.ac,L.c,f):C.ac);X.restore()}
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
const BIG=(s,f=1.8,h=1.7)=>{font(100,800);return Math.min(VW*f/X.measureText(s).width*100,VH*h)};
const S={
 clock:p=>{fill(C.bg);at(mix(40,-60,p),0,mix(2.5,2.75,p),0,()=>{X.translate(-90,0);T('25',-190,0,420,{w:700});T('00',390,0,420,{w:700,c:C.dim});X.globalAlpha=p<.5?1:.25;circ(102,-62,32,C.ac);circ(102,62,32,C.ac);X.globalAlpha=1})},
 bars:p=>{fill(C.ac);const h=[.5,.72,.4,.86,.62,1,.78];at(0,0,mix(1.02,1.08,p),0,()=>h.forEach((v,i)=>{const g=seg(p,i*.05,.45+i*.05,'o'),H=VH*1.72*v*g,w=VW*.17;rr((i-3)*VW*.27-w/2,VH*.94-H,w,H,14,C.on)}))},
 ring:p=>{fill(C.bg);at(-VW*.28,VH*.3,mix(2.2,2.35,p),0,()=>{for(let k=0;k<5;k++){const n=27,r=110+k*40;for(let i=0;i<n;i++){const a=i/n*TAU+(k%2?-1:1)*mix(0,.7,E.q(p))+k;arc(r,a,a+TAU/n*.8,26,rnd(i+k*50)>.34?(k===1?C.ac:C.fg):C.dim)}}})},
 dots:p=>{fill(C.bg);at(0,0,mix(1.9,2.05,p),0,()=>{for(let r=-2;r<3;r++){const q=seg(p,(r+2)*.07,.55+(r+2)*.09,'q');X.strokeStyle=C.mid;X.lineWidth=5;X.beginPath();X.moveTo(-460,r*88);X.lineTo(mix(-460,460,q),r*88);X.stroke();for(let i=-5;i<6;i++){const on=i/10+.5<=q+1e-3;circ(i*88,r*88,on?17:7,on?(r?C.fg:C.ac):C.dim)}}})},
 logo:p=>{fill(C.fg);at(0,0,1,mix(-1.1,0,E.o(p)),()=>mark(mix(44,34,E.o(p))*Math.min(1,VW/480),{c:C.on}))},
 locked:p=>{fill(C.fg);T('LOCKED',mix(60,-16,E.o(p)),0,BIG('LOCKED',1.86),{w:800,c:C.on})},
 in:p=>{fill(C.ac);T('IN',0,0,BIG('IN',1.6,2.1)*mix(1.12,1,E.o(p)),{w:800,c:C.on})}};
const punch=(t,a,f)=>at(0,0,1+.05*(1-seg(t-a,0,.16,'o')),0,f);
function cutsTo(L,t,to){let i=L.length-1;while(i&&L[i][0]*B>t+1e-6)i--;const a=L[i][0]*B,b=(i+1<L.length?L[i+1][0]:to)*B;punch(t,a,()=>L[i][1]((t-a)/(b-a)))}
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
const M1=[[0,S.clock],[1,S.bars],[1.5,S.logo],[2,S.ring],[2.5,S.dots],[3,S.locked],[3.5,S.in]];
const MIXED={cuts:M1.map(s=>s[0]*B).concat(4*B,HIT),extra:[...ticks(4*B,6*B,26),[6.5*B,'clap'],[6.5*B,'swish',.45],[7.3*B,'rise',.48]],
 draw(t){if(t>=HIT)return slam(t,1.5);if(t<4*B)return cutsTo(M1,t,4);yearFlat(t,{a:4*B-.3,f:6.05*B,k:6.5*B,h:7.3*B})}};
const ALL=[MIXED];
// the beat that plays when the song can't: slow boom-bap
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
 return{ready(){A??=new(window.AudioContext||window.webkitAudioContext)();A.resume()},stop(){live.forEach(o=>{try{o.stop()}catch{}});live=[];if(out){out.o.disconnect();out=null}},
  start(v,from){this.stop();A??=new(window.AudioContext||window.webkitAudioContext)();A.resume();out=setup(A);const t0=A.currentTime+.08;for(const[t,n,x]of all(v))if(t>=from-.02)play1(A,out,t0+Math.max(0,t-from),n,x,live);return 80+((A.outputLatency||0)*1000)}}})();
// your own copy of the song: it stays in this browser and is never uploaded. It answers like YouTube's player does
const Own={db:()=>new Promise((y,n)=>{const r=indexedDB.open('newyear',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)}),
 async put(f){const d=await this.db();await new Promise((y,n)=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(f,'song');t.oncomplete=y;t.onerror=()=>n(t.error)});d.close();localStorage.setItem('newyear:file',f.name||'song')},
 async get(){const d=await this.db(),f=await new Promise((y,n)=>{const r=d.transaction('f').objectStore('f').get('song');r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});d.close();if(!f)throw 0;return f},
 player:f=>new Promise((y,n)=>{const a=new Audio(),u=URL.createObjectURL(f);a.preload='auto';a.onerror=()=>{URL.revokeObjectURL(u);n(a.error)};a.onloadedmetadata=()=>y({own:true,length:a.duration,getPlayerState:()=>a.paused||a.ended||a.seeking||a.readyState<3?2:1,getCurrentTime:()=>a.currentTime,setVolume:v=>{a.volume=v/100},unMute(){a.muted=false},seekTo:t=>{a.currentTime=t},playVideo(){a.play().catch(()=>{})},pauseVideo(){a.pause()},destroy(){a.pause();a.removeAttribute('src');URL.revokeObjectURL(u)}});a.src=u})};
// ---------- On the timer ----------
const KEY='focus-timer:newyear';
if(!YEAR.real||YEAR.days<10)return; // nothing much to look back on yet
const box=document.createElement('div');box.className='ny';box.tabIndex=-1;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Your 2026');
box.innerHTML='<canvas></canvas><button type="button" class="ny-play">Play</button><button type="button" class="ny-skip" aria-label="Skip">×</button>';
const song=document.createElement('div');song.className='ny-song';song.innerHTML='<div id="ny-yt"></div>';
const cv=box.querySelector('canvas'),playB=box.querySelector('.ny-play'),skipB=box.querySelector('.ny-skip'),off=document.createElement('canvas'),D=cv.getContext('2d',{alpha:false}),O=off.getContext('2d',{alpha:false});
let t=0,t0=0,last=0,slow=0,blur=7,mode='cover',src='',since=0,gone=false; // mode: cover, wait (for the song), on, out
function size(){const k=Math.min(devicePixelRatio||1,2400/innerWidth,2),w=Math.round(innerWidth*k),h=Math.round(innerHeight*k);if(cv.width!==w||cv.height!==h){cv.width=off.width=w;cv.height=off.height=h;GOAL=null}}
function scene(ctx,f){const w=cv.width,h=cv.height,s=w>h?Math.min(w/1500,h/840):w/960;X=ctx;VW=w/2/s;VH=h/2/s;ctx.setTransform(s,0,0,s,w/2,h/2);ctx.globalAlpha=1;ctx.textBaseline='alphabetic';f()}
// several moments per frame, averaged: the blur a real camera would have
function frame(t,n){CNT={};if(n<2)return scene(D,()=>MIXED.draw(t));let cut=0;for(const c of MIXED.cuts)if(c<=t+1e-6)cut=Math.max(cut,c);
 for(let i=0;i<n;i++){scene(O,()=>MIXED.draw(Math.max(cut,t-i*.0095/n)));D.setTransform(1,0,0,1,0,0);D.globalAlpha=1/(i+1);D.drawImage(off,0,0)}D.globalAlpha=1}
const cover=()=>{size();scene(D,()=>{fill(C.bg);const fit=Math.min(1,VW/480);T('2026',0,-60,330*fit);X.save();X.translate(0,140);const k=Math.min(.5,(VW*2-80)/(53*PX));X.scale(k,k);for(const q of DAY)rr(q.x-11,q.y-11,22,22,5,blend(C.dim,C.ac,q.v*.95));X.restore()})};

// the song follows YouTube's own clock, and the picture follows the song
const Song=(()=>{let p,ready=false,dead=false,lastV=-1,offs=[],ft;
 const make=()=>{if(!gone&&!dead)p=new YT.Player('ny-yt',{width:'100%',height:'100%',videoId:localStorage.getItem('newyear:video')||'x7bvO24s-C0',playerVars:{controls:0,playsinline:1,rel:0,iv_load_policy:3,fs:0,disablekb:1,origin:location.origin},events:{onReady:()=>{ready=true;if(mode==='wait'&&!dead)o.start()},onError:()=>{dead=true}}})};
 const o={hit:+localStorage.getItem('newyear:hit')||197.65,load(){if(localStorage.getItem('newyear:file'))Own.get().then(Own.player).then(a=>{if(gone||dead)return a.destroy();p=a;ready=true;o.hit=Math.min(+localStorage.getItem('newyear:hit-file')||o.hit,a.length-3);if(mode==='wait')o.start()}).catch(()=>o.tube());else o.tube()},
  tube(){if(window.YT?.Player)return make();const was=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{was?.();make()};
   if(!document.getElementById('yt-api')){const s=document.createElement('script');s.id='yt-api';s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{dead=true;s.remove()};document.head.append(s)}},
  get dead(){return dead},get ready(){return ready},get own(){return!!p?.own},
  start(){p.setVolume(100);p.unMute();p.seekTo(Math.max(0,o.hit-HIT-.4),true);p.playVideo()},
  // YouTube only says where it is a few times a second: keep the freshest answers and count on from there
  now(){if(!ready||p.getPlayerState?.()!==1)return null;const v=p.getCurrentTime(),n=performance.now()/1000;if(v!==lastV){if(Math.abs(v-lastV)>2)offs=[];lastV=v;offs.push(n-v);if(offs.length>10)offs.shift()}return offs.length>1?n-Math.min(...offs):null},
  fade(ms,done){clearInterval(ft);let v=100;ft=setInterval(()=>{v-=4;if(v>0)return p?.setVolume?.(v);clearInterval(ft);done()},ms/25)},
  kill(){dead=true;clearInterval(ft);try{p?.destroy?.()}catch{}song.remove()}};return o})();

function play(){if(mode!=='cover')return;mode='wait';since=performance.now();localStorage.setItem(KEY,'2027');box.classList.add('going');window.hushVideo?.(true);Snd.ready();if(Song.ready&&!Song.dead){song.classList.toggle('show',!Song.own);Song.start()}requestAnimationFrame(tick)}
function tick(now){if(mode!=='wait'&&mode!=='on')return;
 if(mode==='wait'){const s=Song.dead?null:Song.now(),at=s==null?-99:s-(Song.hit-HIT);if(Song.ready&&!Song.dead)song.classList.toggle('show',!Song.own);
  if(at>-1.5){mode='on';src='song';t=at;last=now;document.body.classList.add('ny-on')}
  else if(Song.dead||now-since>6000){Song.kill();mode='on';src='beat';t=0;last=now;t0=now+Snd.start(MIXED,0);document.body.classList.add('ny-on')} // no song (blocked, offline or an ad first): the beat made here
  return requestAnimationFrame(tick)}
 const dt=now-last;last=now;if(dt>24&&dt<200){if(++slow>12&&blur>1){blur=blur>4?4:blur>2?2:1;slow=0}}else slow=Math.max(0,slow-.2);
 if(src==='song'){const s=Song.now();if(s!=null){const want=s-(Song.hit-HIT);t=Math.abs(want-t)>.15?want:t+dt/1000+(want-t-dt/1000)*.08}else if(now-since>45000)return leave()}else t=(now-t0)/1000;
 size();if(t>=0)frame(Math.min(t,END),blur);
 const show=seg(t,HIT+HOLD+.8,END);if(show>0){document.body.classList.remove('ny-on');box.style.pointerEvents='none';box.style.transition='none';box.style.opacity=1-show}
 if(t>=END)return leave(true);requestAnimationFrame(tick)}
function leave(done){if(mode==='out')return;mode='out';localStorage.setItem(KEY,'2027');document.body.classList.remove('ny-on');removeEventListener('keydown',keys,true);removeEventListener('resize',onSize);if(location.hash==='#newyear')history.replaceState(null,'',location.pathname+location.search);
 box.classList.add('out');setTimeout(()=>box.remove(),350);
 const end=()=>{gone=true;Song.kill();Snd.stop();window.hushVideo?.(false)};song.classList.toggle('out',!!done);if(src==='song')Song.fade(done?3200:350,end);else if(done)setTimeout(end,1500);else end()}
// the page's own shortcuts wait until this is over
function keys(e){e.stopImmediatePropagation();if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'){e.preventDefault();leave()}else if(e.key==='Tab'){e.preventDefault();(document.activeElement===playB||mode!=='cover'?skipB:playB).focus()}else if((e.key===' '||e.key==='Enter')&&mode==='cover'){e.preventDefault();document.activeElement===skipB?leave():play()}}
const onSize=()=>{if(mode==='cover'||mode==='wait')cover()};
playB.onclick=play;cv.onclick=play;skipB.onclick=()=>leave();addEventListener('keydown',keys,true);addEventListener('resize',onSize);
document.body.append(box,song);document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:'https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap',onload:()=>Promise.all(['500','600','700','800'].map(w=>document.fonts.load(w+' 100px geist'))).then(()=>{for(const k in DW)delete DW[k];fitted=false;onSize()})}));
cover();Song.load();requestAnimationFrame(()=>{box.classList.add('show');box.focus({preventScroll:true})});
})();
