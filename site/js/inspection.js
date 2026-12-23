/* Dans la visite : un appareil sort de sa baie, se pose devant soi, son capot s'ouvre. */
(function () {
  const T = window.THREE, C = window.COMPO, P = window.Visite.prototype, V = (x, y, z) => new T.Vector3(x, y, z);
  const doux = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, COTE = { cpu: -1, vent: -1, raid: -1, disques: 1, ram: 1, net: 1, alim: 1, puce: -1, ports: 1, batterie: 1, onduleur: -1, carte: -1 };
  function face(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  const etiquette = (t, fond, encre, ratio) => face(512, Math.round(512 / Math.max(1.4, Math.min(5, ratio))), (g, w, h) => { g.fillStyle = fond; g.fillRect(0, 0, w, h); g.fillStyle = encre || '#fff'; g.font = `600 ${Math.round(Math.min(h * .72, 150))}px "Barlow Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 4, w - 30); });

  /* Intérieur de l'appareil, façade vers +z, origine au centre. */
  P.interieur = function (id) {
    const o = this.objs[id], src = o.m, { width: L, height: H, depth: Z } = src.geometry.parameters, m = C.modele(id), G = new T.Group(), pieces = [], groupes = {}, sol = -H / 2 + .012;
    const mat = (c, x) => new T.MeshStandardMaterial({ color: c, roughness: .55, metalness: 0, ...x });
    const grp = k => { if (!groupes[k]) { const g = groupes[k] = new T.Group(); g.userData = { k, mats: [] }; G.add(g); } return groupes[k]; };
    const b = (k, w, h, d, x, y, z, c, parent) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), Array.isArray(c) || c.isMaterial ? c : mat(c)); q.position.set(x, y, z); (parent || (k ? grp(k) : G)).add(q); if (k) { q.userData.k = k; pieces.push(q); [].concat(q.material).forEach(a => { if (a.emissive && !grp(k).userData.mats.includes(a)) grp(k).userData.mats.push(a); }); } return q; };
    const dessus = (k, w, d, x, y, z, t, fond, encre) => { const q = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: etiquette(t, fond, encre, w / d), roughness: .6 })); q.rotation.x = -Math.PI / 2; q.position.set(x, y, z); q.userData.k = k; grp(k).add(q); pieces.push(q); return q; };
    /* châssis */
    const tole = mat(0x8b98a4, { roughness: .4 }); b(null, L, .012, Z, 0, -H / 2 + .006, 0, tole); [-1, 1].forEach(s => b(null, .01, H, Z, s * (L / 2 - .005), 0, 0, tole)); b(null, L, H, .01, 0, 0, -Z / 2 + .005, mat(0x4a5661));
    b(null, L, H, .016, 0, 0, Z / 2 - .008, [tole, tole, tole, tole, src.material[4], tole]); const capot = b(null, L, .01, Z, 0, H / 2 - .005, 0, mat(0x5b6975, { transparent: true })); const led = b(null, .016, .016, .006, -L / 2 + .03, 0, Z / 2 + .003, new T.MeshBasicMaterial({ toneMapped: false }));
    b(null, L - .03, .004, Z * .62, 0, sol + .002, -Z * .16, mat(0x1d5a3f, { roughness: .7 })); /* carte mère */
    const rotors = [], ventilos = (n, z, h) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (L - .08) / n, w = (L - .08) / n - .008; b('vent', w, h, .05, x, sol + h / 2, z, 0x1d242a); const r = new T.Group(); r.position.set(x, sol + h + .001, z); for (let k = 0; k < 4; k++) { const p = new T.Mesh(new T.BoxGeometry(w * .82, .003, .011), mat(0x9fb0be)); p.rotation.y = k * Math.PI / 4; r.add(p); } grp('vent').add(r); rotors.push(r); } };
    const blocs = (n, h) => { for (let i = 0; i < n; i++) { const x = L / 2 - .075 - i * .125; b('alim', .115, h, .24, x, sol + h / 2, -Z / 2 + .13, 0xb4bec7); dessus('alim', .09, .03, x, sol + h + .002, -Z / 2 + .13, n > 1 ? (i ? 'Bloc A' : 'Bloc B') : 'Bloc', '#e3b718', '#17222d'); } };

    if (m.genre === 'reseau') {
      b('ports', L - .24, H * .6, .12, .09, sol + H * .3, Z / 2 - .09, 0x2c363f); for (let i = 0; i < 12; i++) b('ports', .026, .004, .08, -.115 + i * .038, sol + H * .6 + .003, Z / 2 - .09, 0xc9a33c);
      b('puce', .17, .02, .17, -.02, sol + .016, .05, 0x20272d); const r = b('puce', .15, .035, .15, -.02, sol + .045, .05, 0xc2ccd4); r.userData.leve = .1; for (let i = 0; i < 9; i++) b('puce', .005, .02, .15, -.02 - .066 + i * .0165, sol + .07, .05, 0xdde4ea).userData.leve = .1; ventilos(4, -.2, H * .6); blocs(1, H * .65);
    } else if (m.genre === 'onduleur') {
      for (let i = 0; i < 4; i++) { const x = -.24 + (i % 2) * .2, z = .22 - Math.floor(i / 2) * .27; b('batterie', .18, H * .66, .25, x, sol + H * .33, z, 0x2c3a46); dessus('batterie', .15, .045, x, sol + H * .66 + .002, z, 'Batterie ' + (i + 1), '#2f7d4c'); [-.05, .05].forEach((a, j) => b('batterie', .02, .02, .02, x + a, sol + H * .66 + .01, z - .09, j ? 0xc62828 : 0x15191d)); }
      b('onduleur', .2, H * .5, .5, .2, sol + H * .25, .02, 0x39454f); for (let i = 0; i < 12; i++) b('onduleur', .19, .05, .006, .2, sol + H * .5 + .025, -.2 + i * .04, 0xb9c4cd); [-.05, .05].forEach(a => b('onduleur', .05, .05, .05, .2 + a, sol + H * .5 + .03, .3, 0xd1600f)); b('carte', .32, .01, .12, -.14, sol + .03, -.36, 0x1f6b4a); for (let i = 0; i < 5; i++) b('carte', .035, .016, .035, -.26 + i * .058, sol + .043, -.36, 0x15191d);
    } else {
      const nas = m.genre === 'nas', liste = []; m.disques.forEach(d => { for (let i = 0; i < d[0]; i++) liste.push(d); }); const n = nas ? 6 : m.baies, ran = nas ? 2 : 1, pw = (L - .05) / n, ph = nas ? H * .4 : H * .62, dp = .17, COUL = { sys: ['#1f8a55', 'Système'], ssd: ['#1f6fc4', '3,84 To'], hdd: ['#5a6b7a', '8 To'] };
      for (let i = 0; i < m.baies; i++) { const c = i % n, r = Math.floor(i / n), x = -L / 2 + .025 + pw * (c + .5), y = sol + ph / 2 + (ran - 1 - r) * (ph + .008), z = Z / 2 - .03 - dp / 2, d = liste[i]; if (!d) { if (!nas) b('disques', pw - .012, .006, dp, x, sol + .004, z, 0x39444e); continue; } const q = b('disques', pw - .012, ph, dp, x, y, z, d[1] === 'hdd' ? 0xaab5bf : 0x3b4752); q.userData.leve = .05; if (r === 0 || !nas) { const e = dessus('disques', pw - .02, .045, x, y + ph / 2 + .002, z + .03, COUL[d[1]][1], COUL[d[1]][0]); e.userData.leve = .05; } }
      const zf = Z / 2 - .03 - dp - .05; ventilos(nas ? 3 : 6, zf, H * (nas ? .5 : .62));
      /* processeur : la puce, puis son radiateur qui se soulève quand on le choisit */
      const cx = nas ? -.12 : 0, cz = zf - .15, cw = nas ? .09 : .13; b('cpu', cw + .03, .012, cw + .03, cx, sol + .01, cz, 0x2a3138); b('cpu', cw * .82, .008, cw * .82, cx, sol + .02, cz, 0xcfd6dc); dessus('cpu', cw * .78, cw * .2, cx, sol + .0255, cz, C.cpu(id).court, '#cfd6dc', '#17222d'); const hr = H * .42; for (let i = 0; i < 12; i++) { const f = b('cpu', .004, hr, cw, cx - cw / 2 + .004 + i * (cw - .008) / 11, sol + .03 + hr / 2, cz, 0xd5dce2); f.userData.leve = .17; } const ba = b('cpu', cw, .008, cw, cx, sol + .03, cz, 0xb87a4b); ba.userData.leve = .17;
      /* mémoire : barrettes posées, emplacements libres plus sombres */
      const [pose, , fentes] = m.ram, par = fentes / 2, lg = nas ? .11 : .15, pas = nas ? .03 : par > 4 ? .0145 : .03, vert = 0x1e7a4c; for (let i = 0; i < fentes; i++) { const g0 = i < par ? -1 : 1, j = i % par, x = nas ? .06 + i * pas : cx + g0 * (cw / 2 + .035 + j * pas), plein = nas ? i < pose : par > 4 ? j % 4 === 0 : j === 0; b('ram', .008, .012, lg, x, sol + .008, cz, 0x11161a); if (plein) { const h = H * (nas ? .2 : .36); b('ram', .006, h, lg, x, sol + .014 + h / 2, cz, vert).userData.leve = .08; for (let k = 0; k < 5; k++) b('ram', .011, h * .5, lg * .13, x, sol + .014 + h / 2, cz - lg * .38 + k * lg * .19, 0x14181c).userData.leve = .08; } }
      if (m.raid) { b('raid', .13, .008, .11, -L / 2 + .1, sol + .04, -Z / 2 + .16, 0x1d4f86); b('raid', .045, .018, .045, -L / 2 + .1, sol + .052, -Z / 2 + .16, 0xc2ccd4); }
      const nx = -L / 2 + (m.raid ? .25 : .12); b('net', .11, .008, .13, nx, sol + .04, -Z / 2 + .09, 0x1e7a4c); [0, 1].forEach(i => b('net', .036, .026, .045, nx - .025 + i * .05, sol + .055, -Z / 2 + .035, 0xb4bec7)); blocs(m.blocs, H * (nas ? .42 : .6));
    }
    pieces.forEach(q => { q.userData.y0 = q.position.y; }); G.visible = false; G.userData = { pieces, groupes, capot, led, rotors, H, Z }; this.scene.add(G); return G;
  };

  P.masquer = function (id, oui) { const O = new T.Object3D(); this.objs[id].m.visible = !oui; if (this.lcdM && this.lcdM[id]) this.lcdM[id].visible = !oui; this.leds.forEach((l, i) => { if (l.id !== id) return; O.position.set(...l.p); O.rotation.y = 0; O.scale.setScalar(oui ? 0 : l.s); O.updateMatrix(); this.dio.setMatrixAt(i, O.matrix); }); this.dio.instanceMatrix.needsUpdate = true; };

  P.ouvrir = function (id, k) {
    if (!C.modele(id) || !this.objs[id]) return false; const I = this.insp; if (I && I.id === id) { I.sens = 1; this.montrer(k); return true; } if (I) this.fermer(true);
    this.ints = this.ints || {}; const G = this.ints[id] = this.ints[id] || this.interieur(id), src = this.objs[id].m.position, repris = this.pris; if (repris) document.exitPointerLock();
    const c = this.cam, A = V(src.x, src.y, src.z), pose = V(src.x, 1.16, src.z + (id === 'rplk' ? 1.05 : 1.38)), oeil = V(pose.x, 1.9, pose.z + .64), g = new T.Object3D(); g.position.copy(oeil); const cible = this.cam.clone(false); cible.position.copy(oeil); cible.lookAt(pose.x, 1.1, pose.z - .02);
    this.insp = { id, G, A, pose, sens: 1, t: 0, p0: c.position.clone(), r0: c.rotation.clone(), q0: c.quaternion.clone(), p1: oeil, q1: cible.quaternion.clone(), mil: c.position.z < 1.95 && c.position.x > 0 && c.position.x < 7 ? V(3.5, 1.7, 2.4) : null, tilt: .42, lacet: -.22, k: null, repris };
    G.visible = true; this.masquer(id, true); this.ui.entree.hidden = true; this.ui.insp.hidden = false; this.ui.inspN.textContent = window.DATA.equip[id].nom; this.touches = {}; this.vit.set(0, 0, 0); this.lampe.position.set(pose.x + .3, 2.35, pose.z + .75); this.pins(id); this.montrer(k); if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.insp.t = 1; return true;
  };
  P.montrer = function (k) { const I = this.insp; if (!I) return; I.k = k || null; this.ui.pins.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === I.k)); };
  P.fermer = function (net) { const I = this.insp; if (!I) return; I.sens = -1; I.k = null; this.ui.insp.hidden = true; if (net) { this.masquer(I.id, false); I.G.visible = false; this.cam.position.copy(I.p0); this.cam.rotation.copy(I.r0); this.lampe.intensity = 0; this.insp = null; } };
  P.pins = function (id) {
    const n = this.ui.pins; n.innerHTML = '<svg aria-hidden="true"></svg>' + C.liste(id).map(c => `<button type="button" data-k="${c.id}" aria-pressed="false">${c.nom}</button>`).join(''); n.querySelectorAll('button').forEach(b => { b.onclick = () => this.api.piece(b.dataset.k); });
  };
  P.toucher = function (x, y) { const I = this.insp, rc = this._rc = this._rc || new T.Raycaster(); rc.far = 9; rc.setFromCamera(new T.Vector2(x, y), this.cam); const h = rc.intersectObjects(I.G.userData.pieces, false)[0]; return h ? h.object.userData.k : null; };

  P.inspecter = function (ms, dt, bouge) {
    const I = this.insp, U = I.G.userData, s = this.sim, ok = s.e.up[I.id]; I.t = Math.max(0, Math.min(1, I.t + I.sens * dt / (I.sens > 0 ? 2.3 : 1.5)));
    const glisse = doux(I.t / .4), va = doux((I.t - .3) / .42), ouvre = doux((I.t - .68) / .32), vue = doux(I.t / .72);
    I.G.position.set(I.A.x, I.A.y, I.A.z + glisse * .98).lerp(I.pose, va); I.G.rotation.set(I.tilt * va, I.lacet * va, 0);
    U.capot.position.set(0, U.H / 2 - .005 + ouvre * .3, -ouvre * .32); U.capot.rotation.x = -ouvre * .5; U.capot.material.opacity = 1 - ouvre; U.capot.visible = ouvre < .99; this.lampe.intensity = vue * 2.4;
    if (I.mil) { const a = V(0, 0, 0).lerpVectors(I.p0, I.mil, vue), b = V(0, 0, 0).lerpVectors(I.mil, I.p1, vue); this.cam.position.lerpVectors(a, b, vue); } else this.cam.position.lerpVectors(I.p0, I.p1, vue); this.cam.quaternion.slerpQuaternions(I.q0, I.q1, vue);
    /* on se rapproche du composant choisi */
    const g = I.k && U.groupes[I.k]; I.zoom = (I.zoom || 0) + ((g ? 1 : 0) - (I.zoom || 0)) * Math.min(1, dt * 4); if (g) { const c = new T.Box3().setFromObject(g).getCenter(V(0, 0, 0)); if (I.vers) I.vers.lerp(c, Math.min(1, dt * 5)); else I.vers = c; } if (I.vers && I.zoom > .002) this.cam.position.lerp(I.vers, I.zoom * ouvre * .3);
    U.pieces.forEach(q => { if (!q.userData.leve) return; const y = q.userData.y0 + (I.k === q.userData.k ? q.userData.leve : 0) * ouvre; q.position.y += (y - q.position.y) * Math.min(1, dt * 7); });
    if (ok && bouge) U.rotors.forEach((r, i) => { r.rotation.y += dt * (13 + i); }); U.led.material.color.copy(ok ? this.c.ok : this.c.ko);
    const ch = C.charge(s, I.id); for (const k in U.groupes) { const on = I.k === k; U.groupes[k].userData.mats.forEach(m => { if (on) { m.emissive.copy(this.c.data); m.emissiveIntensity = .3 + .1 * Math.sin(ms / 260); } else if (k === 'cpu' && ok && this.couches.temp) { m.emissive.copy(this.c.chaud); m.emissiveIntensity = ch * .3; } else m.emissiveIntensity = 0; }); }
    this.poserPins(ouvre);
    if (I.sens < 0 && I.t === 0) { const r = I.repris; this.fermer(true); if (r && !this.pris) this.cv.focus({ preventScroll: true }); }
  };
  P.poserPins = function (o) {
    const I = this.insp, n = this.ui.pins, w = this.el.clientWidth, h = this.el.clientHeight; n.style.opacity = o; n.style.visibility = o > .05 ? 'visible' : 'hidden'; if (o <= .05) return; const petit = w < 640, B = this._b = this._b || new T.Box3(), v = V(0, 0, 0), cols = { '-1': [], 1: [] }; I.G.updateMatrixWorld();
    n.querySelectorAll('button').forEach(b => { const k = b.dataset.k, g = I.G.userData.groupes[k]; if (!g) return; B.setFromObject(g).getCenter(v); v.project(this.cam); const p = { b, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }; cols[COTE[k] || 1].push(p); });
    let svg = ''; for (const s in cols) { const l = cols[s].sort((a, b) => a.y - b.y), pas = petit ? 38 : 46, haut = Math.max(petit ? 66 : 74, Math.min(h - 60 - l.length * pas, (l.length ? l.reduce((a, p) => a + p.y, 0) / l.length : 0) - (l.length - 1) * pas / 2)); l.forEach((p, i) => { const bw = p.b.offsetWidth, dx = petit ? 6 : Math.max(16, w / 2 - Math.min(w * .36, h * .82) - bw), x = s < 0 ? dx : w - dx - bw, y = haut + i * pas; p.b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; const x1 = s < 0 ? x + bw : x, on = I.k === p.b.dataset.k; svg += `<path class="${on ? 'on' : ''}" d="M${x1} ${y + 18}L${p.x.toFixed(1)} ${p.y.toFixed(1)}"/><circle class="${on ? 'on' : ''}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${on ? 5 : 3.5}"/>`; }); } n.firstChild.innerHTML = svg;
  };
})();
