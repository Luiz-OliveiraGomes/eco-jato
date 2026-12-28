// As peças que a Eco Jato limpa, feitas em 3D só com código. Escolha com ?peca=colchao. Junta centenas de luzes por imagem para a sombra ficar macia.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const q = new URLSearchParams(location.search);
const PECA = q.get('peca') ?? 'sofa';
const [L, A] = PECA === 'sofa' ? [1800, 1200] : [1200, 1200];
const AMOSTRAS = Number(q.get('n') ?? 260);
const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
r.setSize(L, A, false);
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE.NoToneMapping;
r.domElement.style.width = '900px';
document.body.append(r.domElement);
const cena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(20.5, L / A, 0.1, 60);
/** De onde a câmera olha: posição e altura do centro. */
const olhar = {
  sofa: [-2.7, 2.7, 10.9, 0.74], poltrona: [-3.1, 2.5, 7.1, 0.76], colchao: [-6.2, 5.6, 9.6, 0.3],
  tapete: [-5.4, 5.6, 8.4, 0.24], banco: [-3.9, 2.5, 7.0, 1.0], cadeirinha: [-2.9, 1.9, 5.1, 0.62],
  cadeira: [-3.4, 2.4, 6.6, 0.98], puff: [-2.6, 2.7, 5.6, 0.4],
}[PECA];
cam.position.set(...olhar.slice(0, 3));
cam.lookAt(0, olhar[3], 0);

