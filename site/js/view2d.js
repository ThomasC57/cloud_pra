/* Vue 2D : un schéma SVG construit une fois, puis mis à jour par classes. */
(function () {
  const D = window.DATA;
  const VUES = { tout: [0, 0, 1280, 800], site: [22, 104, 700, 690], pra: [690, 0, 590, 700] };
  const LIENS = [
    /* id, famille, tracé */
    ['sectc1', 'elec', 'M84 730V345'], ['sect1', 'elec', 'M150 730V706H250V640'], ['sect2', 'elec', 'M180 730V716H490V640'], ['sectc2', 'elec', 'M200 730V724H660V345'], ['sectb', 'elec', 'M230 756H825V690M825 756H946V230H930'],
    ['voieA', 'elec', 'M335 604H371V560H395M395 560H399V230H405M165 604H141V230H165'], ['voieB', 'elec', 'M405 624H377V574H361V230H335M575 624H584V230H575'],
    ['froid1', 'froid', 'M112 345V668H250V652'], ['froid2', 'froid', 'M640 345V668H490V652'], ['chaud1', 'chaud', 'M250 184V170H92V215'], ['chaud2', 'chaud', 'M490 184V170H640V215'],
    ['fai1', 'data', 'M735 46H153V230H165'], ['fai2', 'data', 'M738 70H347V266H335'], ['neta', 'data', 'M165 230H153V462H165'], ['netb', 'data', 'M335 266H347V498H335'],
    ['hv1', 'data', 'M335 462H391V237H405'], ['hv2', 'data', 'M335 462H391V289H405'], ['cam', 'data', 'M335 498H385V341H405'], ['bkp', 'data', 'M335 498H385V414H405'], ['sbk', 'data', 'M335 498H385V484H405'],
    ['batA', 'data', 'M335 498H365V178H704V230H730'], ['batB', 'data', 'M335 498H365V178H704V470H730'], ['nomades', 'data', 'M980 50H915'],
    ['sauv', 'pra', 'M575 250H592V404H575'], ['pilote', 'pra', 'M575 484H592V436H575'], ['copie', 'pra', 'M575 424H716V612H748'], ['asr', 'pra', 'M575 226H600V84H762M888 84H958V233H995'], ['blob', 'pra', 'M575 394H608V94H780M868 94H966V425H995'],
    ['vpn', 'data', 'M905 72H974V168H995'], ['nomazure', 'data', 'M1200 96V146'], ['demarre', 'pra', 'M1120 262V286'], ['restaure', 'pra', 'M1120 396V376']
  ];
  const Y = { r1: 215, r2: 251, fw1: 287, fw2: 323, l3a: 367, l3b: 403, l2a: 447, l2b: 483 };
  const S = { hv1: [215, 48], hv2: [269, 48], cam: [323, 40], bkp: [385, 60], sbk: [464, 40] };

  function unite(id, x, y, w, h) {
    const e = D.equip[id], c = y + h / 2;
    return `<g class="eq" data-id="${id}" tabindex="0" role="button" aria-label="${e.nom}, ${e.type}"><rect class="eq-f" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><circle class="led" cx="${x + 13}" cy="${c}" r="4.5"/><text class="eq-n" x="${x + 26}" y="${c + 5}">${e.nom}</text>${id === 'hv1' || id === 'hv2' ? `<g class="pips" data-hote="${id}"></g>` : id === 'bkp' ? [0, 1, 2, 3, 4, 5].map(i => `<rect class="disque" x="${x + 96 + i * 11}" y="${y + 14}" width="7" height="${h - 28}" rx="1.5"/>`).join('') : ''}<text class="eq-t" x="${x + w - 10}" y="${c + 4}" text-anchor="end" data-t="${id}"></text></g>`;
  }
  function onduleur(id, x) { return `<g class="eq" data-id="${id}" tabindex="0" role="button" aria-label="${D.equip[id].nom}"><rect class="eq-f" x="${x}" y="588" width="170" height="52" rx="4"/><circle class="led" cx="${x + 13}" cy="607" r="4.5"/><text class="eq-n" x="${x + 26}" y="612">${D.equip[id].nom}</text><text class="eq-t" x="${x + 160}" y="612" text-anchor="end" data-b="${id}"></text><rect class="jauge" x="${x + 12}" y="623" width="146" height="7" rx="3.5"/><rect class="jauge-v" data-j="${id}" x="${x + 12}" y="623" width="146" height="7" rx="3.5"/></g>`; }
  function baie(id, x, nom) { return `<g class="baie" data-baie="${id}" tabindex="0" role="button" aria-label="${nom}, voir les specs"><rect class="baie-f" x="${x - 6}" y="184" width="182" height="466" rx="8"/><rect class="chaleur" x="${x - 6}" y="184" width="182" height="466" rx="8"/><text class="titre" x="${x + 85}" y="205" text-anchor="middle">${nom}</text></g>`; }
  function clim(id, x) { return `<g class="eq clim" data-id="${id}" tabindex="0" role="button" aria-label="${D.equip[id].nom}"><rect class="eq-f" x="${x}" y="215" width="70" height="130" rx="6"/><g class="helice" style="transform-origin:${x + 35}px 268px"><path d="M${x + 35} 268c-4-14 2-24 10-24s8 14-10 24zm0 0c14-4 24 2 24 10s-14 8-24-10zm0 0c4 14-2 24-10 24s-8-14 10-24zm0 0c-14 4-24-2-24-10s14-8 24 10z"/></g><text class="eq-n" x="${x + 35}" y="322" text-anchor="middle">${D.equip[id].nom}</text><circle class="led" cx="${x + 35}" cy="334" r="4"/></g>`; }
  const poste = (x, y) => `<g class="poste"><rect x="${x}" y="${y}" width="34" height="23" rx="3"/><path d="M${x + 11} ${y + 29}h12M${x + 17} ${y + 23}v6"/></g>`;
  const wifi = (x, y) => `<g class="poste"><path d="M${x} ${y + 9}a18 18 0 0 1 28 0M${x + 6} ${y + 15}a10 10 0 0 1 16 0"/><circle cx="${x + 14}" cy="${y + 21}" r="2.5"/></g>`;
  const camera = (x, y) => `<g class="poste"><rect x="${x}" y="${y}" width="24" height="14" rx="3"/><path d="M${x + 24} ${y + 5}l9-4v12l-9-4M${x + 10} ${y + 14}v9"/></g>`;
  const impr = (x, y) => `<g class="poste"><rect x="${x}" y="${y + 8}" width="32" height="15" rx="3"/><path d="M${x + 6} ${y + 8}V${y}h20v8M${x + 6} ${y + 18}h20v9H${x + 6}z"/></g>`;

  function Vue2D(hote, choisir) {
    const el = document.createElement('div'); el.className = 'v2d'; hote.appendChild(el); this.el = el; this.vb = VUES.tout.slice();
    el.innerHTML = `<svg viewBox="0 0 1280 800" role="group" aria-label="Schéma animé du site principal et du site de secours">
<defs><clipPath id="clipbat"><rect width="1280" height="800"/></clipPath></defs>
<rect class="salle" x="40" y="130" width="650" height="560" rx="10"/><rect class="salle-t" x="40" y="130" width="650" height="560" rx="10"/><text class="zone" x="56" y="151">Salle serveurs</text><text class="zone temp" x="674" y="151" text-anchor="end" data-temp></text>
<g class="eq zoneq" data-id="batA" tabindex="0" role="button" aria-label="Bâtiment A"><rect class="bat" x="730" y="130" width="200" height="200" rx="10"/><text class="zone" x="746" y="154">Bâtiment A</text><rect class="sw" x="746" y="214" width="168" height="30" rx="4"/><circle class="led" cx="760" cy="229" r="4.5"/><text class="eq-n" x="773" y="234">2 × L2 en stack</text>${poste(748, 268)}${wifi(796, 268)}${impr(836, 268)}${camera(882, 270)}</g>
<g class="eq zoneq" data-id="batB" tabindex="0" role="button" aria-label="Bâtiment B"><rect class="bat" x="730" y="370" width="200" height="320" rx="10"/><text class="zone" x="746" y="394">Bâtiment B</text><rect class="sw" x="746" y="454" width="168" height="30" rx="4"/><circle class="led" cx="760" cy="469" r="4.5"/><text class="eq-n" x="773" y="474">2 × L2 en stack</text>${poste(748, 508)}${wifi(796, 508)}${impr(836, 508)}${camera(882, 510)}</g>
<g class="eq zoneq" data-id="azure" tabindex="0" role="button" aria-label="Azure, site de secours"><rect class="bat nuage" x="980" y="130" width="280" height="560" rx="10"/><text class="zone" x="1244" y="154" text-anchor="end">Azure</text><rect class="sw" x="995" y="150" width="130" height="38" rx="4"/><text class="eq-n" x="1060" y="174" text-anchor="middle">Passerelle VPN</text><rect class="sw" x="995" y="205" width="250" height="56" rx="4"/><text class="eq-n" x="1010" y="229">Azure Site Recovery</text><text class="sous" x="1010" y="248" data-asr></text><rect class="sw vmz" x="995" y="286" width="250" height="90" rx="4"/><text class="eq-n" x="1010" y="308">VM de reprise</text><text class="sous" x="1230" y="308" text-anchor="end" data-vmz></text><g class="pips" data-hote="azure"></g><rect class="sw" x="995" y="397" width="250" height="56" rx="4"/><text class="eq-n" x="1010" y="421">Stockage Blob immuable</text><text class="sous" x="1010" y="440" data-blob></text><text class="sous" x="1010" y="500">Coût des VM pendant la bascule</text><text class="gros" x="1010" y="540" data-cout></text><text class="sous" x="1010" y="566" data-coutinfo></text></g>
${baie('baie1', 165, 'Baie 1, réseau')}${baie('baie2', 405, 'Baie 2, serveurs')}
<g class="liens">${LIENS.map(l => `<g class="lien ${l[1]}" data-l="${l[0]}"><path class="fil" d="${l[2]}"/><path class="flux" d="${l[2]}"/></g>`).join('')}</g>
<g class="eq zoneq"><ellipse class="bat nuage" cx="825" cy="62" rx="92" ry="40"/><text class="zone" x="825" y="67" text-anchor="middle">Internet</text></g>
<g class="zoneq"><rect class="bat" x="980" y="20" width="280" height="76" rx="10"/><text class="zone" x="1000" y="54">Télétravail</text><text class="sous" x="1000" y="75" data-nom></text>${poste(1204, 42)}</g>
${Object.keys(Y).map(id => unite(id, 165, Y[id], 170, 30)).join('')}${Object.keys(S).map(id => unite(id, 405, S[id][0], 170, S[id][1])).join('')}${onduleur('ups1', 165)}${onduleur('ups2', 405)}${clim('clim1', 57)}${clim('clim2', 605)}
<g class="eq" data-id="rplk" tabindex="0" role="button" aria-label="SN RPLK"><rect class="eq-f" x="748" y="582" width="164" height="60" rx="4"/><circle class="led" cx="761" cy="612" r="4.5"/><text class="eq-n" x="774" y="617">SN RPLK</text>${[0, 1, 2, 3, 4, 5].map(i => `<rect class="disque" x="${842 + i * 11}" y="596" width="7" height="32" rx="1.5"/>`).join('')}</g>
<g class="secteur"><rect class="bat" x="50" y="730" width="180" height="54" rx="8"/><path class="eclair" d="M76 740l-12 18h9l-4 16 14-20h-9z"/><text class="eq-n" x="96" y="754">Réseau électrique</text><text class="sous" x="96" y="772" data-sect></text></g>
<g class="feu" aria-hidden="true">${[130, 210, 300, 380, 460, 550, 620].map((x, i) => `<path style="animation-delay:-${i * .23}s" d="M${x} 690c-34-20-26-60-6-84 4 18 12 20 14 10 2-22-4-40 8-60 6 30 38 52 34 92-2 22-20 42-50 42z"/>`).join('')}</g><text class="perdu" x="365" y="420" text-anchor="middle"></text>
</svg>`;
    const svg = this.svg = el.firstElementChild;
    const act = ev => { const eq = ev.target.closest('[data-id]'), b = ev.target.closest('[data-baie]'); if (eq) choisir(eq.dataset.id); else if (b) choisir(b.dataset.baie); };
    svg.addEventListener('click', act); svg.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(ev); } });
    this.q = s => svg.querySelector(s); this.liens = {}; svg.querySelectorAll('[data-l]').forEach(g => this.liens[g.dataset.l] = g); this.eqs = [...svg.querySelectorAll('.eq[data-id]')]; this.pips = {};
  }
  const P = Vue2D.prototype;
  P.vue = function (nom) {
    const a = this.vb.slice(), b = VUES[nom], t0 = performance.now(), d = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 600; cancelAnimationFrame(this.raf);
    const f = t => { const k = Math.min(1, (t - t0) / d), s = 1 - Math.pow(1 - k, 3); this.vb = a.map((v, i) => v + (b[i] - v) * s); this.svg.setAttribute('viewBox', this.vb.map(v => v.toFixed(1)).join(' ')); if (k < 1) this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); this.svg.setAttribute('preserveAspectRatio', b[0] === VUES.pra[0] ? 'xMaxYMid meet' : 'xMidYMid meet');
  };
  const txt = (n, v) => { if (n && n.textContent !== v) n.textContent = v; };
  P.maj = function (sim, sel) {
    const e = sim.e, L = Sim.liens(sim); this.svg.classList.toggle('batterie', !e.secteur); this.svg.classList.toggle('incendie', e.incendie); this.svg.classList.toggle('perdu-site', e.site);
    for (const id in L) if (this.liens[id]) this.liens[id].dataset.st = L[id];
    this.eqs.forEach(g => { const id = g.dataset.id, ok = id === 'batA' ? e.batA : id === 'batB' ? e.batB : e.up[id]; const hote = sim.vms.some(v => v.loc === id && v.st === 'enc'); g.dataset.st = hote ? 'enc' : ok ? 'on' : 'ko'; g.classList.toggle('sel', sel === id); });
    this.svg.querySelectorAll('[data-baie]').forEach(b => b.classList.toggle('sel', sel === b.dataset.baie));
    this.svg.querySelectorAll('[data-t]').forEach(n => txt(n, ['hv1', 'hv2', 'bkp'].includes(n.dataset.t) ? '' : e.up[n.dataset.t] ? Math.round(sim.tempEquip(n.dataset.t)) + ' °C' : 'arrêt'));
    ['ups1', 'ups2'].forEach(u => { const k = sim.batt[u] / Sim.BATT, a = sim.autonomie(u); this.q(`[data-j=${u}]`).setAttribute('width', e.up[u] ? 146 * k : 0); txt(this.q(`[data-b=${u}]`), !e.up[u] ? 'arrêt' : a != null ? Sim.duree(a) : Math.round(k * 100) + ' %'); });
    const t = sim.temp; txt(this.q('[data-temp]'), Math.round(t) + ' °C'); this.svg.style.setProperty('--degre', Math.max(0, Math.min(1, (t - 24) / 24)).toFixed(3));
    ['hv1', 'hv2', 'azure'].forEach(h => {
      const l = sim.vms.filter(v => v.loc === h), cle = l.map(v => v.id + v.st).join(); if (this.pips[h] === cle) return; this.pips[h] = cle;
      const g = this.q(`[data-hote=${h}]`); g.innerHTML = l.map((v, i) => h === 'azure' ? `<g><rect class="pip ${v.st}" x="${1010 + (i % 3) * 76}" y="${318 + Math.floor(i / 3) * 27}" width="70" height="22" rx="3"/><text class="pip-n" x="${1045 + (i % 3) * 76}" y="${333 + Math.floor(i / 3) * 27}" text-anchor="middle">${v.nom.slice(3)}</text></g>` : `<rect class="pip ${v.st}" x="${503 + (i % 4) * 16}" y="${(h === 'hv1' ? 225 : 279) + Math.floor(i / 4) * 15}" width="12" height="12" rx="2"><title>${v.nom}</title></rect>`).join('');
    });
    const crit = sim.vms.filter(v => v.crit), az = crit.filter(v => v.loc === 'azure'), on = az.filter(v => v.st === 'on').length;
    txt(this.q('[data-vmz]'), !az.length ? 'Éteintes' : on === 3 ? 'En service' : 'Démarrage'); txt(this.q('[data-asr]'), az.length ? 'Plan de reprise lancé' : L.asr === 'on' ? 'Copie toutes les 5 min' : 'Dernière copie à ' + Sim.heure(crit[1].repl)); txt(this.q('[data-blob]'), L.blob === 'on' ? 'Copie Veeam chaque nuit' : 'Copie suspendue');
    txt(this.q('[data-cout]'), sim.cout.toFixed(2).replace('.', ',') + ' €'); txt(this.q('[data-coutinfo]'), on ? '1,30 € par heure à trois VM' : 'VM éteintes, non facturées');
    txt(this.q('[data-nom]'), !e.nomades ? 'Aucun accès' : e.internet && !e.azureActif ? 'VPN vers le site' : 'VPN vers Azure'); txt(this.q('[data-sect]'), e.secteur ? 'Normal' : 'Coupé'); txt(this.q('.perdu'), e.site ? 'Site perdu' : e.incendie ? 'Salle détruite' : '');
  };
  P.couche = function (nom, on) { this.svg.classList.toggle('sans-' + nom, !on); };
  P.pause = function (p) { this.svg.classList.toggle('pause', p); };
  window.Vue2D = Vue2D;
})();
