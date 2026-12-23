/* Visite à la première personne. Unité : le mètre. x vers l'est, z vers le sud.
   Même moteur que les autres vues : la visite ne fait que montrer l'état de la simulation. */
(function () {
  const D = window.DATA, T = window.THREE, V = (x, y, z) => new T.Vector3(x, y, z), OEIL = 1.65, RAYON = .26;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  /* [x, z, cap, inclinaison]. Cap 0 : on regarde vers le nord, donc vers les baies. */
  const LIEUX = { salle: [3.5, 5.05, 0, -.08], arriere: [3.5, .5, Math.PI, -.1], supervision: [3.5, 6.0, Math.PI, 0], batA: [-1.1, 6.6, 1.25, -.08], batB: [8.1, 6.6, -1.05, -.08] };
  const VUES = { tout: 'salle', site: 'salle', pra: 'supervision' };
  const B1 = 2.75, B2 = 4.25, ZF = 2.9, ZR = 1.9; /* axes des baies, façade, arrière */
  /* hauteur du centre et hauteur de chaque appareil, un peu grossis pour rester lisibles */
  const POS = { r1: [1.93, .1], r2: [1.81, .1], fw1: [1.65, .1], fw2: [1.53, .1], l3a: [1.37, .1], l3b: [1.25, .1], l2a: [1.09, .1], l2b: [.97, .1], ups1: [.27, .3], hv1: [1.88, .15], hv2: [1.69, .15], cam: [1.49, .15], bkp: [1.22, .24], sbk: [.98, .15], ups2: [.27, .3] };

  function toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.g = g; return t; }
  const carreaux = (n, fond, joint, bruit) => toile(256, 256, g => { g.fillStyle = fond; g.fillRect(0, 0, 256, 256); for (let i = 0; i < bruit; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); } if (joint) { g.strokeStyle = joint; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); } });
  const POL = (g, t, o) => { g.font = (o || '600') + ' ' + t + 'px "Barlow Condensed", sans-serif'; };

  function Visite(hote, api) {
    this.api = api; const el = this.el = document.createElement('div'); el.className = 'visite'; hote.appendChild(el);
    const r = this.r = new T.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    this.cv = r.domElement; this.cv.tabIndex = 0; this.cv.setAttribute('aria-label', 'Visite de la salle serveurs et des bureaux. Flèches ou ZQSD pour marcher, glisser pour regarder. La vue 2D offre les mêmes informations.'); el.appendChild(this.cv);
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x0b1015); this.scene.fog = new T.Fog(0x0b1015, 16, 46); this.cam = new T.PerspectiveCamera(68, 1, .05, 60); this.cam.rotation.order = 'YXZ'; this.scene.add(this.cam);
    this.couches = { data: true, elec: true, air: true, temp: true }; this.murs = []; this.cibles = []; this.liens = {}; this.leds = []; this.objs = {}; this.touches = {}; this.pad = [0, 0]; this.vit = V(0, 0, 0); this.actif = false;
    this.lumieres(); this.batir(); this.baies(); this.salle(); this.bureaux(); this.cables(); this.incendie(); this.diodes(); this.interface(); this.commandes(); this.theme(); this.aller('salle');
    new ResizeObserver(() => this.taille()).observe(el); this.taille();
  }
  const P = Visite.prototype;

  /* ---------- Outils de construction ---------- */
  P.mat = function (c, o) { const k = c + JSON.stringify(o || {}); this._m = this._m || {}; return this._m[k] = this._m[k] || new T.MeshStandardMaterial({ color: c, roughness: .7, metalness: .1, ...o }); };
  P.boite = function (w, h, d, x, y, z, m, id, parent) { const q = new T.Mesh(new T.BoxGeometry(w, h, d), typeof m === 'number' ? this.mat(m) : m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; (parent || this.scene).add(q); if (id) q.userData.id = id; this.cibles.push(q); return q; };
  P.plan = function (w, h, x, y, z, ry, m, id) { const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = ry; this.scene.add(q); if (id) { q.userData.id = id; this.cibles.push(q); } return q; };
  P.bloc = function (x0, z0, x1, z1) { this.murs.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); };
  P.mur = function (x0, z0, x1, z1, y0, y1, m) { const e = .12, w = Math.abs(x1 - x0) || e, d = Math.abs(z1 - z0) || e; this.boite(w, y1 - y0, d, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, m || this.mMur); if (y0 < 1.5) this.bloc((x0 + x1 - w) / 2, (z0 + z1 - d) / 2, (x0 + x1 + w) / 2, (z0 + z1 + d) / 2); };
  P.plaque = function (t, x, y, z, ry, w, fond) { const h = w / 4, tex = toile(512, 128, g => { g.fillStyle = fond || '#1f5fa8'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; POL(g, 72); g.fillText(t, 256, 68, 480); }); return this.plan(w, h, x, y, z, ry, new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .25, roughness: .6 })); };

  P.lumieres = function () {
    const s = this.scene; this.hemi = new T.HemisphereLight(0xffffff, 0x6d7a86, 1); s.add(this.hemi);
    const d = this.jour = new T.DirectionalLight(0xffffff, 1); d.position.set(6.5, 14, 9.5); d.target.position.set(3.5, 0, 4); s.add(d, d.target); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const c = d.shadow.camera; c.left = -13.5; c.right = 13.5; c.top = 8; c.bottom = -8; c.near = 4; c.far = 24; d.shadow.bias = -.0006; d.shadow.normalBias = .02;
    this.secours = [[3.5, 2.7, 4.6], [3.5, 2.6, 6.8], [-4.5, 2.7, 4.5], [11.5, 2.7, 4.5]].map(p => { const l = new T.PointLight(0xffb27a, 0, 9, 1.6); l.position.set(...p); s.add(l); return l; });
    this.feu = new T.PointLight(0xff5a1e, 0, 12, 1.4); this.feu.position.set(B2, 1.4, 3.3); s.add(this.feu);
    this.torche = new T.SpotLight(0xf3f7ff, 0, 16, .5, .55, 1.2); this.torche.position.set(.15, -.12, 0); this.torche.target.position.set(0, -.1, -4); this.cam.add(this.torche, this.torche.target);
  };

  P.batir = function () {
    this.mMur = new T.MeshStandardMaterial({ color: 0xe9edf0, roughness: .92 }); this.mBas = new T.MeshStandardMaterial({ color: 0x33414e, roughness: .8 }); this.mVerre = new T.MeshStandardMaterial({ color: 0x9cc4e0, transparent: true, opacity: .16, roughness: .05, metalness: .3, depthWrite: false });
    const sol = (x0, z0, x1, z1, t, pas, r) => { t.wrapS = t.wrapT = T.RepeatWrapping; const w = x1 - x0, d = z1 - z0; t.repeat.set(w / pas, d / pas); const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: t, roughness: r })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true; this.scene.add(m); this.cibles.push(m); };
    sol(0, 0, 7, 5.5, carreaux(1, '#aab4bc', '#77838d', 500), .6, .45); sol(0, 5.5, 7, 8, carreaux(1, '#b9c0c6', '#a5adb4', 700), 1.2, .6); sol(-9, 1, 0, 8, carreaux(1, '#4d6275', '#465a6c', 2600), 1, .95); sol(7, 1, 16, 8, carreaux(1, '#5b6b5f', '#526155', 2600), 1, .95);
    /* plafonds : dalles, puis pavés lumineux */
    const pl = (x0, z0, x1, z1) => { const t = carreaux(1, '#d8dde1', '#b4bcc3', 900); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set((x1 - x0) / .6, (z1 - z0) / .6); const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshStandardMaterial({ map: t, roughness: 1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 })); m.rotation.x = Math.PI / 2; m.position.set((x0 + x1) / 2, 3, (z0 + z1) / 2); this.scene.add(m); (this.plafonds = this.plafonds || []).push(m); };
    pl(0, 0, 7, 5.5); pl(0, 5.5, 7, 8); pl(-9, 1, 0, 8); pl(7, 1, 16, 8);
    this.mPave = new T.MeshBasicMaterial({ color: 0xffffff }); const pave = (x, z, w, d) => { const m = new T.Mesh(new T.BoxGeometry(w, .03, d), this.mPave); m.position.set(x, 2.99, z); this.scene.add(m); };
    [[1.5, 4.2], [3.5, 4.2], [5.5, 4.2], [1.5, .8], [3.5, .8], [5.5, .8], [1.5, 6.8], [3.5, 6.8], [5.5, 6.8]].forEach(p => pave(p[0], p[1], 1.2, .3)); [-7.5, -4.5, -1.5, 8.5, 11.5, 14.5].forEach(x => [2.8, 5.4].forEach(z => pave(x, z, 1.2, .6)));
    const M = (...a) => this.mur(...a);
    M(0, 0, 7, 0, 0, 3); [0, 7].forEach(x => { M(x, 0, x, 6, 0, 3); M(x, 6, x, 7.5, 2.2, 3); M(x, 7.5, x, 8, 0, 3); });
    M(0, 5.5, 2.8, 5.5, 0, 3); M(2.8, 5.5, 4.2, 5.5, 2.2, 3); M(4.2, 5.5, 4.7, 5.5, 0, 3); M(4.7, 5.5, 6.6, 5.5, 0, .95); M(4.7, 5.5, 6.6, 5.5, 2.2, 3); M(6.6, 5.5, 7, 5.5, 0, 3); M(0, 8, 7, 8, 0, 3);
    const vitre = this.boite(1.9, 1.25, .03, 5.65, 1.575, 5.5, this.mVerre); vitre.castShadow = false; this.cibles.pop();
    [[-9, 0], [7, 16]].forEach(([a, b]) => { M(a, 1, b, 1, 0, 3); M(a, 8, b, 8, 0, .9); M(a, 8, b, 8, 2.4, 3); for (let i = 0; i <= 4; i++) { const x = a + i * (b - a) / 4; M(x - .12, 8, x + .12, 8, .9, 2.4); } }); M(-9, 1, -9, 8, 0, 3); M(16, 1, 16, 8, 0, 3);
    /* dehors : un ciel, dont la couleur suit le thème */
    this.mCiel = new T.MeshBasicMaterial({ fog: false }); [[-4.5, 9], [11.5, 9]].forEach(([x, w]) => { const c = this.plan(w, 1.5, x, 1.65, 8.05, Math.PI, this.mCiel); c.position.z = 8.05; });
    /* plinthes et cadres de porte */
    [[2.8, 5.5], [4.2, 5.5]].forEach(([x, z]) => this.boite(.07, 2.2, .18, x, 1.1, z, 0x33414e)); this.boite(1.47, .07, .18, 3.5, 2.22, 5.5, 0x33414e); [0, 7].forEach(x => { [6, 7.5].forEach(z => this.boite(.18, 2.2, .07, x, 1.1, z, 0x33414e)); this.boite(.18, .07, 1.57, x, 2.22, 6.75, 0x33414e); });
    this.boite(1.35, 2.1, .05, 2.08, 1.06, 5.61, 0x5d6d7b); this.boite(.04, .16, .09, 1.5, 1.05, 5.68, 0xc9d1d8); /* porte ouverte, rabattue */
    this.plaque('Salle serveurs', 3.5, 2.5, 5.57, 0, 1.3); this.plaque('Bâtiment A', .07, 2.5, 6.75, Math.PI / 2, 1.2); this.plaque('Bâtiment B', 6.93, 2.5, 6.75, -Math.PI / 2, 1.2);
    [[3.5, 2.42, 5.43, Math.PI], [-.07, 2.5, 6.75, -Math.PI / 2], [7.07, 2.5, 6.75, Math.PI / 2]].forEach(p => { const m = this.plaque('SORTIE', ...p, .62, '#0c8a4d'); m.material.emissiveIntensity = 1.3; });
  };

  /* ---------- Baies ---------- */
  P.facade = function (id) {
    const e = D.equip[id], h = POS[id][1]; return toile(1024, Math.round(1024 * h / .6), (g, w, H) => {
      const d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, '#53616d'); d.addColorStop(1, '#36424d'); g.fillStyle = d; g.fillRect(0, 0, w, H); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, w, 3); g.fillStyle = '#0006'; g.fillRect(0, H - 4, w, 4);
      const nas = id === 'bkp', ups = id.startsWith('ups');
      if (e.baie === 1 && !ups) { for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) { const x = 330 + i * 26 + (i > 11 ? 14 : 0), y = H * (r ? .54 : .16); g.fillStyle = '#0a0e12'; g.fillRect(x, y, 21, H * .3); g.fillStyle = '#6b5a2c'; g.fillRect(x + 4, y + 2, 13, 5); } }
      else if (ups) { g.fillStyle = '#10161c'; for (let i = 0; i < 17; i++) g.fillRect(560 + i * 25, H * .16, 12, H * .68); }
      else { const n = nas ? 6 : 8, L = nas ? 2 : 1, x0 = 330, W = 620; for (let l = 0; l < L; l++) for (let i = 0; i < n; i++) { const x = x0 + i * W / n, y = H * (.12 + l * .4), bh = H * (nas ? .36 : .74), bw = W / n - 7; g.fillStyle = '#12181e'; g.fillRect(x, y, bw, bh); g.fillStyle = '#4c5a66'; g.fillRect(x + 6, y + bh * .2, bw * .6, 8); g.fillStyle = '#2b353e'; for (let k = 0; k < 5; k++) g.fillRect(x + 6 + k * bw * .16, y + bh * .45, bw * .09, bh * .4); } }
      g.fillStyle = '#eef3f7'; g.textBaseline = 'middle'; POL(g, Math.min(100, H * .5)); g.fillText(e.nom, 74, ups ? H * .27 : H * .53, 240);
    });
  };
  P.baies = function () {
    const noir = this.mat(0x36414c, { metalness: 0, roughness: .6 }), dos = toile(512, 96, (g, w, h) => { g.fillStyle = '#28313a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = '#0c1115'; g.beginPath(); g.arc(60 + i * 56, 48, 24, 0, 7); g.fill(); g.strokeStyle = '#51606d'; g.lineWidth = 3; g.stroke(); } g.fillStyle = '#0b0f13'; g.fillRect(400, 18, 44, 60); g.fillRect(455, 18, 44, 60); }), mDos = new T.MeshStandardMaterial({ map: dos, roughness: .6 }), corps = this.mat(0x46525e, { metalness: 0, roughness: .6 });
    [['baie1', B1], ['baie2', B2]].forEach(([b, x]) => {
      [-.38, .38].forEach(a => { this.boite(.04, 2.1, 1.02, x + a, 1.05, 2.4, noir, b); }); this.boite(.8, .05, 1.02, x, 2.1, 2.4, noir, b); this.boite(.8, .08, 1.02, x, .04, 2.4, noir, b);
      this.boite(.72, 2.02, .9, x, 1.07, 2.4, this.mat(0x232b33), b); this.plaque(D.baies[b].nom, x, 2.17, ZF + .02, 0, .56, '#17222d'); this.bloc(x - .4, 1.89, x + .4, 2.91);
      D.baies[b].liste.forEach(id => { const [y, h] = POS[id], t = this.facade(id), f = new T.MeshStandardMaterial({ map: t, roughness: .5, metalness: 0, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .3 }); const m = this.boite(.71, h, .94, x, y, 2.4, [corps, corps, corps, corps, f, mDos], id); this.objs[id] = { m, f };
        const n = id.startsWith('ups') ? 0 : D.equip[id].baie === 1 ? 24 : id === 'bkp' ? 12 : 8; this.leds.push({ id, p: [x - .325, y, ZF - .024], s: 1.7, etat: true }); for (let i = 0; i < n; i++) { const L = n === 24 ? [.22 + i * .0304, 0] : n === 12 ? [.37 + (i % 6) * .101, i > 5 ? -.17 : .23] : [.383 + i * .0757, -.3]; this.leds.push({ id, p: [x - .355 + L[0] * .72 + (n === 24 ? .02 : -.005), y + L[1] * h, ZF - .024], s: .55, ph: Math.random() * 9 }); } });
    });
    this.lcd = {}; ['ups1', 'ups2'].forEach((u, i) => { const t = toile(256, 128, () => {}); this.lcd[u] = t; this.plan(.24, .12, (i ? B2 : B1) - .17, .24, ZF - .022, 0, new T.MeshBasicMaterial({ map: t }), u); });
    this.contour = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial()); this.contour.visible = false; this.scene.add(this.contour);
  };

  P.salle = function () {
    [['clim1', .47], ['clim2', 6.53]].forEach(([id, x]) => {
      const f = toile(512, 1024, (g, w, h) => { g.fillStyle = '#dfe5ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#27323b'; g.fillRect(50, 640, 412, 320); g.fillStyle = '#8c9aa6'; for (let i = 0; i < 12; i++) g.fillRect(50, 650 + i * 26, 412, 10); g.fillStyle = '#17222d'; POL(g, 88); g.textAlign = 'center'; g.fillText(D.equip[id].nom, 256, 120); g.fillStyle = '#c3ccd4'; g.beginPath(); g.arc(256, 390, 178, 0, 7); g.fill(); });
      const c = this.mat(0xcdd5dc, { roughness: .5 }), m = this.boite(.82, 1.95, .8, x, .975, 2.4, [c, c, c, c, new T.MeshStandardMaterial({ map: f, roughness: .5 }), c], id); this.bloc(x - .41, 2, x + .41, 2.8);
      const h = new T.Group(); for (let i = 0; i < 5; i++) { const g = new T.Group(), p = new T.Mesh(new T.BoxGeometry(.1, .23, .012), this.mat(0x3f4c58)); p.position.y = .13; p.rotation.y = .5; g.add(p); g.rotation.z = i * Math.PI * .4; h.add(g); } h.position.set(x, 1.21, 2.83); this.scene.add(h); this.objs[id] = { m, f: null, h }; this.leds.push({ id, p: [x + .3, 1.82, 2.81], s: 2, etat: true });
    });
    /* tableau électrique : on peut couper le courant */
    const te = toile(256, 384, g => { g.fillStyle = '#d6dce1'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#e3b718'; g.beginPath(); g.moveTo(128, 26); g.lineTo(178, 112); g.lineTo(78, 112); g.fill(); g.fillStyle = '#17222d'; POL(g, 60); g.textAlign = 'center'; g.fillText('!', 128, 102); POL(g, 40); g.fillText('Secteur', 128, 170); for (let l = 0; l < 2; l++) for (let i = 0; i < 6; i++) { g.fillStyle = '#2b353e'; g.fillRect(28 + i * 34, 200 + l * 84, 28, 62); g.fillStyle = '#aeb9c2'; g.fillRect(37 + i * 34, 210 + l * 84, 10, 24); } });
    const mt = new T.MeshStandardMaterial({ map: te, roughness: .6 }), g0 = this.mat(0xb9c2ca); this.boite(.12, .9, .6, .12, 1.45, 4.5, [mt, g0, g0, g0, g0, g0], 'secteur'); this.leds.push({ id: 'secteur', p: [.19, 1.83, 4.72], s: 2.4, etat: true, rx: 1 });
    /* arrivées fibre, chemins de câbles */
    [[1.0, 'fai1', 'Fibre 1'], [1.55, 'fai2', 'Fibre 2']].forEach(([x, id, n]) => { this.boite(.34, .24, .1, x, 2.25, .11, 0x4a5865); this.plaque(n, x, 2.26, .17, 0, .3, '#17222d'); this.leds.push({ id, p: [x + .13, 2.17, .165], s: 1.6, etat: true }); });
    const tr = this.mat(0x7d8b97, { metalness: 0, roughness: .5 }), chemin = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), h = z0 === z1; [-.16, .16].forEach(o => this.boite(h ? L : .025, .05, h ? .025 : L, (x0 + x1) / 2 + (h ? 0 : o), 2.62, (z0 + z1) / 2 + (h ? o : 0), tr)); for (let i = 0; i <= L / .35; i++) this.boite(h ? .02 : .32, .015, h ? .32 : .02, h ? Math.min(x0, x1) + i * .35 : x0, 2.605, h ? z0 : Math.min(z0, z1) + i * .35, tr); };
    chemin(1.0, 2.6, 6.2, 2.6); chemin(1.27, .1, 1.27, 5.45); chemin(-8, 6.75, 0, 6.75); chemin(0, 6.75, 7, 6.75); chemin(7, 6.75, 15, 6.75); chemin(1.27, 5.55, 1.27, 6.7);
    /* thermostat */ this.thermo = toile(256, 128, () => {}); this.boite(.5, .27, .04, 3.5, 1.7, .08, 0x17222d); this.plan(.46, .23, 3.5, 1.7, .105, 0, new T.MeshBasicMaterial({ map: this.thermo })); const t2 = this.plan(.62, .31, 1.75, 1.75, 5.43, Math.PI, new T.MeshBasicMaterial({ map: this.thermo })); this.cibles.push(t2);
    /* extincteur */ const ex = new T.Mesh(new T.CylinderGeometry(.085, .085, .5, 18), this.mat(0xc62020, { roughness: .3 })); ex.position.set(2.5, .75, 5.32); this.scene.add(ex); const b = new T.Mesh(new T.CylinderGeometry(.03, .05, .12, 10), this.mat(0x15191d)); b.position.set(2.5, 1.05, 5.32); this.scene.add(b);
    /* mur de supervision, dans le couloir */ this.mural = toile(1280, 720, () => {}); this.boite(3.74, 2.14, .07, 3.5, 1.68, 7.9, 0x14191e, 'supervision'); this.plan(3.6, 2.025, 3.5, 1.68, 7.86, Math.PI, new T.MeshBasicMaterial({ map: this.mural, toneMapped: false }), 'supervision');
  };

  P.ecran = function (k) {
    return toile(512, 288, (g, w, h) => { const F = { ok: '#12324f', azure: '#3a2412', reseau: '#20262c', erreur: '#2c2f33', rancon: '#7d0f12', off: '#05070a' }[k]; g.fillStyle = F; g.fillRect(0, 0, w, h); if (k === 'off') return; g.textAlign = 'center'; g.fillStyle = '#fff';
      if (k === 'ok' || k === 'azure') { g.fillStyle = '#f3f6f9'; g.fillRect(28, 26, 456, 206); g.fillStyle = k === 'ok' ? '#1f6fc4' : '#d1600f'; g.fillRect(28, 26, 456, 40); g.fillStyle = '#fff'; g.textAlign = 'left'; POL(g, 30); g.fillText(k === 'ok' ? 'Logiciel métier' : 'Logiciel métier, servi par Azure', 42, 56); g.fillStyle = '#c4cfd9'; for (let i = 0; i < 5; i++) { g.fillRect(44, 84 + i * 28, 90 + (i * 37) % 60, 12); g.fillRect(220, 84 + i * 28, 80, 12); g.fillRect(340, 84 + i * 28, 60 + (i * 23) % 60, 12); } g.fillStyle = '#0b1824'; g.fillRect(0, 256, w, 32); return; }
      const T1 = { reseau: 'Pas de réseau', erreur: 'Service indisponible', rancon: 'Vos fichiers sont chiffrés' }[k], T2 = { reseau: 'Impossible de joindre le site', erreur: 'Le logiciel métier ne répond pas', rancon: 'N\'éteignez rien, prévenez l\'informatique' }[k]; POL(g, 52); g.fillText(T1, 256, 138, 480); g.font = '500 27px Barlow, sans-serif'; g.fillStyle = '#ffffffc0'; g.fillText(T2, 256, 188, 470); });
  };
  P.bureaux = function () {
    this.ecrans = {}; ['ok', 'azure', 'reseau', 'erreur', 'rancon', 'off'].forEach(k => this.ecrans[k] = this.ecran(k)); this.mEcran = { batA: new T.MeshBasicMaterial({ map: this.ecrans.ok }), batB: new T.MeshBasicMaterial({ map: this.ecrans.ok }) };
    const bois = this.mat(0xc9a77c, { roughness: .6 }), pied = this.mat(0x39444e), noir = this.mat(0x1b2127), gris = this.mat(0x9aa7b2);
    const poste = (x, z, s, b) => { const G = new T.Group(); G.position.set(x, 0, z); G.rotation.y = s > 0 ? 0 : Math.PI; this.scene.add(G); const q = (...a) => this.boite(...a, b, G);
      q(1.6, .04, .75, 0, .73, 0, bois); [-.72, .72].forEach(a => q(.05, .71, .65, a, .355, 0, pied)); q(.62, .37, .03, 0, 1.08, -.14, noir); q(.05, .16, .05, 0, .83, -.15, noir); q(.24, .015, .16, 0, .757, -.13, noir); q(.44, .02, .14, -.02, .76, .16, noir); q(.06, .02, .1, .33, .76, .16, noir); q(.16, .05, .18, -.6, .775, .1, noir); q(.4, .42, .02, -.45, .5, .05, pied);
      const e = new T.Mesh(new T.PlaneGeometry(.59, .335), this.mEcran[b]); e.position.set(0, 1.08, -.122); e.userData.id = b; G.add(e); this.cibles.push(e);
      q(.48, .07, .46, .05, .47, .72, 0x2f5b86); q(.46, .55, .06, .05, .82, .96, 0x2f5b86); const c = new T.Mesh(new T.CylinderGeometry(.03, .03, .4, 10), gris); c.position.set(.05, .24, .72); G.add(c); const p = new T.Mesh(new T.CylinderGeometry(.27, .29, .04, 16), pied); p.position.set(.05, .04, .72); G.add(p); this.bloc(x - .8, z + s * -.38, x + .8, z + s * .98); };
    [-7.4, -5.1, -2.8].forEach(x => { poste(x, 2.7, 1, 'batA'); poste(x, 5.3, 1, 'batA'); }); [9.4, 11.7].forEach(x => { poste(x, 2.7, 1, 'batB'); poste(x, 5.3, 1, 'batB'); });
    /* armoire réseau du bâtiment B, avec SN RPLK */
    [15.13, 15.87].forEach(x => this.boite(.04, 1.5, .8, x, .75, 2, noir, 'batB')); this.boite(.78, .04, .8, 15.5, 1.5, 2, noir, 'batB'); this.boite(.78, .06, .8, 15.5, .03, 2, noir, 'batB'); this.bloc(15.1, 1.6, 15.9, 2.4);
    const t = toile(1024, 390, (g, w, h) => { g.fillStyle = '#2b353e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = 330 + (i % 6) * 104, y = i > 5 ? 205 : 40; g.fillStyle = '#10161b'; g.fillRect(x, y, 96, 145); g.fillStyle = '#54626e'; g.fillRect(x + 8, y + 26, 56, 9); } g.fillStyle = '#eef3f7'; POL(g, 88); g.fillText('SN RPLK', 74, 220, 240); }), m = this.boite(.68, .26, .72, 15.5, 1.1, 2.0, [noir, noir, noir, noir, new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .12 }), noir], 'rplk'); this.objs.rplk = { m }; this.leds.push({ id: 'rplk', p: [15.19, 1.1, 2.365], s: 1.7, etat: true }); for (let i = 0; i < 12; i++) this.leds.push({ id: 'rplk', p: [15.41 + (i % 6) * .069, i > 5 ? 1.05 : 1.16, 2.365], s: .55, ph: Math.random() * 9 }); this.plaque('Réplique', 15.5, 1.66, 2.41, 0, .6, '#17222d');
    [[-8.6, 1.5, 'batA'], [15.5, 7.3, 'batB'], [-.6, 1.6, 'batA'], [7.55, 1.6, 'batB']].forEach(([x, z, b], i) => { if (i < 2) { this.boite(.6, .95, .6, x, .48, z, 0xd4dbe0, b); this.boite(.5, .14, .5, x, 1.02, z, 0x3a4651, b); this.bloc(x - .3, z - .3, x + .3, z + .3); } else { const pot = new T.Mesh(new T.CylinderGeometry(.19, .14, .36, 16), this.mat(0xe8ebee)); pot.position.set(x, .18, z); pot.castShadow = true; this.scene.add(pot); for (let k = 0; k < 9; k++) { const f = this.boite(.09, .8, .015, x, .72, z, 0x3f7d4e); f.rotation.set(Math.sin(k * 2.4) * .45, k * .7, Math.cos(k * 2.4) * .45); } this.bloc(x - .2, z - .2, x + .2, z + .2); } });
    /* bornes Wi-Fi */ [-4.5, 11.5].forEach(x => { const w = new T.Mesh(new T.CylinderGeometry(.14, .14, .04, 24), this.mat(0xf5f7f9)); w.position.set(x, 2.96, 4.1); this.scene.add(w); });
  };

  /* ---------- Flux ---------- */
  P.rond = function () { return this._rond = this._rond || toile(64, 64, g => { const d = g.createRadialGradient(32, 32, 2, 32, 32, 31); d.addColorStop(0, '#fff'); d.addColorStop(.45, 'rgba(255,255,255,.85)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); }); };
  P.lien = function (id, fam, pts, taille) {
    /* trajets à angles francs : segments droits, vitesse constante */
    const p = pts.map(a => V(...a)), cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + p[i].distanceTo(p[i - 1])); const L = cum[cum.length - 1], air = fam === 'air'; let c = null, tube = null;
    if (air) c = new T.CatmullRomCurve3(p); else { tube = new T.Group(); const m = new T.MeshBasicMaterial({ transparent: true, opacity: .8 }); for (let i = 1; i < p.length; i++) { const l = cum[i] - cum[i - 1]; if (l < .001) continue; const s = new T.Mesh(new T.BoxGeometry(.013, .013, l + .013), m); s.position.lerpVectors(p[i - 1], p[i], .5); s.lookAt(p[i]); tube.add(s); } tube.mat = m; this.scene.add(tube); }
    const n = air ? 12 : Math.max(2, Math.round(L * 3.2)), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); const q = new T.Points(g, new T.PointsMaterial({ size: taille || .075, transparent: true, map: this.rond(), depthWrite: false, opacity: air ? .55 : 1, toneMapped: false })); q.frustumCulled = false; this.scene.add(q); (this.liens[id] = this.liens[id] || []).push({ p, cum, L, c, n, q, tube, fam, froid: id[0] === 'f', dec: Math.random() * .1, st: 'off' });
  };
  P.cables = function () {
    const F = ZF + .012, R = ZR - .03, H = 2.64, g1 = B1 - .385, d1 = B1 + .395, g2 = B2 - .4, d2 = B2 + .385, y = id => POS[id][0];
    this.lien('fai1', 'data', [[1.0, 2.37, .14], [1.0, H, .14], [1.2, H, .14], [1.2, H, 2.55], [g1, H, 2.55], [g1, H, F], [g1, y('r1'), F]]); this.lien('fai2', 'data', [[1.55, 2.37, .14], [1.55, H, .14], [1.32, H, .14], [1.32, H, 2.62], [d1, H, 2.62], [d1, H, F], [d1, y('r2'), F]]);
    this.lien('neta', 'data', [[g1, y('r1'), F], [g1, y('l2a'), F]]); this.lien('netb', 'data', [[d1, y('r2'), F], [d1, y('l2b'), F]]);
    ['hv1', 'hv2', 'cam', 'bkp', 'sbk'].forEach((id, i) => { const o = i * .011, a = i % 2 ? 'l2b' : 'l2a'; this.lien(id, 'data', [[d1 - .02 - o, y(a), F], [d1 - .02 - o, H, F], [d1 - .02 - o, H, 2.6 + o], [g2 + o * .7, H, 2.6 + o], [g2 + o * .7, H, F], [g2 + o * .7, y(id), F], [g2 + .07, y(id), F]]); });
    this.lien('batA', 'data', [[g1 + .02, y('l2a'), F], [g1 + .02, H, F], [g1 + .02, H, 2.5], [1.24, H, 2.5], [1.24, H, 6.7], [-8, H, 6.7], [-8, H, 1.1], [-8, .3, 1.1]]); this.lien('batB', 'data', [[d1, y('l2b'), F], [d1, H, F], [d1, H, 2.7], [1.34, H, 2.7], [1.34, H, 6.8], [15, H, 6.8], [15, H, 1.6], [15.2, 1.52, 1.7]]);
    this.lien('sauv', 'pra', [[d2, y('hv1'), F], [d2, y('bkp'), F]], .09); this.lien('copie', 'pra', [[d2 - .02, y('bkp'), F], [d2 - .02, H + .03, F], [d2 - .02, H + .03, 2.68], [1.38, H + .03, 2.68], [1.38, H + .03, 6.86], [14.9, H + .03, 6.86], [14.9, H + .03, 2.2], [15.12, 1.1, 2.37], [15.2, 1.1, 2.37]], .09);
    this.lien('asr', 'pra', [[d2, y('hv1'), R], [d2, H + .03, R], [d2, H + .03, 2.53], [1.16, H + .03, 2.53], [1.16, H + .03, .1], [1.0, 2.37, .1]], .09); this.lien('blob', 'pra', [[d2 - .03, y('bkp'), R], [d2 - .03, H + .03, R], [d2 - .03, H + .03, 2.57], [1.36, H + .03, 2.57], [1.36, H + .03, .1], [1.55, 2.37, .1]], .09);
    const s = .02, x0 = .2; this.lien('sect1', 'elec', [[x0, 1, 4.4], [x0, s, 4.4], [x0 + .2, s, 3.25], [B1, s, 3.25], [B1, s, F], [B1, .14, F]]); this.lien('sect2', 'elec', [[x0, 1, 4.5], [x0, s, 4.5], [x0 + .3, s, 3.35], [B2, s, 3.35], [B2, s, F], [B2, .14, F]]); this.lien('sectc1', 'elec', [[x0, 1, 4.3], [x0, s, 4.3], [.47, s, 3.1], [.47, s, 2.82], [.47, .1, 2.82]]); this.lien('sectc2', 'elec', [[x0, 1, 4.6], [x0, s, 4.6], [x0 + .4, s, 3.45], [6.53, s, 3.45], [6.53, s, 2.82], [6.53, .1, 2.82]]); this.lien('sectb', 'elec', [[x0, 1.9, 4.5], [x0, 2.7, 4.5], [x0, 2.7, 6.9], [15.8, 2.7, 6.9], [15.8, 2.7, 1.5], [15.8, 1.52, 1.7]]);
    this.lien('voieA', 'elec', [[g1, .27, R], [g1, 2, R], [g1, 2.2, R], [g2, 2.2, R], [g2, .95, R]]); this.lien('voieB', 'elec', [[d2, .27, R - .02], [d2, 2.24, R - .02], [d1, 2.24, R - .02], [d1, .95, R - .02]]);
    [[B1, .47, 1], [B2, 6.53, 2]].forEach(([x, c, k]) => { for (let i = 0; i < 6; i++) { const h = .75 + i * .24, dx = (i % 3 - 1) * .22; this.lien('froid' + k, 'air', [[c, .5, 2.85], [c + (x - c) * .35, .3, 3.7], [x + dx, .4 + h * .4, 3.6], [x + dx, h, 2.95]], .11); this.lien('chaud' + k, 'air', [[x + dx, h, 1.85], [x + dx, h + .5, 1.2], [x + (c - x) * .5, 2.5, 1.2], [c, 2.6, 2], [c, 2, 2.4]], .12); } });
  };

  P.incendie = function () {
    const f = (n, o) => { const g = new T.BufferGeometry(), a = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ transparent: true, map: this.rond(), depthWrite: false, ...o })); p.frustumCulled = false; p.visible = false; this.scene.add(p); p.g = Array.from({ length: n }, () => ({ x: Math.random(), z: Math.random(), t: Math.random(), v: .5 + Math.random() })); return p; };
    this.flammes = f(170, { size: .3, color: 0xff5a14, blending: T.AdditiveBlending, opacity: .32 }); this.coeurs = f(70, { size: .16, color: 0xffb04a, blending: T.AdditiveBlending, opacity: .5 }); this.fumee = f(110, { size: 1.5, color: 0x1b1a1a, opacity: .3 });
  };
  P.diodes = function () { const m = this.dio = new T.InstancedMesh(new T.BoxGeometry(.013, .013, .006), new T.MeshBasicMaterial({ toneMapped: false }), this.leds.length), o = new T.Object3D(); this.leds.forEach((l, i) => { o.position.set(...l.p); o.scale.setScalar(l.s); o.rotation.y = l.rx ? Math.PI / 2 : 0; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new T.Color(0)); }); m.frustumCulled = false; this.scene.add(m); };

  /* ---------- Commandes ---------- */
  P.interface = function () {
    const u = document.createElement('div'); u.className = 'v-ui'; u.innerHTML = `<div class="v-mire"></div><div class="v-cible" hidden><b></b><span></span></div><div class="v-lieu"><b></b><span></span></div>
      <div class="v-entree"><h3>Visiter les locaux</h3><dl><div><dt>Marcher</dt><dd>ZQSD ou flèches, Maj pour courir</dd></div><div><dt>Regarder</dt><dd>Souris</dd></div><div><dt>Voir les specs</dt><dd>Clic sur un appareil</dd></div><div><dt>Le mettre en panne</dt><dd>F</dd></div><div><dt>Lancer un scénario</dt><dd>1 à 9, puis 0 pour tout réparer</dd></div><div><dt>Libérer la souris</dt><dd>Échap</dd></div></dl><button type="button" class="b-fort">Entrer</button></div>
      <div class="v-bas"><button type="button" class="v-son" aria-pressed="false">Son coupé</button></div><div class="v-pad" aria-hidden="true"><i></i></div>`; this.el.appendChild(u); const q = s => u.querySelector(s); this.ui = { u, mire: q('.v-mire'), cible: q('.v-cible'), cb: q('.v-cible b'), cs: q('.v-cible span'), lieu: q('.v-lieu b'), info: q('.v-lieu span'), entree: q('.v-entree'), son: q('.v-son'), pad: q('.v-pad'), stick: q('.v-pad i') };
    this.tactile = matchMedia('(pointer: coarse)').matches; u.classList.toggle('tactile', this.tactile); if (this.tactile) u.querySelector('dl').innerHTML = '<div><dt>Marcher</dt><dd>Manette en bas à gauche</dd></div><div><dt>Regarder</dt><dd>Glisser le doigt</dd></div><div><dt>Voir les specs</dt><dd>Toucher un appareil</dd></div>';
  };
  P.entrer = function () { this.ui.entree.hidden = true; this.cv.focus({ preventScroll: true }); if (this.tactile) return; try { const p = this.cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* on garde le glisser */ } };
  P.commandes = function () {
    const c = this.cv, U = this.ui, tourner = (dx, dy, k) => { this.cam.rotation.y -= dx * k; this.cam.rotation.x = Math.max(-1.45, Math.min(1.45, this.cam.rotation.x - dy * k)); }; let bas = null; this.pris = false;
    U.entree.querySelector('button').onclick = () => this.entrer(); U.son.onclick = () => this.son();
    document.addEventListener('pointerlockchange', () => { this.pris = document.pointerLockElement === c; U.u.classList.toggle('pris', this.pris); if (!this.pris) this.touches = {}; });
    document.addEventListener('mousemove', e => { if (this.pris) tourner(Math.max(-150, Math.min(150, e.movementX)), Math.max(-150, Math.min(150, e.movementY)), .0021); });
    c.addEventListener('pointerdown', e => { if (this.pris) { if (e.button === 0) this.prendre(this.vise()); return; } bas = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; try { c.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } });
    c.addEventListener('pointermove', e => { if (bas && !this.pris) { tourner(bas.x - e.clientX, bas.y - e.clientY, .0042); bas.x = e.clientX; bas.y = e.clientY; } });
    c.addEventListener('pointerup', e => { if (!bas) return; const clic = Math.hypot(e.clientX - bas.x0, e.clientY - bas.y0) < 6; bas = null; if (clic && !this.pris) { const b = c.getBoundingClientRect(), id = this.vise((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); if (id) this.prendre(id); else if (e.pointerType === 'mouse') this.entrer(); } }); c.addEventListener('pointercancel', () => { bas = null; });
    const SENS = { KeyW: 'av', ArrowUp: 'av', KeyS: 'ar', ArrowDown: 'ar', KeyA: 'g', KeyD: 'd', ArrowLeft: 'tg', ArrowRight: 'td', ShiftLeft: 'vite', ShiftRight: 'vite' };
    document.addEventListener('keydown', e => { if (!this.actif || !(this.pris || document.activeElement === c) || e.ctrlKey || e.metaKey || e.altKey) return; const s = SENS[e.code]; if (s) { this.touches[s] = true; U.entree.hidden = true; e.preventDefault(); return; }
      if (e.repeat) return; const id = this.vise(), ch = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (e.code === 'KeyE') this.prendre(id); else if (e.code === 'KeyF' && id) this.api.panne(id); else if (e.code === 'KeyM') this.son(); else if (ch) this.api.scenario(+ch[1] - 1); else if (e.code === 'Enter' && this.pris) this.api.suivant(); else return; e.preventDefault(); });
    document.addEventListener('keyup', e => { const s = SENS[e.code]; if (s) this.touches[s] = false; }); addEventListener('blur', () => { this.touches = {}; }); c.addEventListener('blur', () => { this.touches = {}; });
    let pd = null; const pad = e => { const b = U.pad.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); this.pad = [x / l, y / l]; U.stick.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; };
    U.pad.onpointerdown = e => { pd = e.pointerId; U.pad.setPointerCapture(pd); U.entree.hidden = true; pad(e); }; U.pad.onpointermove = e => { if (pd === e.pointerId) pad(e); }; U.pad.onpointerup = U.pad.onpointercancel = () => { pd = null; this.pad = [0, 0]; U.stick.style.transform = ''; };
  };
  P.prendre = function (id) { if (id === 'secteur') this.api.panne(id); else if (id) this.api.choisir(id === 'supervision' ? 'azure' : id); };
  P.vise = function (x, y) { const rc = this._rc = this._rc || new T.Raycaster(); rc.far = 9; rc.setFromCamera(new T.Vector2(x || 0, y || 0), this.cam); const h = rc.intersectObjects(this.cibles, false)[0]; this.vu = h && h.object; return h && h.object.userData.id || null; };
  P.libre = function (x, z) { return !this.murs.some(m => x > m[0] - RAYON && x < m[2] + RAYON && z > m[1] - RAYON && z < m[3] + RAYON); };
  P.aller = function (n) { const l = LIEUX[n]; if (!l) return; this.cam.position.set(l[0], OEIL, l[1]); this.cam.rotation.set(l[3], l[2], 0); this.vit.set(0, 0, 0); };
  P.piece = function () { const p = this.cam.position; return p.x < 0 ? 'Bâtiment A' : p.x > 7 ? 'Bâtiment B' : p.z > 5.5 ? 'Couloir' : p.z < 1.95 ? 'Salle serveurs, allée chaude' : 'Salle serveurs'; };
  P.marcher = function (dt) {
    const t = this.touches, av = (t.av ? 1 : 0) - (t.ar ? 1 : 0) - this.pad[1], co = (t.d ? 1 : 0) - (t.g ? 1 : 0) + this.pad[0], n = Math.max(1, Math.hypot(av, co)), v = t.vite ? 4.6 : 2.4, a = this.cam.rotation.y; this.cam.rotation.y += ((t.tg ? 1 : 0) - (t.td ? 1 : 0)) * dt * 1.9;
    const k = 1 - Math.exp(-dt * 11), vx = (-Math.sin(a) * av + Math.cos(a) * co) / n * v, vz = (-Math.cos(a) * av - Math.sin(a) * co) / n * v; this.vit.x += (vx - this.vit.x) * k; this.vit.z += (vz - this.vit.z) * k; const p = this.cam.position, x = p.x + this.vit.x * dt, z = p.z + this.vit.z * dt; if (this.libre(x, p.z)) p.x = x; else this.vit.x = 0; if (this.libre(p.x, z)) p.z = z; else this.vit.z = 0;
  };

  /* ---------- Son : synthétisé, coupé par défaut ---------- */
  P.son = function () {
    const S = this.S; if (S) { S.on = !S.on; } else { const A = new (window.AudioContext || window.webkitAudioContext)(), b = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const br = f => { const s = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; s.loop = true; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .8; g.gain.value = 0; s.connect(q).connect(g).connect(A.destination); s.start(); return g; }; this.S = { A, on: true, serv: br(420), clim: br(150), prochain: 0 }; }
    this.S.A[this.S.on ? 'resume' : 'suspend'](); this.ui.son.textContent = this.S.on ? 'Son activé' : 'Son coupé'; this.ui.son.setAttribute('aria-pressed', this.S.on);
  };
  P.bip = function (f, d, v, f2) { const A = this.S.A, o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.type = 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.linearRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(A.destination); o.start(t); o.stop(t + d); };
  P.ambiance = function (pause) {
    const S = this.S, e = this.sim.e; if (!S || !S.on) return; const p = this.cam.position, d = Math.hypot(p.x - 3.5, p.z - 2.4), pr = Math.min(1, 1.6 / Math.max(1, d)) * (this.piece().startsWith('Salle') ? 1 : .35), t = S.A.currentTime, muet = pause ? 0 : 1; S.serv.gain.setTargetAtTime(muet * pr * .09 * Math.min(1, e.watts / 900), t, .4); S.clim.gain.setTargetAtTime(muet * pr * .1 * ((e.up.clim1 ? .5 : 0) + (e.up.clim2 ? .5 : 0)), t, .4);
    if (muet && t > S.prochain) { if (e.incendie) { this.bip(620, .7, .05, 1050); S.prochain = t + .85; } else if (!e.secteur && (e.voie.A || e.voie.B)) { this.bip(1900, .12, .04 * pr); S.prochain = t + 2.4; } else S.prochain = t + .3; }
  };

  /* ---------- Raccord avec le simulateur ---------- */
  P.taille = function () { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? 82 : 66; this.cam.updateProjectionMatrix(); };
  P.couche = function (n, on) { this.couches[n] = on; };
  P.vue = function (n) { this.aller(VUES[n] || n); };
  P.sortir = function () { if (document.pointerLockElement === this.cv) document.exitPointerLock(); if (this.S && this.S.on) this.son(); };
  P.theme = function () { this.nuit = new T.Color(css('--scene')).getHSL({}).l < .3; const c = this.c = {}; ['data', 'pra', 'elec', 'froid', 'chaud', 'ok', 'ko', 'alerte'].forEach(k => c[k] = new T.Color(css('--' + k))); this.contour.material.color.copy(c.data); this.mCiel.color.set(this.nuit ? 0x14253d : 0xcfe6f7); this.cle = null; this.r.shadowMap.needsUpdate = true; };
  P.maj = function (sim, sel) {
    const e = sim.e, c = this.c, L = Sim.liens(sim); this.sim = sim; this.sel = sel;
    for (const id in this.liens) this.liens[id].forEach(l => { l.st = L[id]; const vis = l.fam === 'air' ? this.couches.air : l.fam === 'elec' ? this.couches.elec : this.couches.data, col = l.fam === 'air' ? (l.froid ? c.froid : c.chaud) : c[l.fam]; l.q.visible = vis && l.st === 'on'; l.q.material.color.copy(col); if (l.tube) { l.tube.visible = vis && l.st !== 'off'; l.tube.mat.color.copy(l.st === 'ko' ? c.ko : col).multiplyScalar(l.st === 'veille' ? .35 : .62); } });
    const lum = e.secteur && !e.morte, feu = e.incendie, k = Math.max(0, Math.min(1, (sim.temp - 25) / 25)) * (this.couches.temp ? 1 : 0), salle = this.cam.position.z < 5.5 && this.cam.position.x > 0 && this.cam.position.x < 7;
    this.hemi.intensity = lum ? (this.nuit ? 1.05 : 1.7) : (this.nuit ? .1 : .28); this.jour.intensity = lum ? (this.nuit ? 1.3 : 1.9) : 0; this.hemi.color.setRGB(1, 1 - k * .35 * salle, 1 - k * .5 * salle); this.mPave.color.set(lum ? 0xffffff : 0x20262b); this.plafonds.forEach(m => { m.material.emissiveIntensity = lum ? .32 : 0; });
    this.secours.forEach(l => { l.intensity = lum ? 0 : 1.5; }); this.torche.intensity = lum ? 0 : 16;
    const fg = this.scene.fog; if (feu && salle) { fg.near = .6; fg.far = 9; fg.color.set(0x2a1a12); } else { fg.near = 16; fg.far = 46; fg.color.set(0x0b1015); }
    ['ups1', 'ups2'].forEach(u => { const q = e.up[u] ? sim.batt[u] / Sim.BATT : 0, a = sim.autonomie(u), t = !e.up[u] ? 'Arrêt' : a == null ? Math.round(q * 100) + ' %' : Sim.duree(a), v = t + e.secteur; if (this.lcd[u].v === v) return; this.lcd[u].v = v; const g = this.lcd[u].g; g.fillStyle = e.up[u] ? (e.secteur ? '#0d3a55' : '#7a3d08') : '#0a0d10'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; POL(g, 56); g.textAlign = 'center'; g.fillText(t, 128, 58, 240); g.fillStyle = '#ffffff40'; g.fillRect(24, 84, 208, 22); g.fillStyle = q > .4 ? '#3fd07f' : q > .2 ? '#f0b04a' : '#ff5a50'; g.fillRect(24, 84, 208 * q, 22); this.lcd[u].needsUpdate = true; });
    const deg = Math.round(sim.temp) + ' °C'; if (this.thermo.v !== deg) { this.thermo.v = deg; const g = this.thermo.g; g.fillStyle = sim.temp >= 45 ? '#8d1613' : sim.temp >= 32 ? '#8a4b07' : '#0f3324'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; POL(g, 92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(deg, 128, 68); this.thermo.needsUpdate = true; }
    const chiffre = sim.vms.some(v => v.st === 'enc'), met = sim.svc.metier.st; ['batA', 'batB'].forEach(b => { this.mEcran[b].map = this.ecrans[!e.secteur ? 'off' : chiffre ? 'rancon' : met === 'azure' ? 'azure' : !e[b] ? 'reseau' : met === 'down' ? 'erreur' : 'ok']; });
    for (const id in this.objs) { const o = this.objs[id]; if (o.f) o.f.emissiveIntensity = e.morte ? 0 : .3; } if (e.morte !== this.brule) { this.brule = e.morte; for (const id in POS) this.objs[id].f.color.set(e.morte ? 0x3a322e : 0xffffff); }
    this.flammes.visible = this.coeurs.visible = this.fumee.visible = feu;
    const id = sel && this.objs[sel] ? sel : null; this.contour.visible = !!id || sel === 'baie1' || sel === 'baie2'; if (id) { const m = this.objs[id].m, g = m.geometry.parameters; this.contour.position.copy(m.position); this.contour.scale.set(g.width + .02, g.height + .02, g.depth + .03); } else if (this.contour.visible) { this.contour.position.set(sel === 'baie1' ? B1 : B2, 1.06, 2.4); this.contour.scale.set(.84, 2.16, 1.06); }
    this.murale(sim, chiffre); this.ui.lieu.textContent = this.piece(); this.ui.info.textContent = (feu ? 'Incendie' : !e.secteur ? 'Courant coupé' : Math.round(salle ? sim.temp : 21) + ' °C') + (this.pris ? ', Échap pour libérer la souris' : '');
  };
  P.murale = function (sim, chiffre) {
    const N = { ok: ['En service', '#3fd07f'], degrade: ['Secours local', '#e3bd3c'], azure: ['Servi par Azure', '#ff9a4a'], down: ['Interrompu', '#ff6b62'] }, h = Sim.heure(sim.t), j = sim.journal[0], cle = h + D.services.map(s => sim.svc[s.id].st).join() + (j && j.txt) + sim.vms.map(v => v.loc + v.st).join(); if (cle === this.mural.v) return; this.mural.v = cle;
    const g = this.mural.g; g.fillStyle = '#0d151d'; g.fillRect(0, 0, 1280, 720); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#e8eef3'; POL(g, 58); g.fillText('Supervision', 48, 78); g.textAlign = 'right'; g.fillText(h, 1232, 78);
    g.textAlign = 'left'; D.services.forEach((s, i) => { const y = 150 + i * 66, n = N[sim.svc[s.id].st]; g.fillStyle = '#17222d'; g.fillRect(48, y - 38, 720, 56); g.fillStyle = n[1]; g.fillRect(48, y - 38, 10, 56); g.fillStyle = '#e8eef3'; g.font = '500 32px Barlow, sans-serif'; g.fillText(s.nom, 80, y + 2, 400); g.fillStyle = n[1]; g.textAlign = 'right'; g.fillText(n[0], 748, y + 2); g.textAlign = 'left'; });
    g.fillStyle = '#17222d'; g.fillRect(800, 112, 432, 386); g.fillStyle = '#ff9a4a'; POL(g, 42); g.fillText('Azure, site de secours', 828, 164, 380); const V2 = sim.vms.filter(v => v.azure != null), S = { on: 'en service', failover: 'démarre', boot: 'démarre' }; V2.forEach((v, i) => { const la = v.loc === 'azure'; g.font = '500 29px Barlow, sans-serif'; g.fillStyle = la ? '#e8eef3' : '#8295a5'; g.fillText(v.nom, 828, 220 + i * 54); g.textAlign = 'right'; g.fillStyle = la ? (v.st === 'on' ? '#3fd07f' : '#ff9a4a') : '#8295a5'; g.fillText(la ? S[v.st] || 'arrêtée' : 'éteinte', 1204, 220 + i * 54); g.textAlign = 'left'; });
    if (j) { g.fillStyle = j.niveau === 'ko' ? '#5c1a1a' : j.niveau === 'pra' ? '#4a2a10' : '#143426'; g.fillRect(48, 544, 1184, 132); g.fillStyle = '#fff'; g.font = '500 34px Barlow, sans-serif'; const m = j.txt.split(' '); let l = '', y = 598, n = 0; m.forEach(w => { if (g.measureText(l + w).width > 1120 && n < 1) { g.fillText(l, 76, y); y += 46; n++; l = ''; } l += w + ' '; }); g.fillText(l, 76, y, 1130); } this.mural.needsUpdate = true;
  };
  P.image = function (ms, dt, bouge) {
    const s = this.sim; if (!s) return; this.marcher(dt); if (bouge) this.ph = (this.ph || 0) + dt; const ph = this.ph || 0, v = this._v = this._v || V(0, 0, 0), e = s.e;
    for (const id in this.liens) for (const l of this.liens[id]) { if (!l.q.visible) continue; const a = l.q.geometry.attributes.position; for (let i = 0; i < l.n; i++) { const u = (i / l.n + l.dec + ph * (l.fam === 'air' ? .55 : .7) / l.L) % 1; if (l.c) l.c.getPoint(u, v); else { const d = u * l.L; let k = 1; while (k < l.cum.length - 1 && l.cum[k] < d) k++; v.lerpVectors(l.p[k - 1], l.p[k], (d - l.cum[k - 1]) / (l.cum[k] - l.cum[k - 1] || 1)); } a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; }
    if (bouge) ['clim1', 'clim2'].forEach(c => { if (e.up[c]) this.objs[c].h.rotation.z -= dt * 9; });
    if (!this.tl || ms - this.tl > 90) { this.tl = ms; const c = this.c, k = this._k = this._k || new T.Color(); this.leds.forEach((l, i) => { const ok = l.id === 'secteur' ? e.secteur : l.id === 'fai1' || l.id === 'fai2' ? !s.pannes.has(l.id) && !e.morte : e.up[l.id], enc = ok && s.vms.some(x => x.loc === l.id && x.st === 'enc'); if (l.etat) k.copy(enc ? c.alerte : ok ? c.ok : c.ko); else if (!ok) k.set(0x0a0d0f); else k.copy(enc ? c.ko : i % 5 ? c.ok : c.elec).multiplyScalar(!bouge || Math.sin(ms * .013 + l.ph * 7) + Math.sin(ms * .0047 * (1 + l.ph % 1)) > .1 ? 1 : .13); this.dio.setColorAt(i, k); }); this.dio.instanceColor.needsUpdate = true;
      const id = this.vise(), n = this.ui, q = id && (D.equip[id] || D.baies[id]); n.cible.hidden = !id || !n.entree.hidden; if (id) { n.cb.textContent = q ? q.nom : id === 'secteur' ? 'Tableau électrique' : 'Écran de supervision'; n.cs.textContent = id === 'secteur' ? (e.secteur ? 'Clic : couper le courant' : 'Clic : rétablir le courant') : id === 'supervision' ? 'État en direct des services' : 'Clic : specs' + (this.api.estPanne(id) ? (s.pannes.has(id) ? ', F : réparer' : ', F : mettre en panne') : ''); } n.mire.classList.toggle('sur', !!id); this.ambiance(!bouge); }
    const feu = e.incendie; this.feu.intensity = feu ? 22 + 7 * Math.sin(ms / 60) + 5 * Math.sin(ms / 23) : 0; if (!e.secteur || e.morte) this.secours[0].intensity = feu ? 3 + 3 * Math.sin(ms / 220) : 1.5; this.secours[0].color.set(feu ? 0xff2a1a : 0xffb27a);
    if (feu) [[this.flammes, 1.9, .7], [this.coeurs, 1.1, .5], [this.fumee, 0, 0]].forEach(([p, h, w], j) => { const a = p.geometry.attributes.position; p.g.forEach((q, i) => { if (bouge) q.t = (q.t + dt * q.v * (j === 2 ? .12 : .75)) % 1; if (j === 2) a.setXYZ(i, B2 + (q.x - .5) * (1 + q.t * 6) - q.t * .8, 2 + q.t * .75, 2.6 + (q.z - .5) * (1 + q.t * 4)); else { const s1 = 1 - q.t * .7; a.setXYZ(i, B2 + (q.x - .5) * 1.1 * s1 + Math.sin(ms / 190 + i) * .05, .35 + q.t * h * (1 + q.v * .3), 2.95 + (q.z - .5) * w * s1); } }); a.needsUpdate = true; });
    if (this.r.shadowMap.needsUpdate !== true && this.premier !== 3) { this.premier = (this.premier || 0) + 1; this.r.shadowMap.needsUpdate = true; } this.r.render(this.scene, this.cam);
  };
  window.Visite = Visite;
})();
