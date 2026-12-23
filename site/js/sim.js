/* Moteur de simulation. Aucun accès à la page : il se teste seul avec Node.
   Le temps est compté en minutes simulées. */
(function (root) {
  const D = root.DATA;
  const BATT = 500, DEBUT = 600; /* Wh par onduleur ; départ à 10 h 00 */
  const T = { consigne: 22, alerte: 32, arret: 45, pente: 0.4, boot: 5, local: 15, sansVeeam: 45, decision: 10, enquete: 20, enqueteTard: 180, retour: 30, copieTard: 1440 };
  const SALLE = ['r1', 'r2', 'fw1', 'fw2', 'l3a', 'l3b', 'l2a', 'l2b', 'hv1', 'hv2', 'cam', 'bkp', 'sbk'];
  const RANCON = ['rancon', 'rancontard'];

  function heure(t) { const m = Math.floor(t + DEBUT), j = Math.floor(m / 1440); const h = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); return j ? 'J+' + j + ' ' + h : h; }
  function duree(m) { m = Math.round(m); if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; if (h >= 48) return Math.round(h / 24) + ' j'; return h + ' h' + (r ? ' ' + String(r).padStart(2, '0') : ''); }

  function Sim() { this.listeners = []; this.auto = true; this.reset(true); }
  const P = Sim.prototype;

  P.reset = function () {
    this.t = 0; this.pannes = new Set(); this.batt = { ups1: BATT, ups2: BATT }; this.temp = 22; this.surchauffe = false;
    this.cout = 0; this.journal = []; this.retourEta = null; this.prev = {};
    this.vms = D.vms.map(v => ({ ...v, loc: v.home, st: 'on', eta: 0, downAt: null, repl: 0, sauv: v.crit ? 0 : -720, perte: 0 }));
    this.hist = {}; this.svc = {}; D.services.forEach(s => { this.svc[s.id] = { st: 'ok', depuis: null, arret: 0, perte: null, raison: '' }; });
    this.calcul(); this.log('Fonctionnement normal.', 'ok');
  };
  P.log = function (txt, niveau) { this.journal.unshift({ t: this.t, heure: heure(this.t), txt, niveau: niveau || 'info' }); if (this.journal.length > 200) this.journal.pop(); };
  P.vm = function (id) { return this.vms.find(v => v.id === id); };

  P.nomPanne = function (id) { for (const g of D.pannes) for (const i of g.items) if (i[0] === id) return i[1]; return id; };
  P.basculerPanne = function (id) {
    if (this.pannes.has(id)) {
      this.pannes.delete(id); this.log('Réparé : ' + this.nomPanne(id) + '.', 'ok');
      if (id === 'incendie' || id === 'site') { this.temp = 24; this.surchauffe = false; this.batt = { ups1: BATT, ups2: BATT }; } /* salle remise en état */
      if (RANCON.includes(id)) this.vms.forEach(v => { if (v.st === 'enc') { v.st = 'boot'; v.eta = this.t + T.boot; } });
    } else {
      this.pannes.add(id); this.log('Incident : ' + this.nomPanne(id) + '.', 'ko');
      if (RANCON.includes(id)) this.vms.forEach(v => { if (v.loc !== 'azure' && v.st === 'on') { v.st = 'enc'; v.downAt = this.t; } });
    }
    this.calcul(); this.services(0);
  };
  P.scenario = function (liste) { this.reset(); liste.forEach(p => this.basculerPanne(p)); };

  /* État instantané des équipements et des liens. */
  P.calcul = function () {
    const p = this.pannes, site = p.has('site'), morte = site || p.has('incendie'), secteur = !p.has('secteur') && !site;
    const voie = { A: !morte && !p.has('ups1') && (secteur || this.batt.ups1 > 0), B: !morte && !p.has('ups2') && (secteur || this.batt.ups2 > 0) };
    const up = {};
    SALLE.forEach(id => { const e = D.equip[id]; const serveur = e.baie === 2; up[id] = !morte && !p.has(id) && e.voie.split('').some(v => voie[v]) && !(serveur && this.surchauffe); });
    up.ups1 = voie.A; up.ups2 = voie.B;
    up.clim1 = secteur && !morte && !p.has('clim1'); up.clim2 = secteur && !morte && !p.has('clim2');
    up.batA = secteur; up.batB = secteur; up.rplk = secteur && !p.has('rplk'); up.azure = !p.has('azure');
    const l3 = up.l3a || up.l3b, l2 = up.l2a || up.l2b, fw = up.fw1 || up.fw2, coeur = l3 && l2;
    const voie1 = up.r1 && !p.has('fai1'), voie2 = up.r2 && !p.has('fai2'), internet = (voie1 || voie2) && coeur && fw;
    this.e = {
      secteur, voie, up, morte, site, l2, coeur, fw, internet, fai1: voie1 && coeur && fw, fai2: voie2 && coeur && fw && !voie1, fai2pret: voie2,
      batA: up.batA && coeur, batB: up.batB && coeur && !p.has('fibreB'), incendie: p.has('incendie'), rancon: RANCON.some(x => p.has(x)),
      sauvegarde: up.bkp && up.sbk && l2 && !this.vms.some(v => v.st === 'enc'), azureActif: this.vms.some(v => v.loc === 'azure')
    };
    const e = this.e;
    e.copieB = e.sauvegarde && e.batB && up.rplk; e.blob = e.sauvegarde && internet && up.azure;
    e.asr = internet && up.azure && this.vms.some(v => v.crit && v.loc !== 'azure' && v.st === 'on');
    e.nomades = (internet && !site) || (up.azure && this.vms.some(v => v.crit && v.loc === 'azure' && v.st === 'on'));
    let w = 0; SALLE.forEach(id => { if (up[id]) w += D.equip[id].w; }); e.watts = w;
  };

  P.basculerAzure = function (cause) {
    if (!this.e.up.azure) { this.log('Bascule impossible : Azure est injoignable.', 'ko'); return false; }
    const infecte = this.vms.some(v => v.crit && v.st === 'enc');
    if (infecte) { this.log('Bascule refusée : Azure Site Recovery a aussi répliqué les fichiers chiffrés. Restaurer une copie immuable.', 'ko'); return false; }
    let n = 0;
    this.vms.forEach(v => {
      if (v.loc === 'azure' || !v.azure) return;
      const vivant = v.st === 'on' && this.e.up[v.loc];
      if (!v.crit && vivant && this.e.coeur) return; /* inutile de déplacer un service secondaire qui marche */
      if (v.downAt == null) v.downAt = this.t;
      const ref = v.crit ? v.repl : v.sauv; v.perte = vivant && this.e.internet ? 0 : Math.max(0, v.downAt - ref);
      v.loc = 'azure'; v.st = 'failover'; v.eta = this.t + v.azure; n++;
    });
    if (n) this.log((cause || 'Bascule déclarée') + ' : démarrage des VM de reprise dans Azure, annuaire en premier.', 'pra');
    this.calcul(); this.services(0); return n > 0;
  };
  P.restaurer = function () {
    const src = this.e.up.bkp ? 'SN BKP' : this.e.up.rplk ? 'SN RPLK' : this.e.up.azure ? 'Azure Blob' : null;
    const local = src === 'SN BKP', tard = this.pannes.has('rancontard');
    /* Minutes après la décision : contrôle, démarrage depuis la sauvegarde SSD, vérification. */
    const ordre = { dc1: 25, dc2: 40, metier: 55, fic: 110, infra: 240, superv: 240 };
    const facteur = (tard ? 2 : 1) * (local ? 1 : 3), plus = this.e.up.sbk ? 0 : T.sansVeeam;
    const cibles = this.vms.filter(v => v.st === 'enc'); if (!cibles.length) return false;
    if (!src) { this.log('Aucune copie immuable accessible.', 'ko'); return false; }
    cibles.forEach(v => { v.st = 'immuable'; v.eta = this.t + ordre[v.id] * facteur + plus; v.perte = Math.max(v.downAt - v.sauv, local ? 0 : 720, tard ? T.copieTard : 0); });
    this.log('Restauration d\'une copie saine depuis ' + src + (tard ? ', antérieure de 24 h à l\'attaque visible.' : local ? ', la dernière avant l\'attaque.' : ', plus ancienne et plus lente que SN BKP.'), 'pra'); this.calcul(); this.services(0); return true;
  };
  P.peutRentrer = function () { const e = this.e; return e.azureActif && e.coeur && (e.up.hv1 || e.up.hv2) && e.internet && this.retourEta == null && !this.vms.some(v => v.st === 'failover' && v.crit); };
  P.retourSite = function () { if (!this.peutRentrer()) return false; this.retourEta = this.t + T.retour; this.log('Synchronisation inverse vers le site, sans arrêt des utilisateurs.', 'pra'); return true; };

  P.step = function (dt) { while (dt > 0) { const d = Math.min(dt, 1); this.pas(d); dt -= d; } };
  P.pas = function (dt) {
    this.t += dt; const e = this.e, t = this.t, p = this.pannes;
    /* Batteries : la charge se partage entre les onduleurs en service. */
    const actifs = ['ups1', 'ups2'].filter(u => e.up[u]);
    ['ups1', 'ups2'].forEach(u => {
      if (e.morte || p.has(u)) return;
      if (e.secteur) this.batt[u] = Math.min(BATT, this.batt[u] + BATT / 240 * dt);
      else if (this.batt[u] > 0) { const av = this.batt[u]; this.batt[u] = Math.max(0, av - e.watts / Math.max(1, actifs.length) / 60 * dt); if (av > BATT * .2 && this.batt[u] <= BATT * .2) this.log(D.equip[u].nom + ' : moins de 20 % de batterie.', 'ko'); if (this.batt[u] === 0) this.log(D.equip[u].nom + ' : batterie vide.', 'ko'); }
    });
    /* Température de la salle. */
    const av = this.temp;
    if (e.incendie) this.temp = Math.min(90, this.temp + 6 * dt);
    else {
      const clims = (e.up.clim1 ? 1 : 0) + (e.up.clim2 ? 1 : 0);
      if (clims) { const cible = clims === 2 ? T.consigne : 25; this.temp += (cible - this.temp) * Math.min(1, .12 * dt); }
      else this.temp += (T.pente * e.watts / 1480 - (this.temp - 22) * .005) * dt; /* chaleur produite moins pertes par les murs */
    }
    if (av < T.alerte && this.temp >= T.alerte) this.log('Salle à ' + T.alerte + ' °C : alerte de température.', 'ko');
    if (!this.surchauffe && this.temp >= T.arret) { this.surchauffe = true; if (!e.incendie) this.log('Salle à ' + T.arret + ' °C : les serveurs se coupent pour se protéger.', 'ko'); }
    if (this.surchauffe && this.temp < 30) { this.surchauffe = false; this.log('Température redescendue : les serveurs peuvent redémarrer.', 'ok'); }
    this.calcul(); const n = this.e;

    this.vms.forEach(v => {
      if (v.st === 'enc') return;
      if (v.st === 'immuable') { if (t >= v.eta && n.up[v.loc]) { v.st = 'on'; v.downAt = null; v.repl = v.sauv = t; } return; }
      if (v.loc === 'azure') {
        if (!n.up.azure) { if (v.st === 'on') { v.st = 'off'; v.downAt = t; } if (v.st === 'failover') v.eta += dt; return; }
        if (v.st === 'off') { v.st = 'failover'; v.eta = t + T.boot; }
        if (v.st === 'failover' && t >= v.eta) { v.st = 'on'; v.downAt = null; this.log(v.nom + ' fonctionne dans Azure.', 'pra'); }
        return;
      }
      const autre = v.home === 'hv1' ? 'hv2' : 'hv1';
      if (v.st !== 'off' && !n.up[v.loc]) { if (v.downAt == null) v.downAt = t; v.st = 'off'; }
      if (v.st === 'off') {
        if (n.up[v.home]) { v.loc = v.home; v.st = 'boot'; v.eta = t + T.boot; v.perte = 0; }
        else if (n.up[autre] && n.up.bkp && n.l2) { v.loc = autre; v.st = 'restore'; v.eta = t + (n.up.sbk ? T.local : T.sansVeeam); v.perte = Math.max(0, v.downAt - v.sauv); }
      } else if (v.st === 'boot' && t >= v.eta) { v.st = 'on'; v.downAt = null; }
      else if (v.st === 'restore' && t >= v.eta) { v.st = 'on'; v.downAt = null; this.log(v.nom + ' restaurée sur ' + D.equip[v.loc].nom + ' par Veeam.', 'ok'); }
      else if (v.st === 'on' && v.loc !== v.home && n.up[v.home]) { v.loc = v.home; this.log(v.nom + ' revient sur ' + D.equip[v.home].nom + ' sans arrêt.', 'ok'); }
    });
    this.calcul(); const f = this.e;
    this.vms.forEach(v => {
      if (v.st !== 'on' || v.loc === 'azure') return;
      if (v.crit && f.asr) v.repl = Math.max(v.repl, Math.floor(t / 5) * 5);
      if (f.sauvegarde) { if (v.crit) v.sauv = Math.max(v.sauv, Math.floor(t / 15) * 15); else v.sauv = Math.max(v.sauv, Math.floor((t - 720) / 1440) * 1440 + 720); }
    });

    if (this.retourEta != null) {
      if (!(f.coeur && (f.up.hv1 || f.up.hv2) && f.internet)) { this.retourEta = null; this.log('Retour sur site interrompu : le site n\'est plus prêt.', 'ko'); }
      else if (t >= this.retourEta) { this.retourEta = null; this.vms.forEach(v => { if (v.loc === 'azure') { v.loc = f.up[v.home] ? v.home : (v.home === 'hv1' ? 'hv2' : 'hv1'); v.st = 'boot'; v.eta = t + T.boot; v.downAt = t; v.perte = 0; v.repl = v.sauv = t; } }); this.log('Bascule retour vers le site, coupure de quelques minutes.', 'pra'); }
    }
    const h = this.vms.filter(v => v.crit && v.loc === 'azure' && v.st === 'on').length; this.cout += h / 3 * D.tarifs.bascule * dt / 60;
    this.calcul(); this.services(dt);
    if (this.auto) this.pilote();
  };

  P.services = function (dt) {
    const e = this.e, vm = id => this.vm(id);
    const joign = v => v.st === 'on' && (v.loc === 'azure' ? e.up.azure : e.coeur);
    const motif = v => v.st === 'enc' ? 'Fichiers chiffrés' : v.st === 'immuable' ? 'Restauration d\'une copie saine' : v.st === 'failover' ? 'Démarrage dans Azure' : v.st === 'restore' ? 'Restauration par Veeam' : v.st === 'boot' ? 'Redémarrage' : v.st === 'on' ? 'Réseau coupé' : 'Serveur arrêté';
    const res = {}, a = vm('dc1'), b = vm('dc2'), ad = joign(a) || joign(b);
    res.ad = ad ? (joign(a) && joign(b) ? ['ok', ''] : joign(a) && a.loc === 'azure' ? ['azure', 'Servi par Azure'] : ['degrade', 'Un seul contrôleur']) : ['down', motif(a)];
    [['metier', 'metier'], ['fichiers', 'fic'], ['infra', 'infra'], ['superv', 'superv']].forEach(([s, id]) => {
      const v = vm(id);
      if (!joign(v)) res[s] = ['down', motif(v)];
      else if (!ad && s !== 'superv') res[s] = ['down', 'Annuaire absent'];
      else res[s] = v.loc === 'azure' ? ['azure', 'Servi par Azure'] : v.loc !== v.home ? ['degrade', 'Sur l\'hôte de secours'] : ['ok', ''];
    });
    res.cam = e.up.cam && e.coeur ? ['ok', ''] : ['down', e.up.cam ? 'Réseau coupé' : 'Serveur arrêté'];
    const src = { ad: 'dc1', metier: 'metier', fichiers: 'fic', infra: 'infra', superv: 'superv' };
    D.services.forEach(d => {
      const s = this.svc[d.id], [st, raison] = res[d.id];
      if (st === 'down') { if (s.st !== 'down') { s.depuis = this.t; s.arret = 0; s.perte = null; if (dt || this.pannes.size) this.log(d.nom + ' : service interrompu.', 'ko'); } s.arret = this.t - s.depuis; if (s.arret > d.rto && !s.depasse) { s.depasse = true; this.log(d.nom + ' : objectif de reprise dépassé (' + duree(d.rto) + ').', 'ko'); } }
      else if (s.st === 'down') { s.arret = this.t - s.depuis; s.perte = src[d.id] ? vm(src[d.id]).perte : null; s.depasse = false; const okT = s.arret <= d.rto, okP = d.rpo == null || s.perte == null || s.perte <= d.rpo; this.log(d.nom + ' rétabli après ' + duree(s.arret) + (s.perte ? ', ' + duree(s.perte) + ' de données perdues' : '') + '. ' + (okT && okP ? 'Objectifs tenus.' : !okT ? 'RTO dépassé.' : 'RPO dépassé.'), okT && okP ? 'ok' : 'ko'); }
      const h = this.hist[d.id] = this.hist[d.id] || [[0, 'ok']]; if (h[h.length - 1][1] !== st) h.push([this.t, st]);
      s.st = st; s.raison = raison;
    });
  };

  /* Pilote automatique : applique les procédures du livrable. */
  P.pilote = function () {
    const crit = ['ad', 'metier', 'fichiers'], bas = crit.filter(s => this.svc[s].st === 'down');
    if (!bas.length) return;
    if (this.vms.some(v => v.st === 'enc')) { const v = this.vms.find(x => x.st === 'enc'); if (this.t - v.downAt >= (this.pannes.has('rancontard') ? T.enqueteTard : T.enquete)) this.restaurer(); return; }
    if (this.vms.some(v => v.crit && ['boot', 'restore', 'failover', 'immuable'].includes(v.st))) return;
    if (!this.e.up.azure || !this.vms.some(v => v.crit && v.loc !== 'azure')) return;
    if (bas.some(s => this.svc[s].arret >= T.decision)) this.basculerAzure('Décision après 10 min d\'arrêt');
  };

  P.autonomie = function (u) { if (this.e.secteur || !this.e.up[u]) return null; const n = ['ups1', 'ups2'].filter(x => this.e.up[x]).length; return this.batt[u] / (Math.max(1, this.e.watts) / n) * 60; };
  P.tempEquip = function (id) { if (!this.e.up[id]) return this.temp; const plus = { hv1: 21, hv2: 17, cam: 14, bkp: 12, sbk: 14, ups1: 8, ups2: 8 }; return this.temp + (plus[id] != null ? plus[id] : 10); };
  P.rapport = function () {
    const L = ['Rapport d\'essai du PRA', 'Heure simulée : ' + heure(this.t), 'Incidents actifs : ' + ([...this.pannes].map(x => this.nomPanne(x)).join(', ') || 'aucun'), '', 'Services'];
    D.services.forEach(d => { const s = this.svc[d.id]; L.push('- ' + d.nom + ' : ' + ({ ok: 'normal', degrade: 'en secours local', azure: 'servi par Azure', down: 'interrompu' })[s.st] + ', dernier arrêt ' + duree(s.arret) + ', objectif ' + duree(d.rto) + (s.perte ? ', données perdues ' + duree(s.perte) : '')); });
    L.push('', 'Coût des VM Azure : ' + this.cout.toFixed(2).replace('.', ',') + ' €', '', 'Journal'); this.journal.slice().reverse().forEach(j => L.push(j.heure + '  ' + j.txt)); return L.join('\n');
  };
  /* État de chaque lien, partagé par les vues 2D et 3D : on, veille, ko ou off. */
  Sim.liens = function (sim) {
    const e = sim.e, u = e.up, p = sim.pannes, st = (ok, veille) => ok ? 'on' : veille ? 'veille' : 'ko', repli = sim.vms.some(v => v.loc === 'azure' && v.st === 'failover'), crit = sim.vms.some(v => v.crit && v.loc === 'azure' && v.st === 'on');
    return {
      fai1: st(e.fai1), fai2: st(e.fai2, e.fai2pret), neta: st(u.l3a && u.l2a), netb: st(u.l3b && u.l2b),
      hv1: st(u.hv1 && e.l2), hv2: st(u.hv2 && e.l2), cam: st(u.cam && e.l2), bkp: st(u.bkp && e.l2), sbk: st(u.sbk && e.l2), sauv: st(e.sauvegarde), pilote: st(e.sauvegarde),
      batA: st(e.batA), batB: st(e.batB), copie: st(e.copieB), blob: st(e.blob), asr: crit || repli ? 'off' : st(e.asr),
      nomades: st(e.internet && !e.site, e.azureActif), nomazure: crit ? 'on' : 'off', vpn: e.azureActif && e.internet ? 'on' : 'off', demarre: repli ? 'on' : 'off', restaure: sim.vms.some(v => v.loc === 'azure' && !v.crit && v.st === 'failover') ? 'on' : 'off',
      sect1: st(e.secteur && !p.has('ups1') && !e.morte), sect2: st(e.secteur && !p.has('ups2') && !e.morte), sectc1: st(u.clim1), sectc2: st(u.clim2), sectb: st(e.secteur), voieA: st(e.voie.A), voieB: st(e.voie.B),
      froid1: u.clim1 ? 'on' : 'off', froid2: u.clim2 ? 'on' : 'off', chaud1: e.watts > 0 && u.clim1 ? 'on' : 'off', chaud2: e.watts > 0 && u.clim2 ? 'on' : 'off'
    };
  };
  Sim.duree = duree; Sim.heure = heure; Sim.BATT = BATT; Sim.T = T; root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
