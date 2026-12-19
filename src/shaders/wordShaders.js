// Every sentence is one instanced quad. The vertex shader flies it along a curved path,
// lands it on its petal/leaf/stem guide, unfolds it about its hinge, bends it onto the
// surface, carries the head up the growing stem and lights it. Two passes share it:
//   SOLID — the sentences themselves (alpha-to-coverage glyphs)
//   GLOW  — a faint additive trail on sentences while they travel

const vertex = /* glsl */ `
  attribute vec3 iPos0, iPos1, iTan0, iTan1, iNrm0, iNrm1, iHinge;
  attribute vec4 iUV, iShape, iFrom, iColor, iMeta;

  uniform float uTime, uGrow, uAssemble, uBudScale, uBloom, uLeaf, uLeafOpen, uSway, uBob, uHiAmt;
  uniform float uLitG[32], uLitAmt[24], uBfly, uBfAmt, uBfSize, uBfTrail, uMagic, uIgn, uFlash, uBfT, uLeave;
  uniform float uHeroSeed[3];
  uniform vec3 uFlashPos;
  uniform vec3 uLitPos[24];
  uniform vec3 uB0, uB1, uB2, uB3, uHeadBase, uHiPos;

  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor, vBfCol;
  varying float vVis, vFly, vHi, vLit, vIg, vFl, vWl, vBf, vRows, vTail;

  vec3 bez(float t) {
    float s = 1.0 - t;
    return s*s*s*uB0 + 3.0*s*s*t*uB1 + 3.0*s*t*t*uB2 + t*t*t*uB3;
  }
  mat3 rotZX(float az, float ax) {
    float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  }


  float hs(float s, float k) { return fract(sin(s * 127.1 + k * 311.7) * 43758.5453); } // decorrelated per-butterfly randoms
  vec3 camR() { return vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); }
  vec3 camU() { return vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); }
  vec3 camF() { return -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); }
  // roamer: its own random centre + three slow waves per axis, nothing shared with its neighbours
  vec3 wanderPos(float s, float tt) {
    vec3 c = vec3((hs(s, 10.) - 0.5) * 11.0, 1.5 + 6.5 * hs(s, 11.), (hs(s, 12.) - 0.5) * 11.0);
    vec3 w = vec3(
      sin(tt * (0.25 + 0.45 * hs(s, 13.)) + hs(s, 14.) * 6.28) * 3.2 + sin(tt * (0.7 + 0.5 * hs(s, 15.)) + hs(s, 16.) * 6.28) * 0.9,
      sin(tt * (0.3 + 0.5 * hs(s, 17.)) + hs(s, 18.) * 6.28) * 1.6 + sin(tt * 1.9 + hs(s, 19.) * 6.28) * 0.35,
      sin(tt * (0.22 + 0.45 * hs(s, 20.)) + hs(s, 21.) * 6.28) * 3.2 + sin(tt * (0.65 + 0.5 * hs(s, 22.)) + hs(s, 23.) * 6.28) * 0.9);
    vec3 p = c + w; p.y = max(p.y, 0.7); return p;
  }
  // circler: loops around the stem
  vec3 hugPos(float s, float tt) {
    float dirn = hs(s, 50.) > 0.5 ? 1.0 : -1.0;
    float ang = hs(s, 51.) * 6.28 + tt * (0.45 + 0.5 * hs(s, 52.)) * dirn;
    float rad = 0.8 + 2.7 * hs(s, 53.);
    float yy = 0.8 + 5.4 * hs(s, 54.) + 0.45 * sin(tt * 1.3 + hs(s, 55.) * 20.0);
    return bez(clamp(yy / 6.0, 0.0, 1.0)) + vec3(cos(ang) * rad, 0.0, sin(ang) * rad);
  }
  // leaver: sails right across the screen and out of the other side, again and again (camera-relative so it really leaves the frame)
  vec3 leaverPos(float s, float tt) {
    float P = 9.0 + 8.0 * hs(s, 30.);
    float ph = fract(tt / P + hs(s, 31.));
    float d = 7.0 + 9.0 * hs(s, 32.);
    float hw = d / projectionMatrix[0][0], hh = d / projectionMatrix[1][1];
    float dirn = hs(s, 33.) > 0.5 ? 1.0 : -1.0;
    float x = (ph * 2.0 - 1.0) * dirn * 1.45 * hw;
    float y = (hs(s, 34.) - 0.5) * 1.5 * hh + sin(ph * 6.28 * (1.5 + 2.5 * hs(s, 35.)) + hs(s, 36.) * 6.28) * 0.22 * hh;
    return cameraPosition + camF() * d + camR() * x + camU() * y;
  }
  vec3 flightPath(float s, float tt, float kind) {
    if (kind < uLeave) return leaverPos(s, tt);
    if (kind > 0.82) return hugPos(s, tt);
    return wanderPos(s, tt);
  }
  // hero: arrives from far away, swells until it nearly fills the screen, then veers off to one side and shrinks away
  vec3 heroPos(float u, float side) {
    float d = u < 0.46 ? 2.6 + 23.4 * pow(max(1.0 - u / 0.46, 0.0), 2.0) : 2.6 + 27.4 * pow(max((u - 0.46) / 0.54, 0.0), 1.7);
    float ax = side * (-0.35 + 0.35 * smoothstep(0.0, 0.46, u) + 1.9 * smoothstep(0.46, 1.0, u));
    float ay = 0.08 + 0.3 * sin(u * 3.14159) + 0.1 * sin(u * 13.0 + side);
    return cameraPosition + camF() * d + camR() * (ax * d / projectionMatrix[0][0]) + camU() * (ay * d / projectionMatrix[1][1]);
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
    vec3 wp = pos + mix(bill, surf, settle);

    vVis = smoothstep(0.02, 0.45, local);
    vFly = 1.0 - settle;
    vHi = uHiAmt * (1.0 - step(0.015, distance(iPos1, uHiPos)));
    float wl = 0.0; // sentences lit one by one in the frenzy stay lit
    for (int i = 0; i < 24; i++) wl = max(wl, uLitAmt[i] * (1.0 - step(0.015, distance(iPos1, uLitPos[i]))));
    vWl = wl;
    vLit = max(uLitG[int(iMeta.w + 0.5)], wl);
    // magic revolve: every sentence ignites at its own random moment as uMagic runs 0 -> 1 (white-hot flash as it catches, then violet)
    float thr = fract(seed * 29.7 + 0.31) * 0.9;
    float mg = smoothstep(thr, thr + 0.05, uMagic);
    vLit = max(vLit, mg);
    vIg = uIgn * mg * (1.0 - smoothstep(thr + 0.05, thr + 0.2, uMagic));
    vFl = uFlash * (1.0 - step(0.015, distance(iPos1, uFlashPos)));

    // ---- butterflies: every sentence bursts out as its own clean winged butterfly on its own random flight
    //      (roamers, stem-circlers, leavers that exit the screen, plus 1-2 big heroes that swoop toward the camera and away)
    float bfAmt = 0.0;
    vec3 bfCol = vec3(1.0);
    vBf = 0.0; vBfCol = vec3(1.0); vRows = 1.0;
    float isHero = 0.0;
    for (int i = 0; i < 3; i++) if (abs(seed - uHeroSeed[i]) < 1e-5) isHero = 1.0;
    float show = max(isHero, step(hs(seed, 60.0), uBfAmt)); // BF_AMOUNT: how many of the leaving sentences stay visible as butterflies (the rest dissolve in flight)
    float sb = clamp((uBfly - hs(seed, 1.0) * 0.45) / 0.55, 0.0, 1.0);
    if (sb > 0.0) {
      float e2 = sb * sb * (3.0 - 2.0 * sb);
      float kind = hs(seed, 6.0);
      vec3 bd = normalize(vec3(hs(seed, 2.0) - 0.5, hs(seed, 3.0) * 0.8 - 0.1, hs(seed, 4.0) - 0.5) + 1e-4);
      vec3 arc = bd * sin(3.14159 * e2) * (2.0 + 3.0 * hs(seed, 5.0)); // bursts out in its own random direction
      vec3 b0 = flightPath(seed, uTime, kind), b1 = flightPath(seed, uTime + 0.12, kind);
      vec3 c0 = mix(target, b0, e2) + arc;
      vec3 c1 = mix(target, b1, e2) + arc;
      float flap = 0.15 + 0.85 * (0.5 + 0.5 * sin(uTime * (9.0 + 5.0 * hs(seed, 7.0)) + hs(seed, 8.0) * 50.0));
      float aspU = projectionMatrix[1][1] / projectionMatrix[0][0];
      float span = clamp(len * 0.45, 0.22, 0.5) * (0.8 + 0.4 * hs(seed, 9.0)) * uBfSize;
      // hero?
      float hIdx = -1.0;
      for (int i = 0; i < 3; i++) if (abs(seed - uHeroSeed[i]) < 1e-5) hIdx = float(i);
      float hw = 0.0;
      if (hIdx > -0.5) {
        float u = (uBfT - (4.4 + hIdx * 4.0)) / 6.2;
        hw = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.93, 1.0, u)) * step(0.0, u);
        float side = mod(hIdx, 2.0) < 0.5 ? 1.0 : -1.0;
        vec3 h0 = heroPos(clamp(u, 0.0, 1.0), side), h1 = heroPos(clamp(u + 0.02, 0.0, 1.0), side);
        c0 = mix(c0, h0, hw); c1 = mix(c1, h1, hw);
        flap = mix(flap, 0.12 + 0.88 * (0.5 + 0.5 * sin(uTime * 6.5 + hIdx * 2.0)), hw); // slower, majestic beat
        span = mix(span, 0.62 * clamp(aspU, 0.55, 1.0) * uBfSize, hw);
      }
      // body points along the way it flies (as seen on screen), with a gentle weave
      vec3 dv = c1 - c0;
      vec2 hd = vec2(dot(dv, camR()), dot(dv, camU())) + vec2(0.0, 0.02);
      float hl = length(hd);
      hd = hl > 1e-5 ? hd / hl : vec2(0.0, 1.0);
      float wob = 0.22 * sin(uTime * 2.3 + seed * 40.0);
      hd = mat2(cos(wob), sin(wob), -sin(wob), cos(wob)) * hd;
      vec2 pr = vec2(hd.y, -hd.x);
      float vis = 1.0 - smoothstep(0.15, 0.6, e2) * (1.0 - show) * (1.0 - hw);
      span *= vis;
      vec2 q = vec2(p.x * span * 1.3 * cos(flap), p.y * span * 1.1);
      vec3 tailExtra = vec3(0.0);
#ifdef GLOWPASS
      // glow quad: a soft halo a little bigger than the wings, stretched backwards into a streak along its flight
      float trailLen = uBfTrail * clamp(length(dv) / 0.12 * 0.45, 0.15, 2.2) * vis * (1.0 - 0.5 * hw);
      q = vec2(p.x * span * 1.3 * mix(1.0, cos(flap), 0.5) * 1.3, p.y * span * 1.1 * 1.3 + (p.y < 0.0 ? p.y * 2.0 * trailLen : 0.0));
      vTail = p.y < 0.0 ? -p.y * 2.0 : 0.0;
#endif
      vec2 sc = pr * q.x + hd * q.y;
      vec3 bw = camR() * sc.x + camU() * sc.y - camF() * (abs(p.x) * span * 1.3 * sin(flap));
#ifdef GLOWPASS
      bw = camR() * sc.x + camU() * sc.y;
#endif
      wp = mix(wp, c0 + bw, max(e2, hw));
      bfAmt = e2;
      vBf = max(e2, hw);
      float pal = hs(seed, 40.0);
      bfCol = pal < 0.38 ? vec3(1.0, 0.45, 0.72) : pal < 0.68 ? vec3(0.72, 0.5, 1.0) : pal < 0.88 ? vec3(1.0, 0.8, 0.45) : vec3(0.55, 0.85, 1.0);
      if (comp < 0.5) { float g = hs(seed, 41.0); bfCol = g < 0.5 ? vec3(0.36, 0.85, 0.46) : g < 0.8 ? vec3(0.62, 0.9, 0.4) : vec3(0.25, 0.75, 0.55); } // stem: green butterflies
      vBfCol = bfCol;
    }

    // ---- light: soft pink key, champagne rim, low ambient
    vec3 V = normalize(cameraPosition - wp);
    vec3 L = normalize(vec3(0.45, 0.85, 0.55));
    float diff = abs(dot(N, L));
    float rim = pow(1.0 - abs(dot(N, V)), 3.0);
    vec3 base = iColor.rgb;
    vColor = base * (0.28 + 0.8 * diff) * vec3(1.0, 0.95, 0.97)
           + vec3(1.0, 0.86, 0.62) * rim * 0.12 * (0.3 + dot(base, vec3(0.33)));
    vColor = mix(vColor, bfCol, bfAmt);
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
  varying vec3 vColor, vBfCol;
  varying float vVis, vFly, vHi, vLit, vIg, vFl, vWl, vBf, vRows, vTail;
  uniform float uBfGlow;
  vec2 atlasUv() {
    float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;   // readable from behind as well
    return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
  }
`

