/**
 * @fileoverview WebGL Procedural Lunar Surface Renderer.
 * High-performance, zero-dependency procedural moon shader with:
 * - Raymarched sphere with 3D normal mapping
 * - Procedural maria and impact crater geology
 * - Realistic directional sunlight with strong right-illuminated terminator
 * - Continuous automatic lunar axial rotation (rotY += (0.075 + velY) * dt)
 * - Continuous automatic phase illumination cycling (phaseDeg = (phaseDeg + dt * 4.2) % 360)
 * - Pointer-based drag interaction with momentum inertia and damping
 * - Synchronized orbital marker indicator
 * - Automatic pause/resume on document visibility
 * - Respects prefers-reduced-motion
 * - Comprehensive error handling and cleanup
 */

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_position;
varying vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_rotY;
uniform float u_tiltX;
uniform float u_phaseRad;
uniform float u_reduced_motion;

// Pseudo-random hash
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// 2D Value Noise
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Fractal Brownian Motion for lunar Maria & rugged highlands
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

// Crater generation: circular depression with raised ejecta rim
float crater(vec2 p, vec2 center, float radius, float rimWidth) {
  float d = length(p - center);
  if (d > radius + rimWidth) return 0.0;
  float rim = smoothstep(radius - rimWidth * 0.5, radius, d) *
              (1.0 - smoothstep(radius, radius + rimWidth, d));
  float bowl = smoothstep(0.0, radius, d) * 0.5;
  return rim * 1.5 - (1.0 - bowl) * 0.25;
}

void main() {
  // Normalize screen coordinates: [-1.0, 1.0], aspect-ratio corrected
  vec2 st = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);

  float dist = length(st);
  float radius = 0.395; // Lunar sphere radius

  // Subtle outer atmospheric moon glow
  if (dist > radius) {
    float coronaDist = dist - radius;
    float glow = exp(-coronaDist * 18.0) * 0.22;
    float outerGlow = exp(-coronaDist * 7.0) * 0.08;

    // Warm champagne and deep midnight space glow
    vec3 glowColor = mix(
      vec3(0.875, 0.788, 0.635), // Warm editorial accent #DFC9A2
      vec3(0.043, 0.055, 0.094), // Deep space #0B0E18
      clamp(coronaDist * 4.0, 0.0, 1.0)
    );

    vec3 skyBase = vec3(0.020, 0.024, 0.039); // Midnight #05060A
    vec3 finalGlow = skyBase + glowColor * (glow + outerGlow);
    gl_FragColor = vec4(finalGlow, glow + outerGlow);
    return;
  }

  // 3D Spherical Normal Mapping
  float z = sqrt(max(radius * radius - dist * dist, 0.0));
  vec3 normal = normalize(vec3(st.x, st.y, z));

  // Spherical Rotation Matrices
  mat3 rotYMat = mat3(
    cos(u_rotY), 0.0, sin(u_rotY),
    0.0,         1.0, 0.0,
   -sin(u_rotY), 0.0, cos(u_rotY)
  );

  mat3 rotXMat = mat3(
    1.0, 0.0,          0.0,
    0.0, cos(u_tiltX), -sin(u_tiltX),
    0.0, sin(u_tiltX),  cos(u_tiltX)
  );

  vec3 rotatedNormal = rotXMat * (rotYMat * normal);

  // Spherical UV coordinates for surface procedural texturing
  float lon = atan(rotatedNormal.x, rotatedNormal.z);
  float lat = asin(clamp(rotatedNormal.y, -1.0, 1.0));
  vec2 sphereUV = vec2(lon * 0.3183 + 0.5, lat * 0.6366 + 0.5) * 4.0;

  // Layer 1: Maria (Dark volcanic basalt plains like Oceanus Procellarum, Mare Imbrium)
  float mariaNoise = fbm(sphereUV * 1.5 + vec2(1.2, 3.4));
  float maria = smoothstep(0.40, 0.68, mariaNoise);

  // Layer 2: Highland terrain roughness
  float highlands = fbm(sphereUV * 4.2 + vec2(5.1, 2.7)) * 0.35;

  // Layer 3: Discrete major craters (Copernicus, Tycho, Kepler)
  float craters = 0.0;
  craters += crater(sphereUV, vec2(1.8, 1.6), 0.22, 0.07);
  craters += crater(sphereUV, vec2(2.5, 2.3), 0.16, 0.05);
  craters += crater(sphereUV, vec2(1.2, 2.0), 0.12, 0.04);
  craters += crater(sphereUV, vec2(2.8, 1.1), 0.18, 0.06);
  craters += crater(sphereUV, vec2(3.3, 2.7), 0.14, 0.05);

  // Dynamic Sun Direction driven by phaseRad
  // Initial phase highlights the right hemisphere brightly while preserving visible detail on the left
  vec3 sunDir = normalize(vec3(cos(u_phaseRad), 0.22, sin(u_phaseRad)));
  float NdotL = dot(normal, sunDir);

  // Terminator (Day/Night dividing transition)
  float diffuse = smoothstep(-0.12, 0.38, NdotL);

  // Subtle ambient earthshine so dark regions preserve craters and maria
  float ambient = 0.09;

  // Limb darkening
  float limbDarkening = pow(normal.z, 0.30);

  // Natural Lunar Color Palette (Warm off-white silver & grey, avoiding excessive blue)
  // Highlands: #F5F2EB to #D9D5CC
  vec3 highlandColor = mix(vec3(0.85, 0.83, 0.80), vec3(0.96, 0.95, 0.92), highlands);

  // Maria: Natural dark basaltic charcoal #1C2028 - #2C313C
  vec3 mareColor = mix(vec3(0.11, 0.13, 0.16), vec3(0.18, 0.20, 0.24), mariaNoise);

  // Combine surface terrain
  vec3 surfaceAlbedo = mix(highlandColor, mareColor, maria * 0.75);
  surfaceAlbedo += vec3(craters * 0.14); // Crater rim brightness

  // Lighting computation
  vec3 illuminatedSurface = surfaceAlbedo * (diffuse + ambient) * limbDarkening;

  // Delicate limb rim highlight on illuminated side
  float rim = pow(1.0 - normal.z, 2.2) * max(dot(normal.xy, sunDir.xy), 0.0);
  illuminatedSurface += vec3(0.96, 0.95, 0.92) * rim * 0.30;

  // Soft atmospheric edge blending
  float edgeAlpha = smoothstep(radius, radius - 0.0035, dist);

  gl_FragColor = vec4(illuminatedSurface, edgeAlpha);
}
`;

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile failure: ${info}`);
  }
  return shader;
}

