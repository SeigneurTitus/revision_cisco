const SRWE_MODULES = [
  // ==================== MODULE 1 ====================
  {
    id: 1,
    block: 1,
    blockName: "Bloc 1 : Switching & VLANs",
    title: "Configuration de base des périphériques",
    subtitle: "Démarrage switch, LEDs, récupération crash, ports/erreurs, SSHv2, configuration routeur IPv4/IPv6 et filtres CLI.",
    sections: [
      {
        heading: "1.1 Séquence de démarrage, LEDs & Récupération Switch",
        points: [
          "<strong>Étape 1 — POST (Power-On Self-Test)</strong> : programme en <strong>ROM</strong> qui teste le CPU, la DRAM et la mémoire Flash.",
          "<strong>Étape 2 — Bootloader</strong> : petit programme exécuté juste après le POST pour initialiser le processeur et le système de fichiers Flash.",
          "<strong>Étape 3 — Chargement IOS</strong> : le Bootloader lit la variable d'environnement <code>BOOT</code> pour charger l'image IOS (<code>.bin</code>) depuis la Flash vers la RAM. Si elle n'est pas définie, il charge le premier fichier exécutable trouvé.",
          "<strong>Étape 4 — Configuration</strong> : l'IOS charge <code>startup-config</code> depuis la NVRAM vers <code>running-config</code> en RAM.",
          "<strong>Récupération après crash (Bootloader)</strong> : maintenir le bouton <strong>Mode</strong> au démarrage jusqu'à obtenir l'invite <code>switch:</code>, puis taper <code>flash_init</code>, vérifier les fichiers avec <code>dir flash:</code>, définir <code>BOOT=flash:image.bin</code> et lancer <code>boot</code>.",
          "<strong>Voyants LED (Cisco Catalyst 2960)</strong> : <strong>SYST</strong> (système OK), <strong>RPS</strong> (alim redondante), <strong>STAT</strong> (état des ports, défaut), <strong>DUPLX</strong> (vert = Full-Duplex, éteint = Half-Duplex), <strong>SPEED</strong> (éteint = 10M, vert fixe = 100M, clignotant = 1000M), <strong>PoE</strong> (alimentation sur Ethernet)."
        ],
        schema: {
          title: "Séquence de démarrage d'un commutateur Cisco",
          nodes: [
            { title: "1. POST", sub: "Tests matériels (ROM)" },
            { title: "2. Bootloader", sub: "Init CPU & Flash" },
            { title: "3. Image IOS", sub: "Variable BOOT → RAM", highlight: true },
            { title: "4. startup-config", sub: "NVRAM → running-config" }
          ]
        },
        cliTitle: "Cisco IOS — Définir l'image de démarrage & configurer la SVI",
        cli: `! Vérifier / définir l'image IOS à charger
SW1# show boot
SW1(config)# boot system flash:/c2960-lanbasek9-mz.152-2.E7.bin

! Interface de gestion (SVI) + Passerelle par défaut (indispensable hors LAN)
SW1(config)# interface vlan 99
SW1(config-if)# description Gestion_Switch
SW1(config-if)# ip address 192.168.99.2 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# ip default-gateway 192.168.99.1`
      },
      {
        heading: "1.2 Configuration des ports Switch, Duplex & Compteurs d'erreurs",
        points: [
          "<strong>Full-Duplex vs Half-Duplex</strong> : en <strong>Full-Duplex</strong>, émission et réception simultanées (bande passante doublée, 0 collision). En <strong>Half-Duplex</strong>, CSMA/CD est actif (collisions possibles).",
          "<strong>Duplex Mismatch</strong> : survient si un côté est forcé en <code>duplex full</code> et l'autre laissé en <code>auto</code> (le côté auto échoue à négocier et bascule en Half-Duplex). Résultat : lenteurs extrêmes et <strong>collisions tardives (late collisions)</strong>.",
          "<strong>Auto-MDIX</strong> : détecte automatiquement le câble droit ou croisé (activé par défaut). <strong>Condition obligatoire</strong> : <code>speed auto</code> et <code>duplex auto</code> doivent être actifs.",
          "<strong>États d'une interface (Status / Protocol)</strong> : <code>up / up</code> (opérationnelle), <code>down / down</code> (câble débranché ou défaut couche 1), <code>up / down</code> (problème couche 2 : encapsulation/keepalive), <code>administratively down / down</code> (port éteint via <code>shutdown</code>)."
        ],
        table: {
          headers: ["Compteur (show interfaces)", "Signification technique", "Cause probable"],
          rows: [
            ["<strong>Runts</strong>", "Trames < 64 octets avec mauvais FCS", "Collisions sur le lien (Half-Duplex) ou carte réseau défectueuse"],
            ["<strong>Giants</strong>", "Trames > 1518 octets avec mauvais FCS", "Carte réseau HS ou souci MTU / Jumbo frames mal configurés"],
            ["<strong>CRC Errors</strong>", "Le calcul FCS ne correspond pas à la trame reçue", "Interférences électromagnétiques, câble abîmé ou mauvais connecteur"],
            ["<strong>Late Collisions</strong>", "Collision détectée après les 512 premiers bits (64 octets)", "<strong>Duplex Mismatch</strong> ou câble dépassant 100 mètres"]
          ]
        },
        cliTitle: "Cisco IOS — Configuration manuelle d'un port & vérification Auto-MDIX",
        cli: `SW1(config)# interface fastethernet 0/1
SW1(config-if)# duplex full
SW1(config-if)# speed 100
SW1(config-if)# mdix auto
SW1(config-if)# end

SW1# show controllers ethernet-controller fa0/1 phy | include Auto-MDIX
SW1# show interfaces fa0/1
SW1# show interfaces status`
      },
      {
        heading: "1.3 Sécuriser l'accès distant avec SSH v2",
        points: [
          "<strong>Telnet (TCP 23)</strong> envoie identifiants et commandes en <strong>texte clair</strong> (à bannir). <strong>SSH (TCP 22)</strong> chiffre toute la session.",
          "<strong>Les 5 étapes obligatoires pour activer SSHv2</strong> : (1) changer le <code>hostname</code>, (2) définir un <code>ip domain-name</code>, (3) créer un compte local (<code>username ... secret ...</code>), (4) générer la paire de clés RSA (<strong>1024 bits minimum</strong>, 2048 recommandé), (5) configurer les lignes VTY avec <code>transport input ssh</code> et <code>login local</code>.",
          "<strong>Bonnes pratiques complémentaires</strong> : forcer la version 2 (<code>ip ssh version 2</code>), limiter le délai d'authentification (<code>ip ssh time-out 60</code>) et le nombre d'essais (<code>ip ssh authentication-retries 2</code>).",
          "<strong>Vérification SSH</strong> : <code>show ip ssh</code> (affiche version et paramètres) et <code>show ssh</code> (affiche les sessions SSH actives)."
        ],
        cliTitle: "Cisco IOS — Déploiement SSHv2 complet + durcissement",
        cli: `SW1(config)# hostname SW1-LISSES
SW1-LISSES(config)# ip domain-name corp.local
SW1-LISSES(config)# service password-encryption
SW1-LISSES(config)# security passwords min-length 10
SW1-LISSES(config)# username admin algorithm-type scrypt secret SuperPass2026!
SW1-LISSES(config)# crypto key generate rsa general-keys modulus 2048
SW1-LISSES(config)# ip ssh version 2
SW1-LISSES(config)# ip ssh time-out 60
SW1-LISSES(config)# ip ssh authentication-retries 2
SW1-LISSES(config)# line vty 0 15
SW1-LISSES(config-line)# transport input ssh
SW1-LISSES(config-line)# login local
SW1-LISSES(config-line)# exec-timeout 5 0`
      },
      {
        heading: "1.4 Configuration de base d'un Routeur (IPv4, IPv6 & Loopback)",
        points: [
          "<strong>Différence clé Routeur vs Switch</strong> : les interfaces d'un <strong>routeur</strong> sont toutes en <code>shutdown</code> par défaut (contrairement aux ports d'un switch Cisco qui sont <code>no shutdown</code> par défaut).",
          "<strong>Dual-Stack (IPv4 + IPv6)</strong> : pour qu'un routeur achemine des paquets IPv6, la commande globale <code>ipv6 unicast-routing</code> est <strong>obligatoire</strong>.",
          "<strong>Interface Loopback</strong> : interface logique purement logicielle (<code>interface loopback 0</code>) qui reste <strong>toujours UP/UP</strong> tant que le routeur est allumé. Utilisée pour les tests, les Router-ID (OSPF/BGP) et le management.",
          "<strong>Sauvegarde</strong> : <code>copy running-config startup-config</code> (ou <code>wr</code>) enregistre la RAM vers la NVRAM."
        ],
        cliTitle: "Cisco IOS — Configuration Dual-Stack & Loopback sur Routeur",
        cli: `R1(config)# ipv6 unicast-routing
R1(config)# banner motd # Acces strictement reserve aux administrateurs #
R1(config)# enable secret AdminSecret2026!

R1(config)# interface g0/0/0
R1(config-if)# description Lien_LAN_Siege
R1(config-if)# ip address 192.168.10.1 255.255.255.0
R1(config-if)# ipv6 address 2001:db8:acad:10::1/64
R1(config-if)# ipv6 address fe80::1 link-local
R1(config-if)# no shutdown

R1(config)# interface loopback 0
R1(config-if)# ip address 10.255.255.1 255.255.255.255`
      },
      {
        heading: "1.5 Vérification des réseaux & Filtres CLI (Pipe |)",
        points: [
          "<strong>Filtres de sortie</strong> : le caractère pipe <code>|</code> permet de filtrer instantanément les longues sorties <code>show</code> sans tout faire défiler.",
          "<strong>Raccourcis clavier productivité</strong> : <code>Ctrl+A</code> (début de ligne), <code>Ctrl+E</code> (fin de ligne), <code>Ctrl+Z</code> (retour direct en mode privilégié), <code>Ctrl+Shift+6</code> (interrompre un ping/traceroute/DNS lookup bloqué)."
        ],
        table: {
          headers: ["Commande / Filtre", "Résultat affiché"],
          rows: [
            ["<code>show ip interface brief</code> / <code>show ipv6 int brief</code>", "Tableau synthétique : interfaces, IP assignées, Status (L1) et Protocol (L2)"],
            ["<code>show ip route</code> / <code>show ipv6 route</code>", "Table de routage complète (C = Connecté, L = Local /32 ou /128, S = Statique)"],
            ["<code>show running-config | section line vty</code>", "Affiche uniquement la section demandée et ses sous-commandes"],
            ["<code>show ip interface brief | include up</code>", "N'affiche que les lignes contenant le mot-clé (sensible à la casse)"],
            ["<code>show ip interface brief | exclude unassigned</code>", "Masque toutes les lignes contenant le mot-clé"],
            ["<code>show running-config | begin interface</code>", "Commence l'affichage à partir de la première occurrence trouvée"]
          ]
        },
        tip: "<strong>Piège CCNA :</strong> Dans <code>show ip route</code>, une interface active avec <code>192.168.10.1/24</code> crée <strong>deux entrées</strong> : une route <strong>C</strong> (Connected) pour le réseau <code>192.168.10.0/24</code> et une route <strong>L</strong> (Local) pour l'adresse exacte de l'interface <code>192.168.10.1/32</code>."
      }
    ],
    flashcards: [
      { front: "Quel est l'ordre exact des 4 étapes du démarrage d'un switch Cisco ?", back: "1. POST (ROM)\n2. Bootloader\n3. Chargement de l'image IOS (Flash → RAM via variable BOOT)\n4. Chargement de la startup-config (NVRAM → RAM)" },
      { front: "Que signifie un compteur élevé de 'Late Collisions' sur un port de switch ?", back: "Un Duplex Mismatch (un côté forcé en Full-Duplex, l'autre en Auto retombé en Half-Duplex) ou un câble Ethernet > 100 m." },
      { front: "Quelle est la différence entre une trame 'Runt' et une trame 'Giant' ?", back: "Runt = trame < 64 octets avec FCS invalide (souvent due aux collisions).\nGiant = trame > 1518 octets avec FCS invalide." },
      { front: "Quelles sont les 2 conditions obligatoires pour que Auto-MDIX fonctionne ?", back: "La vitesse (speed auto) et le mode duplex (duplex auto) doivent tous les deux être configurés en mode auto." },
      { front: "Quelle commande globale active le routage IPv6 sur un routeur Cisco ?", back: "ipv6 unicast-routing" },
      { front: "Dans 'show ip route', quelle est la différence entre le code 'C' et le code 'L' ?", back: "C (Connected) = le sous-réseau complet (ex: /24).\nL (Local) = l'adresse IP exacte de l'interface du routeur (/32 en IPv4, /128 en IPv6)." },
      { front: "Quels filtres pipe (|) existent sur Cisco IOS ?", back: "| section (bloc complet)\n| include (lignes contenant le mot)\n| exclude (lignes ne contenant pas le mot)\n| begin (à partir de la 1ère occurrence)" },
      { front: "Comment bloquer définitivement Telnet et n'autoriser que SSH sur un switch ?", back: "Sous 'line vty 0 15' : taper 'transport input ssh' (et 'login local')." }
    ],
    quiz: [
      {
        question: "Un technicien observe un grand nombre de 'Late Collisions' sur le port Fa0/5 d'un commutateur. Quelle est la cause la plus probable ?",
        options: [
          "L'adresse IP de la SVI est mal configurée",
          "Un Duplex Mismatch entre le switch et l'équipement connecté",
          "Le protocole SSHv2 n'est pas activé",
          "Le port est en état 'administratively down'"
        ],
        answer: 1,
        explanation: "Les collisions tardives (après 64 octets) sont le symptôme classique d'un duplex mismatch (un côté forcé en full-duplex, l'autre en auto/half-duplex) ou d'un câble trop long."
      },
      {
        question: "Quelle commande permet d'afficher uniquement la configuration des lignes VTY dans la running-config ?",
        options: [
          "show running-config | include line vty",
          "show running-config | section line vty",
          "show line vty brief",
          "show ip vty"
        ],
        answer: 1,
        explanation: "'| include' n'afficherait que la seule ligne 'line vty 0 15' sans ses sous-commandes. '| section' affiche tout le bloc de configuration associé."
      },
      {
        question: "Un administrateur configure une adresse IPv6 GUA sur G0/0/0 et G0/0/1 d'un routeur, mais les hôtes des deux LANs ne parviennent pas à communiquer en IPv6. Quelle commande a probablement été oubliée ?",
        options: [
          "ip routing",
          "ipv6 enable",
          "ipv6 unicast-routing",
          "no shutdown ipv6"
        ],
        answer: 2,
        explanation: "Contrairement à IPv4, le routage IPv6 est désactivé par défaut sur les routeurs Cisco IOS. Il faut activer 'ipv6 unicast-routing' en mode global."
      },
      {
        question: "Quelle commande doit être saisie sur un switch L2 pour qu'un administrateur situé sur un autre sous-réseau puisse s'y connecter en SSH ?",
        options: [
          "ip route 0.0.0.0 0.0.0.0 192.168.99.1",
          "ip default-gateway 192.168.99.1",
          "ip ssh gateway 192.168.99.1",
          "default-router 192.168.99.1"
        ],
        answer: 1,
        explanation: "Un commutateur L2 utilise la commande globale 'ip default-gateway <IP>' pour acheminer son propre trafic de gestion hors de son VLAN local."
      },
      {
        question: "Dans la sortie de 'show ip interface brief', que signifie l'état Status = 'up' et Protocol = 'down' ?",
        options: [
          "Le câble est débranché ou coupé",
          "La commande 'no shutdown' n'a pas été exécutée",
          "La couche physique (L1) est OK, mais il y a un problème au niveau de la couche liaison de données (L2)",
          "L'interface fonctionne normalement en mode veille"
        ],
        answer: 2,
        explanation: "Status représente la couche 1 (signal électrique/optique présent) et Protocol représente la couche 2 (keepalives, encapsulation, vitesse/duplex)."
      },
      {
        question: "Que fait le switch si la variable d'environnement BOOT n'est pas configurée lors du démarrage ?",
        options: [
          "Il refuse de démarrer et reste bloqué en boucle sur le POST",
          "Il charge automatiquement le premier fichier image IOS exécutable trouvé en mémoire Flash",
          "Il télécharge automatiquement un IOS via TFTP",
          "Il efface la startup-config"
        ],
        answer: 1,
        explanation: "Si la variable BOOT est vide, le bootloader parcourt la mémoire Flash et charge le premier fichier exécutable qu'il trouve."
      },
      {
        question: "Sur un switch Cisco, le voyant LED 'DUPLX' est sélectionné via le bouton Mode. Une LED de port est éteinte alors que le PC est connecté et communique. Que signifie cet état ?",
        options: [
          "Le port est en Full-Duplex",
          "Le port est en Half-Duplex",
          "Le port est en erreur err-disabled",
          "Le port fonctionne à 1 Gbps"
        ],
        answer: 1,
        explanation: "En mode DUPLX, la LED allumée en vert indique le Full-Duplex ; éteinte (sur un lien actif) indique le Half-Duplex."
      }
    ]
  },

  // ==================== MODULE 2 ====================
  {
    id: 2,
    block: 1,
    blockName: "Bloc 1 : Switching & VLANs",
    title: "Concepts de commutation",
    subtitle: "Ingress/Egress, table CAM, Learn & Forward, Store-and-Forward vs Cut-Through, mémoires tampons et domaines.",
    sections: [
      {
        heading: "2.1 Transfert de trames : Ingress, Egress & Table MAC (CAM)",
        points: [
          "<strong>Port Ingress vs Egress</strong> : <strong>Ingress</strong> = port par lequel la trame <em>entre</em> dans le switch. <strong>Egress</strong> = port par lequel la trame <em>sort</em> du switch. Un switch ne renvoie <strong>jamais</strong> une trame par son port d'entrée (Ingress).",
          "<strong>Table d'adresses MAC (Table CAM)</strong> : stockée en mémoire ultra-rapide (<em>Content Addressable Memory</em>), elle associe chaque adresse MAC au port physique et au VLAN correspondant. Elle est vide au démarrage.",
          "<strong>Étape 1 — Apprentissage (Learn)</strong> : le switch lit l'<strong>adresse MAC SOURCE</strong> de toute trame entrante. Si elle n'est pas dans la table, il l'ajoute avec un minuteur d'expiration (<strong>aging timer</strong>) de <strong>300 secondes</strong> (5 min). Si elle existe déjà sur le même port, le compteur est réinitialisé à 300 s. Si elle arrive sur un nouveau port, la table est immédiatement mise à jour.",
          "<strong>Étape 2 — Transfert / Filtrage (Forward / Filter)</strong> : le switch lit l'<strong>adresse MAC DESTINATION</strong>. Si elle est connue dans la table, il envoie la trame <strong>uniquement</strong> sur ce port (filtrage des autres ports).",
          "<strong>Inondation (Flooding)</strong> : si la MAC destination est inconnue (<strong>Unknown Unicast</strong>), ou est un <strong>Broadcast</strong> (<code>FF:FF:FF:FF:FF:FF</code>) ou un <strong>Multicast</strong> (sans IGMP Snooping), la trame est copiée sur tous les ports du même VLAN sauf le port Ingress."
        ],
        schema: {
          title: "Algorithme décisionnel d'un Switch Couche 2",
          nodes: [
            { title: "1. Entrée (Ingress)", sub: "Lecture MAC Source" },
            { title: "2. Table CAM", sub: "Ajout / Reset 300s", highlight: true },
            { title: "3. MAC Dest connue ?", sub: "OUI → Unicast (1 port)" },
            { title: "4. Inconnue / Bcast", sub: "NON → Flood (VLAN - Ingress)" }
          ]
        },
        cliTitle: "Cisco IOS — Inspection et gestion de la table MAC",
        cli: `SW1# show mac address-table
SW1# show mac address-table dynamic
SW1# show mac address-table interface fa0/1
SW1# show mac address-table aging-time
SW1# clear mac address-table dynamic`
      },
      {
        heading: "2.2 Méthodes de commutation : Store-and-Forward vs Cut-Through",
        points: [
          "<strong>Store-and-Forward (Stockage et retransmission)</strong> : reçoit la <strong>trame complète</strong>, calcule le <strong>CRC / FCS</strong> pour vérifier qu'elle n'est pas corrompue, puis consulte la table MAC et transfère. C'est la méthode principale de Cisco car elle supporte la <strong>QoS</strong> et les vitesses asymétriques.",
          "<strong>Cut-Through (À la volée)</strong> : commence à transmettre la trame avant même d'en avoir reçu la fin, dès lecture des 6 octets de la <strong>MAC destination</strong>. Latence minimale, mais laisse passer les trames corrompues.",
          "<strong>Variante Fast-Forward</strong> : commutation immédiate après lecture de la MAC destination (latence la plus faible possible).",
          "<strong>Variante Fragment-Free</strong> : compromis qui stocke et vérifie les <strong>64 premiers octets</strong> de la trame avant de transférer (la majorité des erreurs/collisions Ethernet surviennent dans les 64 premiers octets)."
        ],
        table: {
          headers: ["Caractéristique", "Store-and-Forward", "Cut-Through (Fast-Forward)", "Cut-Through (Fragment-Free)"],
          rows: [
            ["<strong>Début du transfert</strong>", "Après réception complète + vérif FCS", "Dès lecture de la MAC Dest (6 octets)", "Après lecture des 64 premiers octets"],
            ["<strong>Filtrage erreurs CRC</strong>", "Total (100 % des trames corrompues jetées)", "Aucun", "Partiel (élimine les fragments de collision / runts)"],
            ["<strong>Latence</strong>", "Variable (dépend de la taille de trame)", "Très faible et fixe", "Faible et fixe"],
            ["<strong>Débits asymétriques (100M ↔ 1G)</strong>", "Oui (mise en tampon complète)", "Non (sauf bascule en Store-and-Forward)", "Non"]
          ]
        }
      },
      {
        heading: "2.3 Mise en mémoire tampon (Buffering)",
        points: [
          "Lorsque le port de destination (Egress) est occupé ou plus lent que le port d'entrée, le switch stocke temporairement les trames en <strong>mémoire tampon (buffer)</strong>.",
          "<strong>Mémoire par port (Port-based memory)</strong> : chaque port possède sa propre file d'attente dédiée. Risque de blocage : une seule trame retardée en tête de file bloque toutes celles derrière (<em>Head-of-Line Blocking</em>).",
          "<strong>Mémoire partagée (Shared memory)</strong> : toutes les trames sont placées dans un <strong>pool mémoire commun</strong> à tous les ports, puis liées dynamiquement au port de sortie. Indispensable pour la <strong>commutation asymétrique</strong> (ex : un serveur en 10 Gbps envoyant vers des postes en 1 Gbps) et absorbe mieux les pics de trafic."
        ]
      },
      {
        heading: "2.4 Domaines de collision, Domaines de broadcast & Congestion",
        points: [
          "<strong>Domaine de collision</strong> : segment physique où deux périphériques peuvent émettre en même temps et provoquer une collision. Un <strong>Hub</strong> étend le domaine de collision à tous ses ports ; un <strong>Switch</strong> isole chaque port dans son propre domaine de collision (et en <strong>Full-Duplex</strong>, il n'y a plus aucune collision).",
          "<strong>Domaine de diffusion (Broadcast)</strong> : ensemble des périphériques qui reçoivent une trame broadcast (ex: requête ARP). Les switches <strong>ne bloquent PAS les broadcasts</strong> : chaîner 3 switches sans VLAN crée toujours 1 seul grand domaine de broadcast. Seuls les <strong>routeurs (L3)</strong> et les <strong>VLANs</strong> découpent les domaines de broadcast.",
          "<strong>4 facteurs clés d'un switch pour réduire la congestion réseau</strong> : (1) <strong>Vitesses de port élevées</strong> (1G/10G), (2) <strong>Commutation interne rapide</strong> (bus/ASIC haute capacité), (3) <strong>Grands tampons de trames</strong> (absorber les rafales), (4) <strong>Haute densité de ports</strong> (limiter les sauts entre switches)."
        ],
        table: {
          headers: ["Équipement", "Couche OSI", "Domaines de collision", "Domaines de broadcast"],
          rows: [
            ["<strong>Hub / Répéteur</strong>", "Couche 1", "1 seul partagé (Half-Duplex)", "1 seul"],
            ["<strong>Switch (sans VLAN)</strong>", "Couche 2", "1 par port (0 collision si Full-Duplex)", "1 seul (propage les broadcasts)"],
            ["<strong>Switch avec N VLANs</strong>", "Couche 2", "1 par port", "N domaines (1 par VLAN)"],
            ["<strong>Routeur</strong>", "Couche 3", "1 par interface", "1 par interface (bloque les broadcasts)"]
          ]
        },
        tip: "<strong>Astuce calcul Examen :</strong> On te montre souvent un schéma avec 1 routeur, 2 switches et 1 hub branché sur un switch. Compte <strong>1 domaine de broadcast par interface routeur</strong> (ou par VLAN), et <strong>1 domaine de collision par port de switch utilisé</strong> (le hub + tous ses PC comptent ensemble pour 1 seul domaine de collision !)."
      }
    ],
    flashcards: [
      { front: "Un switch renvoie-t-il jamais une trame par son port d'entrée (Ingress) ?", back: "Non, JAMAIS (même pour un broadcast ou une adresse MAC inconnue)." },
      { front: "Que se passe-t-il dans la table MAC quand un PC est débranché du port Fa0/1 et rebranché sur Fa0/8 ?", back: "Dès que le PC émet une trame sur Fa0/8, le switch met immédiatement à jour l'entrée pour associer sa MAC au port Fa0/8 (il n'attend pas les 300s)." },
      { front: "Quelle est la différence entre la mémoire tampon 'Port-based' et 'Shared memory' ?", back: "Port-based : files isolées par port (risque de blocage si un port est lent).\nShared memory : pool commun partagé par tous les ports (idéal pour la commutation asymétrique, ex: 10G vers 1G)." },
      { front: "Pourquoi Fragment-Free attend-il exactement 64 octets avant de transférer une trame ?", back: "Parce que la taille minimale d'une trame Ethernet valide est de 64 octets : la majorité des erreurs de collision (runts) surviennent dans ces 64 premiers octets." },
      { front: "Un switch reçoit une trame dont la MAC destination est FF:FF:FF:FF:FF:FF. Que fait-il ?", back: "C'est un Broadcast Ethernet : il l'inonde (flood) sur tous les ports actifs du même VLAN, sauf le port d'entrée." },
      { front: "Un hub 8 ports (avec 5 PC) est branché sur le port Fa0/1 d'un switch qui a aussi 3 PC sur Fa0/2–4. Combien de domaines de collision au total ?", back: "4 domaines de collision : 1 pour le port Fa0/1 (incluant le hub et ses 5 PC) + 3 pour les ports Fa0/2, Fa0/3 et Fa0/4." },
      { front: "Quelles sont les 4 caractéristiques d'un switch qui réduisent la congestion LAN ?", back: "1. Vitesses de ports rapides\n2. Commutation interne rapide (fond de panier)\n3. Grands tampons de trames (buffers)\n4. Haute densité de ports" },
      { front: "Quelle méthode de commutation est obligatoire pour vérifier le champ FCS ?", back: "Store-and-Forward (car le champ FCS se trouve tout à la fin de la trame Ethernet)." }
    ],
    quiz: [
      {
        question: "Un commutateur utilise la commutation asymétrique (un serveur en 10 Gbps envoie des données vers des clients en 1 Gbps). Quel type de mémoire tampon est le mieux adapté ?",
        options: [
          "Mémoire tampon fixe par port (Port-based)",
          "Mémoire tampon partagée (Shared memory)",
          "Mémoire ROM",
          "Mémoire NVRAM"
        ],
        answer: 1,
        explanation: "La mémoire partagée stocke toutes les trames dans un pool commun accessible dynamiquement par tous les ports, ce qui gère efficacement les différences de débits."
      },
      {
        question: "Quelle méthode de commutation offre le meilleur compromis entre faible latence et élimination des fragments de collision (runts) ?",
        options: [
          "Store-and-Forward",
          "Fast-Forward",
          "Fragment-Free",
          "Adaptive Flooding"
        ],
        answer: 2,
        explanation: "Fragment-Free lit les 64 premiers octets (taille minimale d'une trame Ethernet valide) pour filtrer les fragments de collision tout en gardant une latence basse."
      },
      {
        question: "Deux switches sont interconnectés par un lien Ethernet (VLAN 1 par défaut). 10 PC sont branchés sur SW1 et 10 PC sur SW2. Un PC sur SW1 envoie une requête ARP. Combien de PC reçoivent cette trame ?",
        options: [
          "Uniquement les 9 autres PC de SW1",
          "Les 19 autres PC (9 sur SW1 + 10 sur SW2)",
          "Aucun, le switch bloque l'ARP",
          "Uniquement le switch SW2"
        ],
        answer: 1,
        explanation: "Une requête ARP est un broadcast L2. Les switches propagent les broadcasts sur tous les ports du même VLAN (y compris le lien inter-switch), sauf le port d'entrée."
      },
      {
        question: "Quel champ d'une trame Ethernet est examiné par le switch pour décider s'il doit filtrer (envoyer sur 1 port) ou inonder (flood) la trame ?",
        options: [
          "L'adresse IP de destination",
          "L'adresse MAC source",
          "L'adresse MAC de destination",
          "Le champ FCS"
        ],
        answer: 2,
        explanation: "Le switch apprend grâce à la MAC source, mais prend sa décision de transfert/filtrage/inondation uniquement grâce à la MAC de destination."
      },
      {
        question: "Un hub 4 ports connecté à 3 PC est relié au port Fa0/1 d'un switch. Deux autres PC sont branchés directement sur Fa0/2 et Fa0/3. Combien y a-t-il de domaines de collision et de broadcast ?",
        options: [
          "5 domaines de collision, 1 domaine de broadcast",
          "3 domaines de collision, 1 domaine de broadcast",
          "3 domaines de collision, 3 domaines de broadcast",
          "1 domaine de collision, 1 domaine de broadcast"
        ],
        answer: 1,
        explanation: "Le hub et ses 3 PC forment 1 seul domaine de collision sur Fa0/1 + 1 sur Fa0/2 + 1 sur Fa0/3 = 3 domaines de collision. Tout est sur le même switch sans VLAN = 1 domaine de broadcast."
      },
      {
        question: "Quelle affirmation sur la table d'adresses MAC (CAM) d'un switch Cisco est VRAIE ?",
        options: [
          "Elle est sauvegardée automatiquement dans la startup-config",
          "Une seule adresse MAC peut être associée à un port physique",
          "Plusieurs adresses MAC peuvent être associées au même port physique (ex: lien vers un autre switch ou un hub)",
          "Les entrées dynamiques expirent après 60 secondes par défaut"
        ],
        answer: 2,
        explanation: "Un port relié à un autre switch, un point d'accès Wi-Fi ou un serveur hyperviseur apprendra légitimement des dizaines de MAC différentes sur le même port."
      },
      {
        question: "Pourquoi le mode Store-and-Forward peut-il économiser de la bande passante sur le réseau comparé au mode Cut-Through ?",
        options: [
          "Il compresse les données avant de les envoyer",
          "Il détecte et supprime les trames corrompues (erreur CRC/FCS) au lieu de les propager sur le reste du réseau",
          "Il bloque tous les broadcasts ARP",
          "Il réduit la taille de l'en-tête Ethernet de 4 octets"
        ],
        answer: 1,
        explanation: "En vérifiant le FCS avant transmission, Store-and-Forward empêche les trames corrompues de consommer inutilement de la bande passante sur les liens suivants."
      }
    ]
  },

  // ==================== MODULE 3 ====================
  {
    id: 3,
    block: 1,
    blockName: "Bloc 1 : Switching & VLANs",
    title: "VLANs, Trunks 802.1Q & DTP",
    subtitle: "Segmentation, types de VLANs, structure exacte du tag 802.1Q, vlan.dat, configuration Trunk et matrice DTP.",
    sections: [
      {
        heading: "3.1 Rôle et Types de VLANs",
        points: [
          "<strong>Bénéfices des VLANs</strong> : domaines de broadcast plus petits (meilleures performances), <strong>sécurité accrue</strong> (isolation logique des services), réduction des coûts (1 switch au lieu de plusieurs), administration simplifiée (regroupement par fonction, pas par étage).",
          "<strong>VLAN par défaut (VLAN 1)</strong> : tous les ports y appartiennent à la sortie d'usine. Transporte par défaut CDP, VTP, PAgP et STP. Ne peut ni être renommé ni supprimé.",
          "<strong>VLAN de données (Data VLAN)</strong> : transporte le trafic généré par les utilisateurs (PC, imprimantes).",
          "<strong>VLAN natif (Native VLAN)</strong> : trafic envoyé <strong>sans étiquette 802.1Q</strong> sur un Trunk (VLAN 1 par défaut). Bonne pratique : le déplacer sur un VLAN dédié inutilisé (ex: 99 ou 999) et <strong>strictement identique aux deux extrémités</strong>.",
          "<strong>VLAN de gestion (Management VLAN)</strong> : dédié à la SVI (SSH, SNMP, Syslog). Ne jamais laisser le management sur le VLAN 1 en production.",
          "<strong>VLAN voix (Voice VLAN)</strong> : sépare la VoIP avec QoS (délai < 150 ms). Un même port Access transporte le VLAN données (untagged) + le VLAN voix (tagged 802.1Q avec priorité CoS via CDP/LLDP).",
          "<strong>VLAN « Black Hole » (Parking Lot)</strong> : bonne pratique de sécurité consistant à placer tous les ports inutilisés dans un VLAN isolé sans routage (ex: VLAN 999) et en <code>shutdown</code>."
        ]
      },
      {
        heading: "3.2 Encapsulation IEEE 802.1Q & Plages de VLANs",
        points: [
          "Un lien <strong>Trunk</strong> est une liaison point-à-point transportant plusieurs VLANs simultanément (entre switches, switch ↔ routeur, switch ↔ serveur ESXi/Hyper-V).",
          "<strong>Étiquette (Tag) 802.1Q = 4 octets</strong> insérés juste après l'adresse MAC Source (avant le champ Type/Length). La taille max d'une trame Ethernet passe de 1518 à <strong>1522 octets</strong> et le FCS est recalculé.",
          "<strong>Détail des 4 octets du Tag 802.1Q</strong> : <strong>TPID</strong> (2 octets = <code>0x8100</code>, identifie une trame 802.1Q) + <strong>TCI</strong> (2 octets) découpé en : <strong>PCP/PRI</strong> (3 bits pour la QoS/CoS), <strong>DEI</strong> (1 bit pour l'éligibilité au rejet en congestion) et <strong>VID</strong> (12 bits = jusqu'à 4096 VLANs)."
        ],
        schema: {
          title: "Anatomie d'une trame Ethernet 802.1Q (Tag = 4 octets)",
          nodes: [
            { title: "Dest / Src MAC", sub: "12 octets" },
            { title: "TPID (2 octets)", sub: "0x8100", highlight: true },
            { title: "TCI (2 octets)", sub: "PRI(3b) + DEI(1b) + VID(12b)", highlight: true },
            { title: "Type + Payload", sub: "46 à 1500 octets" },
            { title: "FCS", sub: "Recalculé (4 octets)" }
          ]
        },
        table: {
          headers: ["Plage VLAN", "IDs utilisables", "Emplacement de stockage", "Remarques CCNA"],
          rows: [
            ["<strong>Plage normale</strong>", "1 à 1005", "Fichier <code>flash:vlan.dat</code>", "1 et 1002–1005 (FDDI/Token Ring) créés auto, non supprimables. 2–1001 libres."],
            ["<strong>Plage étendue</strong>", "1006 à 4094", "<code>running-config</code> uniquement", "Surtout utilisé par les opérateurs/FAI. Non supporté par VTP v1/v2."]
          ]
        }
      },
      {
        heading: "3.3 Configuration, Modification & Suppression des VLANs",
        points: [
          "<strong>Création</strong> : en mode global (<code>vlan 10</code> puis <code>name COMPTA</code>). On peut aussi créer un VLAN à la volée en l'assignant directement à un port, mais il n'aura pas de nom personnalisé.",
          "<strong>Piège lors de la suppression d'un VLAN</strong> : si tu fais <code>no vlan 20</code> alors que des ports lui sont encore assignés, ces ports <strong>NE reviennent PAS dans le VLAN 1</strong> ! Ils deviennent <strong>inactifs (orphelins)</strong> jusqu'à ce que tu les réassignes ou recrées le VLAN 20.",
          "<strong>Nettoyage total d'un switch</strong> : faire <code>erase startup-config</code> ne suffit PAS ! Il faut aussi faire <code>delete flash:vlan.dat</code> puis <code>reload</code>."
        ],
        cliTitle: "Cisco IOS — Création VLANs, Ports Access, VoIP & Suppression propre",
        cli: `! 1. Créer les VLANs
SW1(config)# vlan 10
SW1(config-vlan)# name DATA_BUREAUX
SW1(config-vlan)# vlan 150
SW1(config-vlan)# name VOIP
SW1(config-vlan)# exit

! 2. Configurer un port utilisateur + Téléphone IP (QoS Voix)
SW1(config)# interface range fa0/1 - 10
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# mls qos trust cos
SW1(config-if-range)# switchport voice vlan 150

! 3. Vérifications essentielles
SW1# show vlan brief
SW1# show vlan summary
SW1# show interfaces fa0/1 switchport

! 4. Retirer un port d'un VLAN (retour au VLAN 1)
SW1(config-if)# no switchport access vlan`
      },
      {
        heading: "3.4 Configuration des Trunks & Protocole DTP",
        points: [
          "<strong>Filtrage des VLANs sur Trunk</strong> : par défaut, un Trunk autorise tous les VLANs (1–4094). Bonne pratique : restreindre aux seuls VLANs nécessaires avec <code>switchport trunk allowed vlan 10,20,99</code>.",
          "<strong>Attention au mot-clé <code>add</code></strong> : pour ajouter un VLAN sur un Trunk déjà filtré, tape toujours <code>switchport trunk allowed vlan add 30</code> (sans <code>add</code>, tu écrases la liste existante et tu coupes la prod !). Pour tout réinitialiser : <code>no switchport trunk allowed vlan</code>.",
          "<strong>DTP (Dynamic Trunking Protocol)</strong> : protocole propriétaire Cisco activé par défaut sur les ports Catalyst pour négocier automatiquement un Trunk (envoie des trames DTP toutes les 30 secondes).",
          "<strong>Mode par défaut</strong> : sur les switches modernes (2960/3560), les ports sont en <code>dynamic auto</code> par défaut. Bonne pratique sécurité : toujours forcer <code>switchport mode trunk</code> (ou <code>access</code>) + <code>switchport nonegotiate</code> pour empêcher une attaque de VLAN Hopping."
        ],
        table: {
          headers: ["Switch A \\ Switch B", "Dynamic Auto", "Dynamic Desirable", "Trunk", "Access"],
          rows: [
            ["<strong>Dynamic Auto</strong> (passif)", "Access", "Trunk", "Trunk", "Access"],
            ["<strong>Dynamic Desirable</strong> (actif)", "Trunk", "Trunk", "Trunk", "Access"],
            ["<strong>Trunk</strong> (statique)", "Trunk", "Trunk", "Trunk", "Incohérence / Coupure ⚠️"],
            ["<strong>Access</strong> (statique)", "Access", "Access", "Incohérence / Coupure ⚠️", "Access"]
          ]
        },
        cliTitle: "Cisco IOS — Trunk durci (sans DTP) & Commandes de diagnostic",
        cli: `SW1(config)# interface g0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport nonegotiate
SW1(config-if)# switchport trunk native vlan 99
SW1(config-if)# switchport trunk allowed vlan 10,20,99,150
SW1(config-if)# end

! Ajouter le VLAN 30 sans casser les autres
SW1(config-if)# switchport trunk allowed vlan add 30

! Vérifier l'état Trunk et DTP
SW1# show interfaces trunk
SW1# show dtp interface g0/1`,
        tip: "<strong>Piège CCNA :</strong> La commande <code>switchport nonegotiate</code> ne fonctionne QUE si l'interface a d'abord été forcée en mode statique (<code>switchport mode trunk</code> ou <code>access</code>). Elle est refusée en mode <code>dynamic</code>."
      }
    ],
    flashcards: [
      { front: "Quels sont les 4 sous-champs du tag 802.1Q (4 octets) ?", back: "1. TPID (16 bits = 0x8100)\n2. PRI / PCP (3 bits = priorité CoS)\n3. DEI (1 bit = Drop Eligible)\n4. VID (12 bits = VLAN ID)" },
      { front: "Que deviennent les ports assignés au VLAN 20 si l'administrateur tape 'no vlan 20' ?", back: "Ils NE retournent PAS dans le VLAN 1 ! Ils deviennent inactifs (plus aucun trafic ne passe) jusqu'à ce qu'on les réassigne à un VLAN existant." },
      { front: "Où sont stockés les VLANs de plage normale (1–1005) vs plage étendue (1006–4094) ?", back: "Plage normale : dans le fichier flash:vlan.dat.\nPlage étendue : uniquement dans la running-config." },
      { front: "Quelle est la taille maximale d'une trame Ethernet standard avec un tag 802.1Q ?", back: "1522 octets (1518 octets Ethernet standard + 4 octets du tag 802.1Q)." },
      { front: "Que donne la négociation DTP entre un port 'Dynamic Auto' et un port 'Dynamic Desirable' ?", back: "Un lien TRUNK (car Desirable initie activement la négociation et Auto l'accepte)." },
      { front: "Un Trunk autorise déjà les VLANs 10 et 20. Quelle commande exacte ajoute le VLAN 30 sans couper 10 et 20 ?", back: "switchport trunk allowed vlan add 30" },
      { front: "Quelle commande permet de vérifier le mode DTP négocié sur une interface ?", back: "show dtp interface <int> (ou show interfaces <int> switchport)." },
      { front: "Sur un port relié à un téléphone IP + un PC, quel trafic est tagué 802.1Q et lequel est non-tagué ?", back: "Le trafic Voix (Voice VLAN) est tagué 802.1Q avec priorité CoS ; le trafic Données du PC (Access VLAN) reste non-tagué." }
    ],
    quiz: [
      {
        question: "Quelle valeur hexadécimale dans le champ TPID indique au switch qu'une trame Ethernet contient une balise IEEE 802.1Q ?",
        options: [
          "0x0800",
          "0x0806",
          "0x8100",
          "0x86DD"
        ],
        answer: 2,
        explanation: "0x8100 identifie une balise 802.1Q (pour info : 0x0800 = IPv4, 0x0806 = ARP, 0x86DD = IPv6)."
      },
      {
        question: "Un administrateur supprime le VLAN 30 ('no vlan 30') sur un switch alors que le port Fa0/12 y est encore assigné. Que se passe-t-il pour le PC connecté sur Fa0/12 ?",
        options: [
          "Le port Fa0/12 est automatiquement déplacé dans le VLAN 1",
          "Le port Fa0/12 devient inactif et le PC perd toute connectivité jusqu'à réassignation",
          "Le switch refuse de supprimer un VLAN tant que des ports y sont affectés",
          "Le port passe automatiquement en mode Trunk"
        ],
        answer: 1,
        explanation: "Cisco IOS autorise la suppression du VLAN, mais laisse les ports membres orphelins/inactifs : il faut réassigner les ports avant (ou après) suppression."
      },
      {
        question: "Sur un lien Trunk, la commande 'switchport trunk allowed vlan 10,20' a déjà été configurée. Un technicien tape ensuite 'switchport trunk allowed vlan 30'. Quel est l'effet immédiat ?",
        options: [
          "Le VLAN 30 s'ajoute aux VLANs 10 et 20",
          "Seul le VLAN 30 est désormais autorisé ; les VLANs 10 et 20 sont coupés sur ce Trunk",
          "La commande est rejetée par IOS",
          "Le VLAN 30 devient le nouveau VLAN natif"
        ],
        answer: 1,
        explanation: "Sans le mot-clé 'add', la commande écrase entièrement la liste précédente. Il aurait fallu taper 'switchport trunk allowed vlan add 30'."
      },
      {
        question: "Un port de switch est configuré avec 'switchport mode dynamic auto'. L'administrateur tente d'ajouter 'switchport nonegotiate'. Que se passe-t-il ?",
        options: [
          "Le port passe automatiquement en mode Trunk sans DTP",
          "Le switch rejette la commande car 'nonegotiate' est incompatible avec un mode dynamique",
          "Le port passe en mode Access",
          "DTP est désactivé mais le port continue d'écouter les trames DTP"
        ],
        answer: 1,
        explanation: "'switchport nonegotiate' exige que le port soit configuré statiquement en 'mode trunk' ou 'mode access'."
      },
      {
        question: "Quelles commandes faut-il exécuter pour supprimer définitivement tous les VLANs personnalisés et la configuration d'un switch avant un redémarrage ?",
        options: [
          "erase running-config puis reload",
          "erase startup-config puis reload",
          "erase startup-config, delete flash:vlan.dat puis reload",
          "no vlan all puis write memory"
        ],
        answer: 2,
        explanation: "Les VLANs de plage normale sont stockés dans flash:vlan.dat, séparément de startup-config (NVRAM)."
      },
      {
        question: "Combien de bits sont réservés à la priorité QoS (CoS / PCP) dans l'en-tête 802.1Q ?",
        options: [
          "1 bit",
          "3 bits",
          "8 bits",
          "12 bits"
        ],
        answer: 1,
        explanation: "Le champ TCI (16 bits) comprend 3 bits pour la priorité (PCP/CoS, valeurs 0 à 7), 1 bit pour DEI et 12 bits pour le VLAN ID."
      },
      {
        question: "Sur deux switches Catalyst reliés entre eux, le port G0/1 de SW1 est en 'trunk' et le port G0/1 de SW2 est laissé par défaut ('dynamic auto'). Quel sera l'état opérationnel du lien ?",
        options: [
          "Access",
          "Trunk",
          "Err-disabled",
          "Connectivité limitée"
        ],
        answer: 1,
        explanation: "Un port en mode statique 'trunk' envoie toujours des trames DTP (sauf si nonegotiate est activé), ce qui fait basculer le port voisin 'dynamic auto' en mode Trunk."
      }
    ]
  },

  // ==================== MODULE 4 ====================
  {
    id: 4,
    block: 1,
    blockName: "Bloc 1 : Switching & VLANs",
    title: "Routage Inter-VLAN",
    subtitle: "Legacy vs Router-on-a-Stick vs Switch Layer 3 (SVI & ports routés) et méthodologie complète de dépannage.",
    sections: [
      {
        heading: "4.1 Les 3 architectures de routage Inter-VLAN",
        points: [
          "<strong>Principe fondamental</strong> : 1 VLAN = 1 domaine de broadcast = <strong>1 sous-réseau IP</strong>. Pour faire communiquer le VLAN 10 et le VLAN 20, les paquets doivent impérativement passer par un <strong>équipement Couche 3</strong>.",
          "<strong>1. Routage Legacy (Hérité — obsolète)</strong> : utilise une interface physique du routeur + un câble + un port Access par VLAN. Ne passe pas à l'échelle (un routeur a peu de ports physiques).",
          "<strong>2. Router-on-a-Stick (RoaS)</strong> : utilise <strong>une seule interface physique de routeur</strong> reliée en <strong>Trunk 802.1Q</strong> au switch, divisée en <strong>sous-interfaces logiques</strong> (1 par VLAN). Économique pour les PME (< ~50 VLANs), mais goulot d'étranglement possible car tout le trafic inter-VLAN entre et sort par le même câble.",
          "<strong>3. Switch Layer 3 (Multicouche)</strong> : méthode recommandée en entreprise. Utilise des <strong>SVI (Switch Virtual Interfaces)</strong> pour chaque VLAN et route le trafic à vitesse filaire (matériel ASIC/CEF) sans quitter le switch."
        ],
        table: {
          headers: ["Critère", "Legacy (Obsolète)", "Router-on-a-Stick", "Switch Layer 3 (SVI)"],
          rows: [
            ["<strong>Câblage</strong>", "1 câble par VLAN", "1 seul lien Trunk", "Interne (aucun lien externe requis)"],
            ["<strong>Performance</strong>", "Bonne (liens dédiés)", "Limitée (bande passante partagée sur 1 lien)", "<strong>Maximale</strong> (commutation matérielle ASIC)"],
            ["<strong>Évolutivité</strong>", "Très faible", "Moyenne (PME / agences)", "<strong>Élevée</strong> (Campus & Entreprises)"],
            ["<strong>Commande clé</strong>", "Ports Access classiques", "<code>encapsulation dot1Q &lt;id&gt;</code>", "<code>ip routing</code> + <code>interface vlan &lt;id&gt;</code>"]
          ]
        }
      },
      {
        heading: "4.2 Configuration Router-on-a-Stick (RoaS) de A à Z",
        points: [
          "<strong>Côté Switch</strong> : créer les VLANs, assigner les ports Access aux PC, et configurer le port relié au routeur en <strong>Trunk</strong> (<code>switchport mode trunk</code>).",
          "<strong>Côté Routeur</strong> : créer une sous-interface par VLAN (ex : <code>g0/0/1.10</code>). Le numéro après le point est libre mais doit correspondre au VLAN par bonne pratique.",
          "<strong>Ordre obligatoire sur la sous-interface</strong> : saisir <code>encapsulation dot1Q &lt;vlan_id&gt;</code> <strong>AVANT</strong> <code>ip address</code> (sinon IOS rejette l'IP).",
          "<strong>VLAN Natif en RoaS</strong> : si le VLAN natif (ex : 99) doit être routé, ajouter le mot-clé <code>native</code> : <code>encapsulation dot1Q 99 native</code> (ou configurer son IP directement sur l'interface physique parente).",
          "<strong>Activation</strong> : ne jamais oublier <code>no shutdown</code> sur l'<strong>interface physique parente</strong> (<code>g0/0/1</code>) !"
        ],
        schema: {
          title: "Trajet d'un paquet en Router-on-a-Stick (VLAN 10 → VLAN 20)",
          nodes: [
            { title: "PC1 (VLAN 10)", sub: "192.168.10.10 → GW .10.1" },
            { title: "Switch L2", sub: "Tag 802.1Q (VID 10) sur Trunk" },
            { title: "Routeur G0/0", sub: "Reçoit .10 → Route vers .20 (VID 20)", highlight: true },
            { title: "Switch L2", sub: "Retire Tag → Port Access VLAN 20" },
            { title: "PC2 (VLAN 20)", sub: "192.168.20.10" }
          ]
        },
        cliTitle: "Cisco IOS — Configuration complète Router-on-a-Stick",
        cli: `! === SUR LE SWITCH SW1 ===
SW1(config)# vlan 10
SW1(config-vlan)# name USERS
SW1(config-vlan)# vlan 20
SW1(config-vlan)# name SERVERS
SW1(config-vlan)# vlan 99
SW1(config-vlan)# name NATIVE
SW1(config-vlan)# exit
SW1(config)# interface g0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 99
SW1(config-if)# switchport trunk allowed vlan 10,20,99

! === SUR LE ROUTEUR R1 ===
R1(config)# interface g0/0/1.10
R1(config-subif)# description Passerelle_VLAN10
R1(config-subif)# encapsulation dot1Q 10
R1(config-subif)# ip address 192.168.10.1 255.255.255.0

R1(config-subif)# interface g0/0/1.20
R1(config-subif)# description Passerelle_VLAN20
R1(config-subif)# encapsulation dot1Q 20
R1(config-subif)# ip address 192.168.20.1 255.255.255.0

R1(config-subif)# interface g0/0/1.99
R1(config-subif)# encapsulation dot1Q 99 native
R1(config-subif)# ip address 192.168.99.1 255.255.255.0

! Indispensable : allumer l'interface physique parente !
R1(config-subif)# interface g0/0/1
R1(config-if)# no shutdown`
      },
      {
        heading: "4.3 Routage Inter-VLAN sur Switch Layer 3 (SVI & Ports Routés)",
        points: [
          "<strong>Activation du moteur L3</strong> : exécuter <code>ip routing</code> en mode de configuration globale (sans cela, le switch L3 ne route pas entre ses SVI).",
          "<strong>Conditions pour qu'une SVI passe en UP/UP</strong> : (1) le VLAN doit exister dans la base VLAN, (2) au moins un port Access ou Trunk appartenant à ce VLAN doit être UP et en état STP Forwarding, (3) la SVI doit être <code>no shutdown</code>.",
          "<strong>Port routé (Routed Port)</strong> : pour relier un switch L3 à un routeur WAN/FAI (ex : réseau <code>10.10.10.0/30</code>), on désactive la couche 2 sur un port avec <code>no switchport</code>. Le port se comporte alors exactement comme une interface de routeur (n'appartient à aucun VLAN et ne participe pas à STP).",
          "<strong>Routage vers l'extérieur</strong> : pour sortir vers Internet/WAN via le port routé, il faut configurer une route statique par défaut ou un protocole de routage dynamique (ex : OSPF) entre le switch L3 et le routeur de bordure."
        ],
        cliTitle: "Cisco IOS — Switch Layer 3 complet (SVI + Port Routé + Route par défaut)",
        cli: `MLS(config)# ip routing

! 1. Créer les VLANs
MLS(config)# vlan 10
MLS(config-vlan)# name USERS
MLS(config-vlan)# vlan 20
MLS(config-vlan)# name SERVERS
MLS(config-vlan)# exit

! 2. Créer les SVI (passerelles des PC)
MLS(config)# interface vlan 10
MLS(config-if)# ip address 192.168.10.1 255.255.255.0
MLS(config-if)# no shutdown

MLS(config)# interface vlan 20
MLS(config-if)# ip address 192.168.20.1 255.255.255.0
MLS(config-if)# no shutdown

! 3. Port routé vers le routeur WAN/FAI (R1)
MLS(config)# interface g0/24
MLS(config-if)# no switchport
MLS(config-if)# ip address 10.10.10.2 255.255.255.252
MLS(config-if)# no shutdown
MLS(config-if)# exit

! 4. Route par défaut vers R1
MLS(config)# ip route 0.0.0.0 0.0.0.0 10.10.10.1`
      },
      {
        heading: "4.4 Méthodologie de dépannage Inter-VLAN (Top 5 des pannes)",
        points: [
          "Face à une panne Inter-VLAN (PC1 ne pingue pas PC2), applique toujours un diagnostic systématique de la <strong>Couche 1 vers la Couche 3</strong> : ping passerelle locale → ping autre passerelle → ping hôte distant."
        ],
        table: {
          headers: ["Type de panne", "Symptôme / Erreur fréquente", "Commande de diagnostic"],
          rows: [
            ["<strong>1. VLAN manquant</strong>", "VLAN non créé ou supprimé sur un des switches du chemin", "<code>show vlan brief</code>"],
            ["<strong>2. Problème de Trunk</strong>", "Port resté en Access, VLAN oublié dans <code>allowed vlan</code>, ou Native VLAN mismatch", "<code>show interfaces trunk</code><br><code>show interfaces g0/1 switchport</code>"],
            ["<strong>3. Erreur Port Access</strong>", "PC branché sur un port assigné au mauvais VLAN ou port en <code>shutdown</code>", "<code>show vlan brief</code><br><code>show interfaces status</code>"],
            ["<strong>4. Erreur Routeur / Switch L3</strong>", "Mauvais ID dans <code>encapsulation dot1Q</code>, IP/masque erroné, parent en <code>shutdown</code>, ou oubli de <code>ip routing</code> sur L3", "<code>show ip interface brief</code><br><code>show running-config | section interface</code><br><code>show ip route</code>"],
            ["<strong>5. Erreur sur le PC</strong>", "Passerelle par défaut absente ou fausse, mauvais masque de sous-réseau", "<code>ipconfig</code> (Windows) / <code>ip a</code> (Linux)"]
          ]
        },
        tip: "<strong>Astuce Packet Tracer / Examen :</strong> Sur un Switch L3 (ex : 3560), si tu tapes <code>switchport mode trunk</code> et que Cisco IOS renvoie une erreur, c'est qu'il faut d'abord choisir l'encapsulation avec <code>switchport trunk encapsulation dot1q</code> !"
      }
    ],
    flashcards: [
      { front: "Quelles sont les 3 méthodes de routage Inter-VLAN (de la plus ancienne à la plus performante) ?", back: "1. Legacy (1 interface physique par VLAN)\n2. Router-on-a-Stick (sous-interfaces sur 1 Trunk)\n3. Switch Layer 3 (SVI + routage matériel ASIC)" },
      { front: "Quelles sont les 3 conditions pour qu'une SVI (ex: interface vlan 10) soit à l'état UP/UP ?", back: "1. Le VLAN 10 existe dans la base VLAN.\n2. Au moins un port Access ou Trunk portant le VLAN 10 est actif (UP/Forwarding).\n3. La SVI n'est pas en shutdown." },
      { front: "Quelle commande transforme un port L2 d'un switch multicouche en port routé L3 ?", back: "no switchport (en mode configuration d'interface)." },
      { front: "En Router-on-a-Stick, pourquoi la commande 'ip address' échoue-t-elle parfois sur une sous-interface ?", back: "Parce que la commande 'encapsulation dot1Q <vlan_id>' n'a pas encore été configurée avant." },
      { front: "Sur un Switch Layer 3, que se passe-t-il si toutes les SVI sont UP/UP mais qu'on oublie 'ip routing' ?", back: "Les PC peuvent pinger leur propre SVI, mais aucun paquet n'est routé d'un VLAN à un autre." },
      { front: "Comment configure-t-on le routage du VLAN natif 99 sur une sous-interface Router-on-a-Stick ?", back: "encapsulation dot1Q 99 native (puis ip address ...)." },
      { front: "Sur un switch Catalyst 3560 (L3), quelle commande doit précéder 'switchport mode trunk' ?", back: "switchport trunk encapsulation dot1q (car il supporte encore l'ancien protocole ISL en plus de 802.1Q)." },
      { front: "Un port routé ('no switchport') sur un switch L3 appartient-il au VLAN 1 et exécute-t-il STP ?", back: "Non ! Un port routé est purement Couche 3 : il n'appartient à aucun VLAN et ne participe pas à Spanning Tree (STP)." }
    ],
    quiz: [
      {
        question: "Un administrateur configure un Switch Layer 3 avec 'interface vlan 10' et 'no shutdown', mais 'show ip interface brief' affiche toujours Vlan10 en état 'up / down'. Quelle est la cause la plus probable ?",
        options: [
          "La commande 'ip routing' n'est pas activée",
          "Aucun port physique actif (Access ou Trunk) n'est actuellement assigné au VLAN 10",
          "Il manque la commande 'encapsulation dot1Q 10' sur la SVI",
          "Le switch n'a pas de passerelle par défaut"
        ],
        answer: 1,
        explanation: "Une SVI ne passe en Protocol UP que si le VLAN existe ET qu'au moins un port appartenant à ce VLAN est actif (UP/Forwarding)."
      },
      {
        question: "Dans une configuration Router-on-a-Stick, les utilisateurs du VLAN 10 peuvent pinger ceux du VLAN 20, mais personne ne peut joindre les hôtes du VLAN 30. 'show running-config' sur le routeur montre : 'interface g0/0.30' suivi de 'encapsulation dot1Q 300'. Quelle est l'erreur ?",
        options: [
          "L'interface physique g0/0 est en shutdown",
          "Le VLAN ID dans la commande 'encapsulation dot1Q' (300) ne correspond pas au VLAN 30",
          "Le numéro de sous-interface doit être .300",
          "Il manque le mot-clé 'native'"
        ],
        answer: 1,
        explanation: "Le routeur étiquette et attend les trames avec le VID 300 au lieu du VID 30 : le trafic du VLAN 30 est donc ignoré."
      },
      {
        question: "Sur un switch multicouche (L3), vous voulez configurer une liaison point-à-point /30 vers le routeur de l'opérateur sur le port G0/24. Quelle séquence de commandes est correcte ?",
        options: [
          "interface g0/24 → switchport mode trunk → ip address 10.0.0.2 255.255.255.252",
          "interface g0/24 → no switchport → ip address 10.0.0.2 255.255.255.252 → no shutdown",
          "interface vlan 24 → no switchport → ip address 10.0.0.2 255.255.255.252",
          "interface g0/24 → ip routing → ip address 10.0.0.2 255.255.255.252"
        ],
        answer: 1,
        explanation: "Sur un port physique de switch L3, 'no switchport' le convertit en interface routée L3 capable de porter directement une adresse IP."
      },
      {
        question: "Pourquoi les grandes entreprises privilégient-elles les switches Layer 3 (SVI) plutôt que le Router-on-a-Stick pour le routage Inter-VLAN ?",
        options: [
          "Parce que le Router-on-a-Stick ne supporte pas le protocole 802.1Q",
          "Parce que les switches L3 routent matériellement via des puces ASIC à haute vitesse sans goulot d'étranglement sur un seul lien",
          "Parce que les switches L3 ne nécessitent pas de créer de VLANs",
          "Parce que les routeurs ne peuvent pas avoir plus de 2 sous-interfaces"
        ],
        answer: 1,
        explanation: "Le switch L3 évite d'envoyer tout le trafic inter-VLAN en aller-retour sur un unique câble Trunk vers un routeur externe et s'appuie sur du matériel ASIC."
      },
      {
        question: "Un PC du VLAN 10 (192.168.10.10/24) pingue parfaitement un autre PC du VLAN 10 (192.168.10.20/24) et sa passerelle (192.168.10.1), mais ne peut pas pinger le VLAN 20 (192.168.20.10). Sur le PC du VLAN 20, l'adresse est 192.168.20.10/24 avec passerelle 192.168.10.1. Quel est le problème ?",
        options: [
          "Le lien Trunk vers le routeur est coupé",
          "Le PC du VLAN 20 a une mauvaise passerelle par défaut (il doit utiliser 192.168.20.1)",
          "Il manque le VLAN 10 sur le switch",
          "Le PC du VLAN 10 a un mauvais masque"
        ],
        answer: 1,
        explanation: "Le PC du VLAN 20 reçoit le ping mais ne peut pas renvoyer la réponse car sa passerelle par défaut (192.168.10.1) n'est pas dans son propre sous-réseau."
      },
      {
        question: "Quelle commande permet de vérifier rapidement que les sous-interfaces Router-on-a-Stick apparaissent bien dans la table de routage en tant que réseaux directement connectés (C) ?",
        options: [
          "show vlan brief",
          "show ip route",
          "show interfaces trunk",
          "show mac address-table"
        ],
        answer: 1,
        explanation: "'show ip route' liste chaque sous-réseau de VLAN configuré sur une sous-interface active (up/up) avec le code 'C' (Connected)."
      },
      {
        question: "Sur un switch Catalyst 3560 (Layer 3), l'administrateur tape 'switchport mode trunk' sur G0/1 et reçoit l'erreur : 'Command rejected: An interface whose trunk encapsulation is Auto cannot be configured to trunk mode'. Comment résoudre cela ?",
        options: [
          "Taper 'no switchport' d'abord",
          "Taper 'switchport trunk encapsulation dot1q' avant 'switchport mode trunk'",
          "Activer 'ip routing' avant",
          "Taper 'switchport nonegotiate' avant"
        ],
        answer: 1,
        explanation: "Les switches L3 supportant à la fois ISL et 802.1Q exigent de définir explicitement l'encapsulation ('dot1q') avant de forcer le mode trunk."
      }
    ]
  },

  // ==================== MODULES 5 À 17 (PRÊTS À DÉBLOQUER) ====================
  { id: 5, block: 2, blockName: "Bloc 2 : Redondance", title: "Concepts STP (Spanning Tree)", subtitle: "Boucles L2, élection Root Bridge, rôles/états des ports, PVST+ et RSTP.", comingSoon: true },
  { id: 6, block: 2, blockName: "Bloc 2 : Redondance", title: "EtherChannel", subtitle: "Agrégation de liens LACP, PAgP, conditions de compatibilité, config et dépannage.", comingSoon: true },
  { id: 7, block: 3, blockName: "Bloc 3 : Dispo & IP", title: "DHCPv4", subtitle: "Processus DORA, serveur DHCP Cisco IOS, exclusions, relais ip helper-address.", comingSoon: true },
  { id: 8, block: 3, blockName: "Bloc 3 : Dispo & IP", title: "SLAAC et DHCPv6", subtitle: "GUA IPv6, messages RS/RA, flags A/O/M, SLAAC, Stateless et Stateful DHCPv6.", comingSoon: true },
  { id: 9, block: 3, blockName: "Bloc 3 : Dispo & IP", title: "Concepts FHRP & HSRP", subtitle: "Redondance de passerelle par défaut, HSRP Actif/Standby, priorité et préemption.", comingSoon: true },
  { id: 10, block: 4, blockName: "Bloc 4 : Sécu L2 & WLAN", title: "Concepts de sécurité LAN", subtitle: "AAA, 802.1X, attaques L2 : MAC Flooding, VLAN Hopping, DHCP Spoofing, ARP Poisoning.", comingSoon: true },
  { id: 11, block: 4, blockName: "Bloc 4 : Sécu L2 & WLAN", title: "Configuration sécurité Switch", subtitle: "Port Security, DHCP Snooping, DAI (Dynamic ARP Inspection), PortFast & BPDU Guard.", comingSoon: true },
  { id: 12, block: 4, blockName: "Bloc 4 : Sécu L2 & WLAN", title: "Concepts WLAN", subtitle: "Normes 802.11, topologies, CAPWAP, gestion des canaux, menaces et WPA2/WPA3.", comingSoon: true },
  { id: 13, block: 4, blockName: "Bloc 4 : Sécu L2 & WLAN", title: "Configuration WLAN (WLC)", subtitle: "Déploiement WLC, interfaces/VLANs, WPA2-PSK vs WPA2 Enterprise (RADIUS) et dépannage.", comingSoon: true },
  { id: 14, block: 5, blockName: "Bloc 5 : Routage & v1.1", title: "Concepts de routage", subtitle: "Décision de transfert, CEF, Longest Prefix Match, Distance Administrative & métriques.", comingSoon: true },
  { id: 15, block: 5, blockName: "Bloc 5 : Routage & v1.1", title: "Routage statique IP", subtitle: "Routes statiques IPv4/IPv6 (next-hop, exit-int, fully specified), par défaut, flottantes et hôte.", comingSoon: true },
  { id: 16, block: 5, blockName: "Bloc 5 : Routage & v1.1", title: "Dépannage des routes statiques", subtitle: "Traitement des paquets, outils ping/traceroute et résolution d'erreurs de routage.", comingSoon: true },
  { id: 17, block: 5, blockName: "Bloc 5 : Routage & v1.1", title: "Supplément CCNA v1.1 (RSTP)", subtitle: "Rôles/états RSTP approfondis, Root Guard, Loop Guard et mécanismes d'optimisation STP.", comingSoon: true }
];