const sujo = { value: 0 };
/** Com ?tinta=1 a peça sai na cor da marca, com a almofada branca. */
const TINTA = q.get('tinta');
const corDe = (t) => (!TINTA ? new THREE.Color(t, t, t * 1.015) : t < 0.1 ? new THREE.Color(0.62, 0.62, 0.6) : new THREE.Color(t * 0.035, t * 0.86, t * 0.84));
const tecido = (tom, grao = 1) => {
  const m = new THREE.MeshPhysicalMaterial({ color: corDe(tom), roughness: 0.95, sheen: 0.5, sheenRoughness: 0.6, sheenColor: TINTA ? new THREE.Color(0.3, 0.6, 0.6) : new THREE.Color(0.6, 0.6, 0.62) });
  m.onBeforeCompile = (s) => {
    s.uniforms.sujo = sujo;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = (modelMatrix * vec4(position,1.)).xyz; vNo = normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float sujo; varying vec3 vM; varying vec3 vNo;
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*n(p)+.25*n(p*2.03)+.125*n(p*4.1)+.0625*n(p*8.2); }
float trama(vec3 p){ vec3 a=abs(vNo); vec2 u=a.y>a.x&&a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy); u*=210.; float t=sin(u.x)*sin(u.y); return t*.5+.5; }
float gota(vec3 p, vec3 c, float raio){ float d=length((p-c)*vec3(1.,1.25,1.))+ (fbm(p*5.)-.45)*.32; float b=smoothstep(raio,raio-.07,d); float borda=smoothstep(.07,.0,abs(d-raio+.05)); return b*.62+borda*.38; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float tr = trama(vM); float man = fbm(vM*2.2);
diffuseColor.rgb *= mix(1., .88 + .2*tr, ${grao.toFixed(2)}) * (.93 + .14*n(vM*46.)) * (.95+.1*man);
float m1 = max(max(max(gota(vM,vec3(-.84,.9,.42),.42), gota(vM,vec3(.16,1.2,-.02),.34)), max(gota(vM,vec3(1.0,.9,.5),.32), gota(vM,vec3(.05,.74,.86),.27))), max(gota(vM,vec3(-1.12,1.34,-.05),.27), gota(vM,vec3(-1.7,.92,.72),.26)));
float poeira = smoothstep(.36,.62,fbm(vM*1.35+4.))*.34 + .2;
diffuseColor.rgb *= 1. - sujo*(m1*.62 + poeira);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.05,.98,.88), sujo*.8);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float e=.004; vec3 g=vec3(n(vM*60.+vec3(e*60.,0,0))-n(vM*60.),n(vM*60.+vec3(0,e*60.,0))-n(vM*60.),n(vM*60.+vec3(0,0,e*60.))-n(vM*60.)); vec3 g2=vec3(fbm(vM*3.+vec3(.05,0,0))-fbm(vM*3.),fbm(vM*3.+vec3(0,.05,0))-fbm(vM*3.),fbm(vM*3.+vec3(0,0,.05))-fbm(vM*3.)); normal = normalize(normal - (viewMatrix*vec4(g*.4+g2*.55,0.)).xyz); }`);
  };
  return m;
};
const claro = tecido(0.3), escuro = tecido(0.225);
const madeira = new THREE.MeshStandardMaterial({ color: 0x1c1b1d, roughness: 0.45 });
const vies = tecido(0.13, 0.3);
const sofa = new THREE.Group();
cena.add(sofa);
const liga = (m) => { m.castShadow = m.receiveShadow = true; sofa.add(m); return m; };

/** Almofada: caixa redonda estufada no meio, com rugas perto dos cantos. */
function almofada(l, a, p, { estufa = 0.07, raio = 0.11, mat = claro, semente = 0, viesado = true, gomos = 0 } = {}) {
  const n = (t) => Math.max(14, Math.round(t * 64));
  const bruta = new THREE.BoxGeometry(l, a, p, n(l), n(a), n(p));
  bruta.deleteAttribute('uv'); bruta.deleteAttribute('normal');
  const g = mergeVertices(bruta, 1e-5);
  const pos = g.attributes.position, v = new THREE.Vector3(), c0 = new THREE.Vector3(), dir = new THREE.Vector3();
  const meio = new THREE.Vector3(l / 2 - raio, a / 2 - raio, p / 2 - raio);
  const b = (t) => Math.max(0, 1 - t * t);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c0.copy(v).clamp(meio.clone().negate(), meio);
    dir.copy(v).sub(c0);
    if (dir.lengthSq() > 0) v.copy(c0).addScaledVector(dir.normalize(), raio);
    const x = v.x / (l / 2), y = v.y / (a / 2), z = v.z / (p / 2);
    const cx = Math.pow(b(x), 0.55), cy = Math.pow(b(y), 0.55), cz = Math.pow(b(z), 0.55);
    const canto = Math.pow(Math.abs(x * z), 3) + Math.pow(Math.abs(x * y), 3);
    const ruga = estufa * (0.16 * Math.sin(x * 5.5 + z * 3.1 + semente) * Math.sin(z * 4.3 - y * 3 + semente * 2) + 0.3 * canto * Math.sin(x * 15 + y * 13 + z * 11 + semente));
    v.y += Math.sign(y) * (estufa * cx * cz + ruga) * Math.min(1, Math.abs(y) * 1.4);
    v.z += Math.sign(z) * (estufa * 0.85 * cx * cy + ruga) * Math.min(1, Math.abs(z) * 1.4);
    v.x += Math.sign(x) * estufa * 0.3 * cy * cz * Math.min(1, Math.abs(x) * 1.4);
    if (gomos && y > 0.5) { // costura em losangos, como em colchão
      const u = (v.x + v.z) / gomos, w = (v.x - v.z) / gomos;
      v.y += 0.05 * Math.pow(Math.abs(Math.sin(u * Math.PI) * Math.sin(w * Math.PI)), 0.42) * Math.min(1, cx * cz * 1.6);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const grupo = new THREE.Group();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  grupo.add(m);
  if (viesado) for (const s of [-1, 1]) {
    const pts = [], w = l / 2 - 0.012, h = a / 2 - 0.012, c = raio * 0.9;
    for (const [px, py, a0] of [[w - c, h - c, 0], [-w + c, h - c, 1], [-w + c, -h + c, 2], [w - c, -h + c, 3]]) for (let k = 0; k <= 8; k++) { const t = (a0 + k / 8) * Math.PI / 2; pts.push(new THREE.Vector3(px + Math.cos(t) * c, py + Math.sin(t) * c, s * (p / 2 - raio * 0.36))); }
    const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 260, 0.0095, 8, true), vies);
    tubo.castShadow = tubo.receiveShadow = true;
    grupo.add(tubo);
  }
  sofa.add(grupo);
  return grupo;
}
const pes = (lista) => {
  for (const [x, z] of lista) {
    const pe = liga(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.22, 24), madeira));
    pe.position.set(x, 0.11, z);
    pe.rotation.set(z > 0 ? -0.12 : 0.12, 0, x > 0 ? 0.12 : -0.12);
  }
};
const plastico = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6 });
const metal = new THREE.MeshStandardMaterial({ color: 0x8a8a90, roughness: 0.3 });
const por = (peca, [x, y, z], [rx, ry, rz] = [0, 0, 0]) => { peca.position.set(x, y, z); peca.rotation.set(rx, ry, rz); return peca; };
const montar = {
  sofa() {
    const W = 0.96;
    // base, encosto, braços
    almofada(3.42, 0.3, 1.5, { estufa: 0.008, raio: 0.07, mat: escuro, viesado: false }).position.set(0, 0.36, 0.05);
    almofada(3.42, 0.98, 0.3, { estufa: 0.02, raio: 0.12, mat: escuro, viesado: false }).position.set(0, 0.92, -0.6);
    for (const s of [-1, 1]) almofada(0.34, 0.86, 1.52, { estufa: 0.035, raio: 0.15, mat: escuro, semente: s * 3 }).position.set(s * 1.66, 0.64, 0.05);
    for (let i = -1; i <= 1; i++) {
      almofada(W, 0.27, 1.16, { estufa: 0.055, raio: 0.1, semente: i * 5 + 2, viesado: false }).position.set(i * (W + 0.008), 0.66, 0.17);
      const c = almofada(W - 0.02, 0.72, 0.3, { estufa: 0.09, raio: 0.13, semente: i * 7 + 1, viesado: false });
      c.position.set(i * (W + 0.008), 1.13, -0.31);
      c.rotation.set(-0.2, i * -0.02, i * 0.012);
    }
    const solta = almofada(0.56, 0.56, 0.17, { estufa: 0.09, raio: 0.075, semente: 9, mat: tecido(0.055, 0.8) });
    solta.position.set(1.2, 1.09, 0.1);
    solta.rotation.set(-0.34, -0.42, 0.16);
    pes([[-1.55, 0.68], [1.55, 0.68], [-1.55, -0.55], [1.55, -0.55]]);
  },
  poltrona() {
    por(almofada(1.36, 0.28, 1.3, { estufa: 0.008, raio: 0.07, mat: escuro, viesado: false }), [0, 0.36, 0.02]);
    por(almofada(1.36, 1.12, 0.3, { estufa: 0.03, raio: 0.14, mat: escuro }), [0, 0.98, -0.52], [-0.12, 0, 0]);
    for (const s of [-1, 1]) por(almofada(0.3, 0.8, 1.32, { estufa: 0.04, raio: 0.14, mat: escuro, semente: s * 3 }), [s * 0.66, 0.62, 0.04]);
    por(almofada(1.0, 0.29, 1.08, { estufa: 0.06, raio: 0.11, semente: 4, viesado: false }), [0, 0.66, 0.12]);
    por(almofada(0.98, 0.82, 0.3, { estufa: 0.1, raio: 0.13, semente: 8, viesado: false }), [0, 1.17, -0.24], [-0.2, 0, 0]);
    por(almofada(0.6, 0.38, 0.16, { estufa: 0.08, raio: 0.07, semente: 2, mat: tecido(0.055, 0.8) }), [0.06, 0.98, 0.1], [-0.3, 0.1, 0.05]);
    pes([[-0.6, 0.56], [0.6, 0.56], [-0.6, -0.5], [0.6, -0.5]]);
  },
  colchao() {
    por(almofada(2.5, 0.42, 3.0, { estufa: 0.012, raio: 0.12, gomos: 0.52, viesado: false }), [0, 0.24, 0]);
    // Cordão em volta, em cima e embaixo.
    for (const y of [0.09, 0.39]) {
      const pts = [], w = 1.25, h = 1.5, c = 0.14;
      for (const [px, pz, a0] of [[w - c, h - c, 0], [-w + c, h - c, 1], [-w + c, -h + c, 2], [w - c, -h + c, 3]]) for (let k = 0; k <= 8; k++) { const t = (a0 + k / 8) * Math.PI / 2; pts.push(new THREE.Vector3(px + Math.cos(t) * c, y, pz + Math.sin(t) * c)); }
      liga(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 400, 0.018, 10, true), vies));
    }
    for (const s of [-1, 1]) por(almofada(0.98, 0.26, 0.6, { estufa: 0.075, raio: 0.1, semente: s * 6, viesado: false, mat: s > 0 ? tecido(0.055, 0.8) : claro }), [s * 0.57, 0.66, -1.0], [0.16, s * -0.05, 0]);
  },
  tapete() {
    // Uma fita que corre reta e depois enrola sobre si mesma.
    const larg = 2.1, reto = 2.5, voltas = 2.6, passo = 0.062, raio = 0.09, esp = 0.05;
    const linha = [];
    for (let k = 0; k <= 120; k++) linha.push([-1.75 + (reto * k) / 120, esp / 2]);
    const rf = raio + voltas * passo, xc = linha.at(-1)[0], yc = rf + esp / 2;
    for (let k = 1; k <= 520; k++) { const t = (k / 520) * voltas, r = rf - t * passo, f = -Math.PI / 2 + t * Math.PI * 2; linha.push([xc + Math.cos(f) * r, yc + Math.sin(f) * r]); }
    const fita = (de, ate, grossura, alto, z0, z1, mat) => {
      const g = new THREE.BoxGeometry(1, 1, 1, 640, 1, 60), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const k = (de + (ate - de) * (pos.getX(i) + 0.5)) * (linha.length - 1), a = Math.min(linha.length - 2, Math.floor(k)), f = k - a;
        const [x0, y0] = linha[a], [x1, y1] = linha[a + 1], d = Math.hypot(x1 - x0, y1 - y0) || 1, o = pos.getY(i) * grossura + alto;
        const z = z0 + (z1 - z0) * (pos.getZ(i) + 0.5);
        pos.setXYZ(i, x0 + (x1 - x0) * f - ((y1 - y0) / d) * o, y0 + (y1 - y0) * f + ((x1 - x0) / d) * o + 0.006 * Math.sin(x0 * 3 + z * 2), z);
      }
      g.computeVertexNormals();
      liga(new THREE.Mesh(g, mat));
    };
    const faixa = tecido(0.075, 0.9);
    fita(0, 1, esp, 0, -larg / 2, larg / 2, claro);
    for (const z of [-0.86, 0.86]) fita(0, 1, 0.012, esp / 2, z - 0.05, z + 0.05, faixa);
    fita(0.012, 0.03, 0.012, esp / 2, -larg / 2, larg / 2, faixa);
    fita(0.045, 0.052, 0.012, esp / 2, -larg / 2, larg / 2, faixa);
    for (let i = 0; i < 84; i++) {
      const z = -larg / 2 + 0.012 + (i / 83) * (larg - 0.024), t = Math.sin(i * 12.9) * 0.5;
      const fio = liga(new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.15, 3, 8), claro));
      por(fio, [-1.84, 0.012, z + t * 0.012], [t * 0.16, 0, Math.PI / 2]);
    }
    sofa.position.x = 0.35;
  },
  banco() {
    por(almofada(1.1, 0.22, 1.1, { estufa: 0, raio: 0.09, mat: plastico, viesado: false }), [0, 0.2, 0.05]);
    por(almofada(0.74, 0.28, 1.08, { estufa: 0.03, raio: 0.1, semente: 3, viesado: false }), [0, 0.46, 0.12], [-0.09, 0, 0]);
    for (const s of [-1, 1]) por(almofada(0.24, 0.36, 1.12, { estufa: 0.035, raio: 0.11, mat: escuro, semente: s * 2 }), [s * 0.47, 0.48, 0.1], [-0.09, 0, s * 0.16]);
    por(almofada(0.72, 1.22, 0.26, { estufa: 0.05, raio: 0.11, semente: 5, viesado: false }), [0, 1.16, -0.52], [-0.24, 0, 0]);
    for (const s of [-1, 1]) por(almofada(0.22, 1.12, 0.36, { estufa: 0.03, raio: 0.1, mat: escuro, semente: s * 4 }), [s * 0.44, 1.1, -0.45], [-0.24, s * -0.3, s * -0.03]);
    for (const y of [0.98, 1.3]) por(liga(new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.6, 4, 10), vies)), [0, y, -0.36 - (y - 0.98) * 0.24], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) por(liga(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 20), metal)), [s * 0.11, 1.82, -0.7], [-0.24, 0, 0]);
    por(almofada(0.54, 0.32, 0.2, { estufa: 0.05, raio: 0.09, semente: 7, mat: escuro }), [0, 2.02, -0.73], [-0.18, 0, 0]);
  },
  cadeira() {
    por(almofada(0.94, 0.2, 0.92, { estufa: 0.03, raio: 0.085, semente: 3, viesado: false }), [0, 0.94, 0.04]);
    por(almofada(0.9, 0.98, 0.17, { estufa: 0.03, raio: 0.08, semente: 6 }), [0, 1.55, -0.46], [-0.16, 0, 0]);
    por(almofada(0.86, 0.07, 0.84, { estufa: 0, raio: 0.03, mat: escuro, viesado: false }), [0, 0.82, 0.04]);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const pe = liga(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.84, 28), madeira));
        por(pe, [x * 0.4, 0.41, z * 0.38 + 0.04], [z * -0.09, 0, x * 0.07]);
      }
      por(liga(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.5, 24), madeira)), [x * 0.3, 1.0, -0.42], [-0.16, 0, 0]);
    }
  },
  puff() {
    por(almofada(1.3, 0.62, 1.3, { estufa: 0.02, raio: 0.2, semente: 2, viesado: false, mat: escuro }), [0, 0.42, 0]);
    por(almofada(1.24, 0.24, 1.24, { estufa: 0.035, raio: 0.1, semente: 5, viesado: false }), [0, 0.8, 0]);
    pes([[-0.46, 0.46], [0.46, 0.46], [-0.46, -0.46], [0.46, -0.46]]);
  },
  cadeirinha() {
    por(almofada(0.86, 0.3, 0.92, { estufa: 0, raio: 0.12, mat: plastico, viesado: false }), [0, 0.16, 0.06]);
    por(almofada(0.94, 1.22, 0.24, { estufa: 0, raio: 0.12, mat: plastico, viesado: false }), [0, 0.84, -0.42], [-0.22, 0, 0]);
    for (const s of [-1, 1]) {
      por(almofada(0.16, 0.42, 0.86, { estufa: 0.02, raio: 0.075, mat: escuro, semente: s }), [s * 0.43, 0.42, 0.08], [-0.05, 0, s * 0.08]);
      por(almofada(0.16, 0.5, 0.36, { estufa: 0.03, raio: 0.075, mat: escuro, semente: s * 5 }), [s * 0.36, 1.2, -0.34], [-0.22, s * -0.35, 0]);
      por(almofada(0.13, 0.46, 0.28, { estufa: 0.02, raio: 0.06, mat: escuro, semente: s * 6 }), [s * 0.4, 0.78, -0.24], [-0.22, s * -0.25, 0]);
      const cinto = new THREE.CatmullRomCurve3([[0.13, 1.06, -0.32], [0.135, 0.86, -0.12], [0.11, 0.66, 0.06], [0.03, 0.52, 0.2]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
      const fita = new THREE.TubeGeometry(cinto, 60, 0.034, 10); fita.scale(1, 1, 1);
      liga(new THREE.Mesh(fita, plastico));
      por(almofada(0.13, 0.26, 0.05, { estufa: 0.01, raio: 0.024, mat: tecido(0.055, 0.8), semente: s * 8 }), [s * 0.137, 0.87, -0.1], [-0.72, 0, 0]);
    }
    por(almofada(0.66, 0.2, 0.78, { estufa: 0.04, raio: 0.09, semente: 3, viesado: false }), [0, 0.38, 0.12], [-0.08, 0, 0]);
    por(almofada(0.62, 0.74, 0.18, { estufa: 0.05, raio: 0.08, semente: 5, viesado: false }), [0, 0.76, -0.28], [-0.22, 0, 0]);
    por(almofada(0.5, 0.36, 0.17, { estufa: 0.05, raio: 0.08, semente: 7 }), [0, 1.26, -0.38], [-0.22, 0, 0]);
    por(almofada(0.15, 0.12, 0.07, { estufa: 0.004, raio: 0.03, mat: plastico, viesado: false }), [0, 0.52, 0.22], [-0.6, 0, 0]);
  },
};
montar[PECA]();
sofa.rotation.y = PECA === 'sofa' ? 0.07 : 0;
const chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.55 }));
chao.rotation.x = -Math.PI / 2;
chao.receiveShadow = true;
cena.add(chao);

const luz = new THREE.DirectionalLight(0xffffff, 1);
luz.castShadow = true;
luz.shadow.mapSize.set(3072, 3072);
Object.assign(luz.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 24 });
luz.shadow.bias = -0.0006;
luz.shadow.normalBias = 0.012;
cena.add(luz, luz.target);
luz.target.position.set(0, 0.7, 0);

const alvo = new THREE.WebGLRenderTarget(L, A, { type: THREE.HalfFloatType, samples: 8 });
const soma = new THREE.WebGLRenderTarget(L, A, { type: THREE.FloatType });
const tela = (frag, u) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }));
const juntar = tela('varying vec2 u; uniform sampler2D t; uniform float p; void main(){ gl_FragColor = texture2D(t,u)*p; }', { t: { value: alvo.texture }, p: { value: 1 } });
const final = tela(`varying vec2 u; uniform sampler2D t; uniform float g;
void main(){ vec4 c=texture2D(t,u); vec3 x=c.a>0.?c.rgb/c.a:vec3(0.); x*=g; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); x=pow(clamp(x,0.,1.),vec3(1./2.2)); gl_FragColor=vec4(x*c.a,c.a); }`, { t: { value: soma.texture }, g: { value: Number(q.get('g') ?? 1.05) } });
final.material.blending = THREE.NoBlending;
const plana = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const halton = (i, b) => { let f = 1, s = 0; while (i > 0) { f /= b; s += f * (i % b); i = Math.floor(i / b); } return s; };

function tirar() {
  r.setRenderTarget(soma); r.setClearColor(0, 0); r.clear();
  for (let i = 1; i <= AMOSTRAS; i++) {
    const a = halton(i, 2), b = halton(i, 3), t = halton(i, 5);
    const d = new THREE.Vector3();
    if (t < 0.56) { // janela grande, à esquerda e na frente
      d.set(-5.4 + (a - 0.5) * 6, 6.6 + (b - 0.5) * 4.6, 3 + (a - 0.5) * 4);
      luz.intensity = 7.3;
    } else if (t < 0.66) { // recorte por trás, à direita
      d.set(6 + (a - 0.5) * 2, 4 + (b - 0.5) * 3, -4.4);
      luz.intensity = 6.4;
    } else { // luz do ambiente
      const y = Math.sqrt(a) * 0.98 + 0.02, f = b * Math.PI * 2, s = Math.sqrt(1 - y * y);
      d.set(Math.cos(f) * s, y, Math.sin(f) * s);
      luz.intensity = 1.95;
    }
    luz.position.copy(luz.target.position).addScaledVector(d.normalize(), 11);
    cam.setViewOffset(L, A, halton(i, 7) - 0.5, halton(i, 11) - 0.5, L, A);
    r.setRenderTarget(alvo); r.setClearColor(0, 0); r.clear(); r.render(cena, cam);
    juntar.material.uniforms.p.value = 1 / AMOSTRAS;
    r.autoClear = false; r.setRenderTarget(soma); r.render(juntar, plana); r.autoClear = true;
  }
  r.setRenderTarget(null); r.setClearColor(0, 0); r.clear(); r.render(final, plana);
}
window.pontos = () => {
  cam.clearViewOffset(); cam.updateMatrixWorld();
  return [[-0.96, 0.84, 0.72], [0, 1.2, -0.05], [1.66, 1.1, 0.4]].map((p) => { const v = new THREE.Vector3(...p).applyEuler(sofa.rotation).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2].map((x) => +x.toFixed(4)); });
};
window.guardar = async (nome, valor) => {
  sujo.value = valor;
  tirar();
  const b = await new Promise((o) => r.domElement.toBlob(o, 'image/png'));
  return (await fetch(`/guardar?nome=${nome}`, { method: 'POST', body: b })).text();
};
sujo.value = Number(q.get('sujo') ?? 0);
tirar();
document.title = 'pronto';