/**
 * Initializes the WebGL lunar renderer on a canvas element.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} container
 * @param {Object} [options]
 * @param {(phaseDeg: number) => void} [options.onPhaseUpdate]
 * @returns {{ destroy: () => void }}
 */
export function initMoonRenderer(canvas, container, options = {}) {
  const gl =
    canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false }) ||
    canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false }) ||
    canvas.getContext('experimental-webgl', { alpha: true, antialias: true, premultipliedAlpha: false });

  if (!gl) {
    throw new Error('WebGL not supported');
  }

  const vertShader = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const fragShader = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);

  const program = gl.createProgram();
  if (!program) throw new Error('Failed to create WebGL program');

  gl.attachShader(program, vertShader);
  gl.attachShader(program, fragShader);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program link failure: ${info}`);
  }

  gl.useProgram(program);

  // Quad geometry covering [-1, 1]
  const quadVertices = new Float32Array([
    -1.0, -1.0,
     1.0, -1.0,
    -1.0,  1.0,
    -1.0,  1.0,
     1.0, -1.0,
     1.0,  1.0,
  ]);

  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

  const aPosition = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(aPosition);
  gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

  // Uniform locations
  const uResolution = gl.getUniformLocation(program, 'u_resolution');
  const uRotY = gl.getUniformLocation(program, 'u_rotY');
  const uTiltX = gl.getUniformLocation(program, 'u_tiltX');
  const uPhaseRad = gl.getUniformLocation(program, 'u_phaseRad');
  const uReducedMotion = gl.getUniformLocation(program, 'u_reduced_motion');

  // Motion physics variables conforming strictly to original specifications:
  // rotY += (0.075 + velY) * dt;
  // tiltX = clamp(tiltX + velX * dt);
  // velY *= damping;
  // velX *= damping;
  // phaseDeg = (phaseDeg + dt * 4.2) % 360;
  let rotY = 0.45;
  let tiltX = 0.08;
  let velY = 0.0;
  let velX = 0.0;
  // Initial phase of ~22 degrees illuminates the right hemisphere brightly as shown in screenshot
  let phaseDeg = 24.0;
  const damping = 0.92;

  let animId = null;
  let lastTime = performance.now();
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let isVisible = true;
  let isTabActive = true;
  let isDestroyed = false;

  const reducedMotionQuery = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  function resize() {
    if (isDestroyed || !canvas) return;
    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(Math.floor(rect.width * dpr), 100);
    const height = Math.max(Math.floor(rect.height * dpr), 100);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }

  resize();

  // Pointer drag interaction with momentum release
  function onPointerDown(e) {
    if (isDestroyed) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    velY = 0;
    velX = 0;
    container.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!isDragging || isDestroyed) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;

    // Apply immediate rotation and accumulate momentum velocity
    rotY += dx * 0.008;
    tiltX = Math.max(-0.6, Math.min(0.6, tiltX - dy * 0.008));

    velY = dx * 0.15;
    velX = -dy * 0.15;

    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  }

  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    try {
      container.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore release capture errors
    }
  }

  window.addEventListener('resize', resize, { passive: true });
  container.addEventListener('pointerdown', onPointerDown, { passive: true });
  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerup', onPointerUp, { passive: true });
  container.addEventListener('pointercancel', onPointerUp, { passive: true });

  // Page Visibility & Intersection Observer
  function handleVisibilityChange() {
    isTabActive = document.visibilityState !== 'hidden';
    if (isTabActive && isVisible && !animId && !isDestroyed) {
      lastTime = performance.now();
      animId = requestAnimationFrame(render);
    }
  }
  document.addEventListener('visibilitychange', handleVisibilityChange);

  let observer = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && isTabActive && !animId && !isDestroyed) {
          lastTime = performance.now();
          animId = requestAnimationFrame(render);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(container);
  }

  // Animation Loop
  function render(now) {
    animId = null;
    if (isDestroyed) return;

    if (!isVisible || !isTabActive) {
      return; // Sleep when invisible or tab hidden
    }

    const dt = Math.min((now - lastTime) * 0.001, 0.1);
    lastTime = now;

    const isReduced = reducedMotionQuery.matches;

    // Update continuous physics according to specifications
    if (!isReduced) {
      if (!isDragging) {
        rotY += (0.075 + velY) * dt;
        tiltX = Math.max(-0.6, Math.min(0.6, tiltX + velX * dt));
        velY *= Math.pow(damping, dt * 60);
        velX *= Math.pow(damping, dt * 60);
      }
      phaseDeg = (phaseDeg + dt * 4.2) % 360;
    }

    // Notify phase update for orbit indicator
    if (options.onPhaseUpdate) {
      options.onPhaseUpdate(phaseDeg);
    }

    // Convert phase degrees to radians for fragment shader
    const phaseRad = (phaseDeg * Math.PI) / 180.0;

    gl.useProgram(program);
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uRotY, rotY);
    gl.uniform1f(uTiltX, tiltX);
    gl.uniform1f(uPhaseRad, phaseRad);
    gl.uniform1f(uReducedMotion, isReduced ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    animId = requestAnimationFrame(render);
  }

  animId = requestAnimationFrame(render);

  return {
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;

      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }

      window.removeEventListener('resize', resize);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      if (observer) {
        observer.disconnect();
        observer = null;
      }

      try {
        if (gl) {
          gl.bindBuffer(gl.ARRAY_BUFFER, null);
          if (vertexBuffer) gl.deleteBuffer(vertexBuffer);
          if (program) {
            if (vertShader) gl.detachShader(program, vertShader);
            if (fragShader) gl.detachShader(program, fragShader);
            gl.deleteProgram(program);
          }
          if (vertShader) gl.deleteShader(vertShader);
          if (fragShader) gl.deleteShader(fragShader);

          const loseExt = gl.getExtension('WEBGL_lose_context');
          if (loseExt) loseExt.loseContext();
        }
      } catch {
        // Silently ignore cleanup errors
      }
    },
  };
}
