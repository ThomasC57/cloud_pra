(function () {
  const D = window.DATA, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const eur = n => Math.round(n).toLocaleString('fr-FR').replace(/\s/g, '\u00a0') + '\u00a0€', dur = Sim.duree, d1 = n => n.toFixed(1).replace('.', ',');
  const mem = { lire: k => { try { return JSON.parse(localStorage.getItem('pra-' + k)); } catch (e) { return null; } }, ecrire: (k, v) => { try { localStorage.setItem('pra-' + k, JSON.stringify(v)); } catch (e) { /* stockage bloqué : tant pis */ } } };
  const table = (cols, rows, cls, csv) => `${csv ? `<button type="button" class="csv" data-csv="${csv}">Exporter en CSV</button>` : ''}<div class="defile" tabindex="0"><table class="${cls || ''}"><thead><tr>${cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  /* ---------- Simulateur ---------- */
  const sim = new Sim(); let sel = null, compo = null, mode = '2d', vue = 'tout', pause = false, v3 = null, visible = true;
  const couches = { data: true, elec: true, air: true, temp: true }, scene = $('#scene'), v2 = new Vue2D(scene, choisir);

  function onglet(id) { $$('.onglets button').forEach(b => { const on = b.id === 'o-' + id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#p-' + b.id.slice(2)).hidden = !on; }); }
  $$('.onglets button').forEach((b, i, l) => { b.onclick = () => onglet(b.id.slice(2)); b.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { const n = l[(i + k + l.length) % l.length]; onglet(n.id.slice(2)); n.focus(); } }; });
  function choisir(id) { sel = id; compo = null; onglet('equip'); fiche(); rendre(); }

  /* Un rayon à la fois : tout tient à côté du schéma, sans faire défiler la page. */
  const ICO = {"Scénarios": "M4 3l12 7-12 7z", "Énergie": "M11 2L4 11h5l-1 7 7-9h-5z", "Refroidissement": "M10 2v16M3 6l14 8M17 6L3 14", "Connexions": "M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14M3 10h14M10 3c-4 4-4 10 0 14c4-4 4-10 0-14", "Réseau": "M7 3h6v4H7zM2 13h6v4H2zM12 13h6v4h-6zM10 7v3M5 13v-3h10v3", "Serveurs et stockage": "M3 3h14v5H3zM3 12h14v5H3zM6 5.5h.1M6 14.5h.1", "Sinistres": "M10 3l8 14H2zM10 8v4M10 14.6v.1"}, COURT = { Refroidissement: 'Froid', 'Serveurs et stockage': 'Serveurs' }, rayons = ['Scénarios', ...D.pannes.map(g => g.groupe)];
  $('#p-pannes').innerHTML = `<div class="rayons" role="group" aria-label="Type d'incident">${rayons.map((r, i) => `<button type="button" data-r="${i}" aria-pressed="${!i}"><svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICO[r]}"/></svg><span>${COURT[r] || r}</span><b hidden></b></button>`).join('')}</div><div class="rayon" data-r="0"><h3>Scénarios</h3><div class="scenarios">${D.scenarios.map((s, i) => `<button type="button" data-s="${i}">${s[0]}</button>`).join('')}</div></div>` + D.pannes.map((g, n) => `<fieldset class="rayon" data-r="${n + 1}" hidden><legend>${g.groupe}</legend>${g.items.map(i => `<label class="inter"><input type="checkbox" role="switch" data-p="${i[0]}"><span>${i[1]}</span></label>`).join('')}</fieldset>`).join('');
  $$('.rayons button').forEach(b => { b.onclick = () => { $$('.rayons button').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.rayon').forEach(x => { x.hidden = x.dataset.r !== b.dataset.r; }); }; });
  function compter() { $$('.rayons button').forEach((b, i) => { const n = i ? D.pannes[i - 1].items.filter(x => sim.pannes.has(x[0])).length : 0, c = b.lastElementChild; c.hidden = !n; set(c, String(n)); }); }
  $('#p-pannes').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { sim.scenario(D.scenarios[b.dataset.s][1]); rendre(true); } });
  document.addEventListener('change', e => { const p = e.target.dataset && e.target.dataset.p; if (p) { sim.basculerPanne(p); rendre(true); } });
  $('#decisions').innerHTML = `<label class="inter"><input type="checkbox" role="switch" id="auto" checked><span>Procédures automatiques</span></label><div class="actions"><button type="button" id="a-azure" class="b-pra">Basculer vers Azure</button><button type="button" id="a-immu">Restaurer une copie</button><button type="button" id="a-retour">Revenir sur site</button><button type="button" id="a-zero">Réinitialiser</button></div>`;
  $('#auto').onchange = e => { sim.auto = e.target.checked; }; $('#a-azure').onclick = () => { sim.basculerAzure(); rendre(true); }; $('#a-immu').onclick = () => { sim.restaurer(); rendre(true); }; $('#a-retour').onclick = () => { sim.retourSite(); rendre(true); }; $('#a-zero').onclick = () => { sim.reset(); rendre(true); };

  $('#mesures').innerHTML = [['temp', 'Salle'], ['ups1', 'Onduleur A'], ['ups2', 'Onduleur B'], ['net', 'Internet'], ['repl', 'Dernière copie Azure']].map(m => `<div data-m="${m[0]}"><span>${m[1]}</span><b></b></div>`).join('');
  $('#services').innerHTML = D.services.map(s => `<div class="svc" data-s="${s.id}"><b>${s.nom}</b><span class="etat"></span><div class="barre-rto"><i></i></div><small></small></div>`).join('');
  const set = (n, v) => { if (n.textContent !== v) n.textContent = v; };
  const ETAT = { ok: 'En service', degrade: 'Secours local', azure: 'Servi par Azure', down: 'Interrompu' };

  function specs(e) { return `<dl class="specs">${e.specs.map(s => `<div><dt>${s[0]}</dt><dd>${s[1]}</dd></div>`).join('')}${e.prix ? `<div><dt>Prix estimé</dt><dd>${e.prix}</dd></div>` : ''}</dl>`; }
  const estPanne = id => D.pannes.some(g => g.items.some(i => i[0] === id));
  /* Un composant : specs constructeur, mesures simulées, effet d'une panne. */
  let trace = [];
  function piece(k) { if (!sel) return; compo = k; trace = []; onglet('equip'); fiche(); const f = vues3.fps; if (mode === 'fps' && f) { if (k) f.ouvrir(sel, k); else f.montrer(null); } }
  const puces = id => { const l = COMPO.liste(id); return l.length ? `<h4>Composants</h4><div class="puces">${l.map(c => `<button type="button" data-k="${c.id}">${c.nom}</button>`).join('')}</div>` : ''; };
  function ficheCompo(c, x) {
    c.innerHTML = `<button type="button" class="retour" data-k="">Retour à ${D.equip[sel].nom}</button><h3>${x.titre}</h3><div class="perfs">${x.mesures(sim).map(() => '<div><span></span><b></b><i><u></u></i></div>').join('')}</div>${x.graphe ? `<figure class="courbe"><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path/></svg><figcaption>${x.graphe} estimée, évolution récente</figcaption></figure>` : ''}${x.coeurs ? `<h4>Charge de chaque cœur</h4><div class="coeurs" aria-hidden="true">${'<i><u></u></i>'.repeat(x.coeurs)}</div>` : ''}<h4>Spécifications</h4><dl class="specs">${x.specs.map(s => `<div><dt>${s[0]}</dt><dd>${s[1]}</dd></div>`).join('')}</dl><h4>S'il tombe en panne</h4><p>${x.si}</p><p class="note">Charges, températures et puissances estimées par le simulateur.</p>`.replace("S'il tombe en panne", 'En cas de panne'); c.scrollTop = 0; perfs();
  }
  function perfs() {
    const c = $('#p-equip'), x = COMPO.liste(sel).find(y => y.id === compo), l = x.mesures(sim), n = c.querySelectorAll('.perfs>div'); n.forEach((d, i) => { const m = l[i]; d.hidden = !m; if (!m) return; set(d.children[0], m[0]); set(d.children[1], m[2]); d.children[2].hidden = m[1] == null; if (m[1] != null) { d.children[2].firstChild.style.width = Math.min(100, m[1] * 100) + '%'; d.dataset.n = m[1] > .9 && m[0] !== 'Cycle' && m[0] !== 'Charge' || (m[0] === 'Charge' && m[1] > .9 && compo === 'cpu') ? 'ko' : ''; } });
    if (x.graphe) { if (!pause || !trace.length) { trace.push(l[0][1] || 0); if (trace.length > 90) trace.shift(); } const k = trace.length > 1 ? trace : [trace[0], trace[0]]; c.querySelector('.courbe path').setAttribute('d', k.map((v, i) => `${i ? 'L' : 'M'}${(100 - (k.length - 1 - i) * 100 / 89).toFixed(1)} ${(29 - v * 28).toFixed(1)}`).join('')); }
    if (x.detail) { const d = x.detail(sim); c.querySelectorAll('.coeurs u').forEach((u, i) => { u.style.height = d[i] * 100 + '%'; }); }
  }
  $('#p-equip').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) piece(b.dataset.k || null); });
  function fiche() {
    if (sel && compo) { const x = COMPO.liste(sel).find(y => y.id === compo); if (x) return ficheCompo($('#p-equip'), x); compo = null; }
    const c = $('#p-equip'); if (!sel) { c.innerHTML = '<p class="vide">Cliquez sur une baie ou un appareil du schéma pour voir ses specs, sa température et son alimentation.</p>'; return; }
    const b = D.baies[sel];
    if (b) { c.innerHTML = `<h3>${b.nom}</h3><p data-v="baie"></p>${b.liste.map(id => `<details name="baie" ${/hv1/.test(id) ? 'open' : ''}><summary><span>${D.equip[id].nom}</span><em data-tq="${id}"></em></summary><p>${D.equip[id].role}</p>${specs(D.equip[id])}</details>`).join('')}`; }
    else { const e = D.equip[sel]; c.innerHTML = `<h3>${e.nom}</h3><p>${e.role}</p><dl class="vif"><div><dt>État</dt><dd data-v="etat"></dd></div>${['Site de secours', 'Utilisateurs'].includes(e.type) ? '' : '<div><dt>Température</dt><dd data-v="temp"></dd></div>'}<div><dt>Alimentation</dt><dd data-v="alim"></dd></div></dl><div data-v="vms"></div>${estPanne(sel) ? `<label class="inter"><input type="checkbox" role="switch" data-p="${sel}"><span>Mettre en panne</span></label>` : ''}${puces(sel)}<h4>Spécifications</h4>${specs(e)}`; }
    vif();
  }
  function vif() {
    const c = $('#p-equip'), v = k => c.querySelector(`[data-v=${k}]`), e = sim.e; if (!sel || c.hidden) return; if (compo) return perfs();
    c.querySelectorAll('[data-tq]').forEach(n => { const id = n.dataset.tq; set(n, e.up[id] ? Math.round(sim.tempEquip(id)) + ' °C' : 'Arrêté'); n.className = e.up[id] ? '' : 'ko'; });
    if (v('baie')) { const l = D.baies[sel].liste, w = l.reduce((a, id) => a + (e.up[id] && D.equip[id].w || 0), 0); set(v('baie'), `Air froid ${Math.round(sim.temp)} °C, sortie ${Math.round(sim.temp + w / 70)} °C, ${w} W consommés. Voie A ${e.voie.A ? 'alimentée' : 'coupée'}, voie B ${e.voie.B ? 'alimentée' : 'coupée'}.`); return; }
    const q = D.equip[sel], ok = sel === 'batA' ? e.batA : sel === 'batB' ? e.batB : e.up[sel]; set(v('etat'), ok ? 'En service' : 'Arrêté'); v('etat').className = ok ? 'ok' : 'ko'; if (v('temp')) set(v('temp'), Math.round(sel === 'rplk' ? 30 : sim.tempEquip(sel)) + ' °C');
    set(v('alim'), sel === 'azure' ? 'Indépendante du site' : q.voie === 'AB' ? (e.voie.A && e.voie.B ? 'Voies A et B actives' : e.voie.A ? 'Voie A seule, B coupée' : e.voie.B ? 'Voie B seule, A coupée' : 'Voies A et B coupées') : q.voie === 'A' || q.voie === 'B' ? `Voie ${q.voie} seule` : sel.startsWith('ups') ? (sim.autonomie(sel) != null ? 'Sur batterie, reste ' + dur(sim.autonomie(sel)) : e.up[sel] ? 'Secteur' : 'Coupée') : e.secteur ? 'Secteur' : 'Coupée');
    const l = sim.vms.filter(x => x.loc === sel), ST = { on: 'en service', boot: 'redémarre', off: 'arrêtée', restore: 'restauration', failover: 'démarre', enc: 'chiffrée', immuable: 'restauration' }, h = l.length ? '<h4>Machines virtuelles</h4><ul class="vmliste">' + l.map(x => `<li><span>${x.nom}</span><em class="${x.st === 'on' ? '' : 'ko'}">${ST[x.st]}</em></li>`).join('') + '</ul>' : ''; if (v('vms')._h !== h) { v('vms')._h = h; v('vms').innerHTML = h; }
  }
  let nJ = null;
  function journal(force) { const p = $('#p-journal'); if (p.hidden && !force) return; const cle = sim.journal.length + sim.journal[0].txt + sim.journal[0].t; if (cle === nJ) return; nJ = cle; p.innerHTML = '<button type="button" id="rapport">Enregistrer le rapport d\'essai</button><ol class="jr">' + sim.journal.map(j => `<li class="${j.niveau}"><time>${j.heure}</time>${j.txt}</li>`).join('') + '</ol>'; }
  $('#p-journal').addEventListener('click', e => { if (e.target.id !== 'rapport') return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([sim.rapport()], { type: 'text/plain;charset=utf-8' })); a.download = 'rapport-essai-pra.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });

  function rendre(tout) {
    const e = sim.e; active().maj(sim, sel); compter();
    set($('#horloge'), Sim.heure(sim.t)); const a = sim.journal[0]; const an = $('#annonce'); set(an, a.txt); an.dataset.n = a.niveau;
    $$('[data-p]').forEach(i => { i.checked = sim.pannes.has(i.dataset.p); });
    const m = (k, v, n) => { const d = $(`[data-m=${k}]`); set(d.lastChild, v); d.dataset.n = n || ''; };
    m('temp', Math.round(sim.temp) + ' °C', sim.temp >= 45 ? 'ko' : sim.temp >= 32 ? 'alerte' : ''); ['ups1', 'ups2'].forEach(u => { const q = sim.autonomie(u); m(u, !e.up[u] ? 'Arrêt' : q != null ? 'Batterie, ' + dur(q) : Math.round(sim.batt[u] / Sim.BATT * 100) + ' %', !e.up[u] ? 'ko' : q != null ? 'alerte' : ''); });
    m('net', e.site ? 'Perdu' : e.fai1 ? (e.fai2pret ? 'Fournisseur 1' : 'Fournisseur 1, sans secours') : e.internet ? 'Fournisseur 2, sans secours' : 'Coupé', !e.internet ? 'ko' : e.fai1 && e.fai2pret ? '' : 'alerte'); const rp = sim.vm('metier'), age = sim.t - rp.repl; m('repl', rp.loc === 'azure' ? 'Bascule active' : 'Il y a ' + dur(age), rp.loc !== 'azure' && age > 15 ? 'ko' : '');
    D.services.forEach(d => { const s = sim.svc[d.id], n = $(`.svc[data-s=${d.id}]`); n.dataset.st = s.st; set(n.children[1], ETAT[s.st] + (s.raison ? ' : ' + s.raison.toLowerCase().replace('azure', 'Azure').replace('veeam', 'Veeam') : '')); const k = Math.min(1, s.arret / d.rto); n.querySelector('i').style.width = (k * 100).toFixed(1) + '%'; n.classList.toggle('hors', s.arret > d.rto || (s.perte && d.rpo && s.perte > d.rpo)); set(n.lastChild, s.arret ? `${s.st === 'down' ? 'Arrêt en cours' : 'Dernier arrêt'} : ${dur(s.arret)} sur ${dur(d.rto)}` + (s.perte ? `, ${dur(s.perte)} de données perdues` : '') : `Objectif de reprise : ${dur(d.rto)}`); });
    $('#a-retour').disabled = !sim.peutRentrer(); $('#a-immu').disabled = !sim.vms.some(v => v.st === 'enc'); $('#a-azure').disabled = !sim.vms.some(v => v.crit && v.loc !== 'azure');
    if (window.PRA && PRA.apres) PRA.apres();
    vif(); journal(tout && !$('#p-journal').hidden);
  }

  function charger(src) { return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
  const vues3 = {}, active = () => vues3[mode] || v2, script = {}, une = src => script[src] = script[src] || charger(src);
  const CREER = {
    '3d': async () => { await une('js/view3d.js'); return v3 = new Vue3D(scene, choisir); },
    fps: async () => { await une('js/visite.js'); await une('js/inspection.js'); return new Visite(scene, { choisir, piece, estPanne, panne: id => { if (id === 'secteur' || estPanne(id)) { sim.basculerPanne(id); rendre(true); } }, scenario: i => { if (i < 0) sim.reset(); else if (D.scenarios[i]) sim.scenario(D.scenarios[i][1]); rendre(true); }, suivant: () => { const b = $('#guide:not([hidden]) [data-g="1"]'); if (b) b.click(); } }); }
  };
  async function passer(m) {
    const msg = $('#msg3d'); msg.hidden = true;
    if (CREER[m] && !vues3[m]) { msg.textContent = m === 'fps' ? 'Ouverture des locaux…' : 'Chargement de la vue 3D…'; msg.hidden = false; try { await une('vendor/three.bundle.js'); await Promise.all(['600 52px "Barlow Condensed"', '500 30px Barlow'].map(f => document.fonts.load(f))); if (!vues3[m]) { const v = vues3[m] = await CREER[m](); for (const c in couches) v.couche(c, couches[c]); } msg.hidden = true; } catch (e) { console.error(e); msg.textContent = 'Cette vue ne peut pas s\'afficher : WebGL n\'est pas disponible dans ce navigateur. La vue 2D montre les mêmes informations.'; setTimeout(() => { msg.hidden = true; }, 7000); m = '2d'; } }
    const avant = mode, f = vues3.fps; mode = m; scene.dataset.mode = m; $$('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); $('#vues').hidden = m === 'fps'; $('#lieux').hidden = m !== 'fps'; if (f) { f.actif = m === 'fps'; if (m !== 'fps') f.sortir(); }
    if (vues3[m]) vues3[m].taille(); if (m !== 'fps') active().vue(vue); else if (avant !== m && vue === 'pra') f.vue('pra'); rendre();
  }
  $$('#lieux button').forEach(b => { b.onclick = () => { vues3.fps.aller(b.dataset.lieu); vues3.fps.cv.focus({ preventScroll: true }); }; });
  scene.dataset.mode = '2d'; $$('#mode button').forEach(b => b.onclick = () => passer(b.dataset.mode));
  function cadrer(v) { vue = v; $$('#vues button').forEach(x => x.setAttribute('aria-pressed', x.dataset.vue === v)); active().vue(v); }
  $$('#vues button').forEach(b => b.onclick = () => cadrer(b.dataset.vue));
  $$('#couches input').forEach(i => i.onchange = () => { couches[i.dataset.c] = i.checked; v2.couche(i.dataset.c, i.checked); Object.values(vues3).forEach(v => v.couche(i.dataset.c, i.checked)); rendre(); });
  const mettrePause = p => { pause = p; set($('#pause'), p ? 'Reprendre' : 'Pause'); v2.pause(p); }; $('#pause').onclick = () => mettrePause(!pause);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) mettrePause(true);
  new IntersectionObserver(l => { visible = l[0].isIntersecting; }).observe($('#poste'));
  let av = performance.now(), dernier = 0;
  (function boucle(ms) { const dt = Math.min(.1, (ms - av) / 1000 || 0); av = ms; if (visible && !document.hidden) { if (!pause) sim.step(dt * +$('#vitesse').value); if (ms - dernier > 120) { dernier = ms; rendre(); } if (vues3[mode]) vues3[mode].image(ms, dt, !pause); } requestAnimationFrame(boucle); })(av);
  fiche(); rendre(true);

  const sombre = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  function majTheme() { const s = sombre(); document.documentElement.classList.toggle('nuit', s); $('#theme span').textContent = s ? 'Clair' : 'Sombre'; $('#theme').setAttribute('aria-label', s ? 'Passer au thème clair' : 'Passer au thème sombre'); $('meta[name=theme-color]').content = s ? '#19222b' : '#ffffff'; if (Object.keys(vues3).length) { Object.values(vues3).forEach(v => v.theme()); rendre(); } }
  $('#theme').onclick = () => { const r = document.documentElement; r.dataset.theme = sombre() ? 'light' : 'dark'; try { localStorage.setItem('pra-theme', r.dataset.theme); } catch (e) { /* rien */ } majTheme(); };
  majTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', majTheme);

  /* ---------- Contenu du livrable ---------- */
  $('#t-objectifs').innerHTML = table(['Service', 'RTO visé', 'RPO visé', 'Données à protéger'], D.services.map(s => [s.nom, dur(s.rto), s.rpo ? dur(s.rpo) : 'Images non copiées', s.go]));
  $('#fiches').innerHTML = ['hv1', 'hv2', 'cam', 'sbk', 'bkp', 'rplk'].map(id => { const e = D.equip[id]; return `<article><h3>${e.nom}</h3><p>${e.role}</p>${specs(e)}<button type="button" data-voir="${id}">Voir sur le schéma</button></article>`; }).join('');
  $('#fiches').addEventListener('click', e => { const id = e.target.dataset.voir; if (id) { choisir(id); $('#simulateur').scrollIntoView({ behavior: 'smooth' }); } });
  const barre = (nom, l) => { const s = l.reduce((a, v) => a + v.ram, 0); return `<div class="mem"><b>${nom}</b><div class="mem-b">${l.map(v => `<span style="width:${v.ram / 1.28}%" title="${v.nom}, ${v.ram} Go">${v.nom.slice(3)}${v.ram > 8 ? ' ' + v.ram : ''}</span>`).join('')}</div><small>${s} Go sur 128</small></div>`; };
  $('#memoire').innerHTML = barre('SRV-HV1', D.vms.filter(v => v.home === 'hv1')) + barre('SRV-HV2', D.vms.filter(v => v.home === 'hv2')) + barre('Tout sur un seul hôte', D.vms);
  $('#t-vms').innerHTML = table(['VM', 'Hôte', 'Système', 'vCPU', 'Mémoire', 'Disque', 'Rôle'], D.vms.map(v => [v.nom, D.equip[v.home].nom, v.os, v.cpu, v.ram + ' Go', v.disque >= 1000 ? v.disque / 1000 + ' To' : v.disque + ' Go', v.role]), '', 'machines-virtuelles');
  $('#t-vlans').innerHTML = table(['VLAN', 'Usage', 'Réseau'], D.vlans, 'court', 'plan-vlan');
  $('#t-rancon').innerHTML = table(['Service', 'Objectif', 'Avant renforcement', 'Après renforcement'], D.rancon.delais, 'rancon'); $('#mesures-rancon').innerHTML = D.rancon.mesures.map(m => `<div><dt>${m[0]}</dt><dd>${m[1]}<b>${m[2]}</b></dd></div>`).join('');
  $('#voir-rancon').onclick = () => { sim.scenario(['rancon']); onglet('journal'); rendre(true); $('#simulateur').scrollIntoView({ behavior: 'smooth' }); };
  $('#t-comparatif').innerHTML = table(['Critère', ...D.comparatif.cols], D.comparatif.rows, 'comp', 'comparatif');
  $('#g-couts').innerHTML = D.comparatif.couts.map(c => `<div class="cout ${c[0].includes(' et ') ? 'retenu' : ''}"><b>${c[0]}</b><div><i style="width:${c[1] / 900}%"></i>${c[2] > c[1] ? `<i class="plage" style="width:${(c[2] - c[1]) / 900}%"></i>` : ''}<span>${c[2] > c[1] ? eur(c[1]) + ' à ' + eur(c[2]) : eur(c[1])}</span></div><small>${c[3]}</small></div>`).join('');
  $('#t-capex').innerHTML = table(['Poste', 'Quantité', 'Prix unitaire HT', 'Total HT', 'Base du chiffre'], [...D.capex.map(c => [c[0], c[1], eur(c[2]), eur(c[3]), c[4]]), ['Prestation d\'intégration', '18 jours', eur(900), eur(16200), 'Estimation'], ['Total', '', '', eur(D.capex.reduce((a, c) => a + c[3], 16200)), '']], 'capex', 'investissement');

  const T = D.tarifs, champs = [['vm', 'VM répliquées dans Azure', 1, 7, 1, 3, ''], ['go', 'Disques répliqués', 256, 8192, 128, 2688, ' Go'], ['blob', 'Sauvegardes dans Azure', 1, 30, 1, 5, ' To'], ['lic', 'Licences Veeam, par lots de 5', 5, 50, 5, 10, ''], ['ess', 'Essais de bascule par an', 1, 12, 1, 2, ''], ['edr', 'Postes et serveurs protégés par l\'EDR', 0, 100, 5, 60, '']];
  $('#calc').innerHTML = '<label class="inter"><input type="checkbox" role="switch" id="c-neuf" checked><span>Acheter des serveurs et NAS neufs</span></label>' + champs.map(c => `<label class="curseur" for="c-${c[0]}"><span>${c[1]}</span><output id="v-${c[0]}"></output><input type="range" id="c-${c[0]}" min="${c[2]}" max="${c[3]}" step="${c[4]}" value="${c[5]}"></label>`).join('');
  function calculer() {
    const v = {}; champs.forEach(c => { v[c[0]] = +$('#c-' + c[0]).value; $('#v-' + c[0]).textContent = v[c[0]].toLocaleString('fr-FR') + c[6]; }); const neuf = $('#c-neuf').checked;
    const an = [['Azure Site Recovery', v.vm * T.asrVm * 12], ['Disques répliqués', v.go * T.disqueGo * 12], ['Transactions et points de reprise', T.transactions * 12], ['Passerelle VPN', T.vpnMois * 12], ['Stockage Blob', (v.blob * T.blobTo + T.blobOps) * 12], ['Essais de bascule', v.ess * T.essai], ['Licences Veeam', v.lic * T.veeam], ['EDR', v.edr * T.edr]], sa = an.reduce((a, x) => a + x[1], 0), mat = neuf ? D.capex.reduce((a, c) => a + c[3], 0) : T.renfort, pr = T.jour * (neuf ? T.joursNeuf : T.joursExistant), tot = mat + pr + 3 * sa;
    $('#total').innerHTML = `<p class="somme">Environ <b>${eur(Math.round(tot / 100) * 100)}</b> HT sur 3 ans</p><div class="part">${[['Matériel et licences Windows', mat, 'a'], ['Prestation', pr, 'b'], ['Azure, Veeam et EDR, 3 ans', 3 * sa, 'c']].map(p => `<i class="${p[2]}" style="width:${p[1] / tot * 100}%"></i>`).join('')}</div><ul class="legende"><li class="a">Matériel et licences Windows <b>${eur(mat)}</b></li><li class="b">Prestation, ${neuf ? T.joursNeuf : T.joursExistant} jours <b>${eur(pr)}</b></li><li class="c">Azure, Veeam et EDR sur 3 ans <b>${eur(3 * sa)}</b></li></ul><details><summary>Coût annuel : ${eur(sa)}</summary><dl class="specs">${an.map(a => `<div><dt>${a[0]}</dt><dd>${eur(a[1])}</dd></div>`).join('')}</dl></details>`;
  }
  $('#calc').addEventListener('input', calculer); calculer();

  $('#gantt').innerHTML = `<div class="sem" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<span>S${i + 1}</span>`).join('')}</div>` + D.planning.map((p, i) => `<div class="ligne"><div class="quoi"><b>${p[0]}</b> <span>S${p[1]} à S${p[2]}${p[3] ? ', ' + p[3] : ''}</span></div><div class="piste"><i class="${i === 5 ? 'fin' : ''}" style="grid-column:${p[1]}/${p[2] + 1}"></i></div><p>${p[4]}</p></div>`).join('');

  const coches = mem.lire('coches') || {};
  const liste = (g, l, num) => `<${num ? 'ol' : 'ul'} class="coches">${l.map((t, i) => `<li><label><input type="checkbox" data-k="${g}${i}" ${coches[g + i] ? 'checked' : ''}><span>${t}</span></label></li>`).join('')}</${num ? 'ol' : 'ul'}>`;
  $('#prerequis').innerHTML = D.prerequis.map((p, i) => `<div><h4>${p[0]}</h4>${liste('p' + i + '-', p[1])}</div>`).join(''); $('#avalider').innerHTML = liste('v-', D.avalider);
  const avance = () => { const l = $$('#prerequis input'), n = l.filter(x => x.checked).length; $('#avance').textContent = n === l.length ? 'Tous les prérequis sont remplis.' : `${n} prérequis remplis sur ${l.length}.`; };
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.k; if (k) { coches[k] = e.target.checked; mem.ecrire('coches', coches); avance(); } }); avance();
  function proc(i) { $$('#proc-choix button').forEach((b, j) => b.setAttribute('aria-pressed', i === j)); $('#proc-corps').innerHTML = liste('r' + i + '-', D.procedures[i][1], true) + '<button type="button" id="proc-zero">Tout décocher</button>'; $('#proc-zero').onclick = () => { D.procedures[i][1].forEach((_, j) => delete coches['r' + i + '-' + j]); mem.ecrire('coches', coches); proc(i); }; }
  $('#proc-choix').innerHTML = D.procedures.map(p => `<button type="button">${p[0]}</button>`).join(''); $$('#proc-choix button').forEach((b, i) => b.onclick = () => proc(i)); proc(0);
  $('#t-tests').innerHTML = table(['Test', 'Fréquence', 'Critère de réussite'], D.tests);
  $('#risques').innerHTML = D.vigilance.map(v => `<div><dt>${v[0]}</dt><dd>${v[1]}</dd></div>`).join(''); $('#sources').innerHTML = D.sources.map(s => `<li><a href="${s[1]}">${s[0]}</a></li>`).join('');

  const liens = $$('.barre nav a'), io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) liens.forEach(a => { if (a.hash === '#' + x.target.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }), { rootMargin: '-30% 0px -65%' }); $$('main section[id]').forEach(s => io.observe(s));
  window.PRA = { sim, piece, rendre, choisir, passer, cadrer, onglet, proc, mettrePause, basculerTheme: () => $('#theme').click(), get mode() { return mode; }, get vue() { return vue; }, get v3() { return v3; }, get visite() { return vues3.fps; } };
})();