export const solidVertex = vertex
export const solidFragment = fragHead + /* glsl */ `
  void main() {
    if (vVis < 0.002) discard;
    if (vBf > 0.5) { // butterfly: clean smooth wings, dark scalloped edge with light dots, veins, a little body
      float bx = abs(vUv.x - 0.5) * 2.0;
      vec2 w = vec2(bx, (vUv.y - 0.5) * 2.0);
      float up = length((w - vec2(0.52, 0.34)) / vec2(0.52, 0.62));
      float lo = length((w - vec2(0.38, -0.5)) / vec2(0.36, 0.44));
      float m = -log(exp(-9.0 * up) + exp(-9.0 * lo)) / 9.0; // the two lobes blend softly into one wing
      float aw = 1.0 - smoothstep(0.93, 1.0, m);
      // body: a slim glowing capsule down the middle
      float bodyW = 0.075 * (1.0 - pow(clamp(abs(w.y - 0.02) / 0.78, 0.0, 1.0), 2.2));
      float body = (1.0 - smoothstep(bodyW * 0.7, bodyW, bx)) * step(abs(w.y - 0.02), 0.78);
      float aa = max(aw * smoothstep(0.045, 0.09, bx), body);
      if (aa < 0.02) discard;
      float ang = atan(w.y - 0.05, max(w.x, 1e-3));
      float vein = smoothstep(0.86, 1.0, abs(sin(ang * 5.0 + 0.4))) * smoothstep(0.1, 0.35, m) * (1.0 - smoothstep(0.7, 0.85, m));
      float band = smoothstep(0.7, 0.8, m) * (1.0 - smoothstep(0.93, 0.99, m)); // dark border
      // kept below the bloom threshold so big butterflies never wash out to white
      vec3 inner = mix(vBfCol * 0.82, vBfCol * 0.6, smoothstep(0.1, 0.75, m));
      vec3 col = inner * (1.0 - 0.3 * vein);
      col = mix(col, vBfCol * 0.3, band * 0.85);
      float dots = smoothstep(0.55, 0.9, sin(ang * 22.0)) * smoothstep(0.8, 0.84, m) * (1.0 - smoothstep(0.88, 0.92, m));
      col = mix(col, vec3(0.95, 0.9, 0.82), dots * 0.9);
      col += vec3(0.5, 0.36, 0.14) * smoothstep(0.9, 0.97, m) * (1.0 - smoothstep(0.97, 1.0, m)); // thin gold edge line
      col += vBfCol * 0.35 * smoothstep(0.62, 0.9, m) * (1.0 - smoothstep(0.9, 0.99, m)); // luminous rim (saturated, not white)
      col = mix(col, vec3(0.42, 0.28, 0.16), body); // dark slim body
      col *= 1.0 + 0.06 * sin(uTime * 2.0 + vRect.x * 40.0);
      gl_FragColor = vec4(col, aa);
      return;
    }
    vec2 uv = atlasUv();
    float a = texture2D(uMap, uv).a;
    // keep thin strokes from vanishing in small mip levels
    vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
    float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a *= 1.0 + lod * 0.28;
    float th = mix(1.0, 0.42, vVis);
    float cov = smoothstep(th - 0.14, th + 0.14, a);
    if (cov < 0.01) discard;
    vec3 col = vColor * (1.0 + 0.45 * vFly) + vec3(1.0, 0.9, 0.75) * 0.1 * vFly;
    float pulse = 0.9 + 0.1 * sin(uTime * 1.8 + vRect.x * 40.0);
    col = mix(col, vec3(0.66, 0.38, 1.0) * 1.4 * pulse, vLit * 0.74); // violet on the lit petals
    col = mix(col, vec3(0.8, 0.55, 1.0) * 2.0 * pulse, vWl * 0.6); // the individually lit sentences burn brighter (they feed the bloom)
    col = mix(col, vec3(1.0, 0.92, 1.0) * 1.9, vIg * 0.85);
    col = mix(col, vec3(1.0, 0.95, 0.82) * 2.4, vFl); // white-hot flash on a snap-cut
    col *= 1.0 + uShine * 0.5;
    col = mix(col, vec3(1.0, 0.1, 0.2) * (1.6 + 0.4 * sin(uTime * 5.0)), vHi);
    gl_FragColor = vec4(col, cov);
  }
`

