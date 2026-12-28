// Animate the Thr6 CA–C torsion of 1UAO. This is an illustration, not an MD trajectory.
function hairpin(structure) {
  const atoms = [];
  structure.eachAtom(a => atoms.push({x: a.x, y: a.y, z: a.z, name: a.atomname, residue: a.resno}));
  const ca = atoms.find(a => a.residue === 6 && a.name === 'CA');
  const c = atoms.find(a => a.residue === 6 && a.name === 'C');
  const length = Math.hypot(c.x - ca.x, c.y - ca.y, c.z - ca.z);
  const u = (c.x - ca.x) / length, v = (c.y - ca.y) / length, w = (c.z - ca.z) / length;
  // Project once onto the bond axis. Rotate the two arms in opposite directions
  // around that axis, preserving every bond length and all local bond angles.
  const arms = atoms.map(a => {
    const x = a.x - ca.x, y = a.y - ca.y, z = a.z - ca.z;
    const dot = x*u + y*v + z*w;
    const side = a.residue > 6 || (a.residue === 6 && ['C', 'O'].includes(a.name)) ? -1 : 1;
    return {x: x-dot*u, y: y-dot*v, z: z-dot*w,
      dx: side*(v*z-w*y), dy: side*(w*x-u*z), dz: side*(u*y-v*x)};
  });
  const positions = new Float32Array(3 * atoms.length);
  return angle => {
    const k = Math.cos(angle) - 1, s = Math.sin(angle);
    arms.forEach((a, i) => {
      positions[3*i] = atoms[i].x + k*a.x + s*a.dx;
      positions[3*i+1] = atoms[i].y + k*a.y + s*a.dy;
      positions[3*i+2] = atoms[i].z + k*a.z + s*a.dz;
    });
    structure.updatePosition(positions);
  };
}

const host = document.querySelector('.amd-ngl');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let visible = false, started = false, model, draw, frame, last = 0;

function tick(time) {
  if (model.failed) return;
  if (time - last >= 16) {
    last = time;
    draw(.065 * (1 - Math.cos(time * 2 * Math.PI / 9000)));
  }
  frame = requestAnimationFrame(tick);
}

function playback() {
  cancelAnimationFrame(frame);
  if (!draw || model.failed || !visible || document.hidden) return;
  if (reduced.matches) draw(0);
  else frame = requestAnimationFrame(tick);
}

// NGL assigns solid colors to half-residue segments. Blend the sampled
// colors once along the spline; subsequent frames only update positions.
function smoothRibbon(repr) {
  for (const {polymerList, bufferList} of repr.dataList) {
    polymerList.forEach((polymer, index) => {
      const spline = repr.getSpline(polymer);
      const {color} = spline.getSubdividedColor(repr.getColorParams());
      const stride = 3 * spline.subdiv;
      for (let start = 0; start + stride < color.length; start += stride) {
        for (let j = 1; j < spline.subdiv; j++) {
          const t = j / spline.subdiv;
          for (let channel = 0; channel < 3; channel++) {
            const a = start + channel;
            color[a + 3*j] = color[a] * (1-t) + color[a + stride] * t;
          }
        }
      }
      bufferList[index].setAttributes({color});
    });
  }
}

function enableRotation(stage) {
  const control = document.querySelector('.project-hero .amd-rotate');
  if (!control) return;
  const reset = () => stage.viewerControls.rotate(initialRotation);
  host.addEventListener('amd-reset', reset);
  let lastX, lastY;
  control.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    control.setPointerCapture(event.pointerId);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  control.addEventListener('pointermove', event => {
    if (!control.hasPointerCapture(event.pointerId)) return;
    stage.trackballControls.rotate(lastX - event.clientX, lastY - event.clientY);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  control.addEventListener('keydown', event => {
    const steps = {ArrowLeft: [16, 0], ArrowRight: [-16, 0], ArrowUp: [0, 16], ArrowDown: [0, -16]};
    if (event.key === 'Home') reset();
    else if (steps[event.key]) stage.trackballControls.rotate(...steps[event.key]);
    else return;
    event.preventDefault();
  });
}

const initialRotation = [-0.15, 0.32, -0.52, 0.7776246];

async function init() {
  await Promise.all([import('../vendor/ngl/ngl-2.4.0.js'), import('./research-rendering.js')]);
  model = window.ResearchRendering.createRenderer(host, 'amd-card-ready', {
    cameraType: 'orthographic', ambientIntensity: .72, lightIntensity: 1.10, sampleLevel: 1
  });
  if (model.failed) return;
  const component = await model.stage.loadFile(host.dataset.structure, {ext: 'pdb', firstModelOnly: true});
  const bend = hairpin(component.structure);
  const elements = { C: 0x718ba5, N: 0x5277e6, O: 0xf35e64, H: 0xc6d6e1 };
  const atomColors = NGL.ColormakerRegistry.addScheme(function () {
    this.atomColor = atom => elements[atom.element] || elements.C;
  });
  // Follow the sequence from the N terminus (violet) to the C terminus (red).
  const spectrum = [0x754bde, 0x405cf0, 0x138fea, 0x00bdcb, 0x16bb87,
    0x77c93d, 0xe5ce25, 0xff9d22, 0xfa632f, 0xe93650];
  const ribbonColors = NGL.ColormakerRegistry.addScheme(function () {
    this.atomColor = atom => spectrum[atom.residueIndex];
  });
  const ribbon = component.addRepresentation('cartoon', {
    sele: 'protein', colorScheme: ribbonColors, radiusScale: .86, aspectRatio: 4.2,
    subdiv: 16, smoothSheet: true, roughness: .58, metalness: 0
  });
  // Equal sphere and cylinder radii, including the explicit PDB hydrogens.
  component.addRepresentation('licorice', {
    sele: 'all', colorScheme: atomColors, radiusType: 'size', radiusSize: .17, multipleBond: 'off',
    roughness: .4, metalness: 0
  });
  model.stage.viewerControls.center([0, 0, 0]);
  // Tilt the hairpin across the landscape card to separate the two strands.
  model.stage.viewerControls.rotate(initialRotation);
  // The same orthographic canvas moves between the card and its larger dialog.
  model.afterResize = () => model.stage.viewerControls.distance(24);
  model.afterResize();
  model.stage.tasks.onZeroOnce(model.complete);
  await model.readyPromise;
  if (model.failed) return;
  smoothRibbon(ribbon.repr);
  enableRotation(model.stage);
  draw = angle => {
    bend(angle);
    component.updateRepresentations({position: true});
  };
  playback();
}

if (host) {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) {
      started = true;
      init().catch(error => {
        if (model) model.fail();
        console.warn('Using the Chignolin illustration instead of NGL', error);
      });
    }
    playback();
  }).observe(host);
  reduced.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
}
