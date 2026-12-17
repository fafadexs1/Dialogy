import {
  DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial,
  PerspectiveCamera, Scene, ShaderChunk, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Short fur under the eyes becomes visible during a blink. Anchor its texture
// in model space so it follows the face, including the contact shadows.
function lightCoat(material: MeshStandardMaterial, blink: { value: number }) {
  const strands = material.name === 'Pelagem';
  material.customProgramCacheKey = () => material.name;
  material.onBeforeCompile = shader => {
    shader.uniforms.uBlink = blink;
    const varying = 'varying vec3 vCoat;\n';
    shader.vertexShader = varying + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vCoat = position;');
    // The two sides of each strand share one outward-facing, combed normal.
    if (strands) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
        ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    }
    shader.fragmentShader = varying + 'uniform float uBlink;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        float edge = pow(1.0 - min(1., abs(dot(normal, normalize(vViewPosition)))), 2.2);
        float sky = smoothstep(-.7, .88, normal.y - .64 * normal.x);
        outgoingLight *= mix(vec3(.62, .68, .61), vec3(1.13, 1.07, 1.), sky);
        outgoingLight += edge * mix(vec3(.035, .075, .005), vec3(1.15, .97, .31), sky);
        if (vCoat.z > .42) {
          vec2 p = vec2(abs(vCoat.x), vCoat.y);
          vec2 lid = vec2(p.x - .338, max(abs(p.y - .201) - .119 * (1. - uBlink), 0.));
          lid.y *= 1. + 2. * uBlink;
          float eye = length(lid) - .073;
          float smile = length(p - vec2(min(p.x, .18), -.14 + 2.2 * pow(min(p.x, .18), 2.))) - .03;
          float distanceToFace = min(eye, smile);
          ${strands ? '' : `
            vec2 uv = mat2(.54, .84, -.84, .54) * vCoat.xy;
            vec2 cell = floor(vec2(uv.x * 265. + sin(uv.y * 49.), uv.y * 34.));
            float fiber = fract(52.982 * fract(dot(cell, vec2(.06711, .00584))));
            outgoingLight *= vec3(1.32, 1.12, .74) * (.78 + .44 * fiber);
          `}
          outgoingLight *= .49 + .51 * smoothstep(-.028, .079, distanceToFace);
        }
        #include <opaque_fragment>
      `);
  };
}

function lightEye(material: MeshStandardMaterial) {
  material.roughness = .35;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 view = normalize(vViewPosition);
      vec3 r = reflect(-view, normal);
      float edge = pow(1.0 - abs(dot(normal, view)), 2.1);
      float glint = smoothstep(.88, .99, dot(r, normalize(vec3(-.65, .55, .55))));
      outgoingLight += vec3(.028, .036, .062) * smoothstep(-.17, .89, r.y)
        + vec3(.16, .16, .18) * glint + vec3(.085, .11, .16) * edge;
      #include <opaque_fragment>
    `);
  };
}

