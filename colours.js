import * as THREE from 'three';

// "Pugin's colours" – an artistic impression, not a historical record.
// Takes the photogrammetry texture and repaints the pale (overpainted) carving inside the
// relief area: the recessed background becomes a gilded diaper pattern, raised figures are
// painted in a Gothic Revival palette (vermilion, ultramarine, green, murrey) with gilded
// edges, and saturated areas (the painted frame) are left alone. Texture brightness is
// kept as shading. uBox and uLayers are tuned per scan.
// uReveal (0..1) wipes the impression across the panel from left to right.
// If `past` is given ({ map, fit: [ax, bx, ay, by] }), the colour comes from a frontal
// reference painting projected onto the scan instead: uv = (ax*n.x + bx, ay*n.y + by).
// opts.flat: the mesh is a flat photo (no scan). Depth is guessed from local detail instead:
// busy, shaded areas are read as figures, smooth areas as the recessed background.
export function makeColourMaterial(map, bounds, past = null, opts = {}) {
  map.colorSpace = THREE.NoColorSpace;
  if (past) past.map.colorSpace = THREE.NoColorSpace;
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      uReveal: { value: 0 },
      pastMap: { value: past ? past.map : map },
      uUsePast: { value: past ? 1 : 0 },
      uFit: { value: new THREE.Vector4(...(past ? past.fit : [1, 0, 1, 0])) },
      uMin: { value: bounds.min.clone() },
      uMax: { value: bounds.max.clone() },
      uBox: { value: opts.flat ? new THREE.Vector4(0.06, 0.05, 0.94, 0.95) : new THREE.Vector4(0.23, 0.17, 0.79, 0.835) },
      uFlat: { value: opts.flat ? 1 : 0 },   // relief area (x0, y0, x1, y1) in 0..1
      uLayers: { value: new THREE.Vector3(0.45, 0.55, 0.9) },  // depth: background / figures / gilding
    },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vPos;
      void main() {
        vUv = uv; vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float uReveal; uniform vec3 uMin; uniform vec3 uMax; uniform vec4 uBox; uniform vec3 uLayers;
      uniform sampler2D pastMap; uniform float uUsePast; uniform vec4 uFit; uniform float uFlat;
      varying vec2 vUv; varying vec3 vPos;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float L(vec2 uv){ return dot(texture2D(map, uv).rgb, vec3(0.299, 0.587, 0.114)); }
      void main() {
        vec3 tex = texture2D(map, vUv).rgb;
        vec3 n = (vPos - uMin) / (uMax - uMin);           // 0..1 across the panel
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        float sat = max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b));
        float pale = smoothstep(0.27, 0.17, sat) * smoothstep(0.36, 0.50, lum);  // cream overpaint
        if (uFlat > 0.5) pale = smoothstep(0.52, 0.42, sat) * 0.8;   // photos are warm-lit; the whole relief is overpaint
        // only inside the carved relief, not the wall around the panel
        float inside = smoothstep(uBox.x - 0.02, uBox.x + 0.02, n.x) * smoothstep(uBox.z + 0.02, uBox.z - 0.02, n.x)
                     * smoothstep(uBox.y - 0.02, uBox.y + 0.02, n.y) * smoothstep(uBox.w + 0.02, uBox.w - 0.02, n.y);
        pale *= inside;
        float d = n.z;                                     // 0 = deepest, 1 = most raised
        if (uFlat > 0.5) {
          float det = 0.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.785398; vec2 o = vec2(cos(a), sin(a));
            det += abs(L(vUv + o * 0.006) - lum) + abs(L(vUv + o * 0.014) - lum);
          }
          det /= 16.0;
          d = mix(0.3, 0.7, smoothstep(0.012, 0.035, det));
          d = max(d, smoothstep(0.80, 0.92, lum) * step(0.5, d) * 0.95);   // brightest highlights on figures -> gilding
        }
        float r = noise(n.xy * vec2(3.2, 3.6) + 3.7);
        vec3 robe = r < 0.30 ? vec3(0.66, 0.12, 0.10)      // vermilion
                  : r < 0.55 ? vec3(0.13, 0.23, 0.58)      // ultramarine
                  : r < 0.78 ? vec3(0.16, 0.38, 0.22)      // green
                  :            vec3(0.45, 0.16, 0.32);     // murrey (rose-purple)
        // gilded background with a fine diaper (dotted lattice), as in Gothic Revival panels
        vec2 cell = n.xy * vec2(42.0, 50.0); vec2 f = fract(cell) - 0.5;
        float dot_ = 1.0 - smoothstep(0.08, 0.13, length(f));
        float lattice = 1.0 - smoothstep(0.0, 0.05, min(abs(f.x + f.y), abs(f.x - f.y)));
        vec3 ground = mix(vec3(0.70, 0.52, 0.19), vec3(0.50, 0.14, 0.09), dot_ * 0.8);
        ground = mix(ground, vec3(0.62, 0.44, 0.15), lattice * 0.35);
        vec3 stone = vec3(0.84, 0.74, 0.56);               // architecture / ground line
        vec3 base = d < uLayers.x ? ground : (d < uLayers.y ? mix(stone, robe, smoothstep(uLayers.x, uLayers.y, d)) : robe);
        float shade = clamp(lum / 0.66, 0.30, 1.30);
        if (uFlat > 0.5) {
          // flat photo: ultramarine starred ground (as in the Station 7 reference) behind
          // figures in smaller, softer patches of colour, with the photo's own shading kept
          float r2 = noise(n.xy * vec2(4.5, 5.0) + 1.3);
          vec3 robe2 = r2 < 0.28 ? vec3(0.62, 0.14, 0.11) : r2 < 0.50 ? vec3(0.17, 0.27, 0.55)
                     : r2 < 0.72 ? vec3(0.20, 0.40, 0.25) : r2 < 0.86 ? vec3(0.50, 0.22, 0.34) : vec3(0.86, 0.74, 0.55);
          vec2 sc = fract(n.xy * vec2(16.0, 20.0)) - 0.5;
          float star = 1.0 - smoothstep(0.06, 0.11, length(sc));
          vec3 ground2 = mix(vec3(0.10, 0.16, 0.40), vec3(0.85, 0.68, 0.28), star);
          float fig = smoothstep(0.40, 0.60, d);
          base = mix(ground2, mix(stone, robe2, 0.6), fig);
          shade = clamp(lum / 0.78, 0.25, 1.25);
        }
        vec3 painted = mix(tex, base * shade, pale);
        painted = mix(painted, vec3(0.95, 0.78, 0.33) * shade, pale * smoothstep(uLayers.z, uLayers.z + 0.06, d) * 0.7); // gilded edges
        if (uUsePast > 0.5) {
          vec2 puv = vec2(uFit.x * n.x + uFit.y, uFit.z * n.y + uFit.w);
          vec3 ref = texture2D(pastMap, puv).rgb;
          float relief = clamp(lum / 0.6, 0.6, 1.3);          // keep some of the scan's real depth shading
          painted = ref * mix(1.0, relief, 0.35);
        }
        float side = step(n.x, uReveal);
        vec3 col = mix(tex, painted, side);
        float line = 1.0 - smoothstep(0.0, 0.006, abs(n.x - uReveal));
        col = mix(col, vec3(0.95, 0.82, 0.35), line * step(0.001, uReveal) * step(uReveal, 0.999));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
