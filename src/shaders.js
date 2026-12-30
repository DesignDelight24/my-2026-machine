// All GLSL. The idea that carries the look: every light's soft shadow is stored in a small 3D volume of the case's inside,
// recomputed on the graphics chip when a part goes in. A pixel then looks up eight shadows with two texture reads.
export const VOL = { min: [-1, 1, -11], size: [42, 47, 23], dim: [60, 68, 34] };
const f3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
const vec3 VMIN=${f3(VOL.min)},VSIZE=${f3(VOL.size)};
#define N_L 8
`;
export const QUAD = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

export const VOLUME = `${HEAD}
in vec2 uv;layout(location=0)out vec4 A;layout(location=1)out vec4 B;layout(location=2)out vec4 C;
uniform sampler3D uOcc;uniform float uLayer;uniform vec4 uL[N_L];uniform vec3 uAx[N_L];uniform vec3 uKey;
float occ(vec3 p){vec3 q=(p-VMIN)/VSIZE;if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 0.;return textureLod(uOcc,q,0.).r;}
float march(vec3 a,vec3 b,float lead,float tail){vec3 d=b-a;float len=length(d);d/=max(len,1e-3);float T=1.;bool inside=true;
 for(float t=lead;t<len-tail;t+=.72){float o=occ(a+d*t);if(inside){if(o<.3)inside=false;else if(t>1.9)inside=false;}if(!inside)T*=1.-smoothstep(.22,.75,o);if(T<.02)return 0.;}return T;}
float light(int i,vec3 p){vec4 L=uL[i];vec3 ax=uAx[i];float s=0.;
 if(i==3){for(int k=0;k<6;k++)s+=march(p,L.xyz+ax*(float(k)/5.*2.-1.)*L.w,.7,1.3);return s/6.;}
 vec3 u=abs(ax.y)>.5?vec3(1,0,0):vec3(0,1,0),v=cross(ax,u);
 for(int k=0;k<7;k++){float a=float(k)*.8976;s+=march(p,L.xyz+(u*cos(a)+v*sin(a))*L.w,.7,1.);}return s/7.;}
void main(){vec3 p=VMIN+vec3(uv,(uLayer+.5)/${VOL.dim[2]}.)*VSIZE;
 A=vec4(light(0,p),light(1,p),light(2,p),light(3,p));
 float key=0.;for(int k=0;k<5;k++){vec3 j=vec3(sin(float(k)*2.4),cos(float(k)*2.4),0.)*.09*sqrt(float(k));key+=march(p,p+normalize(uKey+j)*46.,.7,0.);}
 B=vec4(light(4,p),light(5,p),light(6,p),key/5.);
 float ao=0.,sky=0.;for(int k=0;k<16;k++){float z=1.-(float(k)+.5)/8.,r=sqrt(1.-z*z),a=float(k)*2.39996;vec3 d=vec3(cos(a)*r,sin(a)*r,z);ao+=march(p,p+d*6.,.8,0.);if(z>0.)sky+=march(p,p+d*30.,.8,0.);}
 C=vec4(ao/16.,sky/8.,0,1);}`;

export const VERT = `#version 300 es
precision highp float;
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aUv;layout(location=3)in vec3 aC;layout(location=4)in vec4 aM;
uniform mat4 uVP,uM;out vec3 P,N;out vec2 T;out vec3 Col;flat out vec4 Mat;
void main(){vec4 w=uM*vec4(aP,1.);P=w.xyz;N=mat3(uM)*aN;T=aUv;Col=aC;Mat=aM;gl_Position=uVP*w;}`;

const LIGHT = `
uniform sampler3D uVA,uVB,uVC;uniform sampler2D uLed;uniform vec4 uL[N_L];uniform vec3 uAx[N_L];uniform vec3 uLC[N_L];uniform vec3 uKey,uKeyC,uAmb;
float box1(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}
// Light that leaves the case: through the open side, or through the two round openings of the front.
float spill(vec3 p,vec3 l){vec3 d=l-p;if(p.z>10.75){float t=(10.6-p.z)/d.z;vec3 q=p+d*t;return box1(q.x,1.4,38.4,1.6)*box1(q.y,12.2,45.,1.8);}
 if(p.x>40.2){float t=(40.-p.x)/d.x;vec3 q=p+d*t;return .55*max(smoothstep(9.6,8.2,length(q.yz-vec2(34.8,0))),smoothstep(9.6,8.2,length(q.yz-vec2(15.,0))));}
 if(p.x<-.1){float t=(-p.x)/d.x;vec3 q=p+d*t;return smoothstep(6.6,5.,length(q.yz-vec2(32.6,.2)));}return 0.;}