export async function startMascot(canvas: HTMLCanvasElement, signal: AbortSignal) {
  if (signal.aborted) return;
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  const response = await fetch('/assets/dialogy-mascote.glb', { signal });
  if (!response.ok) throw new Error('Falha ao carregar o mascote.');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.parseAsync(await response.arrayBuffer(), '');
  if (signal.aborted) return;

  const frame = canvas.parentElement!;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const camera = new PerspectiveCamera(27, 1, .1, 20);
  camera.position.z = 7;
  const scene = new Scene();
  scene.add(model, new HemisphereLight(0xf6fbff, 0xc3dd92, 1.1));
  function light(color: number, intensity: number, x: number, y: number, z: number) {
    const source = new DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  light(0xfff3cb, 2.9, -3.9, 5.2, 3.5);
  light(0xe3f2ff, .77, 4, 1.3, 4.7);
  light(0xeaff9f, 4.15, -3, 3, -4.8);

  const eyes: Mesh[] = [];
  const blink = { value: 0 };
  model.traverse(part => {
    if (!(part instanceof Mesh)) return;
    const material = part.material;
    if (material.name === 'Pelagem' || material.name === 'Lima') lightCoat(material, blink);
    if (material.name === 'Onix') {
      lightEye(material);
      eyes.push(part);
    }
    if (material.name === 'Reflexo') material.emissive.set(0xfff9ed);
  });

  let visible = false;
  let raf = 0, nextBlink = 0, touchReset = 0, blinkStart = 0, previous = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  // The compositor handles the idle float. Draw 3D only when the pose changes.
  function requestPose() {
    if (!raf && visible && !document.hidden && !context!.isContextLost()) {
      raf = requestAnimationFrame(pose);
    }
  }

  function blinkAfter(delay: number) {
    nextBlink = window.setTimeout(() => {
      blinkStart = performance.now();
      requestPose();
    }, delay);
  }

  function pose(now: number) {
    raf = 0;
    const dt = Math.min(50, now - previous);
    previous = now;
    const ease = 1 - Math.exp(-dt / 110);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    model.rotation.set(y * .28, x * .40, -x * .04, 'YXZ');
    model.position.set(x * .065, -y * .034, 0);

    // Close quickly, hold for a beat, then open more slowly. The glints are
    // children of the eyes in the Blender model and share the same pivots.
    const elapsed = now - blinkStart;
    const closed = blinkStart ? Math.max(0, Math.min(1, elapsed / 80, (245 - elapsed) / 125)) : 0;
    blink.value = closed;
    for (const eye of eyes) {
      eye.scale.set(1 + .18 * closed, 1 - .9 * closed, 1 - .72 * closed);
      eye.children[0].visible = closed < .55;
    }
    if (blinkStart && elapsed >= 245) {
      blinkStart = 0;
      blinkAfter(2700 + Math.random() * 2700);
    }
    renderer.render(scene, camera);
    if (!canvas.hasAttribute('data-ready')) canvas.dataset.ready = '';
    if (blinkStart || Math.abs(x - targetX) + Math.abs(y - targetY) > .001) requestPose();
  }

  function center() {
    targetX = targetY = 0;
    requestPose();
  }
  function follow(event: PointerEvent) {
    if (!visible || !event.isPrimary) return;
    const box = frame.getBoundingClientRect();
    if (!box.width) return;
    // Measure relative to the face, independent of the floating canvas.
    targetX = Math.tanh((event.clientX - box.left - box.width * .5) / (box.width * .38));
    targetY = Math.tanh((event.clientY - box.top - box.height * .44) / (box.height * .4));
    clearTimeout(touchReset);
    if (event.pointerType === 'touch') touchReset = window.setTimeout(center, 1200);
    requestPose();
  }
  function resize() {
    const size = Math.min(1280, Math.round(frame.clientWidth * Math.min(devicePixelRatio, 2)));
    if (size && canvas.width !== size) renderer.setSize(size, size, false);
    requestPose();
  }
  function activity() {
    cancelAnimationFrame(raf);
    clearTimeout(nextBlink);
    raf = blinkStart = 0;
    if (!visible || document.hidden || context!.isContextLost()) {
      x = y = targetX = targetY = 0;
      return;
    }
    resize();
    blinkAfter(1600);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    activity();
  });
  const sizes = new ResizeObserver(resize);
  observer.observe(frame);
  sizes.observe(frame);
  document.addEventListener('visibilitychange', activity, { signal });
  window.addEventListener('pointermove', follow, { signal, passive: true });
  window.addEventListener('pointerdown', follow, { signal, passive: true });
  window.addEventListener('blur', center, { signal });
  document.documentElement.addEventListener('pointerleave', center, { signal });
  canvas.addEventListener('webglcontextlost', () => {
    delete canvas.dataset.ready;
    activity();
  }, { signal });
  canvas.addEventListener('webglcontextrestored', activity, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(raf);
    clearTimeout(nextBlink);
    clearTimeout(touchReset);
    delete canvas.dataset.ready;
    model.traverse(part => {
      if (part instanceof Mesh) {
        part.geometry.dispose();
        part.material.dispose();
      }
    });
    renderer.dispose();
  }, { once: true });
}
