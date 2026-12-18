// Every sentence is one instanced quad. The vertex shader flies it along a curved path,
// lands it on its petal/leaf/stem guide, unfolds it about its hinge, bends it onto the
// surface, carries the head up the growing stem and lights it. Two passes share it:
//   SOLID — the sentences themselves (alpha-to-coverage glyphs)
//   GLOW  — a faint additive trail on sentences while they travel

const vertex = /* glsl */ `
  attribute vec3 iPos0, iPos1, iTan0, iTan1, iNrm0, iNrm1, iHinge;
  attribute vec4 iUV, iShape, iFrom, iColor, iMeta;

  uniform float uTime, uGrow, uAssemble, uBudScale, uBloom, uLeaf, uLeafOpen, uSway, uBob, uHiAmt, uDis, uFrN;
  uniform float uLitG[32];
  uniform vec3 uFr[20];
  uniform vec3 uB0, uB1, uB2, uB3, uHeadBase, uHiPos;

  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly, vHi, vLit, vBut, vFr, vNow;

  vec3 bez(float t) {
    float s = 1.0 - t;
    return s*s*s*uB0 + 3.0*s*s*t*uB1 + 3.0*s*t*t*uB2 + t*t*t*uB3;
  }
  mat3 rotZX(float az, float ax) {
    float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  }

  void main() {
    float comp = iMeta.x;
    float seed = iColor.w;
    vUv = uv;
    vRect = iUV;
    vec2 p = position.xy;
    float len = iShape.x, h = iShape.y;

    // ---- where in its life is this sentence?
    float local, uo;
    if (comp < 0.5) {                    // stem: sentences arrive just behind the growing tip
      local = clamp((uGrow * 1.07 - iFrom.w) / 0.07, 0.0, 1.0);
      uo = 1.0;
    } else if (comp < 1.5) {             // leaves
      local = clamp((uLeaf - iFrom.w * 0.72) / 0.28, 0.0, 1.0);
      uo = smoothstep(0.0, 1.0, clamp((uLeafOpen - iMeta.y * 0.6) / 0.4, 0.0, 1.0));
    } else {                             // centre, petals, sepals
      local = clamp((uAssemble - iFrom.w * 0.94) / 0.06, 0.0, 1.0);
      // stamens + pistil (comp 2) only assemble once the petals are almost fully open
      if (comp < 2.5) local = clamp((uBloom - 0.42 - clamp((iFrom.w - 0.86) / 0.08, 0.0, 1.0) * 0.3) / 0.2, 0.0, 1.0);
      uo = comp < 2.5 ? 1.0 : smoothstep(0.0, 1.0, clamp((uBloom - iMeta.y) / 0.26, 0.0, 1.0));
    }

    // ---- unfold: rotate about the petal/leaf hinge, preserving distance
    vec3 d0 = iPos0 - iHinge, d1 = iPos1 - iHinge;
    vec3 target = iHinge + normalize(mix(d0, d1, uo) + 1e-6) * mix(length(d0), length(d1), uo);
    vec3 T = normalize(mix(iTan0, iTan1, uo));
    vec3 N = normalize(mix(iNrm0, iNrm1, uo));
    N = normalize(N - dot(N, T) * T);

    // ---- the head rides the tip of the growing stem; the bud itself grows
    float scale = 1.0;
    if (comp > 1.5) {
      target = bez(uGrow) + uBudScale * (target - uHeadBase);
      scale = uBudScale;
    }

    // ---- gentle breathing sway about the base of the stem
    float sw = iMeta.z * uSway;
    target.y += uBob * iMeta.z * (0.07 * sin(uTime * 0.9 + target.x * 0.5 + target.z * 0.5) + 0.03 * sin(uTime * 1.7 + target.y));
    mat3 R = rotZX(sw * 0.028 * sin(uTime * 0.5), sw * 0.02 * sin(uTime * 0.37 + 1.3));
    target = R * target; T = R * T; N = R * N;
    vec3 B = cross(N, T);

    len *= scale; h *= scale;
    vec3 surf = T * (p.x * len) + B * (p.y * h)
              + N * (iShape.z * scale * 4.0 * p.x * p.x + iShape.w * scale * 4.0 * p.y * p.y);

    // ---- the journey: a curved path from the surrounding dark into place
    float e = 1.0 - pow(1.0 - local, 3.0);
    vec3 O = target + iFrom.xyz;
    if (O.y < 0.2) O.y = 0.2 + fract(seed * 13.0);
    vec3 swirl = vec3(sin(seed * 81.0), 0.4 + cos(seed * 37.0) * 0.5, cos(seed * 53.0)) * 0.9;
    vec3 C = mix(O, target, 0.45) + swirl + cross(normalize(target - O + 1e-5), vec3(0.0, 1.0, 0.0)) * 1.1;
    vec3 pos = (1.0 - e) * (1.0 - e) * O + 2.0 * (1.0 - e) * e * C + e * e * target;

    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float settle = smoothstep(0.55, 1.0, local);
    vec3 bill = (camRight * p.x * len + camUp * p.y * h) * mix(0.35, 1.0, e);
    vec3 ctr = pos;
    vec3 off = mix(bill, surf, settle);

    // ---- the finale: sentences turn into butterflies that circle the stem, then fly home
    float mb = 0.0;
    if (comp > 0.5 && uDis > 0.0) {
      float dl = fract(seed * 17.31) * 0.6 + (comp < 1.5 ? 0.4 : 0.0);
      float e2 = smoothstep(0.0, 1.0, clamp((uDis - dl * 0.45) / 0.55, 0.0, 1.0));
      if (e2 > 0.0) {
        mb = smoothstep(0.05, 0.55, e2);
        float tt = clamp(0.06 + 0.94 * fract(seed * 5.13) + 0.05 * sin(uTime * 0.5 + seed * 40.0), 0.04, 1.0);
        float dir = fract(seed * 11.7) > 0.5 ? 1.0 : -1.0;
        float ang = seed * 6.2831 + uTime * (0.45 + 0.7 * fract(seed * 3.7)) * dir;
        float rad = 0.7 + 3.0 * pow(fract(seed * 9.3), 0.8);
        vec3 bc = bez(tt) + vec3(cos(ang) * rad, 0.45 * sin(uTime * 1.1 + seed * 30.0), sin(ang) * rad);
        bc = R * bc;
        vec3 arc = vec3(sin(seed * 81.0), 0.6 + 0.4 * cos(seed * 37.0), cos(seed * 53.0)) * 2.4 * sin(3.14159 * e2);
        vec3 flut = 0.12 * vec3(sin(uTime * 3.1 + seed * 50.0), sin(uTime * 4.3 + seed * 70.0), cos(uTime * 3.7 + seed * 20.0)) * e2;
        ctr = mix(pos, bc, e2) + arc + flut;
        float bs = 0.27 + 0.27 * fract(seed * 7.7);
        float fl = 0.9 * sin(uTime * (8.0 + 4.0 * fract(seed * 2.9)) + seed * 60.0);
        float rot = 0.5 * sin(uTime * 0.7 + seed * 30.0);
        vec2 qq = p * bs;
        qq = vec2(qq.x * cos(rot) - qq.y * sin(rot), qq.x * sin(rot) + qq.y * cos(rot));
        vec3 camFwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec3 bf = camRight * (qq.x * cos(fl)) + camUp * qq.y - camFwd * (abs(p.x) * bs * sin(fl));
        off = mix(off, bf, mb);
      }
    }
    vec3 wp = ctr + off;

    vVis = smoothstep(0.02, 0.45, local);
    vFly = 1.0 - settle;
    vHi = uHiAmt * (1.0 - step(0.015, distance(iPos1, uHiPos)));
    vLit = uLitG[int(iMeta.w + 0.5)];
    vBut = mb;
    float fr = 0.0, nw = 0.0;
    for (int i = 0; i < 20; i++) {
      if (float(i) >= uFrN) break;
      float m = 1.0 - step(0.015, distance(iPos1, uFr[i]));
      fr = max(fr, m);
      if (float(i) > uFrN - 1.5) nw = max(nw, m);
    }
    vFr = fr; vNow = nw;

    // ---- light: soft pink key, champagne rim, low ambient
    vec3 V = normalize(cameraPosition - wp);
    vec3 L = normalize(vec3(0.45, 0.85, 0.55));
    float diff = abs(dot(N, L));
    float rim = pow(1.0 - abs(dot(N, V)), 3.0);
    vec3 base = iColor.rgb;
    vColor = base * (0.28 + 0.8 * diff) * vec3(1.0, 0.95, 0.97)
           + vec3(1.0, 0.86, 0.62) * rim * 0.12 * (0.3 + dot(base, vec3(0.33)));
    if (wp.y < 0.0) vVis = 0.0;

    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`

