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
    ],
    lab: {
      title: "TP 1 — Déploiement SSHv2 & Interface de gestion (SVI)",
      deviceName: "Switch",
      scenario: "Tu configures le commutateur Switch pour l'administration distante sécurisée. Renomme-le SW1-SIEGE, définis le domaine corp.local, crée l'utilisateur local admin avec le secret Cisco2026!, génère une clé RSA de 2048 bits, force SSHv2 sur les lignes VTY 0 15 avec authentification locale, puis configure la SVI VLAN 99 (192.168.99.2/24, activée) et la passerelle par défaut 192.168.99.1.",
      steps: [
        {
          label: "Passer en mode privilégié puis en configuration globale",
          hint: "enable puis configure terminal",
          commands: [
            { mode: ">", regex: /^en(able)?$/i, nextMode: "#" },
            { mode: "#", regex: /^conf(igure)?\s+t(erminal)?$/i, nextMode: "(config)#" }
          ]
        },
        {
          label: "Renommer le switch en SW1-SIEGE et configurer le domaine corp.local",
          hint: "hostname SW1-SIEGE puis ip domain-name corp.local",
          commands: [
            { mode: "(config)#", regex: /^hostname\s+SW1-SIEGE$/i, setHostname: "SW1-SIEGE", nextMode: "(config)#" },
            { mode: "(config)#", regex: /^ip\s+domain-name\s+corp\.local$/i, nextMode: "(config)#" }
          ]
        },
        {
          label: "Créer l'utilisateur admin (secret Cisco2026!), générer la clé RSA 2048 bits et activer SSHv2",
          hint: "username admin secret Cisco2026! | crypto key generate rsa modulus 2048 | ip ssh version 2",
          commands: [
            { mode: "(config)#", regex: /^username\s+admin(\s+privilege\s+15)?(\s+algorithm-type\s+\S+)?\s+secret\s+Cisco2026!$/i },
            { mode: "(config)#", regex: /^crypto\s+key\s+generate\s+rsa(\s+general-keys)?\s+modulus\s+2048$/i, feedback: "The name for the keys will be: SW1-SIEGE.corp.local — Key modulus 2048 OK." },
            { mode: "(config)#", regex: /^ip\s+ssh\s+version\s+2$/i }
          ]
        },
        {
          label: "Restreindre les lignes VTY 0 15 à SSH uniquement avec authentification locale",
          hint: "line vty 0 15 | transport input ssh | login local",
          commands: [
            { mode: "(config)#", regex: /^line\s+vty\s+0\s+15$/i, nextMode: "(config-line)#", setContext: "vty" },
            { mode: "(config-line)#", requireContext: "vty", regex: /^transport\s+input\s+ssh$/i },
            { mode: "(config-line)#", requireContext: "vty", regex: /^login\s+local$/i }
          ]
        },
        {
          label: "Configurer et activer la SVI VLAN 99 (192.168.99.2 255.255.255.0) + passerelle 192.168.99.1",
          hint: "interface vlan 99 | ip address 192.168.99.2 255.255.255.0 | no shutdown | exit | ip default-gateway 192.168.99.1",
          commands: [
            { mode: "(config)#", regex: /^int(erface)?\s+vlan\s*99$/i, nextMode: "(config-if)#", setContext: "vlan99" },
            { mode: "(config-if)#", requireContext: "vlan99", regex: /^ip\s+add(ress)?\s+192\.168\.99\.2\s+255\.255\.255\.0$/i },
            { mode: "(config-if)#", requireContext: "vlan99", regex: /^no\s+sh(utdown)?$/i, feedback: "%LINK-3-UPDOWN: Interface Vlan99, changed state to up" },
            { mode: "(config)#", regex: /^ip\s+default-gateway\s+192\.168\.99\.1$/i }
          ]
        }
      ],
      solution: `Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1-SIEGE
SW1-SIEGE(config)# ip domain-name corp.local
SW1-SIEGE(config)# username admin secret Cisco2026!
SW1-SIEGE(config)# crypto key generate rsa modulus 2048
SW1-SIEGE(config)# ip ssh version 2
SW1-SIEGE(config)# line vty 0 15
SW1-SIEGE(config-line)# transport input ssh
SW1-SIEGE(config-line)# login local
SW1-SIEGE(config-line)# exit
SW1-SIEGE(config)# interface vlan 99
SW1-SIEGE(config-if)# ip address 192.168.99.2 255.255.255.0
SW1-SIEGE(config-if)# no shutdown
SW1-SIEGE(config-if)# exit
SW1-SIEGE(config)# ip default-gateway 192.168.99.1`
    }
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
    ],
    lab: {
      title: "TP 2 — Diagnostic Table MAC & Résolution Duplex Mismatch",
      deviceName: "SW1",
      scenario: "Des utilisateurs signalent des lenteurs sur le port FastEthernet 0/1 (collisions tardives). Inspecte d'abord la table MAC dynamique et les statistiques de Fa0/1, repasse ensuite Fa0/1 en négociation automatique (speed auto et duplex auto) pour rétablir Auto-MDIX, reviens en mode privilégié et vide les entrées dynamiques de la table MAC.",
      steps: [
        {
          label: "Passer en mode privilégié, afficher la table MAC dynamique et les stats de Fa0/1",
          hint: "enable | show mac address-table dynamic | show interfaces fa0/1",
          commands: [
            { mode: ">", regex: /^en(able)?$/i, nextMode: "#" },
            { mode: "#", regex: /^sh(ow)?\s+mac[\s-]address-table\s+dynamic$/i, feedback: "Vlan 10 | 0050.56c0.0008 | DYNAMIC | Fa0/1" },
            { mode: "#", regex: /^sh(ow)?\s+int(erfaces?)?\s+fa(stethernet)?\s*0\/1$/i, feedback: "FastEthernet0/1 is up, line protocol is up — Full-duplex, 100Mb/s — 428 late collisions" }
          ]
        },
        {
          label: "Entrer sur l'interface FastEthernet 0/1 et rétablir speed auto et duplex auto",
          hint: "configure terminal | interface fa0/1 | speed auto | duplex auto",
          commands: [
            { mode: "#", regex: /^conf(igure)?\s+t(erminal)?$/i, nextMode: "(config)#" },
            { mode: "(config)#", regex: /^int(erface)?\s+fa(stethernet)?\s*0\/1$/i, nextMode: "(config-if)#", setContext: "fa0/1" },
            { mode: "(config-if)#", requireContext: "fa0/1", regex: /^speed\s+auto$/i },
            { mode: "(config-if)#", requireContext: "fa0/1", regex: /^duplex\s+auto$/i }
          ]
        },
        {
          label: "Revenir en mode privilégié et purger la table d'adresses MAC dynamique",
          hint: "end | clear mac address-table dynamic",
          commands: [
            { mode: ["#", "(config-if)#", "(config)#"], regex: /^end$/i, nextMode: "#" },
            { mode: "#", regex: /^clear\s+mac[\s-]address-table\s+dynamic$/i, feedback: "Table d'adresses MAC dynamique vidée avec succès." }
          ]
        }
      ],
      solution: `SW1> enable
SW1# show mac address-table dynamic
SW1# show interfaces fa0/1
SW1# configure terminal
SW1(config)# interface fa0/1
SW1(config-if)# speed auto
SW1(config-if)# duplex auto
SW1(config-if)# end
SW1# clear mac address-table dynamic`
    }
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
          "<strong>Bénéfices des VLANs (officiels Cisco)</strong> : domaines de broadcast plus petits (meilleures performances), <strong>sécurité accrue</strong> (isolation logique des services), <strong>réduction des coûts</strong> (1 switch au lieu de plusieurs), <strong>amélioration de l'efficacité du personnel IT</strong> (regroupement logique sans recâblage).",
          "<strong>VLAN par défaut (VLAN 1)</strong> : tous les ports y appartiennent à la sortie d'usine. Transporte par défaut CDP, VTP, PAgP et STP. Ne peut ni être renommé ni supprimé.",
          "<strong>VLAN de données (Data VLAN)</strong> : transporte le trafic généré par les utilisateurs (PC, imprimantes).",
          "<strong>VLAN natif (Native VLAN)</strong> : trafic envoyé <strong>sans étiquette 802.1Q</strong> sur un Trunk (VLAN 1 par défaut). Toute trame reçue non marquée sur un Trunk est automatiquement commutée vers le VLAN natif. Bonne pratique : le déplacer sur un VLAN dédié inutilisé (ex: 99 ou 999) et <strong>strictement identique aux deux extrémités</strong>.",
          "<strong>VLAN de gestion (Management VLAN)</strong> : dédié à la SVI (SSH, SNMP, Syslog) pour administrer le switch à distance. Ne jamais laisser le management sur le VLAN 1 en production.",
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
          "<strong>DTP (Dynamic Trunking Protocol)</strong> : protocole <strong>propriétaire Cisco</strong> activé par défaut sur les ports Catalyst pour négocier automatiquement un Trunk (envoie des trames DTP toutes les 30 secondes).",
          "<strong>Environnement multi-constructeurs & Routeurs</strong> : les switches non-Cisco (Aruba, HP, Juniper...) et les routeurs <strong>ne prennent pas en charge DTP</strong>. Un Trunk ne se négociera jamais automatiquement avec eux : il faut forcer <code>switchport mode trunk</code> + <code>switchport nonegotiate</code>.",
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
      { front: "Que fait un switch Cisco lorsqu'il reçoit des trames non marquées sur un port trunk 802.1Q ?", back: "Il les commute par défaut vers l'ID du VLAN natif configuré sur ce port trunk." },
      { front: "Pourquoi un trunk ne se négocie-t-il pas automatiquement entre un switch Cisco et un switch d'un autre fabricant ?", back: "Parce que DTP (Dynamic Trunking Protocol) est propriétaire Cisco et n'est pas supporté par les autres constructeurs. Il faut forcer un trunk statique." },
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
      },
      {
        question: "Un administrateur constate qu'un trunk ne se négocie pas entre un commutateur Cisco et un commutateur d'un autre fournisseur. Quelle est la cause la plus probable ?",
        options: [
          "Les deux commutateurs sont configurés en mode trunk statique",
          "Les commutateurs d'autres fournisseurs ne prennent pas en charge le protocole DTP",
          "Les trames DTP inondent l'ensemble du réseau",
          "La norme IEEE 802.1Q est propriétaire Cisco"
        ],
        answer: 1,
        explanation: "DTP est un protocole propriétaire Cisco. Face à un équipement tiers, il faut configurer un trunk statique (switchport mode trunk) et désactiver DTP (switchport nonegotiate)."
      },
      {
        question: "Lorsqu'un commutateur Cisco reçoit des trames non marquées sur un port trunk 802.1Q, vers quel VLAN le trafic est-il commuté par défaut ?",
        options: [
          "ID du VLAN de gestion",
          "ID du VLAN de données",
          "ID de VLAN natif",
          "ID de VLAN inutilisé"
        ],
        answer: 2,
        explanation: "Sur un trunk 802.1Q, le trafic du VLAN natif circule sans étiquette. Toute trame reçue non marquée est donc associée au VLAN natif."
      },
      {
        question: "Sur un commutateur Cisco, où sont stockées les informations relatives aux VLAN à plage étendue (1006 à 4094) ?",
        options: [
          "Dans la mémoire FLASH (vlan.dat)",
          "Dans le fichier de configuration en cours (running-config)",
          "Dans la NVRAM uniquement",
          "Dans la mémoire ROM"
        ],
        answer: 1,
        explanation: "Contrairement aux VLAN normaux (stockés dans flash:vlan.dat), les VLAN de plage étendue sont enregistrés directement dans la running-config."
      },
      {
        question: "Quel type de VLAN est utilisé par un administrateur pour accéder à un commutateur et le configurer à distance ?",
        options: [
          "VLAN données",
          "VLAN par défaut",
          "VLAN natif",
          "VLAN de gestion"
        ],
        answer: 3,
        explanation: "Le VLAN de gestion (Management VLAN) héberge l'interface SVI d'administration du switch (accès SSH, SNMP, Syslog)."
      },
      {
        question: "Parmi ces propositions, laquelle regroupe uniquement de vrais avantages de l'utilisation des VLAN selon Cisco ?",
        options: [
          "Réduction des coûts, amélioration de l'efficacité du personnel IT et sécurité accrue",
          "Satisfaction de l'utilisateur final et réduction du nombre de trunks",
          "Augmentation des domaines de diffusion et suppression des routeurs",
          "Réduction du nombre de liaisons agrégées et simplification du câblage WAN"
        ],
        answer: 0,
        explanation: "Les VLAN réduisent les coûts matériels, isolent les flux sensibles (sécurité) et facilitent la gestion logique des postes par l'équipe IT."
      },
      {
        question: "Quelle est la taille de l'étiquette (tag) insérée dans une trame Ethernet par le protocole IEEE 802.1Q ?",
        options: [
          "2 octets",
          "4 octets",
          "8 octets",
          "16 octets"
        ],
        answer: 1,
        explanation: "L'en-tête 802.1Q ajoute un champ de 4 octets (TPID sur 2 octets + TCI sur 2 octets incluant le VLAN ID de 12 bits)."
      }
    ],
    lab: {
      title: "TP 3 — Création de VLANs, Port Access & Trunk 802.1Q durci",
      deviceName: "SW1",
      scenario: "Segmente le réseau sur SW1 : crée le VLAN 10 nommé USERS et le VLAN 99 nommé NATIVE. Assigne ensuite le port Fa0/2 en mode accès sur le VLAN 10, puis configure le lien montant G0/1 en Trunk statique, désactive DTP, définis le VLAN natif 99 et n'autorise que les VLAN 10 et 99.",
      steps: [
        {
          label: "Passer en configuration globale et créer les VLAN 10 (USERS) et 99 (NATIVE)",
          hint: "enable | configure terminal | vlan 10 | name USERS | vlan 99 | name NATIVE",
          commands: [
            { mode: ">", regex: /^en(able)?$/i, nextMode: "#" },
            { mode: "#", regex: /^conf(igure)?\s+t(erminal)?$/i, nextMode: "(config)#" },
            { mode: "(config)#", regex: /^vlan\s+10$/i, nextMode: "(config-vlan)#", setContext: "vlan10" },
            { mode: "(config-vlan)#", requireContext: "vlan10", regex: /^name\s+USERS$/i },
            { mode: "(config)#", regex: /^vlan\s+99$/i, nextMode: "(config-vlan)#", setContext: "vlan99" },
            { mode: "(config-vlan)#", requireContext: "vlan99", regex: /^name\s+NATIVE$/i }
          ]
        },
        {
          label: "Configurer le port Fa0/2 en mode accès dans le VLAN 10",
          hint: "interface fa0/2 | switchport mode access | switchport access vlan 10",
          commands: [
            { mode: "(config)#", regex: /^int(erface)?\s+fa(stethernet)?\s*0\/2$/i, nextMode: "(config-if)#", setContext: "fa0/2" },
            { mode: "(config-if)#", requireContext: "fa0/2", regex: /^sw(itchport)?\s+mo(de)?\s+acc(ess)?$/i },
            { mode: "(config-if)#", requireContext: "fa0/2", regex: /^sw(itchport)?\s+acc(ess)?\s+vlan\s+10$/i }
          ]
        },
        {
          label: "Configurer G0/1 en Trunk statique sans DTP, VLAN natif 99 et VLAN autorisés 10,99",
          hint: "interface g0/1 | switchport mode trunk | switchport nonegotiate | switchport trunk native vlan 99 | switchport trunk allowed vlan 10,99",
          commands: [
            { mode: "(config)#", regex: /^int(erface)?\s+g(i(gabitethernet)?)?\s*0\/1$/i, nextMode: "(config-if)#", setContext: "g0/1" },
            { mode: "(config-if)#", requireContext: "g0/1", regex: /^sw(itchport)?\s+mo(de)?\s+tr(unk)?$/i },
            { mode: "(config-if)#", requireContext: "g0/1", regex: /^sw(itchport)?\s+noneg(otiate)?$/i },
            { mode: "(config-if)#", requireContext: "g0/1", regex: /^sw(itchport)?\s+tr(unk)?\s+native\s+vlan\s+99$/i },
            { mode: "(config-if)#", requireContext: "g0/1", regex: /^sw(itchport)?\s+tr(unk)?\s+allowed\s+vlan\s+10\s*,\s*99$/i }
          ]
        }
      ],
      solution: `SW1> enable
SW1# configure terminal
SW1(config)# vlan 10
SW1(config-vlan)# name USERS
SW1(config-vlan)# vlan 99
SW1(config-vlan)# name NATIVE
SW1(config-vlan)# exit
SW1(config)# interface fa0/2
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# exit
SW1(config)# interface g0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport nonegotiate
SW1(config-if)# switchport trunk native vlan 99
SW1(config-if)# switchport trunk allowed vlan 10,99`
    }
  },

  // ==================== MODULE 4 ====================
  {
    id: 4,
    block: 1,
    blockName: "Bloc 1 : Switching & VLANs",
    title: "Routage Inter-VLAN",
    subtitle: "Legacy (existant) vs Router-on-a-Stick vs Switch Layer 3 (SVI & ports routés) et méthodologie complète de dépannage.",
    sections: [
      {
        heading: "4.1 Les 3 architectures de routage Inter-VLAN",
        points: [
          "<strong>Principe fondamental</strong> : 1 VLAN = 1 domaine de broadcast = <strong>1 sous-réseau IP</strong>. Pour faire communiquer le VLAN 10 et le VLAN 20, les paquets doivent impérativement passer par un <strong>équipement Couche 3</strong>.",
          "<strong>1. Routage Legacy (traduit « routage inter-VLAN existant » sur NetAcad FR)</strong> : utilise une interface LAN physique du routeur + un câble + un port Access par VLAN (ex : 2 VLANs = au moins 2 interfaces LAN). Obsolète et non évolutif.",
          "<strong>2. Router-on-a-Stick (RoaS)</strong> : utilise <strong>une seule interface physique de routeur</strong> reliée en <strong>Trunk 802.1Q</strong> au switch, divisée en <strong>sous-interfaces logiques</strong> (1 par VLAN). Économique pour les PME, mais <strong>ne s'étend pas bien au-delà de 50 VLANs</strong> (goulet d'étranglement sur un seul câble).",
          "<strong>3. Switch Layer 3 (Multicouche)</strong> : méthode la plus rapide (bande passante max, latence minimale) et évolutive (<strong>plus de 1 000 VLANs</strong>). Utilise des interfaces VLAN internes (<strong>SVI</strong>) et route le trafic en matériel (ASIC/CEF). <strong>Seul inconvénient : coût matériel plus élevé</strong>."
        ],
        table: {
          headers: ["Critère", "Legacy (Existant)", "Router-on-a-Stick", "Switch Layer 3 (SVI)"],
          rows: [
            ["<strong>Câblage</strong>", "1 câble par VLAN", "1 seul lien Trunk", "Interne (aucun lien externe requis)"],
            ["<strong>Performance</strong>", "Bonne (liens dédiés)", "Limitée (bande passante partagée sur 1 lien)", "<strong>Maximale</strong> (commutation matérielle ASIC)"],
            ["<strong>Évolutivité</strong>", "Très faible", "Moyenne (limite ~50 VLANs)", "<strong>Élevée</strong> (> 1 000 VLANs / Campus)"],
            ["<strong>Coût</strong>", "Moyen", "Économique", "<strong>Plus élevé</strong> (matériel L3)"],
            ["<strong>Commande clé</strong>", "Ports Access classiques", "<code>encapsulation dot1Q &lt;id&gt;</code>", "<code>ip routing</code> + <code>interface vlan &lt;id&gt;</code>"]
          ]
        }
      },
      {
        heading: "4.2 Configuration Router-on-a-Stick (RoaS) de A à Z",
        points: [
          "<strong>Côté Switch</strong> : créer les VLANs, assigner les ports Access aux PC, et forcer le port relié au routeur en <strong>Trunk statique</strong> (<code>switchport mode trunk</code>), car un routeur ne supporte pas DTP.",
          "<strong>Côté Routeur</strong> : créer une <strong>sous-interface</strong> par VLAN (ex : <code>g0/0/1.10</code>). C'est sur la <strong>sous-interface</strong> que l'on attribue l'adresse IP de passerelle (jamais sur l'interface physique parente).",
          "<strong>Ordre obligatoire sur la sous-interface</strong> : saisir <code>encapsulation dot1Q &lt;vlan_id&gt;</code> <strong>AVANT</strong> <code>ip address</code> (sinon IOS rejette l'IP). Le chiffre après <code>dot1Q</code> désigne toujours l'<strong>ID du VLAN</strong>.",
          "<strong>VLAN Natif en RoaS</strong> : si le VLAN natif (ex : 99) doit être routé, ajouter le mot-clé <code>native</code> : <code>encapsulation dot1Q 99 native</code>.",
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
          "<strong>Interfaces VLAN internes (SVI)</strong> : une interface SVI (<code>interface vlan &lt;id&gt;</code>) est nécessaire pour <strong>chaque VLAN</strong> à router. Aucune commande d'encapsulation <code>dot1Q</code> n'est requise sur une SVI.",
          "<strong>Conditions pour qu'une SVI passe en UP/UP</strong> : (1) le VLAN doit exister dans la base VLAN, (2) au moins un port Access ou Trunk appartenant à ce VLAN doit être UP et en état STP Forwarding, (3) la SVI doit être <code>no shutdown</code>.",
          "<strong>Port routé (Routed Port)</strong> : pour relier un switch L3 (ex : Cisco 3560) à un routeur WAN/FAI ou un autre switch L3 sur un <strong>réseau unique</strong>, on désactive la couche 2 avec <code>no switchport</code>. Le port devient une interface de couche 3 (n'appartient à aucun VLAN et ne participe pas à STP).",
          "<strong>Routage vers l'extérieur</strong> : configurer une route statique par défaut ou un protocole dynamique (ex : OSPF) via le port routé."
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
          "Face à une panne Inter-VLAN (PC1 ne pingue pas PC2), applique toujours un diagnostic systématique de la <strong>Couche 1 vers la Couche 3</strong> : ping passerelle locale → ping autre passerelle → ping hôte distant.",
          "<strong>Dépannage des sous-interfaces sur routeur (RoaS)</strong> : utilise en priorité <code>show ip interface</code> (affiche état, IP et ID VLAN 802.1Q) et <code>show running-config</code> (ne pas utiliser <code>show vlan</code>, qui est une commande de switch !)."
        ],
        table: {
          headers: ["Type de panne", "Symptôme / Erreur fréquente", "Commande de diagnostic"],
          rows: [
            ["<strong>1. VLAN manquant</strong>", "VLAN non créé ou supprimé sur un des switches du chemin", "<code>show vlan brief</code>"],
            ["<strong>2. Problème de Trunk</strong>", "Port resté en Access/DTP, VLAN oublié dans <code>allowed vlan</code>, ou Native VLAN mismatch", "<code>show interfaces trunk</code><br><code>show interfaces g0/1 switchport</code>"],
            ["<strong>3. Erreur Port Access</strong>", "PC branché sur un port assigné au mauvais VLAN ou port en <code>shutdown</code>", "<code>show vlan brief</code><br><code>show interfaces status</code>"],
            ["<strong>4. Erreur Routeur / Switch L3</strong>", "Mauvais ID dans <code>encapsulation dot1Q</code>, IP/masque erroné, parent en <code>shutdown</code>, ou oubli de <code>ip routing</code> sur L3", "<code>show ip interface</code><br><code>show ip interface brief</code><br><code>show running-config</code><br><code>show ip route</code>"],
            ["<strong>5. Erreur sur le PC</strong>", "Passerelle par défaut absente ou fausse, mauvais masque de sous-réseau", "<code>ipconfig</code> (Windows) / <code>ip a</code> (Linux)"]
          ]
        },
        tip: "<strong>Astuce Packet Tracer / Examen :</strong> Sur un Switch L3 (ex : 3560), si tu tapes <code>switchport mode trunk</code> et que Cisco IOS renvoie une erreur, c'est qu'il faut d'abord choisir l'encapsulation avec <code>switchport trunk encapsulation dot1q</code> !"
      }
    ],
    flashcards: [
      { front: "Que signifie « routage inter-VLAN existant » dans les quiz français de Cisco NetAcad ?", back: "C'est la traduction littérale de « Legacy inter-VLAN routing » : l'ancienne méthode qui utilise un câble et une interface LAN physique de routeur par VLAN." },
      { front: "Quelles sont les 3 méthodes de routage Inter-VLAN (de la plus ancienne à la plus performante) ?", back: "1. Legacy / Existant (1 interface physique par VLAN)\n2. Router-on-a-Stick (sous-interfaces sur 1 Trunk, limite ~50 VLANs)\n3. Switch Layer 3 (SVI + routage matériel ASIC, > 1 000 VLANs)" },
      { front: "Quel est l'inconvénient principal d'un commutateur multicouche (L3) face au Router-on-a-Stick ?", back: "Il est plus coûteux à l'achat (mais il offre la bande passante la plus élevée et une latence plus faible)." },
      { front: "Quelles sont les 3 conditions pour qu'une SVI (ex: interface vlan 10) soit à l'état UP/UP ?", back: "1. Le VLAN 10 existe dans la base VLAN.\n2. Au moins un port Access ou Trunk portant le VLAN 10 est actif (UP/Forwarding).\n3. La SVI n'est pas en shutdown." },
      { front: "Quelle commande transforme un port L2 d'un switch multicouche en port routé L3 pour un réseau unique ?", back: "no switchport (en mode configuration d'interface)." },
      { front: "Que représente le nombre 10 dans « encapsulation dot1Q 10 native » ?", back: "L'ID du VLAN (VLAN 10), déclaré comme VLAN natif sur le lien trunk." },
      { front: "En Router-on-a-Stick, pourquoi la commande 'ip address' échoue-t-elle parfois sur une sous-interface ?", back: "Parce que la commande 'encapsulation dot1Q <vlan_id>' n'a pas encore été configurée avant." },
      { front: "Sur un Switch Layer 3, que se passe-t-il si toutes les SVI sont UP/UP mais qu'on oublie 'ip routing' ?", back: "Les PC peuvent pinger leur propre SVI, mais aucun paquet n'est routé d'un VLAN à un autre." },
      { front: "Quelles sont les 2 commandes sur un routeur pour dépanner les VLAN des sous-interfaces en Router-on-a-Stick ?", back: "show ip interface et show running-config." },
      { front: "Sur un switch Catalyst 3560 (L3), quelle commande doit précéder 'switchport mode trunk' ?", back: "switchport trunk encapsulation dot1q (car il supporte encore l'ancien protocole ISL en plus de 802.1Q)." }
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
      },
      {
        question: "Un PC doit accéder à un serveur Web sur un autre réseau. Quelle méthode inter-VLAN fournira la bande passante la plus élevée au niveau de la couche 3 ainsi qu'une passerelle par défaut pour le PC ?",
        options: [
          "Plusieurs interfaces physiques sur le routeur, toutes connectées à un commutateur de couche 2",
          "Commutateur multicouche avec routage activé",
          "Interface trunk entre le routeur et le commutateur",
          "Router-on-a-Stick"
        ],
        answer: 1,
        explanation: "Un commutateur multicouche avec 'ip routing' activé route le trafic en matériel (ASIC) à la vitesse du câble et fournit les passerelles via ses interfaces SVI."
      },
      {
        question: "Quelle méthode évolutive doit être implémentée pour fournir un routage inter-VLAN sur un réseau commuté avec plus de 1 000 VLAN ?",
        options: [
          "Connexion de chaque interface de routeur physique à un port de commutateur physique différent",
          "Routage interne du trafic vers un périphérique de commutateur de couche 3",
          "Configuration de routes statiques sur un périphérique de commutateur de couche 2",
          "Router-on-a-Stick avec un port trunk et des sous-interfaces de routeur"
        ],
        answer: 1,
        explanation: "Seul un commutateur multicouche (couche 3) offre la capacité matérielle nécessaire pour gérer plus de 1 000 VLAN sans goulet d'étranglement."
      },
      {
        question: "Lors de la configuration d'un routeur dans une topologie de routage inter-VLAN Router-on-a-Stick, où l'adresse IP doit-elle être attribuée ?",
        options: [
          "À l'interface physique",
          "À l'interface SVI",
          "À l'interface VLAN",
          "À la sous-interface"
        ],
        answer: 3,
        explanation: "En Router-on-a-Stick, l'interface physique reste sans adresse IP (juste activée avec 'no shutdown') et chaque VLAN reçoit son IP sur sa propre sous-interface."
      },
      {
        question: "Un petit collège utilise VLAN 10 pour le réseau de classe et VLAN 20 pour le réseau de bureau. Que faut-il pour activer la communication entre ces deux VLAN tout en utilisant le routage inter-VLAN existant (Legacy) ?",
        options: [
          "Un routeur avec au moins deux interfaces LAN est nécessaire",
          "Deux groupes de commutateurs, chacun avec des ports configurés pour un VLAN",
          "Un routeur avec une interface VLAN pour se connecter au SVI du commutateur",
          "Un commutateur avec un port configuré en tant que trunk vers le routeur"
        ],
        answer: 0,
        explanation: "Le routage inter-VLAN existant (Legacy) nécessite un câble et une interface LAN physique dédiée sur le routeur pour chaque VLAN (ici 2 VLAN = au moins 2 interfaces)."
      },
      {
        question: "Quel est l'inconvénient de l'utilisation de commutateurs multicouches pour le routage inter-VLAN ?",
        options: [
          "Les commutateurs multicouches présentent une latence plus élevée pour le routage de couche 3",
          "Les commutateurs multicouches sont plus coûteux que les implémentations Router-on-a-Stick",
          "Les commutateurs multicouches sont limités à l'utilisation de liaisons de trunk pour le routage de couche 3",
          "Spanning Tree doit être désactivé pour implémenter le routage sur un commutateur multicouche"
        ],
        answer: 1,
        explanation: "Un commutateur multicouche offre des performances supérieures et une latence plus faible, mais son coût matériel est plus élevé qu'une architecture Router-on-a-Stick."
      },
      {
        question: "Quel type de conception de communication inter-VLAN nécessite la configuration de plusieurs sous-interfaces ?",
        options: [
          "Routage via un commutateur multicouche",
          "Routage pour le VLAN de gestion",
          "Routage inter-VLAN existant",
          "Router-on-a-Stick"
        ],
        answer: 3,
        explanation: "La méthode Router-on-a-Stick découpe une interface physique unique du routeur en plusieurs sous-interfaces logiques (une par VLAN)."
      },
      {
        question: "Quel est l'inconvénient de l'utilisation du routage inter-VLAN avec la méthode Router-on-a-Stick ?",
        options: [
          "Ne prend pas en charge les paquets étiquetés VLAN",
          "Nécessite l'utilisation d'interfaces physiques plus nombreuses que le routage inter-VLAN existant",
          "Ne s'étend pas bien au-delà de 50 VLAN",
          "Nécessite plusieurs interfaces de routeur configurées en tant que liens d'accès"
        ],
        answer: 2,
        explanation: "Tout le trafic inter-VLAN partage la bande passante d'un seul câble physique vers le routeur, ce qui limite la montée en charge autour de 50 VLAN."
      },
      {
        question: "Quelle est la signification du numéro 10 dans la commande de sous-interface du routeur 'encapsulation dot1Q 10 native' ?",
        options: [
          "ID du VLAN",
          "Numéro de sous-réseau",
          "Numéro de sous-interface",
          "Numéro de l'interface physique"
        ],
        answer: 0,
        explanation: "Dans 'encapsulation dot1Q <id> native', le nombre indique toujours l'ID du VLAN associé à la sous-interface (ici le VLAN natif 10)."
      },
      {
        question: "Un administrateur entre 'interface gigabitethernet 0/1' puis 'no switchport' sur un commutateur multicouche Cisco 3560. Quel est l'objectif de cette commande ?",
        options: [
          "Pour arrêter le port Gi0/1",
          "Pour activer le port Gi0/1 en tant qu'interface virtuelle de commutateur (SVI)",
          "Pour configurer le port Gi0/1 comme un port routé pour un réseau unique",
          "Pour fournir un lien de trunk statique"
        ],
        answer: 2,
        explanation: "'no switchport' désactive les fonctions de couche 2 sur l'interface physique et la convertit en port routé de couche 3 dédié à un réseau unique."
      },
      {
        question: "Quel mode opérationnel doit être utilisé sur un port de commutateur pour le connecter à un routeur pour le routage inter-VLAN avec la méthode Router-on-a-Stick ?",
        options: [
          "Dynamic Auto",
          "Dynamic Desirable",
          "Accès",
          "Trunk"
        ],
        answer: 3,
        explanation: "Un routeur ne prend pas en charge le protocole DTP. Il faut impérativement forcer le port du switch en mode Trunk statique ('switchport mode trunk')."
      },
      {
        question: "Quelle proposition décrit la méthode de routage inter-VLAN SVI ?",
        options: [
          "Une interface SVI est nécessaire pour chaque VLAN",
          "Les sous-interfaces doivent être créées sur le commutateur",
          "Une interface physique dédiée est nécessaire pour chaque VLAN créé",
          "Le type d'encapsulation dot1Q doit être configuré sur l'interface SVI"
        ],
        answer: 0,
        explanation: "Sur un commutateur multicouche, on crée une interface virtuelle commutée ('interface vlan <id>') pour chaque VLAN à router, sans encapsulation dot1Q."
      },
      {
        question: "Comment le trafic est-il acheminé entre plusieurs VLAN sur un commutateur multicouche ?",
        options: [
          "Le trafic est diffusé sur toutes les interfaces physiques",
          "Le trafic est acheminé via des interfaces VLAN internes",
          "Le trafic est acheminé via des sous-interfaces",
          "Le trafic est acheminé via des interfaces physiques dédiées"
        ],
        answer: 1,
        explanation: "Un commutateur multicouche route le trafic en interne grâce à ses interfaces VLAN internes (SVI)."
      },
      {
        question: "Qu'est-ce qui est nécessaire pour effectuer le routage inter-VLAN avec la méthode Router-on-a-Stick ?",
        options: [
          "Un routeur configuré avec plusieurs sous-interfaces",
          "Un routeur avec plusieurs interfaces physiques dédiées",
          "Un commutateur de couche 2 configuré avec plusieurs ports de trunk",
          "Un commutateur multicouche"
        ],
        answer: 0,
        explanation: "La méthode Router-on-a-Stick repose sur un routeur configuré avec plusieurs sous-interfaces logiques sur une seule interface physique reliée à un seul lien trunk."
      },
      {
        question: "Dans une topologie Router-on-a-Stick défaillante, quelles deux commandes exécutées sur le routeur permettent d'identifier un problème de configuration VLAN sur les sous-interfaces ?",
        options: [
          "show vlan et show controllers",
          "show ip interface et show running-config",
          "show ip protocols et show vlan",
          "show controllers et show ip protocols"
        ],
        answer: 1,
        explanation: "'show ip interface' (affiche l'état, l'IP et l'ID VLAN 802.1Q des sous-interfaces) et 'show running-config' sont les deux commandes clés sur le routeur. 'show vlan' est réservé aux switches."
      },
      {
        question: "Sur un schéma, un commutateur S1 est relié à un routeur R1 par deux câbles physiques distincts : G0/0/0 (10.17.10.1/24 pour le VLAN 10) et G0/0/1 (10.17.20.1/24 pour le VLAN 20). Quelle solution de routage est représentée ?",
        options: [
          "Une solution inter-VLAN de couche 3 (SVI)",
          "Une solution inter-VLAN existant (Legacy)",
          "Une solution Router-on-a-Stick",
          "Une agrégation de liens EtherChannel"
        ],
        answer: 1,
        explanation: "Deux câbles physiques reliant un switch à deux interfaces physiques d'un routeur (1 interface physique = 1 VLAN) caractérisent le routage inter-VLAN existant (Legacy)."
      }
    ],
    lab: {
      title: "TP 4 — Configuration Router-on-a-Stick (VLAN 10 & VLAN 20)",
      deviceName: "R1",
      scenario: "Configure le routage Inter-VLAN Router-on-a-Stick sur l'interface GigabitEthernet 0/0/1 du routeur R1. Active l'interface physique parente, puis crée les sous-interfaces g0/0/1.10 (VLAN 10, IP 192.168.10.1/24) et g0/0/1.20 (VLAN 20, IP 192.168.20.1/24).",
      steps: [
        {
          label: "Passer en configuration globale et activer l'interface physique g0/0/1",
          hint: "enable | configure terminal | interface g0/0/1 | no shutdown",
          commands: [
            { mode: ">", regex: /^en(able)?$/i, nextMode: "#" },
            { mode: "#", regex: /^conf(igure)?\s+t(erminal)?$/i, nextMode: "(config)#" },
            { mode: "(config)#", regex: /^int(erface)?\s+g(i(gabitethernet)?)?\s*0\/0\/1$/i, nextMode: "(config-if)#", setContext: "g0/0/1" },
            { mode: "(config-if)#", requireContext: "g0/0/1", regex: /^no\s+sh(utdown)?$/i, feedback: "%LINK-3-UPDOWN: Interface GigabitEthernet0/0/1, changed state to up" }
          ]
        },
        {
          label: "Configurer la sous-interface g0/0/1.10 (encapsulation dot1Q 10 + 192.168.10.1/24)",
          hint: "interface g0/0/1.10 | encapsulation dot1Q 10 | ip address 192.168.10.1 255.255.255.0",
          commands: [
            { mode: "(config)#", regex: /^int(erface)?\s+g(i(gabitethernet)?)?\s*0\/0\/1\.10$/i, nextMode: "(config-subif)#", setContext: "g0/0/1.10" },
            { mode: "(config-subif)#", requireContext: "g0/0/1.10", regex: /^enc(apsulation)?\s+dot1q\s+10$/i },
            { mode: "(config-subif)#", requireContext: "g0/0/1.10", regex: /^ip\s+add(ress)?\s+192\.168\.10\.1\s+255\.255\.255\.0$/i }
          ]
        },
        {
          label: "Configurer la sous-interface g0/0/1.20 (encapsulation dot1Q 20 + 192.168.20.1/24)",
          hint: "interface g0/0/1.20 | encapsulation dot1Q 20 | ip address 192.168.20.1 255.255.255.0",
          commands: [
            { mode: "(config)#", regex: /^int(erface)?\s+g(i(gabitethernet)?)?\s*0\/0\/1\.20$/i, nextMode: "(config-subif)#", setContext: "g0/0/1.20" },
            { mode: "(config-subif)#", requireContext: "g0/0/1.20", regex: /^enc(apsulation)?\s+dot1q\s+20$/i },
            { mode: "(config-subif)#", requireContext: "g0/0/1.20", regex: /^ip\s+add(ress)?\s+192\.168\.20\.1\s+255\.255\.255\.0$/i }
          ]
        }
      ],
      solution: `R1> enable
R1# configure terminal
R1(config)# interface g0/0/1
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface g0/0/1.10
R1(config-subif)# encapsulation dot1Q 10
R1(config-subif)# ip address 192.168.10.1 255.255.255.0
R1(config-subif)# exit
R1(config)# interface g0/0/1.20
R1(config-subif)# encapsulation dot1Q 20
R1(config-subif)# ip address 192.168.20.1 255.255.255.0`
    }
  },

  // ==================== MODULE 5 ====================
  {
    id: 5,
    block: 2,
    blockName: "Bloc 2 : Redondance",
    title: "Concepts STP (Spanning Tree)",
    subtitle: "Redondance L2, élection du pont racine, coût du chemin, rôles/états des ports, PVST+, RSTP et PortFast.",
    sections: [
      {
        heading: "5.1 Redondance & Boucles de couche 2",
        points: [
          "<strong>Définition de la redondance</strong> : conception d'un réseau utilisant plusieurs chemins physiques entre les commutateurs afin d'éliminer tout <strong>point de défaillance unique</strong> (<em>Single Point of Failure</em>).",
          "<strong>Pourquoi STP est indispensable</strong> : contrairement à IP (qui possède un champ TTL), une trame Ethernet n'a pas de durée de vie. Sans Spanning Tree, une boucle physique détruit le réseau en quelques secondes.",
          "<strong>Les 3 conséquences d'une boucle L2</strong> : <strong>1) Tempêtes de diffusion</strong> (broadcasts ARP/DHCP tournant en boucle infinie), <strong>2) Instabilité de la table MAC</strong> (battement constant des adresses MAC entre plusieurs ports), <strong>3) Trames unicast dupliquées</strong> reçues par la destination."
        ],
        schema: {
          title: "Étapes de convergence du protocole Spanning Tree (802.1D)",
          nodes: [
            { title: "1. Root Bridge", sub: "Plus petit BID élu", highlight: true },
            { title: "2. Root Ports", sub: "1 par switch non-racine" },
            { title: "3. Designated Ports", sub: "1 par segment réseau" },
            { title: "4. Blocked Ports", sub: "Coupe la boucle L2" }
          ]
        }
      },
      {
        heading: "5.2 Élection du Pont Racine (Root Bridge) & Bridge ID (BID)",
        points: [
          "<strong>Étape 1 après redémarrage</strong> : dès que tous les commutateurs démarrent, <strong>chaque switch s'autoproclame pont racine</strong> et diffuse des trames <strong>BPDU</strong> avec son propre BID comme identifiant racine.",
          "<strong>Fréquence d'envoi des BPDU</strong> : toutes les <strong>2 secondes</strong> par défaut (minuteur <em>Hello</em>).",
          "<strong>Composition du Bridge ID (64 bits)</strong> : <strong>Priorité de pont (4 bits)</strong> + <strong>ID système étendu (12 bits)</strong> + <strong>Adresse MAC (48 bits)</strong>.",
          "<strong>Priorité par défaut</strong> : <code>32768</code> sur tous les switches Cisco, modifiable uniquement par multiples de <code>4096</code> (<code>0, 4096, 8192, 12288, 16384, 20480, 24576, 28672...</code>).",
          "<strong>ID système étendu (12 bits)</strong> : transporte l'<strong>ID du VLAN</strong> (1 à 4094), additionné à la priorité (ex : VLAN 1 → <code>32768 + 1 = 32769</code>).",
          "<strong>Départage par défaut</strong> : lorsque tous les commutateurs ont la configuration STP par défaut, c'est l'<strong>adresse MAC la plus basse</strong> qui désigne le pont racine."
        ]
      },
      {
        heading: "5.3 Coût du chemin racine & Rôles des ports",
        points: [
          "<strong>Coût du chemin racine (<em>Root Path Cost</em>)</strong> : somme des coûts de port individuels le long du chemin entre un commutateur et le pont racine.",
          "<strong>Port racine (<em>Root Port</em>)</strong> : rôle adopté par le port d'un commutateur non-racine s'il n'y a <strong>aucun autre port moins coûteux</strong> vers le pont racine. Il <strong>transmet les trames Ethernet</strong>.",
          "<strong>Port désigné (<em>Designated Port</em>)</strong> : un par segment réseau (tous les ports actifs du Root Bridge sont des ports désignés). Il <strong>transmet les trames Ethernet</strong>.",
          "<strong>Port bloqué / non dédié (<em>Blocking / Alternate</em>)</strong> : ferme le chemin redondant pour empêcher toute boucle. Il écoute les BPDU mais <strong>ne transmet aucune trame de données</strong>."
        ],
        table: {
          headers: ["Débit du lien Ethernet", "Coût STP (802.1D)", "Coût RSTP (802.1w)"],
          rows: [
            ["<strong>10 Gbps</strong>", "2", "2 000"],
            ["<strong>1 Gbps</strong>", "4", "20 000"],
            ["<strong>100 Mbps</strong>", "19", "200 000"],
            ["<strong>10 Mbps</strong>", "100", "2 000 000"]
          ]
        }
      },
      {
        heading: "5.4 États des ports & Minuteurs : STP / PVST vs RSTP / Rapid PVST+",
        points: [
          "<strong>Minuteurs STP par défaut</strong> : <strong>Hello = 2 s</strong> (fréquence BPDU) | <strong>Forward Delay = 15 s</strong> (durée de Listening puis Learning) | <strong>Max Age = 20 s</strong> (attente max avant expiration d'une BPDU, soit 10 × Hello).",
          "<strong>RSTP (802.1w) & Rapid PVST+</strong> : protocole conçu pour <strong>accélérer la convergence STP</strong> (de 30–50 s à ~1–2 s). Il réduit les 5 états STP à <strong>3 états</strong> : <strong>Mise à l'écart (<em>Discarding</em>)</strong>, <strong>Apprentissage (<em>Learning</em>)</strong> et <strong>Acheminement (<em>Forwarding</em>)</strong>.",
          "<strong>Fusion dans Discarding</strong> : RSTP regroupe les trois anciens états inactifs du STP classique — <strong>Blocage (<em>Blocking</em>)</strong>, <strong>Désactivation (<em>Disabled</em>)</strong> et <strong>Écoute (<em>Listening</em>)</strong> — dans l'unique état <strong>Mise à l'écart (<em>Discarding</em>)</strong>."
        ],
        table: {
          headers: ["État STP (PVST)", "État RSTP (Rapid PVST+)", "Reçoit / Relaie BPDU", "Apprend MAC", "Transfère données"],
          rows: [
            ["<strong>Désactivation</strong> (<em>Disabled</em>)", "<strong>Mise à l'écart</strong> (<em>Discarding</em>)", "Non / Non", "Non", "Non"],
            ["<strong>Blocage</strong> (<em>Blocking</em>)", "<strong>Mise à l'écart</strong> (<em>Discarding</em>)", "Oui / Non", "Non", "Non"],
            ["<strong>Écoute</strong> (<em>Listening</em>)", "<strong>Mise à l'écart</strong> (<em>Discarding</em>)", "<strong>Oui / Oui</strong>", "Non", "Non"],
            ["<strong>Apprentissage</strong> (<em>Learning</em>)", "<strong>Apprentissage</strong> (<em>Learning</em>)", "Oui / Oui", "<strong>Oui</strong>", "Non"],
            ["<strong>Acheminement</strong> (<em>Forwarding</em>)", "<strong>Acheminement</strong> (<em>Forwarding</em>)", "Oui / Oui", "Oui", "<strong>Oui</strong>"]
          ]
        }
      },
      {
        heading: "5.5 PortFast, BPDU Guard & Commandes Cisco IOS",
        points: [
          "<strong>Problème DHCP sans PortFast</strong> : les 30 secondes de <em>Forwarding Delay</em> (15 s Écoute + 15 s Apprentissage) bloquent les requêtes DHCP Discover d'un PC au démarrage (échec DHCP → adresse APIPA <code>169.254.x.x</code>).",
          "<strong>PortFast (Cisco) / Port de périphérie (<em>Edge Port</em>, RSTP)</strong> : deux concepts désignant un port conçu uniquement pour des terminaux finaux (PC, imprimante) et qui ne doit <strong>jamais</strong> relier un autre commutateur.",
          "<strong>Comportement PortFast</strong> : le port passe <strong>immédiatement de l'état de blocage à l'état d'acheminement (<em>Forwarding</em>)</strong> et <strong>ne doit jamais recevoir de BPDU</strong>.",
          "<strong>BPDU Guard</strong> : protection complémentaire qui place immédiatement le port en état <code>err-disabled</code> s'il reçoit une trame BPDU."
        ],
        cliTitle: "Cisco IOS — Configuration Root Bridge, PortFast, BPDU Guard & Diagnostic",
        cli: `! Forcer SW1 comme pont racine principal pour le VLAN 10
SW1(config)# spanning-tree vlan 10 root primary

! Configurer un port d'accès utilisateur avec PortFast + BPDU Guard
SW1(config)# interface range fa0/1 - 20
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# spanning-tree portfast
SW1(config-if-range)# spanning-tree bpduguard enable

! Vérifier si le commutateur est pont racine et voir l'état des ports
SW1# show spanning-tree
SW1# show spanning-tree summary`,
        tip: "<strong>Piège Examen NetAcad :</strong> En PVST, l'état d'<strong>Écoute (Listening)</strong> est le seul état qui participe activement au transfert/relais de trames BPDU tout en bloquant encore les trames de données et l'apprentissage MAC."
      }
    ],
    flashcards: [
      { front: "À quelle fréquence un commutateur envoie-t-il une trame BPDU par défaut ?", back: "Toutes les 2 secondes (minuteur Hello)." },
      { front: "Quelle est la valeur de priorité STP par défaut et par quel multiple s'incrémente-t-elle ?", back: "32768 par défaut, modifiable uniquement par multiples de 4096 (0, 4096, 8192, 12288, 16384, 20480, 24576, 28672...)." },
      { front: "Que contient le champ « ID système étendu » (12 bits) d'un Bridge ID ?", back: "L'ID du VLAN (1 à 4094), additionné à la priorité du pont (ex : 32768 + 10 = 32778 pour le VLAN 10)." },
      { front: "Quel critère départage les commutateurs lors de l'élection du pont racine si toutes les configurations STP sont par défaut ?", back: "L'adresse MAC la plus basse (car la priorité 32768 et l'ID système étendu sont identiques)." },
      { front: "Quelle est la toute première étape du processus électoral STP après le redémarrage de tous les commutateurs ?", back: "Tous les commutateurs envoient des BPDU publicitaires eux-mêmes comme pont racine." },
      { front: "Comment appelle-t-on la somme des coûts de port individuels le long du chemin entre un switch et le pont racine ?", back: "Le coût du chemin racine (Root Path Cost)." },
      { front: "Quels sont les coûts STP (802.1D) par défaut pour 10 Mbps, 100 Mbps, 1 Gbps et 10 Gbps ?", back: "10 Mbps = 100 | 100 Mbps = 19 | 1 Gbps = 4 | 10 Gbps = 2." },
      { front: "Quels sont les deux rôles de ports STP qui transmettent les trames Ethernet utilisateur ?", back: "Le port racine (Root Port) et le port désigné (Designated Port)." },
      { front: "En PVST, quel état de port participe au transfert/relais de BPDU sans transférer les trames de données ?", back: "L'état d'écoute (Listening)." },
      { front: "Quels sont les trois états de port utilisés par RSTP et Rapid PVST+ ?", back: "Mise à l'écart (Discarding), Apprentissage (Learning) et Acheminement (Forwarding)." },
      { front: "Quels sont les trois états STP classiques fusionnés dans l'état « Mise à l'écart » (Discarding) de RSTP ?", back: "Blocage (Blocking), Désactivation (Disabled) et Écoute (Listening)." },
      { front: "Quelle fonctionnalité résout l'échec d'obtention d'une adresse IPv4 DHCP dû aux minuteurs Forwarding Delay ?", back: "PortFast (fait passer le port immédiatement de l'état de blocage à l'état d'acheminement)." },
      { front: "Quels sont les deux concepts désignant un port conçu uniquement pour un terminal et jamais pour un autre switch ?", back: "PortFast (terme Cisco) et Port de périphérie / Edge Port (terme RSTP IEEE 802.1w)." },
      { front: "Que fait BPDU Guard si un port PortFast reçoit une trame BPDU ?", back: "Il place immédiatement le port en état err-disabled (désactivé pour erreur) afin d'éviter toute boucle de couche 2." },
      { front: "Quelle commande Cisco IOS permet de vérifier si un commutateur a été élu pont racine ?", back: "show spanning-tree (affiche « This bridge is the root » si le switch est pont racine)." }
    ],
    quiz: [
      {
        question: "Quelle combinaison désigne uniquement les ports STP qui transmettront les trames Ethernet utilisateur une fois la convergence terminée ?",
        options: [
          "Le port bloqué et le port non dédié",
          "Le port racine et le port désigné",
          "Le port racine et le port bloqué",
          "Le port désigné et le port alternatif"
        ],
        answer: 1,
        explanation: "Seuls le port racine (vers le pont racine) et le port désigné (sur chaque segment) passent à l'état Forwarding et acheminent les trames Ethernet."
      },
      {
        question: "La somme des coûts de port individuels le long du chemin entre le commutateur et le pont racine est connue sous le nom de :",
        options: [
          "Meilleur coût du chemin",
          "Chemin le moins court",
          "Coût du chemin racine",
          "Chemin le moins coûteux"
        ],
        answer: 2,
        explanation: "Le terme technique exact utilisé par STP est le coût du chemin racine (Root Path Cost)."
      },
      {
        question: "À quelle fréquence un commutateur envoie-t-il un BPDU ?",
        options: [
          "Chaque 15 secondes",
          "Chaque 2 secondes",
          "Chaque 20 secondes",
          "Uniquement envoyées en cas de modification de la topologie"
        ],
        answer: 1,
        explanation: "Le minuteur Hello vaut 2 secondes par défaut. 15 secondes correspond au Forward Delay et 20 secondes au Max Age."
      },
      {
        question: "Quels sont les trois états de port STP fusionnés dans l'état de port de mise à l'écart (Discarding) RSTP ?",
        options: [
          "Blocage, Désactivation et Écoute",
          "Blocage, Apprentissage et Acheminement",
          "Écoute, Apprentissage et Acheminement",
          "Désactivation, Écoute et Apprentissage"
        ],
        answer: 0,
        explanation: "RSTP (802.1w) regroupe Blocage (Blocking), Désactivation (Disabled) et Écoute (Listening) dans l'état unique de mise à l'écart (Discarding)."
      },
      {
        question: "Quel protocole a été conçu pour accélérer la convergence vers STP ?",
        options: [
          "PortFast",
          "PVST",
          "RSTP",
          "MSTP"
        ],
        answer: 2,
        explanation: "RSTP (Rapid Spanning Tree Protocol, IEEE 802.1w) fait passer le temps de convergence de 30–50 secondes à environ 1–2 secondes."
      },
      {
        question: "Quelle technologie résout le problème d'un périphérique qui ne parvient pas à obtenir une adresse IPv4 à partir d'un serveur DHCP en raison des minuteurs Forwarding Delay ?",
        options: [
          "PortFast",
          "PVST",
          "MSTP",
          "Protection BPDU"
        ],
        answer: 0,
        explanation: "PortFast contourne les 30 secondes d'écoute et d'apprentissage sur les ports d'accès, permettant aux requêtes DHCP Discover du poste client d'aboutir immédiatement."
      },
      {
        question: "Quel état de port changera immédiatement les ports lorsqu'ils sont configurés pour PortFast ?",
        options: [
          "Acheminement",
          "Blocage",
          "Écoute",
          "Apprentissage"
        ],
        answer: 0,
        explanation: "Un port configuré avec PortFast bascule directement à l'état d'acheminement (Forwarding) dès que le lien monte."
      },
      {
        question: "Une fois l'élection du pont racine terminée, comment les commutateurs trouveront-ils les meilleurs chemins vers le pont racine ?",
        options: [
          "Chaque commutateur analysera le BID de tous les voisins pour atteindre la racine et utiliser le chemin à travers les voisins BID les plus bas.",
          "Chaque commutateur analysera la somme des tronçons pour atteindre la racine et utilisera le chemin avec le moins de tronçons.",
          "Chaque commutateur analysera la somme de tous les coûts de port pour atteindre la racine et utiliser le chemin avec le coût le plus bas.",
          "Chaque commutateur analysera l'état des ports de tous les voisins et utilisera les ports désignés pour transférer le trafic vers la racine."
        ],
        answer: 2,
        explanation: "Chaque commutateur additionne les coûts des ports traversés pour chaque chemin possible et sélectionne comme port racine celui qui offre le coût total le plus faible."
      },
      {
        question: "Quel rôle de port STP est adopté par un port de commutateur s'il n'y a pas d'autre port moins coûteux pour le pont racine ?",
        options: [
          "Port désigné",
          "Rapid PVST+",
          "Port racine",
          "Port alternatif"
        ],
        answer: 2,
        explanation: "Sur un commutateur non-racine, le port présentant le coût de chemin le plus bas vers le pont racine devient le port racine (Root Port)."
      },
      {
        question: "Quelle valeur détermine le pont racine lorsque tous les commutateurs reliés par des liaisons trunk ont des configurations STP par défaut ?",
        options: [
          "ID du VLAN",
          "Adresse MAC",
          "Priorité du pont",
          "ID système étendu"
        ],
        answer: 1,
        explanation: "Lorsque tous les commutateurs ont la priorité par défaut (32768) et le même ID de VLAN, c'est l'adresse MAC la plus basse qui départage le Bridge ID."
      },
      {
        question: "Pendant l'implémentation du protocole Spanning Tree, tous les commutateurs sont redémarrés par l'administrateur réseau. Quelle est la première étape du processus électoral de Spanning Tree ?",
        options: [
          "Chaque commutateur dont l'ID racine est inférieur à celui de son voisin n'enverra pas de BPDU.",
          "Tous les commutateurs envoient des BPDU publicitaires eux-mêmes comme le pont racine.",
          "Chaque commutateur détermine le meilleur chemin d'acheminement du trafic.",
          "Chaque commutateur détermine le port à bloquer pour empêcher une boucle de se produire."
        ],
        answer: 1,
        explanation: "Au démarrage, chaque commutateur s'autoproclame pont racine en inscrivant son propre BID dans le champ Root ID des BPDU qu'il diffuse."
      },
      {
        question: "Quels sont les deux concepts qui font référence à un port de commutateur conçu pour recevoir uniquement des terminaux et qui ne doit jamais être utilisé pour la connexion à un autre commutateur ?",
        options: [
          "PortFast et Port de périphérie",
          "PVST+ et ID système étendu",
          "ID de pont et PortFast",
          "Port de périphérie et PVST+"
        ],
        answer: 0,
        explanation: "PortFast (terminologie Cisco) et Port de périphérie / Edge Port (terminologie RSTP 802.1w) désignent tous deux un port d'accès réservé aux terminaux finaux."
      },
      {
        question: "Quels sont les trois états de port utilisés par Rapid PVST+ ?",
        options: [
          "Écoute, Blocage et Acheminement",
          "Apprentissage, Mise à l'écart et Acheminement",
          "Trunking, Écoute et Apprentissage",
          "Blocage, Désactivation et Acheminement"
        ],
        answer: 1,
        explanation: "Rapid PVST+ s'appuie sur RSTP et n'utilise que 3 états de port : Mise à l'écart (Discarding), Apprentissage (Learning) et Acheminement (Forwarding)."
      },
      {
        question: "Lorsque PVST est exécuté sur un réseau commuté, quel état de port peut participer au transfert de trames BPDU basé sur les BPDU reçus, mais ne transfère pas les trames de données ?",
        options: [
          "ID système étendu",
          "Désactivation",
          "Blocage",
          "Écoute"
        ],
        answer: 3,
        explanation: "En état d'écoute (Listening), le port participe activement à l'échange et au relais des BPDU pour faire converger l'arbre, mais bloque encore les trames de données."
      },
      {
        question: "Quelle affirmation décrit correctement le fonctionnement d'un port de commutateur configuré avec PortFast ?",
        options: [
          "Il passe immédiatement de l'état d'écoute à l'état d'acheminement après avoir traité toutes les BPDU.",
          "Il passe immédiatement de l'état de blocage à l'état d'acheminement et ne doit jamais recevoir de BPDU.",
          "Il passe par l'état d'apprentissage pendant 15 secondes avant d'acheminer le trafic.",
          "Il est conçu pour interconnecter deux commutateurs en évitant les boucles."
        ],
        answer: 1,
        explanation: "PortFast fait basculer le port directement de l'état de blocage à l'état d'acheminement et ne s'applique qu'aux ports terminaux qui ne doivent jamais recevoir de BPDU."
      },
      {
        question: "Quelles sont les informations supplémentaires contenues dans l'ID système étendu 12 bits d'un BPDU ?",
        options: [
          "ID du VLAN",
          "Adresse IP",
          "ID de port",
          "Adresse MAC"
        ],
        answer: 0,
        explanation: "L'ID système étendu occupe 12 bits au sein du champ priorité/ID du Bridge ID et transporte le numéro du VLAN (1 à 4094)."
      },
      {
        question: "Un administrateur est en train de dépanner un commutateur et veut vérifier s'il s'agit d'un pont racine. Quelle commande peut être utilisée pour effectuer cette opération ?",
        options: [
          "show vlan",
          "show startup-config",
          "show spanning-tree",
          "show running-config"
        ],
        answer: 2,
        explanation: "La commande show spanning-tree affiche le Root ID, le Bridge ID local et la mention explicite « This bridge is the root » lorsque le commutateur est le pont racine."
      },
      {
        question: "Quelle est la description précise d'une redondance ?",
        options: [
          "Configuration d'un commutateur avec une sécurité appropriée pour s'assurer que tout le trafic acheminé via une interface est filtré",
          "Configuration d'un routeur avec une base de données d'adresses MAC complète pour s'assurer que toutes les trames peuvent être transférées vers la bonne destination",
          "Conception d'un réseau pour utiliser plusieurs chemins entre les commutateurs afin de s'assurer qu'il n'y a pas de point de défaillance unique",
          "Conception d'un réseau pour utiliser plusieurs périphériques virtuels afin de s'assurer que tout le trafic utilise le meilleur chemin à travers un interréseau"
        ],
        answer: 2,
        explanation: "La redondance consiste à multiplier les liens ou équipements dans la topologie afin d'assurer la continuité de service et d'éliminer tout point de défaillance unique."
      }
    ],
    lab: {
      title: "TP 5 — Élection Pont Racine (VLAN 10), PortFast & BPDU Guard",
      deviceName: "SW1",
      scenario: "Tu administres le commutateur cœur SW1. Vérifie d'abord l'état Spanning Tree actuel, force ensuite SW1 comme pont racine principal pour le VLAN 10, puis sécurise le port utilisateur FastEthernet 0/5 en mode accès avec PortFast et BPDU Guard.",
      steps: [
        {
          label: "Passer en mode privilégié et vérifier l'état Spanning Tree",
          hint: "enable | show spanning-tree",
          commands: [
            { mode: ">", regex: /^en(able)?$/i, nextMode: "#" },
            { mode: "#", regex: /^sh(ow)?\s+spanning-tree(\s+vlan\s+10)?$/i, feedback: "VLAN0010 — Root ID Priority 32778 — Bridge ID Priority 32778" }
          ]
        },
        {
          label: "Entrer en configuration globale et forcer SW1 comme pont racine principal pour le VLAN 10",
          hint: "configure terminal | spanning-tree vlan 10 root primary",
          commands: [
            { mode: "#", regex: /^conf(igure)?\s+t(erminal)?$/i, nextMode: "(config)#" },
            { mode: "(config)#", regex: /^spanning-tree\s+vlan\s+10\s+root\s+primary$/i, feedback: "SW1 est maintenant élu Root Bridge primaire pour le VLAN 10 (priorité 24576)." }
          ]
        },
        {
          label: "Configurer Fa0/5 en mode accès avec PortFast et BPDU Guard",
          hint: "interface fa0/5 | switchport mode access | spanning-tree portfast | spanning-tree bpduguard enable",
          commands: [
            { mode: "(config)#", regex: /^int(erface)?\s+fa(stethernet)?\s*0\/5$/i, nextMode: "(config-if)#", setContext: "fa0/5" },
            { mode: "(config-if)#", requireContext: "fa0/5", regex: /^sw(itchport)?\s+mo(de)?\s+acc(ess)?$/i },
            { mode: "(config-if)#", requireContext: "fa0/5", regex: /^spanning-tree\s+portfast$/i },
            { mode: "(config-if)#", requireContext: "fa0/5", regex: /^spanning-tree\s+bpduguard\s+enable$/i }
          ]
        }
      ],
      solution: `SW1> enable
SW1# show spanning-tree
SW1# configure terminal
SW1(config)# spanning-tree vlan 10 root primary
SW1(config)# interface fa0/5
SW1(config-if)# switchport mode access
SW1(config-if)# spanning-tree portfast
SW1(config-if)# spanning-tree bpduguard enable`
    }
  },

  // ==================== MODULES 6 À 17 (PRÊTS À DÉBLOQUER) ====================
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
