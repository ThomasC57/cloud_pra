/* Composants internes des appareils : specs constructeur, mesures simulées, effet d'une panne.
   Les charges et températures sont des estimations calculées depuis l'état du simulateur. */
(function (root) {
  const D = root.DATA, C = {};
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), pc = v => Math.round(v * 100) + ' %', go = v => v >= 1000 ? (v / 1000).toFixed(2).replace('.', ',') + ' To' : Math.round(v) + ' Go';
  const onde = (t, g) => (Math.sin(t * .9 + g) + Math.sin(t * .37 + g * 2.3) + Math.sin(t * 2.1 + g * 1.7)) / 3;
  const USAGE = { dc1: .12, dc2: .12, metier: .5, fic: .3, infra: .1, superv: .3 };

  const CPU = {
    xeon4: { nom: 'Intel Xeon Silver 4514Y', court: 'Xeon Silver 4514Y', coeurs: 16, fils: 32, watts: 150, specs: [['Cœurs', '16 cœurs, 32 threads'], ['Fréquence', '2,0 GHz, 3,4 GHz au maximum'], ['Cache', '30 Mo'], ['Mémoire gérée', 'DDR5-4400 ECC'], ['Puissance', '150 W']] },
    xeonE: { nom: 'Intel Xeon E-2400, 8 cœurs', court: 'Xeon E-2400', coeurs: 8, fils: 16, watts: 80, specs: [['Cœurs', '8 cœurs, 16 threads'], ['Fréquence', '2,6 à 3,2 GHz selon le modèle retenu'], ['Turbo', '5,2 à 5,6 GHz selon le modèle'], ['Cache', '24 Mo'], ['Puissance', '65 à 95 W selon le modèle']] },
    ryzen: { nom: 'AMD Ryzen Embedded V1780B', court: 'Ryzen V1780B', coeurs: 4, fils: 8, watts: 45, specs: [['Cœurs', '4 cœurs, 8 threads'], ['Fréquence', '3,35 GHz, 3,6 GHz au maximum'], ['Puissance', '45 W'], ['Chiffrement', 'Accéléré par le processeur']] }
  };
  /* disques : [nombre, type, nom, taille en Go]. Les emplacements vides complètent la façade. */
  const M = {
    hv1: { genre: 'serveur', cpu: 'xeon4', ram: [4, 32, 16], disques: [[2, 'sys', 'SSD 480 Go', 480], [4, 'ssd', 'SSD 3,84 To', 3840]], baies: 8, blocs: 2, raid: true },
    cam: { genre: 'serveur', cpu: 'xeonE', ram: [2, 16, 4], disques: [[4, 'hdd', 'Disque 8 To', 8000]], baies: 4, blocs: 2, raid: true },
    sbk: { genre: 'serveur', cpu: 'xeonE', ram: [2, 16, 4], disques: [[2, 'sys', 'SSD 480 Go', 480]], baies: 4, blocs: 2 },
    bkp: { genre: 'nas', cpu: 'ryzen', ram: [1, 16, 2], disques: [[2, 'ssd', 'SSD 3,84 To', 3840], [6, 'hdd', 'Disque 8 To', 8000]], baies: 12, blocs: 2 },
    rplk: { genre: 'nas', cpu: 'ryzen', ram: [1, 16, 2], disques: [[6, 'hdd', 'Disque 8 To', 8000]], baies: 12, blocs: 1 },
    ups1: { genre: 'onduleur' }, r1: { genre: 'reseau' }
  };
  M.hv2 = M.hv1; M.ups2 = M.ups1; ['r2', 'fw1', 'fw2', 'l3a', 'l3b', 'l2a', 'l2b'].forEach(i => { M[i] = M.r1; });

  const vms = (s, id) => s.vms.filter(v => v.loc === id && v.st !== 'off'), actives = (s, id) => s.vms.filter(v => v.loc === id && v.st === 'on'), som = (l, k) => l.reduce((a, v) => a + v[k], 0);
  const marche = (s, id) => !!s.e.up[id], chauffe = (s, id) => id === 'rplk' ? 30 : s.tempEquip(id);
  function charge(s, id) {
    if (!marche(s, id)) return 0; const t = s.t, g = id.charCodeAt(0) + id.charCodeAt(id.length - 1), restaure = s.vms.some(v => v.st === 'immuable' || v.st === 'restore'); let c;
    if (id === 'hv1' || id === 'hv2') { c = .03 + vms(s, id).reduce((a, v) => a + v.cpu * (v.st === 'enc' ? .95 : v.st === 'on' ? USAGE[v.id] : .8), 0) / 32 * 1.6; }
    else c = id === 'cam' ? .36 : id === 'sbk' ? (restaure ? .7 : .07) : restaure && id === 'bkp' ? .82 : id === 'bkp' ? .22 : .15;
    return borne(c * (1 + .22 * onde(t, g)), .01, .99);
  }
  C.charge = charge; C.modele = id => M[id] || null; C.cpu = id => M[id] && CPU[M[id].cpu];

  const arret = [['État', null, 'Appareil arrêté']], etat = (s, id, ok) => ['État', null, marche(s, id) ? ok || 'Normal' : 'Appareil arrêté'], RELAIS = { hv1: 'Le serveur s\'arrête. Veeam redémarre ses machines virtuelles sur SRV-HV2.', hv2: 'Le serveur s\'arrête. Veeam redémarre ses machines virtuelles sur SRV-HV1.', cam: 'L\'enregistrement des caméras s\'arrête. Les images ne sont pas copiées ailleurs.', sbk: 'Les sauvegardes s\'arrêtent, la production continue. On réinstalle Veeam et on rebranche le dépôt.', bkp: 'La production continue. La réplique du bâtiment B et la copie Azure restent disponibles.', rplk: 'La production continue. SN BKP et la copie Azure restent disponibles.' };

  C.liste = function (id) {
    const m = M[id]; if (!m) return []; const e = D.equip[id], sp = n => (e.specs.find(x => x[0] === n) || [])[1], L = [];
    if (m.genre === 'reseau') return [
      { id: 'puce', nom: 'Puce réseau', titre: 'Puce de commutation', specs: [['Rôle', e.role], ['Modèle', 'À choisir avec l\'intégrateur']], si: 'L\'appareil s\'arrête et son jumeau prend le relais : ' + sp('Redondance') + '.', mesures: s => [etat(s, id, 'Trafic normal'), ['Température', marche(s, id) ? (chauffe(s, id) + 14) / 100 : 0, Math.round(chauffe(s, id) + (marche(s, id) ? 14 : 0)) + ' °C']] },
      { id: 'ports', nom: 'Ports', titre: 'Ports réseau', specs: [['Redondance', sp('Redondance')], ['Débit', 'À fixer avec le modèle']], si: 'On rebranche le câble sur un port libre. Les liens importants sont doublés sur l\'autre appareil.', mesures: s => [etat(s, id, 'Liens actifs')] },
      { id: 'vent', nom: 'Ventilateurs', titre: 'Ventilateurs', specs: [['Sens', 'De l\'avant vers l\'arrière']], si: 'L\'appareil chauffe, puis se coupe. Son jumeau prend le relais.', mesures: s => [etat(s, id, 'En rotation'), ['Air entrant', s.temp / 50, Math.round(s.temp) + ' °C']] },
      { id: 'alim', nom: 'Alimentation', titre: 'Bloc d\'alimentation', specs: [['Voie électrique', 'Voie ' + e.voie + ' seule'], ['Puissance estimée', e.w + ' W']], si: 'L\'appareil s\'arrête. Son jumeau est branché sur l\'autre voie, donc le réseau continue.', mesures: s => [etat(s, id, 'Alimenté'), ['Puissance', null, (marche(s, id) ? e.w : 0) + ' W']] }];
    if (m.genre === 'onduleur') { const q = s => marche(s, id) ? s.batt[id] / 500 : 0, n = s => ['ups1', 'ups2'].filter(x => s.e.up[x]).length || 1, w = s => marche(s, id) ? s.e.watts / n(s) : 0; return [
      { id: 'batterie', nom: 'Batteries', titre: 'Modules de batterie', specs: [['Capacité simulée', '500 Wh'], ['Autonomie', sp('Autonomie')], ['Modèle', 'À choisir avec l\'intégrateur']], si: 'L\'onduleur ne tient plus la coupure. L\'autre onduleur porte seul les deux baies, 19 minutes environ.', mesures: s => [['Charge', q(s), pc(q(s))], ['Autonomie', null, !marche(s, id) ? 'Arrêt' : s.autonomie(id) != null ? root.Sim.duree(s.autonomie(id)) : 'Sur secteur']] },
      { id: 'onduleur', nom: 'Convertisseur', titre: 'Convertisseur de courant', specs: [['Rôle', 'Transforme le courant des batteries pour les baies'], ['Sortie', e.role]], si: 'Une voie est coupée. Les serveurs ont deux blocs d\'alimentation et restent allumés sur l\'autre voie.', mesures: s => [['Puissance fournie', null, Math.round(w(s)) + ' W'], etat(s, id, s.e.secteur ? 'Sur secteur' : 'Sur batterie')] },
      { id: 'carte', nom: 'Contrôle', titre: 'Carte de contrôle', specs: [['Rôle', 'Prévient la supervision et déclenche l\'arrêt propre des serveurs']], si: 'L\'onduleur protège encore, mais il ne prévient plus : contrôle à prévoir dans les tests.', mesures: s => [etat(s, id, 'Surveillance active')] }]; }

    const c = CPU[m.cpu], hv = id === 'hv1' || id === 'hv2', cap = m.ram[0] * m.ram[1], occ = s => marche(s, id) ? (hv ? (som(vms(s, id), 'ram') + 6) / cap : id === 'cam' ? .55 : id === 'sbk' ? .35 : .4) * (hv ? 1 : 1 + .05 * onde(s.t, 3)) : 0;
    L.push({ id: 'cpu', nom: 'Processeur', titre: c.nom, coeurs: c.coeurs, graphe: 'Charge', specs: c.specs.concat(hv ? [['Rôle', 'Fait tourner les machines virtuelles']] : []), si: RELAIS[id],
      mesures: s => { if (!marche(s, id)) return arret; const x = charge(s, id), r = [['Charge', x, pc(x)], ['Température', (chauffe(s, id) + 8 + x * 26) / 100, Math.round(chauffe(s, id) + 8 + x * 26) + ' °C'], ['Puissance', .2 + x * .8, Math.round(c.watts * (.2 + x * .8)) + ' W']]; if (hv) { const v = som(vms(s, id), 'cpu'); r.push(['Cœurs virtuels', v / c.fils, v + ' attribués pour ' + c.fils + ' threads']); } return r; },
      detail: s => marche(s, id) ? Array.from({ length: c.coeurs }, (_, i) => borne(charge(s, id) * (1 + .75 * onde(s.t * 1.7, i * 2.1)), .01, 1)) : Array(c.coeurs).fill(0) });
    L.push({ id: 'ram', nom: 'Mémoire', titre: sp('Mémoire'), graphe: 'Occupation', specs: [['Barrettes', m.ram[0] + ' × ' + m.ram[1] + ' Go'], ...(m.genre === 'nas' ? [['Type', 'DDR4 ECC'], ['Maximum', '32 Go']] : [['Type', 'DDR5 ECC'], ['Vitesse', m.cpu === 'xeon4' ? 'Jusqu\'à 4 400 MT/s' : 'Jusqu\'à 4 800 MT/s']])], si: 'La mémoire ECC corrige seule les petites erreurs. Une barrette morte arrête le serveur le temps de la remplacer.',
      mesures: s => { if (!marche(s, id)) return arret; const x = occ(s), r = [['Occupation', x, go(x * cap) + ' sur ' + cap + ' Go']]; if (hv) { const tout = som(D.vms, 'ram') + 6; r.push(['Si l\'autre hôte tombe', tout / cap, tout + ' Go sur ' + cap + ' Go']); } return r; } });
    const dsp = hv ? [['Système', sp('Système')], ['Données', sp('Données')]] : m.genre === 'nas' ? (id === 'bkp' ? [['Volume SSD', sp('Volume SSD')], ['Volume disques', sp('Volume disques')]] : [['Stockage', sp('Stockage')]]) : [['Stockage', sp('Stockage')]];
    if (m.genre === 'nas') dsp.push(['Débit annoncé', '3 500 Mo/s en lecture, 1 700 Mo/s en écriture'], ['Limite réelle', 'Réseau 10 GbE, soit 1 250 Mo/s au mieux']);
    L.push({ id: 'disques', nom: 'Disques', titre: 'Disques', specs: dsp, si: hv ? 'Le RAID 10 continue avec un disque en moins. Remplacement à chaud, sans arrêt.' : id === 'cam' ? 'Le RAID 5 supporte un seul disque en panne. Remplacement à chaud.' : id === 'sbk' ? 'Le RAID 1 continue sur le second SSD.' : id === 'bkp' ? 'Le volume disques supporte deux pannes, le volume SSD une seule. Remplacement à chaud.' : 'Le RAID 6 supporte deux disques en panne. Remplacement à chaud.',
      mesures: s => { if (!marche(s, id)) return arret; if (hv) { const u = som(s.vms.filter(v => v.loc === id), 'disque'); return [['Données', u / 7680, go(u) + ' sur 7,68 To'], ['Si l\'autre hôte tombe', som(D.vms, 'disque') / 7680, go(som(D.vms, 'disque')) + ' sur 7,68 To']]; } if (id === 'cam') return [['Écriture', null, 'Environ 9 Mo/s'], ['Cycle', 1, '30 jours, puis les plus anciennes sont effacées']]; if (m.genre === 'nas') { const r = s.vms.some(v => v.st === 'immuable' || v.st === 'restore'); return [etat(s, id, id === 'bkp' && r ? 'Restauration en cours' : 'Copies disponibles'), ['Immuabilité', null, id === 'bkp' ? 'Instantanés protégés contre l\'effacement' : 'Deuxième copie']]; } return [etat(s, id, 'Miroir complet')]; } });
    if (m.raid) L.push({ id: 'raid', nom: 'Contrôleur RAID', titre: 'Contrôleur ' + sp('Contrôleur'), specs: [['Rôle', 'Répartit les données entre les disques'], ['Niveau', hv ? 'RAID 1 pour le système, RAID 10 pour les données' : 'RAID 5']], si: 'Le serveur perd l\'accès à ses disques et s\'arrête. ' + (hv ? 'Reprise sur l\'autre hôte.' : 'Reprise après remplacement de la carte.'), mesures: s => [etat(s, id, 'Volumes en ligne')] });
    L.push({ id: 'net', nom: 'Réseau', titre: 'Cartes réseau', specs: [['Ports', sp('Réseau')]], si: hv ? 'Le second port 10 GbE prend le relais.' : id === 'cam' ? 'Le second port prend le relais.' : 'L\'accès passe par un autre port ou s\'arrête, sans toucher aux données.', mesures: s => [etat(s, id, s.e.l2 || id === 'rplk' ? 'Lien actif' : 'Pas de lien')] });
    L.push({ id: 'vent', nom: 'Ventilateurs', titre: 'Ventilateurs', specs: [['Sens', 'De l\'avant vers l\'arrière']], si: 'Les autres accélèrent pour compenser. On remplace le ventilateur sans attendre.', mesures: s => { if (!marche(s, id)) return arret; const v = borne(.3 + (s.temp - 20) / 30 + charge(s, id) * .25, .25, 1); return [['Vitesse', v, pc(v)], ['Air entrant', (id === 'rplk' ? 21 : s.temp) / 50, Math.round(id === 'rplk' ? 21 : s.temp) + ' °C']]; } });
    L.push({ id: 'alim', nom: 'Alimentation', titre: m.blocs > 1 ? 'Deux blocs d\'alimentation' : 'Bloc d\'alimentation', specs: [['Blocs', sp('Alimentation')], ['Branchement', e.voie === 'AB' ? 'Un bloc sur la voie A, un sur la voie B' : 'Secteur, sans onduleur']], si: m.blocs > 1 ? 'Le second bloc prend toute la charge, sans coupure. Remplacement à chaud.' : 'Le NAS de réplique s\'arrête. La sauvegarde principale continue.',
      mesures: s => { const on = marche(s, id), w = on ? Math.round(e.w * (.75 + charge(s, id) * .6)) : 0; return e.voie === 'AB' ? [['Bloc A', null, s.e.voie.A ? (on ? Math.round(s.e.voie.B ? w / 2 : w) + ' W' : 'En attente') : 'Sans courant'], ['Bloc B', null, s.e.voie.B ? (on ? Math.round(s.e.voie.A ? w / 2 : w) + ' W' : 'En attente') : 'Sans courant']] : [['Bloc', null, on ? w + ' W' : 'Sans courant']]; } });
    return L;
  };
  root.COMPO = C;
})(typeof window !== 'undefined' ? window : globalThis);