const fragHead = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uAtlasSize;
  uniform float uTime, uShine;
  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly, vHi, vLit, vBut, vFr, vNow;
  // butterfly silhouette on the quad: x = wing mask (1 centre, 0 edge, <0 outside), y = body mask
  vec2 bfm(vec2 q) {
    float ax = abs(q.x);
    float up = 1.0 - length((vec2(ax, q.y) - vec2(0.52, 0.36)) / vec2(0.5, 0.62));
    float lo = 1.0 - length((vec2(ax, q.y) - vec2(0.4, -0.42)) / vec2(0.36, 0.42));
    float body = 1.0 - length(vec2(q.x / 0.075, q.y / 0.66));
    return vec2(max(max(up, lo), body), body);
  }
  vec2 atlasUv() {
    float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;   // readable from behind as well
    return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
  }
`

export const solidVertex = vertex
export const solidFragment = fragHead + /* glsl */ `
  void main() {
    if (vVis < 0.002) discard;
    vec2 uv = atlasUv();
    float a = texture2D(uMap, uv).a;
    // keep thin strokes from vanishing in small mip levels
    vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
    float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a *= 1.0 + lod * 0.28;
    float th = mix(1.0, 0.42, vVis);
    float cov = smoothstep(th - 0.14, th + 0.14, a);
    vec2 bw = vec2(0.0);
    float wb = 0.0;
    if (vBut > 0.001) {
      bw = bfm((vUv - 0.5) * 2.0);
      wb = smoothstep(0.35, 0.8, vBut);
      cov = mix(cov, smoothstep(0.0, 0.14, bw.x), wb);
    }
    if (cov < 0.01) discard;
    vec3 col = vColor * (1.0 + 0.45 * vFly) + vec3(1.0, 0.9, 0.75) * 0.1 * vFly;
    float pulse = 0.9 + 0.1 * sin(uTime * 1.8 + vRect.x * 40.0);
    col = mix(col, vec3(0.66, 0.38, 1.0) * 1.4 * pulse, vLit * 0.74); // violet glow on the lit petals
    col = mix(col, vec3(0.72, 0.5, 1.0) * 1.5 * pulse, vFr * 0.8);    // sentences lit one by one in the frenzy
    col = mix(col, vec3(1.0, 0.96, 1.0) * 2.0, vNow * 0.55);          // the newest one flashes white-hot
    if (wb > 0.0) {
      float rim = 1.0 - smoothstep(0.0, 0.3, bw.x);
      vec3 wc = vColor * 1.6 + vec3(0.1) + rim * 0.35 * vec3(1.0, 0.92, 0.85);
      wc *= 0.7 + 0.6 * a;
      wc *= mix(1.0, 0.4, smoothstep(0.0, 0.5, bw.y));
      col = mix(col, wc, wb);
    }
    col *= 1.0 + uShine * 0.5;
    col = mix(col, vec3(1.0, 0.1, 0.2) * (1.6 + 0.4 * sin(uTime * 5.0)), vHi);
    gl_FragColor = vec4(col, cov);
  }