export const glowVertex = '#define GLOWPASS\n' + vertex
export const glowFragment = fragHead + /* glsl */ `
  void main() {
    if (vBf > 0.5) { // butterfly: soft halo + a short comet streak behind it
      float lat = abs(vUv.x - 0.5) * 2.0, ly = (vUv.y - 0.5) * 2.0;
      float halo = pow(1.0 - smoothstep(0.2, 1.0, length(vec2(lat, ly))), 1.7) * 0.34;
      float t = max(0.0, -ly);
      float tail = ly < 0.0 ? exp(-lat * lat * 16.0) * pow(max(1.0 - t, 0.0), 1.7) * smoothstep(0.0, 0.12, t) : 0.0;
      vec3 bc = vBfCol * (halo + tail * 0.5) * uBfGlow;
      if (max(bc.r, max(bc.g, bc.b)) < 0.004) discard;
      gl_FragColor = vec4(bc, 1.0);
      return;
    }
    if ((vFly < 0.01 && vHi < 0.01 && vLit < 0.01) || vVis < 0.01) discard;
    float halo = texture2D(uMap, atlasUv(), 2.5).a;
    float wide = texture2D(uMap, atlasUv(), 4.5).a;
    vec3 c = vColor * halo * vFly * vVis * 0.35;
    c += vec3(1.0, 0.08, 0.18) * (halo * 1.0 + wide * 0.8) * vHi * (0.8 + 0.2 * sin(uTime * 5.0));
    float pl = 0.85 + 0.15 * sin(uTime * 3.0 + vRect.x * 40.0);
    c += vec3(0.62, 0.34, 1.0) * (halo * 1.1 + wide * 0.9) * (vWl * 1.0 + vLit * 0.3) * vVis * pl; // violet halo around lit sentences: stays on
    gl_FragColor = vec4(c, 1.0);
  }
`
