(() => {
  const section = document.querySelector('.sapphire-studio');
  const stage = section.querySelector('.studio-object');
  let canvas = stage.querySelector('canvas');
  const controls = section.querySelector('.studio-controls');
  const root = document.documentElement;
  const trade = document.querySelector('.trade-scene');
  const craft = document.querySelector('.craft-section');
  const palettes = {
    blue: [0.12, 0.38, 0.91],
    pink: [0.91, 0.25, 0.54],
    gold: [1.0, 0.64, 0.15]
  };
  let colour = palettes.blue;
  let pending = 0;
  let angle = 0;
  let tilt = 0;
  let drawStone = () => {};

  // Build a closed, faceted mesh from the table, crown, girdle and pavilion.
  function ovalMesh() {
    const count = 12;
    const vertices = [];
    const ring = (radius, z, offset = 0) => Array.from({ length: count }, (_, i) => {
      const a = (i + offset) * Math.PI * 2 / count;
      return [Math.cos(a) * radius * .83, Math.sin(a) * radius * 1.08, z];
    });
    const table = ring(.51, .34);
    const crown = ring(.82, .20, .5);
    const girdle = ring(1, 0);
    const pavilion = ring(.62, -.38, .5);
    function face(a, b, c, polish) {
      const u = b.map((x, i) => x - a[i]);
      const v = c.map((x, i) => x - a[i]);
      const n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      const length = Math.hypot(...n);
      const normal = n.map(x => x / length);
      for (const point of [a,b,c]) vertices.push(...point, ...normal, polish);
    }
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      face([0,0,.34], table[i], table[next], .14 + .16 * (.5 + .5 * Math.sin(i * 2.1)));
      face(table[i], crown[i], table[next], .62);
      face(table[next], crown[i], crown[next], .36);
      face(crown[i], girdle[i], girdle[next], .85);
      face(crown[i], girdle[next], crown[next], .48);
      face(girdle[i], pavilion[i], girdle[next], .68);
      face(girdle[next], pavilion[i], pavilion[next], .44);
      face(pavilion[i], [0,0,-.83], pavilion[next], .8);
    }
    return new Float32Array(vertices);
  }

  function createRenderer() {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return null;
    function shader(type, source) {
      const handle = gl.createShader(type);
      gl.shaderSource(handle, source);
      gl.compileShader(handle);
      if (!gl.getShaderParameter(handle, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(handle));
      return handle;
    }
    const vertex = shader(gl.VERTEX_SHADER, `
      attribute vec3 point;
      attribute vec3 normal;
      attribute float polish;
      uniform vec2 turn;
      varying vec3 facing;
      varying vec3 position;
      varying float facet;
      vec3 rotate(vec3 p) {
        float a = cos(turn.x), b = sin(turn.x);
        float c = cos(turn.y), d = sin(turn.y);
        vec3 v = vec3(a*p.x+b*p.z, p.y, -b*p.x+a*p.z);
        return vec3(v.x, c*v.y-d*v.z, d*v.y+c*v.z);
      }
      void main() {
        position = rotate(point);
        facing = rotate(normal);
        facet = polish;
        gl_Position = vec4(position.xy*.65, -position.z*.36, 1.0-position.z*.12);
      }`);
    const fragment = shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform vec3 tint;
      varying vec3 facing;
      varying vec3 position;
      varying float facet;
      void main() {
        vec3 n = normalize(facing);
        vec3 view = normalize(vec3(-position.xy*.15, 3.0));
        vec3 reflection = reflect(-view, n);
        float key = pow(max(0.0,dot(reflection,normalize(vec3(-.6,.72,.9)))),14.0);
        float strip = pow(max(0.0,dot(reflection,normalize(vec3(.78,-.26,.5)))),7.0);
        float rim = pow(1.0-abs(dot(n,view)),2.1);
        float caustic = .5+.5*sin(reflection.x*11.0+reflection.y*8.0+facet*20.0);
        float glow = .12 + .4*caustic + .19*facet;
        vec3 gemstone = tint * glow + tint * (.68*strip + .34*rim);
        gemstone += vec3(.71,.85,1.0)*(key*.92+strip*.17+rim*.14);
        gl_FragColor = vec4(gemstone,1.0);
      }`);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const mesh = ovalMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    for (const [name, size, offset] of [['point',3,0], ['normal',3,12], ['polish',1,24]]) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 28, offset);
    }
    const turn = gl.getUniformLocation(program, 'turn');
    const tint = gl.getUniformLocation(program, 'tint');
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    return (y, x, rgb) => {
      const size = Math.max(1, Math.min(1000, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio))));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      gl.viewport(0, 0, size, size);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(turn, y, x);
      gl.uniform3fv(tint, rgb);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 7);
    };
  }

  // Render the same mesh with Canvas when a GPU context is unavailable.
  function createCanvasRenderer() {
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const mesh = ovalMesh();
    const faces = [];
    for (let i = 0; i < mesh.length; i += 21) {
      faces.push({
        points: [0, 7, 14].map(offset => Array.from(mesh.slice(i + offset, i + offset + 3))),
        normal: Array.from(mesh.slice(i + 3, i + 6)),
        polish: mesh[i + 6]
      });
    }
    const normalize = (v) => {
      const length = Math.hypot(...v);
      return v.map(value => value / length);
    };
    const keyLight = normalize([-.6, .72, .9]);
    const stripLight = normalize([.78, -.26, .5]);
    const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
    return (y, x, rgb) => {
      const size = Math.max(1, Math.min(1000, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio))));
      if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
      context.clearRect(0, 0, size, size);
      const a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x);
      const rotate = ([px, py, pz]) => {
        const z = -b * px + a * pz;
        return [a * px + b * pz, c * py - d * z, d * py + c * z];
      };
      const visible = faces.map(face => {
        const points = face.points.map(rotate);
        return { points, normal: rotate(face.normal), polish: face.polish, depth: points.reduce((sum, v) => sum + v[2], 0) };
      }).sort((first, second) => first.depth - second.depth);
      for (const face of visible) {
        const n = face.normal;
        const reflection = [2*n[2]*n[0], 2*n[2]*n[1], 2*n[2]*n[2]-1];
        const key = Math.max(0, dot(reflection, keyLight)) ** 14;
        const strip = Math.max(0, dot(reflection, stripLight)) ** 7;
        const rim = (1 - Math.abs(n[2])) ** 2.1;
        const caustic = .5 + .5 * Math.sin(reflection[0]*11 + reflection[1]*8 + face.polish*20);
        const intensity = .12 + .4*caustic + .19*face.polish + .68*strip + .34*rim;
        const sparkle = key*.92 + strip*.17 + rim*.14;
        const channels = rgb.map((value, i) => Math.min(255, Math.round(255 * (value * intensity + [.71,.85,1][i] * sparkle))));
        context.beginPath();
        for (const [px, py, pz] of face.points) {
          const perspective = .325 / (1 - pz * .12);
          context.lineTo(size * (.5 + px * perspective), size * (.5 - py * perspective));
        }
        context.closePath();
        context.fillStyle = context.strokeStyle = `rgb(${channels.join(',')})`;
        context.lineWidth = 1;
        context.stroke();
        context.fill();
      }
    };
  }

  function render() {
    pending = 0;
    const moving = root.classList.contains('motion-ready');
    const height = window.innerHeight;
    const bounds = section.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, (height - bounds.top) / (height + bounds.height)));
    if (bounds.bottom >= 0 && bounds.top <= height) {
      drawStone(moving ? -1.08 + progress * 2.4 + angle : .19, moving ? -.22 + tilt : -.18, colour);
      if (moving) stage.style.setProperty('--studio-orbit', `${-45 + progress * 110}deg`);
    }
    const tradeBounds = trade.getBoundingClientRect();
    const drift = Math.max(-24, Math.min(24, (tradeBounds.top - height * .24) * .07));
    trade.style.setProperty('--gallery-drift', `${drift}px`);
    trade.style.setProperty('--copy-drift', `${-drift * .5}px`);
    const craftBounds = craft.getBoundingClientRect();
    const craftProgress = Math.max(0, Math.min(1, (height * .94 - craftBounds.top) / (craftBounds.height * .84)));
    craft.style.setProperty('--craft-progress', craftProgress);
  }

  function requestRender() {
    if (!pending) pending = requestAnimationFrame(render);
  }

  function showFallback() {
    stage.classList.remove('has-renderer');
    controls.hidden = true;
    drawStone = () => {};
  }

  let renderer;
  try { renderer = createRenderer(); } catch {}
  try { renderer ||= createCanvasRenderer(); } catch {}
  if (renderer) {
    stage.classList.add('has-renderer');
    drawStone = renderer;
    renderer(.19, -.18, colour);
    controls.hidden = false;
  } else {
    showFallback();
  }

  canvas.addEventListener('webglcontextlost', showFallback);
  controls.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    colour = palettes[button.dataset.palette];
    controls.querySelectorAll('button').forEach(option =>
      option.setAttribute('aria-pressed', String(option === button)));
    requestRender();
  }));
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    const bounds = canvas.getBoundingClientRect();
    angle = ((event.clientX - bounds.left) / bounds.width - .5) * .75;
    tilt = ((event.clientY - bounds.top) / bounds.height - .5) * .48;
    requestRender();
  });
  canvas.addEventListener('pointerleave', () => {
    angle = 0;
    tilt = 0;
    requestRender();
  });
  window.addEventListener('scroll', requestRender, { passive: true });
  window.addEventListener('resize', requestRender, { passive: true });
  new MutationObserver(requestRender).observe(root, { attributes: true, attributeFilter: ['class'] });
  requestRender();
})();
