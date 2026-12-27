// view.js: shows one 360 degree render at a time, keeps water, fire, snow and leaves moving, and draws pins.
const View = (() => {
  const cv = document.getElementById('view'), R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: /shot/.test(location.search) });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, big = R.capabilities.maxTextureSize >= 6144 && !matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .1, 200), me = { yaw: 0, pitch: 0, fov: 72, vy: 0, vp: 0 };
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const U = { a: { value: blank }, wa: { value: blank }, b: { value: blank }, wb: { value: blank }, mixv: { value: 1 }, zb: { value: 1 }, dirb: { value: new THREE.Vector3(0, 0, -1) }, t: { value: 0 }, fire: { value: new THREE.Vector4(0, -1, 0, 0) }, fh: { value: 1 }, move: { value: still ? 0 : 1 }, rot: { value: new THREE.Matrix3() }, tan: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(1, 1) } };
  // One full-screen triangle. Each pixel works out its own direction, so the picture never shows sphere facets.
  const mat = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
    precision highp float; varying vec2 p; uniform sampler2D a,wa,b,wb; uniform float mixv,zb,t,move; uniform vec3 dirb; uniform vec4 fire;uniform float fh; uniform mat3 rot; uniform vec2 tan,res;
    const float PI=3.14159265;
    vec2 uv(vec3 d){return vec2(.5+atan(d.x,-d.z)/(2.*PI),.5+asin(clamp(d.y,-1.,1.))/PI);}
    float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}
    float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    vec3 look(sampler2D s,sampler2D w,vec3 d){vec2 q=uv(d);float k=textureLod(w,q,0.).r*move;
      if(k>.02&&d.y<-.002){float z=1.6/max(-d.y,.004);vec2 g=vec2(d.x,d.z)*z;float far=clamp(z/60.,0.,1.);
        vec2 r=vec2(n(g*1.7+t*.55)-.5,n(g*2.3-t*.7+9.)-.5)+.5*vec2(n(g*4.1-t*.9)-.5,n(g*5.3+t*1.1)-.5);float amp=mix(.0042,.0011,sqrt(far));
        vec2 q2=q+r*vec2(amp*1.6,amp);if(textureLod(w,q2,0.).r>.4){vec3 c=textureLod(s,q2,0.).rgb;return c*(1.+(r.x+r.y)*.16*(1.-far*.6));}}
      return textureLod(s,q,0.).rgb;}
    void main(){vec3 d=normalize(rot*vec3(p*tan,-1.));vec3 c=look(b,wb,d);
      if(mixv<1.){vec3 e=normalize(mix(d,dirb,1.-1./zb));c=mix(look(a,wa,e),c,smoothstep(0.,1.,mixv));}
      if(fire.w>0.){vec3 f=normalize(fire.xyz),r=normalize(vec3(-f.z,0.,f.x)),u=cross(r,f);float z=dot(d,f);if(z>.5){vec2 q=vec2(dot(d,r),dot(d,u))/z/fire.w;float T=t*move+3.;
        float pulse=.8+.2*n(vec2(T*5.,1.))+.12*n(vec2(T*13.,4.));c+=vec3(1.,.36,.08)*exp(-dot(q,q)*.55)*.12*pulse;
        q.y+=.12;float fl=0.,hot=0.;
        for(int i=0;i<7;i++){float I=float(i),o=(I-3.)*.2+.07*sin(I*5.1),ph=T*(1.5+.23*mod(I*3.,4.))+I*9.7,H=fh*(.42+.62*n(vec2(ph*.8,I*3.)))*(1.-.75*o*o);
          float y=q.y/H,sway=(n(vec2(q.y*3.2-ph*1.6,I*7.))-.5)*.42*clamp(y+.15,0.,1.3)+(n(vec2(q.y*8.-ph*2.9,I*4.))-.5)*.13*clamp(y,0.,1.),wd=.19*(1.-clamp(y,0.,1.)*.93)*smoothstep(-.12,.16,y+.05);
          float a=exp(-pow(abs(q.x-o*(1.-.35*clamp(y,0.,1.))-sway)/max(wd,.004),2.))*smoothstep(1.02,.55,y)*smoothstep(-.1,.08,y);fl+=a*.95;hot+=a*(1.-clamp(y,0.,1.));}
        fl*=.62+.6*n(vec2(q.x*7.,q.y*5.-T*4.2));float k=1.-exp(-fl*1.5);
        vec3 fc=mix(vec3(.93,.20,.02),vec3(1.,.60,.14),smoothstep(.15,.7,k));fc=mix(fc,vec3(1.,.88,.55),smoothstep(.75,2.1,hot));c=1.-(1.-c)*(1.-fc*k*.95);
        float sy=q.y/fh-.8;if(sy>0.&&sy<4.){float sw=.16+sy*.2,sx=q.x-(n(vec2(sy*1.3-T*.5,2.))-.5)*.8*sy*.5-sy*.16;float m=exp(-sx*sx/(sw*sw))*smoothstep(0.,.6,sy)*(1.-smoothstep(1.4,4.,sy))*n(vec2(sx*3.,sy*2.4-T*1.1));c=mix(c,vec3(.66,.64,.63),m*.34);}}}
      vec2 v=p*vec2(.92,.8);c*=1.-.2*dot(v,v)*.5;c+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.022*mix(.5,1.,move);gl_FragColor=vec4(c,1.);}` });
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), mat); tri.frustumCulled = false; tri.renderOrder = -1; scene.add(tri);

  // falling things: snow, leaves, dust
  const N = 900, P = new Float32Array(N * 3), S = new Float32Array(N); for (let i = 0; i < N; i++) { P[i * 3] = Math.random() * 24 - 12; P[i * 3 + 1] = Math.random() * 12 - 4; P[i * 3 + 2] = Math.random() * 24 - 12; S[i] = Math.random(); }
  const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)).setAttribute('s', new THREE.BufferAttribute(S, 1));
  const PU = { t: U.t, kind: { value: 0 }, px: { value: 1 }, amt: { value: 0 } };
  const pm = new THREE.ShaderMaterial({ uniforms: PU, transparent: true, depthTest: false, depthWrite: false, vertexShader: `attribute float s;uniform float t,kind,px,amt;varying float o,k;void main(){vec3 q=position;float sp=kind<1.5?.7+s*.6:kind<2.5?.55+s*.5:.03;
    q.y=mod(q.y+4.-t*sp,12.)-4.;q.x=mod(q.x+12.+t*(kind<2.5?.35:.12)+sin(t*(.6+s)+s*40.)*(kind<1.5?.25:.7),24.)-12.;q.z=mod(q.z+12.+cos(t*(.5+s)+s*70.)*.4,24.)-12.;vec4 m=viewMatrix*vec4(q,1.);float d=length(q);k=s;
    o=smoothstep(1.6,3.,d)*(1.-smoothstep(9.,12.,d))*step(s*7.31-floor(s*7.31),amt);gl_Position=projectionMatrix*m;gl_PointSize=px*(kind<1.5?26.+s*16.:kind<2.5?44.+s*20.:9.)/-m.z*(kind>1.5&&kind<2.5?.45+.55*abs(sin(t*(1.+s*2.)+s*9.)):1.);}`,
    fragmentShader: `varying float o,k;uniform float kind;void main(){vec2 c=gl_PointCoord-.5;float a=k*31.;c=mat2(cos(a),-sin(a),sin(a),cos(a))*c;if(kind>1.5&&kind<2.5)c.y*=1.9;float r=length(c);float f=kind>1.5&&kind<2.5?smoothstep(.5,.42,r):smoothstep(.5,.0,r);vec3 l=kind<1.5?vec3(.97):kind<2.5?mix(vec3(.72,.24,.06),vec3(.86,.55,.12),k):vec3(1.,.93,.78);gl_FragColor=vec4(l,f*o*(kind<1.5?.75:kind<2.5?.9:.22));}` });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);

  const cache = new Map(), load = u => { if (cache.has(u)) { const v = cache.get(u); cache.delete(u); cache.set(u, v); return v; } const p = new Promise((ok, no) => { const im = new Image(); im.onload = async () => { try { await im.decode?.(); } catch { } const x = new THREE.Texture(im); x.colorSpace = THREE.NoColorSpace; x.generateMipmaps = false; x.minFilter = x.magFilter = THREE.LinearFilter; x.wrapS = THREE.RepeatWrapping; x.needsUpdate = true; R.initTexture(x); ok(x); }; im.onerror = () => { cache.delete(u); no(new Error('Could not load ' + u)); }; im.src = u; }); cache.set(u, p); return p; };
  const trim = keep => { for (const [u, p] of cache) { if (cache.size <= 8) break; if (keep.has(u)) continue; cache.delete(u); p.then(x => x.dispose(), () => { }); } };
  const file = s => [`pano/${s.id}-${big ? 'l' : 's'}.webp`, s.water ? `pano/${s.id}-w.webp` : null];
  let cur = null, trans = null, pins = [], hooks = [], t = 0;
  const vec = (yaw, pitch, o = new THREE.Vector3()) => { const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180; return o.set(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); };
  async function show(s, o = {}) {
    const [f, w] = file(s), [tx, wt] = await Promise.all([load(f), w ? load(w) : blank]);
    U.a.value = U.b.value; U.wa.value = U.wb.value; U.b.value = tx; U.wb.value = wt; const had = cur; cur = s; U.dirb.value.copy(vec(o.dir ?? me.yaw, -3)); trim(new Set([f, w, ...(had ? file(had) : [])]));
    if (o.yaw !== undefined) { me.yaw = o.yaw; me.pitch = o.pitch || 0; me.vy = me.vp = 0; }
    if (s.fire) { vec(s.fire[0], s.fire[1], A); U.fire.value.set(A.x, A.y, A.z, s.fire[2] * Math.PI / 180); U.fh.value = s.fire[3]; } else U.fire.value.w = 0; PU.kind.value = { snow: 1, leaves: 2, dust: 3 }[s.fall] || 0; PU.amt.value = still ? 0 : s.amt ?? .5; pts.visible = !!s.fall && !still;
    trans = had && !still ? { k: 0, T: o.T || 1.1, step: o.step } : null; U.mixv.value = trans ? 0 : 1; U.zb.value = 1;
  }
  const A = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M4 = new THREE.Matrix4();
  function size() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; R.getDrawingBufferSize(U.res.value); PU.px.value = h * R.getPixelRatio() / 900; } addEventListener('resize', size); size();
  function frame(dt) {
    t += dt; U.t.value = t % 4000; for (const f of hooks) f(dt);
    if (trans) { trans.k = Math.min(1, trans.k + dt / trans.T); U.mixv.value = trans.k; U.zb.value = 1 + (trans.step ? trans.k * .55 : 0); if (trans.k >= 1) { trans = null; U.mixv.value = 1; } }
    const port = innerWidth < innerHeight, fv = port ? Math.min(92, me.fov * 1.2) : me.fov, th = Math.tan(fv * Math.PI / 360); const tx = port ? th * cam.aspect : th; U.tan.value.set(tx, tx / cam.aspect); cam.fov = 2 * Math.atan(tx / cam.aspect) * 180 / Math.PI; cam.updateProjectionMatrix();
    me.pitch = Math.max(-80, Math.min(80, me.pitch)); E.set(me.pitch * Math.PI / 180, -me.yaw * Math.PI / 180, 0); cam.quaternion.setFromEuler(E); cam.updateMatrixWorld(); U.rot.value.setFromMatrix4(M4.makeRotationFromQuaternion(cam.quaternion)); R.render(scene, cam);
    const w = innerWidth, h = innerHeight; for (const q of pins) { vec(q.yaw, q.pitch, A).multiplyScalar(10).project(cam); const on = q.on() && A.z < 1 && Math.abs(A.x) < 1.03 && Math.abs(A.y) < 1.03; q.b.style.display = on ? '' : 'none'; if (on) { const x = (A.x + 1) * w / 2, y = (1 - A.y) * h / 2; q.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; q.b.classList.toggle('flip', x > w - 240); } }
  }
  let last = performance.now(), slow = 0; R.setAnimationLoop(n => { const raw = (n - last) / 1000; last = n; if (document.hidden) return; slow = slow * .97 + Math.min(raw, .1) * .03; if (slow > .03 && R.getPixelRatio() > 1) { R.setPixelRatio(Math.max(1, R.getPixelRatio() * .8)); size(); slow = .016; } frame(Math.min(.2, raw)); });
  return { me, show, load, file, cv, still, vec, get cur() { return cur; }, set pins(v) { pins = v; }, get pins() { return pins; }, onframe: f => hooks.push(f), frame, R, big };
})();