bool inBox(vec3 p){vec3 q=(p-VMIN)/VSIZE;return p.x>-.1&&p.x<40.15&&p.y>2.3&&p.y<46.4&&p.z<10.7&&p.z>-10.;}
`;
export const FRAG = `${HEAD}${LIGHT}
in vec3 P,N;in vec2 T;in vec3 Col;flat in vec4 Mat;layout(location=0)out vec4 O;
uniform vec3 uEye;uniform sampler2D uAtlas,uRefl;uniform float uTime,uSpin,uFlash,uRm,uMirror,uGlassOff,uLogo,uPhone;uniform vec2 uRes;uniform vec3 uFlashC;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 led(float g,float x){return textureLod(uLed,vec2(x,(g+.5)/8.),0.).rgb;}
float D(float a,float nh){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
float G(float a,float nv,float nl){float k=a*.5+.0001;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 alb,vec3 f0,float a,float aw,float metal){float nl=max(dot(n,l),0.);if(nl<=0.)return vec3(0);vec3 h=normalize(v+l);float nh=max(dot(n,h),0.),nv=max(dot(n,v),.05),vh=max(dot(v,h),0.);
 vec3 F=f0+(1.-f0)*pow(1.-vh,5.);float sc=a/aw;return (alb*(1.-metal)*.3183*(1.-F)+F*min(D(aw,nh)*sc*sc*G(a,nv,nl),30.))*nl;}
vec3 env(vec3 r){vec3 c=mix(vec3(.004,.005,.008),vec3(.012,.015,.024),smoothstep(-.2,.9,r.y));vec2 q=vec2(r.x/max(r.z,.05),r.y/max(r.z,.05));float w=r.z>0.?box1(q.x,-1.5,-.35,.12)*box1(q.y,.05,1.15,.12):0.;return c+uKeyC*w*.55;}
void main(){
 if(uMirror>.5&&P.y<0.)discard;
 vec3 V=normalize(uEye-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
 vec3 alb=Col,em=vec3(0);float rough=Mat.x,metal=Mat.y,g=Mat.w;int pat=int(Mat.z+.5);float alpha=1.;
 vec2 fw=max(fwidth(T),vec2(1e-5));
 if(pat==1){float w=fw.x+fw.y;float s=abs(fract(T.x*2.6)-.5)*2.;float q=T.y;float line=abs(fract(P.z*2.4)-.5)*2.;float fz=fwidth(P.z)*2.4;float k=mix(smoothstep(.25,.6,line),.55,clamp(fz*1.6,0.,1.));alb*=mix(.12,1.,k);metal*=.6+.4*k;}
 else if(pat==2){vec2 q=T*3.1;q.x+=step(1.,mod(q.y,2.))*.5;vec2 c=fract(q)-.5;float aa=max(fw.x,fw.y)*3.1;float hole=smoothstep(.36+aa,.36-aa,length(c));alpha=1.-mix(hole,.5,clamp(aa*1.7-.35,0.,1.));
  if(P.x>39.5){float f=max(smoothstep(9.2,9.,length(P.yz-vec2(34.8,0))),smoothstep(9.2,9.,length(P.yz-vec2(15.,0))));alpha=max(alpha,1.-f);alb*=.7;}}
 else if(pat==3){vec4 t=texture(uAtlas,T);alb=pow(t.rgb,vec3(2.2));if(g>5.5){em=led(6.,.5)*t.rgb*uLogo;if(t.a<.02)discard;}else{metal=max(metal,1.-t.a);if(metal>.9)alb=vec3(.72,.74,.78);rough=mix(rough,.28,1.-t.a);}}
 else if(pat==5){em=led(g,T.x)*(g>6.5?5.:7.5);alb=vec3(.7);}
 else if(pat==11){float t=clamp((P.y-25.8)/13.2,0.,1.);em=led(3.,.03+t*.55)*3.1;alb=vec3(.8);}
 else if(pat==6){float r=T.y;vec3 L=led(g,T.x+uSpin/6.28319);em=L*(3.6*exp(-r*2.7)+.2)*(.72+.28*abs(dot(n,V)));alb*=.5;}
 else if(pat==12){g=floor(Mat.w);float nb=floor((Mat.w-g)*100.+.5);float r=T.y,an=atan(P.y,P.z);float a0=T.x*6.28319;float st=.5+.5*sin(a0*nb-r*5.5-uSpin*nb);vec3 L=led(g,T.x);em=L*(5.2*exp(-r*2.6)+.42*(1.-r))*(.55+.75*st*st)*(.55+.45*abs(dot(n,V)));alb*=.2;alpha=mix(.99,.82,r)*mix(.75,1.,st);}
 else if(pat==7){vec2 w=P.xz*vec2(.045,.42);float gr=vn(w*vec2(1.,3.)+vn(P.xz*vec2(.03,.12))*5.);float fine=vn(P.xz*vec2(.25,5.));float pl=floor((P.z+200.)/17.);float seam=smoothstep(.0,.12,abs(fract((P.z+200.)/17.)-.5)*-2.+1.);alb*=(.55+.5*gr+.16*fine)*(.85+.3*h21(vec2(pl,3.)))*mix(.35,1.,seam);n=normalize(n+vec3(0,0,(fine-.5)*.05));rough=.34+.2*gr;}
 else if(pat==9){float b=vn(P.xz*vec2(9.,1.)+P.yy*7.);rough*=.85+.3*b;}
 else if(pat==10){float b=abs(fract(T.y*3.+T.x)-.5)*2.;alb*=.5+.9*b;}
 float a=max(rough*rough,.02);vec3 f0=mix(vec3(.04),alb,metal);vec3 col=vec3(0);
 bool in0=inBox(P)&&pat!=7&&pat!=8;vec4 va=vec4(0),vb=vec4(0),vc=vec4(1);
 if(in0){vec3 q=(P+n*.85+V*.25-VMIN)/VSIZE;va=texture(uVA,q);vb=texture(uVB,q);vc=texture(uVC,q);}
 vec3 R=reflect(-V,n);vec3 bounce=vec3(0);
 for(int i=0;i<7;i++){vec3 LC=uLC[i];if(LC.r+LC.g+LC.b<.0005)continue;vec4 L=uL[i];vec3 c=L.xyz;float rad=L.w*.55;
  if(i==3){float t=clamp(dot(P-c,uAx[3]),-L.w,L.w);c+=uAx[3]*t;rad=.8;}
  float vis=in0?(i<4?va[i]:vb[i-4]):2.6*spill(P,c);if(vis<.003)continue;
  vec3 d=c-P;float d2=dot(d,d);vec3 cr=dot(d,R)*R-d;vec3 rp=d+cr*clamp(rad/max(length(cr),1e-3),0.,1.);float ds=sqrt(d2);
  float aw=clamp(a+rad/(3.*ds),0.,1.);float at=1./(d2+rad*rad+3.);
  float nl=dot(n,d/ds);vec3 diff=alb*(1.-metal)*.3183*max((nl+.25)/1.25,0.);
  col+=LC*vis*at*(diff+brdf(n,V,normalize(rp),vec3(0),f0,a,aw,metal));bounce+=LC*vis/(d2+90.);}
 float kv=in0?vb.w:1.;
 if(pat==7){vec2 o=max(abs(P.xz-vec2(20,0))-vec2(20,10.4),0.);float ds=length(o);kv=mix(.25,1.,smoothstep(0.,26.,ds+max(0.,P.z-4.)*.4));vc.x=mix(.12,1.,smoothstep(-1.,9.,ds));vc.y=vc.x;}
 if(pat==8)kv=.35;
 col+=uKeyC*kv*brdf(n,V,uKey,alb,f0,a,a,metal)*3.1416;
 col+=alb*(uAmb*vc.x*(.35+.65*vc.y)+bounce*.5*vc.x)*(1.-metal*.6);
 vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-max(dot(n,V),0.),5.);
 if(pat!=7&&pat!=8)col+=env(R)*F*(in0?vc.y*vc.x:1.)*(1.-rough*.6);
 if(!in0&&pat!=7&&pat!=8){float rim=pow(1.-max(dot(n,V),0.),4.);col+=uKeyC*rim*.10*max(0.,.4+n.y*.3+n.x*.4);}
 if(pat==7&&uMirror<.5){vec2 uv=gl_FragCoord.xy/uRes;float dist=length(P-uEye);uv+=vec2((vn(P.xz*vec2(.3,2.4))-.5)*.010,(vn(P.xz*vec2(.3,1.2)+7.)-.5)*.02);float lod=1.2+rough*3.;vec3 rf=textureLod(uRefl,uv,lod).rgb*.6+textureLod(uRefl,uv,lod+1.6).rgb*.4;float fr=.05+.6*pow(1.-max(V.y,0.),4.);col+=rf*fr;
  col*=smoothstep(150.,40.,length(P.xz-vec2(20,8)));}
 if(pat==8){float r=length((P.xy-vec2(20,34))*vec2(.8,1.));col*=.6*smoothstep(120.,10.,r);}
 col+=em;col+=uFlashC*uFlash*(.03+.5*pow(1.-abs(dot(n,V)),2.));
 O=vec4(col,alpha);}`;

export const LINEV = `#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in float aT;uniform mat4 uVP;out float t;out vec3 P;void main(){t=aT;P=aP;gl_Position=uVP*vec4(aP,1.);}`;
export const LINEF = `#version 300 es
precision highp float;in float t;in vec3 P;out vec4 O;uniform vec3 uC;uniform float uA,uTime;void main(){float d=smoothstep(.45,.55,abs(fract(t*.8-uTime*.12)-.5)*2.);O=vec4(uC*(.35+.65*d)*uA,1.);}`;

export const GLASS = `${HEAD}
in vec3 P,N;in vec2 T;in vec3 Col;flat in vec4 Mat;out vec4 O;uniform vec3 uEye,uKeyC;uniform float uGA;
float box1(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}
void main(){vec3 V=normalize(uEye-P),n=vec3(0,0,1),r=reflect(-V,n);float F=.045+.95*pow(1.-max(dot(n,V),0.),5.);
 vec2 q=r.xy/max(r.z,.05);float dg=q.x+q.y*.42;float w=box1(dg,-.60,-.47,.018)+.55*box1(dg,-.43,-.40,.012);
 vec2 e=min(P.xy-vec2(.9,11.9),vec2(39.1,45.6)-P.xy);float edge=smoothstep(.35,0.,min(e.x,e.y));
 vec3 c=uKeyC*(w*F*2.6+edge*.10)+vec3(.0012,.0015,.0022);O=vec4(c*uGA,mix(0.,.22+F*.5,uGA));}`;

// Dust in the air: walks from the eye through the light volume and adds what each lamp lights up on the way.
export const HAZE = `${HEAD}
in vec2 uv;out vec4 O;uniform sampler2D uDepth;uniform sampler3D uVA,uVB;uniform vec4 uL[N_L];uniform vec3 uLC[N_L];uniform mat4 uIVP;uniform vec3 uEye;uniform float uTime;uniform float uSteps;
void main(){float z=texture(uDepth,uv).r;vec4 h=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);vec3 e=h.xyz/h.w,d=e-uEye;float far=length(d);d/=far;
 vec3 lo=vec3(.7,11.8,-8.),hi=vec3(39.9,45.4,10.6);vec3 t0=(lo-uEye)/d,t1=(hi-uEye)/d,a=min(t0,t1),b=max(t0,t1);float n=max(max(a.x,a.y),max(a.z,0.)),f=min(min(b.x,b.y),min(b.z,far));vec3 s=vec3(0);
 if(f>n){float st=(f-n)/uSteps,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(float k=0.;k<uSteps;k++){vec3 p=uEye+d*(n+st*(k+j));vec3 q=(p-VMIN)/VSIZE;vec4 A=textureLod(uVA,q,0.),B=textureLod(uVB,q,0.);
   for(int i=0;i<7;i++){vec3 v=uL[i].xyz-p;float vis=i<4?A[i]:B[i-4];s+=uLC[i]*vis/(dot(v,v)+14.)*st;}}}
 O=vec4(s*.00125,1.);}`;

export const DOWN = `#version 300 es
precision highp float;in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uPx;uniform float uFirst;
vec3 s(float x,float y){vec3 c=texture(uS,uv+vec2(x,y)*uPx).rgb;if(uFirst>.5){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,1.6,l);c/=1.+l*.05;}return c;}
void main(){vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625;O=vec4(c,1.);}`;
export const UP = `#version 300 es
precision highp float;in vec2 uv;out vec4 O;uniform sampler2D uS;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=texture(uS,uv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1:1,(i&1)==0?-1:1);c+=texture(uS,uv+o*uPx).rgb*2.;vec2 q=i<2?vec2(o.y,0):vec2(0,o.y);c+=texture(uS,uv+q*uPx*1.4).rgb;}O=vec4(c/16.*uK,1.);}`;
export const FINAL = `#version 300 es
precision highp float;in vec2 uv;out vec4 O;uniform sampler2D uS,uB,uH;uniform float uExp,uTime,uFade;uniform vec2 uRes;
vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
void main(){vec2 hp=1./vec2(textureSize(uH,0));vec3 hz=vec3(0);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)hz+=texture(uH,uv+vec2(i,j)*hp*1.1).rgb;vec3 c=texture(uS,uv).rgb+hz/9.+texture(uB,uv).rgb*.11;vec2 q=uv-.5;c*=1.-dot(q,q)*.7;c=aces(c*uExp);c=pow(c,vec3(1./2.2));
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))));c+=(g-.5)/170.;O=vec4(c*uFade,1.);}`;