`

export const glowVertex = vertex
export const glowFragment = fragHead + /* glsl */ `
  void main() {
    if ((vFly < 0.01 && vHi < 0.01 && vLit < 0.01 && uShine < 0.01 && vFr < 0.01 && vBut < 0.01) || vVis < 0.01) discard;
    float halo = texture2D(uMap, atlasUv(), 2.5).a;
    float wide = texture2D(uMap, atlasUv(), 4.5).a;
    vec3 c = vColor * halo * vFly * vVis * 0.35;
    c += vec3(1.0, 0.08, 0.18) * (halo * 1.0 + wide * 0.8) * vHi * (0.8 + 0.2 * sin(uTime * 5.0));
    c += vec3(0.6, 0.3, 1.0) * (halo * 0.9 + wide * 0.9) * vLit * vVis * (0.85 + 0.15 * sin(uTime * 1.8));
    c += vColor * halo * vVis * uShine * 0.4;
    c += vec3(0.6, 0.3, 1.0) * (halo + wide) * vFr * vVis * (0.9 + 0.5 * vNow);
    c += vec3(1.0) * halo * vNow * 0.5;
    if (vBut > 0.01) {
      float soft = smoothstep(-0.25, 0.5, bfm((vUv - 0.5) * 2.0).x);
      c = c * (1.0 - vBut) + vColor * 1.3 * soft * vBut * 0.4;
    }
    gl_FragColor = vec4(c, 1.0);
  }
`
