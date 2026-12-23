/* Outils du site : démonstration guidée, recherche, partage, plein écran, frise, export. */
(function () {
  const D = window.DATA, P = window.PRA, sim = P.sim, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const doux = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', aller = n => n.scrollIntoView({ behavior: doux, block: 'start' });
  let tt; const toast = t => { const n = $('#toast'); n.textContent = t; n.classList.add('vu'); clearTimeout(tt); tt = setTimeout(() => n.classList.remove('vu'), 3200); };

  /* Frise : le moteur note chaque changement d'état, on dessine des segments. */
  const NOMS = { ok: 'En service', degrade: 'Secours local', azure: 'Servi par Azure', down: 'Interrompu' };
  let dessin = 0;
  $('#frise').innerHTML = `<div class="f-tete"><b>Disponibilité depuis le début de la simulation</b><span class="f-leg">${Object.keys(NOMS).map(k => `<span class="${k}">${NOMS[k]}</span>`).join('')}</span></div>` + D.services.map(s => `<div class="f-ligne"><span>${s.court}</span><div data-f="${s.id}"></div></div>`).join('') + '<div class="f-ligne f-axe"><span></span><div></div></div>';
  P.apres = function () {
    if (performance.now() - dessin < 400) return; dessin = performance.now(); const max = Math.max(60, sim.t);
    D.services.forEach(d => { const h = sim.hist[d.id] || [[0, 'ok']]; $(`[data-f=${d.id}]`).innerHTML = h.map((x, i) => { const fin = i + 1 < h.length ? h[i + 1][0] : sim.t; return `<i class="${x[1]}" style="left:${x[0] / max * 100}%;width:${Math.max(.25, (fin - x[0]) / max * 100)}%" title="${NOMS[x[1]]}, ${Sim.duree(fin - x[0])}"></i>`; }).join(''); });
    const pas = [15, 30, 60, 120, 240, 480, 1440, 2880, 10080].find(p => max / p <= 7) || 43200, axe = $('.f-axe div'); let g = ''; for (let t = 0; t <= max * .96; t += pas) g += `<span style="left:${t / max * 100}%">${Sim.heure(t)}</span>`; if (axe._g !== g) { axe._g = g; axe.innerHTML = g; }
  };

  /* Démonstration guidée. Chaque étape repart de zéro : on peut revenir en arrière. */
  const ETAPES = [
    ['Tout fonctionne', 'Les points bleus sont les données, les points orange les copies de secours. Les trois services critiques partent vers Azure toutes les 5 minutes.', [], 0, 'tout'],
    ['Le courant est coupé', 'Les deux onduleurs prennent le relais. Ils tiennent environ 37 minutes. La climatisation s\'arrête, donc la salle chauffe.', ['secteur'], 12, 'site'],
    ['Batteries vides : Azure prend le relais', 'Après 10 minutes d\'arrêt, le plan démarre les machines de reprise dans Azure. L\'annuaire revient en premier.', ['secteur'], 72, 'pra'],
    ['Un serveur tombe en panne', 'SRV-HV1 est arrêté. Veeam redémarre ses machines virtuelles sur SRV-HV2, en 15 minutes environ. Azure n\'est pas nécessaire.', ['hv1'], 6, 'site'],
    ['Un rançongiciel chiffre tout', 'Basculer vers Azure ne servirait à rien : les fichiers chiffrés y ont été copiés. Le plan isole, puis choisit une copie saine.', ['rancon'], 12, 'site'],
    ['Les copies saines redémarrent', 'SRV-BKP est hors du domaine, il n\'a pas été touché. Les machines repartent depuis le volume SSD de SN BKP, en 2 h 10 environ.', ['rancon'], 50, 'site'],
    ['La salle serveurs brûle', 'Tout le matériel de la salle est perdu. La deuxième copie, dans le bâtiment B, et celle d\'Azure sont intactes.', ['incendie'], 6, 'tout'],
    ['Une heure plus tard, on travaille', 'Les trois services critiques fonctionnent dans Azure. Les utilisateurs s\'y connectent par VPN.', ['incendie'], 62, 'tout']
  ];
  const S = $('#simulateur'); let ix = -1; const G = $('#guide');
  function etape(i) {
    ix = i; const e = ETAPES[i]; sim.scenario(e[2]); $('#auto').checked = sim.auto = true; sim.step(e[3]); $('#vitesse').value = '1'; P.mettrePause(false); P.cadrer(e[4]); P.rendre(true); G.hidden = false;
    G.innerHTML = `<div><b>${e[0]}</b><p>${e[1]}</p></div><div class="g-nav"><span>${i + 1} sur ${ETAPES.length}</span><button type="button" data-g="-1" ${i ? '' : 'disabled'}>Précédent</button><button type="button" class="b-fort" data-g="1">${i + 1 < ETAPES.length ? 'Suivant' : 'Terminer'}</button><button type="button" data-g="0">Quitter</button></div>`;
  }
  function quitter() { ix = -1; G.hidden = true; sim.reset(); $('#vitesse').value = '5'; P.cadrer('tout'); P.rendre(true); }
  function avancer(d) { const n = ix + d; if (n >= ETAPES.length) quitter(); else if (n >= 0) { etape(n); const b = G.querySelector(`[data-g="${d}"]:not(:disabled)`) || G.querySelector('[data-g="1"]'); b.focus({ preventScroll: true }); } }
  G.onclick = e => { const b = e.target.closest('[data-g]'); if (b) +b.dataset.g ? avancer(+b.dataset.g) : quitter(); };
  const demo = () => { etape(0); aller(S); G.querySelector('[data-g="1"]').focus({ preventScroll: true }); }; $('#demo').onclick = demo; $('#visiter').onclick = () => { P.passer('fps'); aller(S); };

  /* Plein écran, avec repli en CSS là où le navigateur le refuse. */
  const bP = $('#plein'); const etat = on => { S.classList.toggle('plein', on); document.documentElement.classList.toggle('fige', on); bP.title = on ? 'Quitter le plein écran' : 'Plein écran'; bP.setAttribute('aria-label', bP.title); bP.setAttribute('aria-pressed', on); };
  const basculer = async () => { if (S.classList.contains('plein')) { etat(false); if (document.fullscreenElement) await document.exitFullscreen(); } else { etat(true); try { await S.requestFullscreen(); } catch (e) { /* le repli CSS suffit */ } } }; bP.onclick = basculer;
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) etat(false); });

  /* Partage : la vue et les pannes tiennent dans l'adresse. */
  const lien = () => { const u = new URL(location.href), q = new URLSearchParams(); if (P.mode !== '2d') q.set('vue', P.mode === 'fps' ? 'visite' : '3d'); if (P.vue !== 'tout') q.set('cadre', P.vue); if (sim.pannes.size) q.set('pannes', [...sim.pannes].join('.')); u.search = q.toString(); u.hash = 'simulateur'; return u.href; };
  $('#partager').onclick = async () => { const l = lien(); try { await navigator.clipboard.writeText(l); toast('Lien copié : il rouvre cette vue avec les mêmes pannes.'); } catch (e) { history.replaceState(null, '', l); toast('Le lien est dans la barre d\'adresse.'); } };
  const q = new URLSearchParams(location.search), connues = new Set(D.pannes.flatMap(g => g.items.map(i => i[0]))), p0 = (q.get('pannes') || '').split('.').filter(p => connues.has(p));
  if (p0.length) sim.scenario(p0); if (['site', 'pra'].includes(q.get('cadre'))) P.cadrer(q.get('cadre')); if (q.get('vue') === '3d') P.passer('3d'); if (q.get('vue') === 'visite') P.passer('fps'); if (q.has('demo')) demo(); P.rendre(true);

  /* Export des tableaux, au format attendu par Excel en français. */
  document.addEventListener('click', e => { const b = e.target.closest('[data-csv]'); if (!b) return; const t = b.nextElementSibling.querySelector('table'), csv = [...t.rows].map(r => [...r.cells].map(c => '"' + c.textContent.replace(/\u00a0/g, ' ').replace(/"/g, '""') + '"').join(';')).join('\r\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = b.dataset.csv + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });

  /* Recherche. */
  const net = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), simu = f => () => { f(); aller(S); }, idx = []; const aj = (type, nom, f, plus) => idx.push({ type, nom, f, cle: net(nom + ' ' + type + ' ' + (plus || '')) });
  D.scenarios.forEach(s => aj('Scénario', s[0], simu(() => { sim.scenario(s[1]); P.onglet('journal'); P.rendre(true); }), 'panne incident simuler'));
  aj('Action', 'Démonstration guidée', demo, 'visite presentation'); aj('Action', 'Changer de thème clair ou sombre', P.basculerTheme, 'nuit jour'); aj('Action', 'Schéma en 3D', simu(() => P.passer('3d'))); aj('Action', 'Visiter la salle serveurs', simu(() => P.passer('fps')), 'fps premiere personne batiment'); aj('Action', 'Schéma en 2D', simu(() => P.passer('2d'))); aj('Action', 'Plein écran', basculer); aj('Action', 'Ouvrir le livrable en PDF', () => { location.href = 'plan-de-reprise-activite.pdf'; }, 'telecharger');
  Object.keys(D.equip).forEach(id => { const e = D.equip[id]; aj('Équipement', e.nom, simu(() => P.choisir(id)), e.type + ' ' + e.role + ' ' + e.specs.map(s => s[1]).join(' ')); }); Object.keys(D.baies).forEach(id => aj('Équipement', D.baies[id].nom, simu(() => P.choisir(id)), 'rack'));
  D.vms.forEach(v => aj('Machine virtuelle', v.nom, simu(() => P.choisir(v.home)), v.role + ' ' + v.os));
  $$('main section[id]:not(#simulateur) h2, main section[id]:not(#simulateur) h3').forEach(h => { if (!h.closest('.fiches')) aj('Section', h.textContent, () => aller(h), h.closest('section').id); });
  D.procedures.forEach((p, i) => aj('Procédure', p[0], () => { P.proc(i); aller($('#procedures')); }, p[1].join(' '))); D.vigilance.forEach((v, i) => aj('Vigilance', v[0], () => aller($('#risques').children[i]), v[1]));
  const dlg = $('#palette'), champ = $('#q'), res = $('#resultats'); let liste = [], cur = 0;
  function filtrer() { const m = net(champ.value).split(/\s+/).filter(Boolean); liste = idx.map(x => ({ x, n: m.every(k => x.cle.includes(k)) ? (m.length && net(x.nom).includes(m[0]) ? 2 : 1) : 0 })).filter(o => o.n).sort((a, b) => b.n - a.n).slice(0, m.length ? 12 : 14).map(o => o.x); cur = 0; montrer(); }
  function montrer() { res.innerHTML = liste.map((x, i) => `<li role="option" id="r${i}" aria-selected="${i === cur}" data-i="${i}"><span>${x.nom}</span><em>${x.type}</em></li>`).join('') || '<li class="rien">Aucun résultat. Essayez « Veeam », « incendie » ou « budget ».</li>'; champ.setAttribute('aria-activedescendant', liste.length ? 'r' + cur : ''); const n = res.children[cur]; if (n) n.scrollIntoView({ block: 'nearest' }); }
  const ouvrir = () => { if (dlg.open) return; champ.value = ''; dlg.showModal(); filtrer(); champ.focus(); }, lancer = i => { const x = liste[i]; if (!x) return; dlg.close(); if (S.classList.contains('plein') && !['Scénario', 'Équipement', 'Action', 'Machine virtuelle'].includes(x.type)) basculer().then(x.f); else x.f(); };
  champ.oninput = filtrer; champ.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (liste.length) { cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + liste.length) % liste.length; montrer(); } } else if (e.key === 'Enter') { e.preventDefault(); lancer(cur); } };
  res.onclick = e => { const l = e.target.closest('[data-i]'); if (l) lancer(+l.dataset.i); }; dlg.onclick = e => { if (e.target === dlg) dlg.close(); }; $('#chercher').onclick = ouvrir;
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#chercher kbd').textContent = '⌘ K';
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvrir(); } else if (e.key === 'Escape' && !dlg.open && S.classList.contains('plein')) etat(false); else if (ix >= 0 && !dlg.open && !e.defaultPrevented && !document.pointerLockElement && !/INPUT|SELECT/.test(e.target.tagName) && e.target.getAttribute('role') !== 'tab') { if (e.key === 'ArrowRight') avancer(1); if (e.key === 'ArrowLeft') avancer(-1); } });
})();
