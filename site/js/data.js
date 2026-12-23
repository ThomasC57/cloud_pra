/* Données du livrable PRA. Modifier ici met à jour tout le site. */
(function (root) {
  const D = {};

  D.services = [
    { id: 'ad', nom: 'Annuaire AD / DNS', court: 'Annuaire', rto: 60, rpo: 15, go: '0,1 To' },
    { id: 'metier', nom: 'Logiciel métier', court: 'Métier', rto: 120, rpo: 15, go: '0,3 To' },
    { id: 'fichiers', nom: 'Serveur de fichiers', court: 'Fichiers', rto: 240, rpo: 15, go: '2,0 To' },
    { id: 'infra', nom: 'DHCP et impression', court: 'DHCP, impression', rto: 1440, rpo: 1440, go: '0,1 To' },
    { id: 'superv', nom: 'Supervision et journaux', court: 'Supervision', rto: 1440, rpo: 1440, go: '0,2 To' },
    { id: 'cam', nom: 'Caméras', court: 'Caméras', rto: 4320, rpo: null, go: 'Configuration seule' }
  ];

  D.vms = [
    { id: 'dc1', nom: 'VM-DC1', home: 'hv1', os: 'Windows Server 2025', cpu: 2, ram: 8, disque: 100, role: 'Annuaire AD et DNS principal', crit: true, azure: 20 },
    { id: 'metier', nom: 'VM-METIER', home: 'hv1', os: 'Windows Server 2025', cpu: 8, ram: 32, disque: 300, role: 'Logiciel métier et sa base', crit: true, azure: 35 },
    { id: 'fic', nom: 'VM-FIC', home: 'hv1', os: 'Windows Server 2025', cpu: 4, ram: 16, disque: 2000, role: 'Serveur de fichiers', crit: true, azure: 50 },
    { id: 'dc2', nom: 'VM-DC2', home: 'hv2', os: 'Windows Server 2025', cpu: 2, ram: 8, disque: 100, role: 'Annuaire AD et DNS secondaire' },
    { id: 'infra', nom: 'VM-INFRA', home: 'hv2', os: 'Windows Server 2025', cpu: 2, ram: 8, disque: 100, role: 'DHCP et impression', azure: 480 },
    { id: 'superv', nom: 'VM-SUPERV', home: 'hv2', os: 'Linux', cpu: 2, ram: 8, disque: 200, role: 'Supervision et journaux', azure: 480 }
  ];

  /* voie : arrivée(s) électrique(s). w : puissance estimée, sert au calcul d'autonomie. */
  const net = (nom, role, voie, pair) => ({ nom, type: 'Réseau', role, voie, w: 60, baie: 1, specs: [['Fonction', role], ['Redondance', pair], ['Modèle', 'Non défini dans le livrable, à choisir avec l\'intégrateur']] });
  D.equip = {
    r1: net('R1', 'Routeur, fournisseur 1', 'A', 'VRRP avec R2'),
    r2: net('R2', 'Routeur, fournisseur 2', 'B', 'VRRP avec R1'),
    fw1: net('FW 1', 'Pare-feu actif', 'A', 'Cluster HA avec FW 2'),
    fw2: net('FW 2', 'Pare-feu passif', 'B', 'Cluster HA avec FW 1'),
    l3a: net('L3 A', 'Cœur de réseau, routage inter-VLAN', 'A', 'Stack avec L3 B'),
    l3b: net('L3 B', 'Cœur de réseau, routage inter-VLAN', 'B', 'Stack avec L3 A'),
    l2a: net('L2 A', 'Distribution', 'A', 'Stack avec L2 B, liens LACP'),
    l2b: net('L2 B', 'Distribution', 'B', 'Stack avec L2 A, liens LACP'),
    hv1: { nom: 'SRV-HV1', type: 'Hôte Hyper-V', role: 'Production : annuaire, métier, fichiers', voie: 'AB', w: 350, baie: 2, prix: '31 000 € HT', specs: [['Modèle', 'Dell PowerEdge R660xs, 1U'], ['Processeur', '1 × Xeon Silver 4514Y, 16 cœurs, 2,0 GHz'], ['Mémoire', '128 Go DDR5 ECC (4 × 32 Go)'], ['Système', '2 × 480 Go SSD, RAID 1'], ['Données', '4 × 3,84 To SSD, RAID 10, 7,68 To utiles'], ['Contrôleur', 'PERC H755'], ['Réseau', '2 × 10 GbE, iDRAC9'], ['Alimentation', '2 blocs redondants']] },
    hv2: { nom: 'SRV-HV2', type: 'Hôte Hyper-V', role: 'Annuaire secondaire, DHCP, supervision', voie: 'AB', w: 350, baie: 2, prix: '31 000 € HT', specs: [['Modèle', 'Dell PowerEdge R660xs, 1U'], ['Processeur', '1 × Xeon Silver 4514Y, 16 cœurs, 2,0 GHz'], ['Mémoire', '128 Go DDR5 ECC (4 × 32 Go)'], ['Système', '2 × 480 Go SSD, RAID 1'], ['Données', '4 × 3,84 To SSD, RAID 10, 7,68 To utiles'], ['Contrôleur', 'PERC H755'], ['Réseau', '2 × 10 GbE, iDRAC9'], ['Alimentation', '2 blocs redondants']] },
    cam: { nom: 'SRV-CAM', type: 'Serveur caméras', role: '16 caméras, 30 jours d\'images', voie: 'AB', w: 200, baie: 2, prix: '16 200 € HT', specs: [['Modèle', 'Dell PowerEdge R360, 1U'], ['Processeur', '1 × Xeon E-2400, 8 cœurs'], ['Mémoire', '32 Go DDR5 ECC (2 × 16 Go)'], ['Stockage', '4 × 8 To, RAID 5, 24 To utiles'], ['Contrôleur', 'PERC H755'], ['Réseau', '2 × 1 GbE'], ['Alimentation', '2 blocs']] },
    bkp: { nom: 'SN BKP', type: 'NAS de sauvegarde', role: 'Dépôt Veeam, instantanés immuables', voie: 'AB', w: 100, baie: 2, prix: '8 800 € HT', specs: [['Modèle', 'Synology RS2423RP+, 2U, 12 baies'], ['Processeur', 'AMD Ryzen V1780B, 4 cœurs'], ['Mémoire', '16 Go ECC'], ['Volume SSD', '2 × 3,84 To, RAID 1, dernières copies des VM critiques'], ['Volume disques', '6 × 8 To, RAID 6, 32 To utiles'], ['Réseau', '1 × 10 GbE, 2 × 1 GbE'], ['Alimentation', '2 blocs redondants']] },
    sbk: { nom: 'SRV-BKP', type: 'Serveur de sauvegarde', role: 'Veeam, hors du domaine Active Directory', voie: 'AB', w: 120, baie: 2, prix: '6 500 € HT', specs: [['Modèle', 'Dell PowerEdge R260, 1U'], ['Processeur', '1 × Xeon E-2400, 8 cœurs'], ['Mémoire', '32 Go DDR5 ECC (2 × 16 Go)'], ['Stockage', '2 × 480 Go SSD, RAID 1'], ['Système', 'Windows Server 2025, en groupe de travail'], ['Réseau', '1 × 10 GbE, VLAN 70 seul'], ['Alimentation', '2 blocs redondants, à confirmer au devis']] },
    rplk: { nom: 'SN RPLK', type: 'NAS de réplique', role: 'Deuxième copie, dans un autre bâtiment', voie: 'secteur', w: 100, prix: '5 600 € HT', specs: [['Modèle', 'Synology RS2423+, 2U, 12 baies'], ['Processeur', 'AMD Ryzen V1780B, 4 cœurs'], ['Mémoire', '16 Go ECC'], ['Stockage', '6 × 8 To, RAID 6, 32 To utiles'], ['Réseau', '1 × 10 GbE, 2 × 1 GbE'], ['Alimentation', '1 bloc, sans onduleur']] },
    ups1: { nom: 'Onduleur A', type: 'Énergie', role: 'Alimente la voie A des deux baies', baie: 1, prix: '1 500 € HT', specs: [['Batterie simulée', '500 Wh'], ['Autonomie', 'Environ 37 min à deux, 19 min seul'], ['Modèle', 'Non défini dans le livrable']] },
    ups2: { nom: 'Onduleur B', type: 'Énergie', role: 'Alimente la voie B des deux baies', baie: 2, prix: '1 500 € HT', specs: [['Batterie simulée', '500 Wh'], ['Autonomie', 'Environ 37 min à deux, 19 min seul'], ['Modèle', 'Non défini dans le livrable']] },
    clim1: { nom: 'Clim 1', type: 'Climatisation', role: 'Refroidit la salle, une seule unité suffit', specs: [['Consigne', '22 °C'], ['Alimentation', 'Secteur seul, non secourue'], ['Modèle', 'Hypothèse du simulateur, absente du livrable']] },
    clim2: { nom: 'Clim 2', type: 'Climatisation', role: 'Refroidit la salle, une seule unité suffit', specs: [['Consigne', '22 °C'], ['Alimentation', 'Secteur seul, non secourue'], ['Modèle', 'Hypothèse du simulateur, absente du livrable']] },
    batA: { nom: 'Bâtiment A', type: 'Utilisateurs', role: 'Postes, téléphones, Wi-Fi, imprimantes, caméras', specs: [['Commutateurs', '2 × L2 en stack'], ['Alimentation', 'Secteur seul']] },
    batB: { nom: 'Bâtiment B', type: 'Utilisateurs', role: 'Postes, Wi-Fi, imprimantes, caméras et SN RPLK', specs: [['Commutateurs', '2 × L2 en stack'], ['Alimentation', 'Secteur seul']] },
    azure: { nom: 'Azure, France Centre', type: 'Site de secours', role: 'Réplication, sauvegardes et VM de reprise', specs: [['Réplication', 'Azure Site Recovery, toutes les 5 min'], ['VM protégées', 'VM-DC1, VM-METIER, VM-FIC'], ['Sauvegardes', 'Stockage Blob immuable, 5 To'], ['Réseau', '10.10.0.0/16, passerelle VPN VpnGw1AZ'], ['Coût en veille', '6 823 € HT par an, Veeam compris, hors EDR'], ['Coût en bascule', '1,30 € par heure pour les 3 VM critiques']] }
  };
  D.baies = {
    baie1: { nom: 'Baie 1, réseau', liste: ['r1', 'r2', 'fw1', 'fw2', 'l3a', 'l3b', 'l2a', 'l2b', 'ups1'] },
    baie2: { nom: 'Baie 2, serveurs', liste: ['hv1', 'hv2', 'cam', 'bkp', 'sbk', 'ups2'] }
  };

  D.pannes = [
    { groupe: 'Énergie', items: [['secteur', 'Coupure de courant'], ['ups1', 'Onduleur A en panne'], ['ups2', 'Onduleur B en panne']] },
    { groupe: 'Refroidissement', items: [['clim1', 'Clim 1 en panne'], ['clim2', 'Clim 2 en panne']] },
    { groupe: 'Connexions', items: [['fai1', 'Fournisseur Internet 1 coupé'], ['fai2', 'Fournisseur Internet 2 coupé'], ['fibreB', 'Fibre du bâtiment B coupée'], ['azure', 'Azure injoignable']] },
    { groupe: 'Réseau', items: [['r1', 'Routeur R1'], ['r2', 'Routeur R2'], ['fw1', 'Pare-feu 1'], ['fw2', 'Pare-feu 2'], ['l3a', 'Cœur L3 A'], ['l3b', 'Cœur L3 B'], ['l2a', 'Distribution L2 A'], ['l2b', 'Distribution L2 B']] },
    { groupe: 'Serveurs et stockage', items: [['hv1', 'SRV-HV1'], ['hv2', 'SRV-HV2'], ['cam', 'SRV-CAM'], ['bkp', 'SN BKP'], ['sbk', 'SRV-BKP'], ['rplk', 'SN RPLK']] },
    { groupe: 'Sinistres', items: [['rancon', 'Rançongiciel détecté tout de suite'], ['rancontard', 'Rançongiciel découvert tard'], ['incendie', 'Incendie de la salle serveurs'], ['site', 'Perte complète du site']] }
  ];
  D.scenarios = [
    ['Coupure de courant', ['secteur']],
    ['Courant et onduleur A', ['secteur', 'ups1']],
    ['Climatisation à l\'arrêt', ['clim1', 'clim2']],
    ['Panne de SRV-HV1', ['hv1']],
    ['Internet coupé', ['fai1', 'fai2']],
    ['Rançongiciel', ['rancon']],
    ['Rançongiciel tardif', ['rancontard']],
    ['Incendie', ['incendie']],
    ['Site perdu', ['site']]
  ];

  D.comparatif = {
    cols: ['Azure Site Recovery', 'Veeam Essentials', 'Zerto (HPE)'],
    rows: [
      ['Rôle principal', 'Réplication vers Azure et bascule', 'Sauvegarde, restauration, réplication', 'Réplication continue et bascule'],
      ['RPO typique', '30 s ou 5 min', 'Intervalle entre sauvegardes, 15 min à 24 h', 'Quelques secondes'],
      ['RTO typique', 'Moins de 1 h par VM', 'Quelques minutes en local, plusieurs heures vers Azure', 'Quelques minutes'],
      ['Hyper-V', 'Oui, Windows Server 2012 R2 à 2025', 'Oui', 'Avenir incertain, à faire confirmer par HPE'],
      ['Reprise dans Azure', 'Oui, native', 'Oui, par restauration directe', 'Oui'],
      ['Retour arrière après rançongiciel', 'Limité à un historique court', 'Oui, copies immuables sur plusieurs mois', 'Limité au journal, quelques jours'],
      ['Restauration d\'un fichier isolé', 'Non', 'Oui', 'Oui'],
      ['Test sans arrêt de production', 'Oui', 'Oui, en environnement isolé', 'Oui'],
      ['Licence', 'Environ 25 $ par VM et par mois', '95 $ par charge et par an, lots de 5', 'Sur devis, 745 à 1 000 $ par VM et par an estimés'],
      ['Complexité', 'Moyenne', 'Faible à moyenne', 'Moyenne à élevée'],
      ['Verdict', 'Retenu pour les 3 VM critiques', 'Retenu pour toutes les VM', 'Écarté']
    ],
    couts: [['Veeam seul', 10000, 10000, 'RTO de 4 h incertain pour les fichiers'], ['Azure Site Recovery seul', 15800, 15800, 'Aucune sauvegarde longue durée'], ['Veeam et Azure Site Recovery', 20500, 20500, 'Répond aux objectifs, avec la protection contre le rançongiciel'], ['Zerto, bloc de 25 VM', 68000, 86000, 'Sauvegarde longue durée à ajouter']]
  };

  D.capex = [
    ['Dell PowerEdge R660xs', 2, 31000, 62000, 'Configuration Dell à 25 767 €, SSD de données estimés'],
    ['Dell PowerEdge R360', 1, 16200, 16200, 'Configuration Dell Belgique à 15 006 €, disques estimés'],
    ['Synology RS2423RP+ avec disques', 1, 6400, 6400, 'Estimation'],
    ['Volume SSD de SN BKP, 3,84 To', 2, 1200, 2400, 'Estimation'],
    ['Dell PowerEdge R260 (SRV-BKP)', 1, 6500, 6500, 'Configuration Dell Belgique à 5 322 €, mémoire et disques estimés'],
    ['Synology RS2423+ avec disques', 1, 5600, 5600, 'Châssis à 3 515 €, disques et mémoire estimés'],
    ['Windows Server 2025 Standard, 16 cœurs', 8, 1083, 8666, '1 299,95 € chez LDLC, supposé TTC'],
    ['Licences d\'accès utilisateur Windows', 50, 45, 2250, 'Estimation'],
    ['Onduleurs', 2, 1500, 3000, 'Estimation']
  ];
  D.tarifs = { jour: 900, joursNeuf: 18, joursExistant: 14, edr: 3 * 12 * 0.9115, renfort: 9983, asrVm: 22.7884, disqueGo: 9.6258 / 128, transactions: 20, vpnMois: 0.1914 * 730 + 4, blobTo: 9.6, blobOps: 10, essai: 25, veeam: 95 * 0.9115, bascule: 1.3017 };

  D.rancon = {
    delais: [['Annuaire AD / DNS', '1 h', '1 h 30', '45 min'], ['Logiciel métier', '2 h', '2 h 30', '1 h 15'], ['Serveur de fichiers', '4 h', '4 h 30', '2 h 10'], ['Données perdues', '15 min', '4 h', '15 min au plus']],
    mesures: [
      ['Serveur de sauvegarde physique, hors du domaine', 'Veeam tournait dans une VM : elle aurait été chiffrée avec les autres. SRV-BKP garde ses propres comptes.', '7 583 €'],
      ['Volume SSD dans SN BKP', 'Les VM critiques démarrent directement depuis la sauvegarde, sans attendre la copie de 2 To.', '2 400 €'],
      ['EDR sur les postes et les serveurs', 'Il isole les machines touchées et donne l\'heure du début de l\'attaque, donc la bonne copie à restaurer.', '1 969 € par an'],
      ['Réseau isolé et procédure chronométrée', 'Chaque copie est analysée avant de revenir en production. L\'exercice a lieu deux fois par an.', '3 jours, 2 700 €']
    ]
  };
  D.prerequis = [
    ['Réseau', ['Débit d\'envoi de 500 Mbit/s : la première copie des 2,4 To critiques prend environ 14 h à 75 % du débit', 'Sortie HTTPS (port 443) ouverte depuis les hôtes Hyper-V et SRV-BKP vers Azure', 'Tunnel VPN IPsec entre les pare-feu et Azure, et VPN client pour les utilisateurs', 'Réseau Azure en 10.10.0.0/16, distinct du site en 10.0.0.0/16']],
    ['Azure', ['Abonnement avec un responsable, un budget et une alerte de dépense', 'Coffre Recovery Services, réseau virtuel et stockage immuable en France Centre', 'Quota d\'au moins 14 vCPU Dsv5 dans la région']],
    ['Serveurs', ['Windows Server 2025 à jour sur les deux hôtes, fournisseur Azure Site Recovery installé', 'VM critiques sans disque partagé ni disque chiffré par BitLocker', 'Accord écrit de l\'éditeur du logiciel métier pour une exécution dans Azure']],
    ['Sécurité', ['SRV-BKP et les hôtes Hyper-V hors du domaine AD, avec des comptes dédiés', 'EDR sur les 50 postes et les serveurs, isolement automatique activé', 'Une personne joignable en permanence, autorisée à tout isoler', 'Comptes de sauvegarde et Azure séparés du domaine AD, avec double authentification', 'Clés, mots de passe et plan conservés hors du site, dont une version papier']]
  ];
  D.planning = [
    ['Cadrage', 1, 2, '2 jours', 'Valider les RTO et RPO, inventorier les VM, mesurer le débit et le volume modifié chaque jour.'],
    ['Commande et livraison', 3, 6, '', 'Commander serveurs, NAS et licences. Ouvrir l\'abonnement Azure pendant l\'attente.'],
    ['Installation des serveurs', 6, 7, '5 jours', 'Installer Hyper-V et SRV-BKP, migrer les VM, déployer l\'EDR, créer VM-DC2 et déplacer SN RPLK au bâtiment B.'],
    ['Sauvegarde Veeam', 7, 8, '4 jours', 'Dépôt SSD et disques sur SN BKP, instantanés immuables, labo de test isolé, copies chaque nuit vers SN RPLK et Azure Blob. VM critiques toutes les 15 min.'],
    ['Azure Site Recovery', 8, 10, '4 jours', 'Coffre, réseau virtuel, VPN, réplication à 5 min et plan de reprise ordonné : annuaire, métier, fichiers.'],
    ['Essai complet et recette', 11, 12, '3 jours', 'Basculer dans un réseau isolé, jouer une attaque par rançongiciel, chronométrer, corriger, former deux personnes.']
  ];
  D.procedures = [
    ['Bascule vers Azure', ['Le responsable du PRA déclare le sinistre et note l\'heure.', 'Vérifier l\'absence de rançongiciel. En cas de doute, passer à la procédure dédiée.', 'Arrêter les VM d\'origine si elles répondent encore, pour éviter les doublons.', 'Lancer le plan de reprise dans le coffre Azure et choisir le dernier point cohérent.', 'Contrôler VM-DC1 : ouverture de session et résolution DNS.', 'Contrôler VM-METIER, puis VM-FIC, avec un utilisateur témoin.', 'Rétablir l\'accès : VPN du site s\'il fonctionne, sinon VPN client.', 'Valider la bascule, prévenir les utilisateurs et relancer la sauvegarde des VM dans Azure.']],
    ['Reprise après rançongiciel', ['0 min : l\'EDR isole les machines touchées et prévient l\'astreinte.', 'Avant 10 min : couper Internet, isoler les serveurs sans les éteindre, suspendre la réplication Azure et la purge des sauvegardes.', 'Avant 20 min : relever dans l\'EDR l\'heure de la première action malveillante et choisir la copie juste avant. Si l\'intrusion dure depuis plus d\'un jour, passer en reprise longue.', 'Garder les disques chiffrés comme preuves : la restauration crée de nouvelles VM.', 'Avant 45 min : analyser puis démarrer VM-DC1 depuis le volume SSD, dans le réseau isolé. Changer les mots de passe à privilèges et celui de krbtgt.', 'Avant 1 h 15 : analyser et démarrer VM-METIER, contrôler avec un utilisateur témoin.', 'Avant 2 h 10 : analyser et démarrer VM-FIC. Ne rouvrir le réseau qu\'aux postes contrôlés.', 'Déplacer les VM vers les disques des hôtes, sans arrêt, puis reconstruire VM-DC2.', 'Prévenir l\'assureur et les autorités. La CNIL doit être notifiée sous 72 h si des données personnelles sont touchées.']],
    ['Retour sur site', ['Remettre en service un hôte Hyper-V et le réenregistrer dans le coffre.', 'Lancer la synchronisation inverse d\'Azure vers le site, sans arrêt des utilisateurs.', 'Planifier une coupure courte, basculer vers le site et contrôler les services.', 'Réactiver la réplication vers Azure, puis vérifier les sauvegardes.']]
  ];
  D.tests = [['Attaque par rançongiciel simulée', 'Tous les 6 mois', 'Annuaire en 1 h, métier en 2 h, fichiers en 4 h'], ['Rapport de sauvegarde et de réplication', 'Chaque jour', 'Aucune erreur non traitée'], ['Restauration d\'un fichier au hasard', 'Chaque mois', 'Fichier lisible en moins de 30 min'], ['Bascule d\'essai en réseau isolé', 'Tous les 6 mois', 'RTO et RPO respectés'], ['Exercice complet avec les utilisateurs', 'Chaque année', 'Logiciel métier utilisable depuis Azure']];
  D.vlans = [['10', 'Administration', '10.0.10.0/24'], ['20', 'Serveurs', '10.0.20.0/24'], ['30', 'Postes et téléphones', '10.0.30.0/24'], ['40', 'Imprimantes', '10.0.40.0/24'], ['50', 'Wi-Fi', '10.0.50.0/24'], ['60', 'Caméras', '10.0.60.0/24'], ['70', 'Sauvegarde', '10.0.70.0/24']];
  D.vigilance = [
    ['Une intrusion ancienne reste longue à traiter', 'Si l\'attaquant est là depuis des jours, il faut enquêter et remonter à une copie plus ancienne. Compter de plusieurs heures à plusieurs jours, sans garantie sur les RTO et RPO.'],
    ['Les délais supposent une astreinte', 'L\'EDR isole seul les machines, mais une personne doit décider de restaurer. Sans astreinte la nuit, ajouter le temps de la joindre.'],
    ['Les hôtes Hyper-V doivent rester sains', 'S\'ils sont chiffrés, il faut les réinstaller avant de restaurer. Les garder hors du domaine et à jour réduit ce risque.'],
    ['Le pare-feu peut être contourné', 'Les routeurs arrivent sur les L3, alors que les pare-feu sont branchés sur les L2. Placer les pare-feu entre les routeurs et le cœur.'],
    ['Aucun groupe électrogène', 'Les onduleurs tiennent environ 37 minutes, puis tout s\'arrête. La bascule Azure prend le relais.'],
    ['La climatisation n\'est pas secourue', 'Pendant une coupure de courant, la salle chauffe tant que les serveurs tournent sur batterie.'],
    ['SN RPLK et les bâtiments n\'ont pas d\'onduleur', 'Une coupure arrête la deuxième copie et les postes. Un petit onduleur suffirait pour le NAS.'],
    ['SRV-BKP est unique', 'S\'il tombe, il faut réinstaller Veeam avant de restaurer, soit environ 45 min. Garder la configuration exportée hors du serveur.'],
    ['La copie hors ligne reste manuelle', 'L\'ANSSI demande une copie débranchée. Prévoir un disque amovible chiffré chaque mois.']
  ];
  D.avalider = ['Direction : valider les RTO, les RPO et le budget', 'Service informatique : confirmer le nombre d\'utilisateurs, les volumes et le débit d\'envoi', 'Revendeur Dell et Synology : obtenir un devis ferme, délais compris', 'Partenaire Veeam : confirmer le prix, l\'analyse antivirale à la restauration dans l\'édition Essentials et l\'immuabilité vers Azure Blob', 'Prestataire : chronométrer la restauration depuis le volume SSD avec les vraies données', 'Direction : organiser et chiffrer l\'astreinte, non comprise dans le budget', 'HPE : confirmer par écrit le support de Hyper-V, si Zerto reste à l\'étude', 'Éditeur du logiciel métier : confirmer le support dans Azure'];
  D.sources = [
    ['Veeam Essentials, restauration instantanée', 'https://helpcenter.veeam.com/docs/vdp/essentials/features/instant-vm-recovery.html'], ['Veeam, sécuriser l\'infrastructure de sauvegarde', 'https://helpcenter.veeam.com/docs/vbr/userguide/securing_backup_infrastructure.html'], ['Microsoft Defender for Business', 'https://www.microsoft.com/fr-fr/security/business/endpoint-security/microsoft-defender-business'], ['Dell PowerEdge R260, prix en Belgique', 'https://www.dell.com/fr-be/shop/ipovw/poweredge-r260'],
    ['Tarifs publics Azure', 'https://prices.azure.com/api/retail/prices'], ['Support Hyper-V d\'Azure Site Recovery', 'https://learn.microsoft.com/en-us/azure/site-recovery/hyper-v-azure-support-matrix'], ['Tutoriel Hyper-V vers Azure', 'https://learn.microsoft.com/en-us/azure/site-recovery/hyper-v-azure-tutorial'], ['Veeam Data Platform Essentials', 'https://www.veeam.com/products/veeam-data-platform/essentials.html'], ['Veeam, limites de la restauration vers Azure', 'https://helpcenter.veeam.com/docs/backup/hyperv/restore_azure_limitations.html'], ['Dell PowerEdge R660xs, guide technique', 'https://www.delltechnologies.com/asset/en-us/products/servers/technical-support/poweredge-r660xs-technical-guide.pdf'], ['Dell PowerEdge R360, fiche technique', 'https://www.delltechnologies.com/asset/fr-fr/products/servers/technical-support/poweredge-r360-spec-sheet.pdf'], ['Synology RS2423+', 'https://www.synology.com/en-global/products/RS2423+'], ['ANSSI, fondamentaux de la sauvegarde', 'https://messervices.cyber.gouv.fr/documents-guides/anssi_fondamentaux_sauvegarde_systemes_dinformation_v1.1.pdf']
  ];
  D.sources.push(['Intel Xeon Silver 4514Y', 'https://www.intel.com/content/www/us/en/products/sku/237557/specifications.html'], ['Intel Xeon E-2400', 'https://www.thomas-krenn.com/en/wiki/Intel_Xeon_E-2400_and_Xeon_6300'], ['AMD Ryzen Embedded V1780B', 'https://en.wikichip.org/wiki/amd/ryzen_embedded/v1780b']);
  root.DATA = D;
})(typeof window !== 'undefined' ? window : globalThis);
