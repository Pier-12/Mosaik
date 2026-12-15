# Décisions techniques

## Monorepo npm workspaces

Types, noms d'événements et fonctions d'effets partagés entre client et serveur
dans `packages/shared`. npm workspaces est intégré à npm : aucun outil en plus.

## Le serveur Node possède les données et le temps réel

Next.js ne sert que le front. Une seule source de vérité, un seul client Prisma.

## Variables d'environnement validées au démarrage (zod)

Le serveur refuse de démarrer avec une configuration invalide plutôt que de
planter plus tard avec une erreur obscure.

## Prisma 7 (version épinglée), pas Prisma 8

Prisma 8 est en release candidate, ne gère pas encore MySQL et n'a plus les
commandes `generate` et `migrate dev`. Le tag npm `latest` pointe pourtant
dessus : les paquets Prisma sont donc installés avec `@7`. Prisma 7 reste
supporté 18 mois après la sortie finale de la version 8.
L'adapter MariaDB sert aussi pour MySQL.

## Alerte npm audit sur `effect` (via l'outil Prisma) acceptée

La vulnérabilité (ReDoS) est dans une dépendance de la CLI Prisma, utilisée
uniquement en développement sur des fichiers locaux. Elle n'est pas dans le
serveur déployé. Le correctif proposé (`--force`) rétrograderait Prisma en
version 6 et casserait la configuration. À revérifier à chaque mise à jour
de Prisma 7.

## Régie protégée par un jeton vérifié côté serveur

Jeton aléatoire de 256 bits, haché (SHA-256) en base, comparé en temps constant.
Rangé dans le navigateur de l'organisateur (localStorage). Lien de secours avec
le jeton dans le fragment d'URL, effacé de la barre d'adresse après lecture.
Compromis assumé : pas de compte organisateur en V1.

## Le QR code encode l'origine courante de la régie

Le lien rejoint toujours une adresse que le navigateur de l'organisateur peut
atteindre. Avertissement affiché si cette adresse est « localhost ».

## Synchronisation d'horloge : algorithme et borne d'erreur

Ping/pong sur le WebSocket, décalage = heure serveur - milieu de l'aller-retour.
Estimation : médiane des 5 échantillons au plus faible RTT parmi les 32 derniers.
L'erreur est bornée par RTT/2 (affichée comme « marge d'erreur »), vérifiée par
un test sur réseau asymétrique simulé. La précision réelle se mesure par vidéo.

## Horloges monotones

Le client mesure avec performance.now() ; le serveur utilise
performance.timeOrigin + performance.now(). Aucune dépendance à l'heure réelle ni
aux corrections d'heure du système. Le serveur est la seule référence de temps.

## Resynchronisation

Salve de 12 mesures à chaque (re)connexion, puis 3 mesures toutes les 10 s, et une
salve au retour de visibilité de la page (minuteurs suspendus en arrière-plan).

## Consignes horodatées par le serveur

La régie envoie un type d'effet et ses paramètres ; le serveur fixe le départ
(maintenant + délai, 2 s par défaut), persiste la consigne et la diffuse.
Les téléphones calculent leur couleur localement avec l'horloge synchronisée.

## Effets = fonctions pures du temps

renderCue(consigne, {rang, siège, grille, t}) renvoie une couleur, identique pour
tous. Un retardataire ou une reconnexion retrouve l'état sans rattrapage.
session:state transmet la consigne en cours et celles à venir.

## Sécurité photosensible imposée par le serveur

Au plus 3 transitions de luminance par seconde (plus strict que « 3 flashs »).
Espacement minimal de 334 ms entre deux consignes. Un test automatique mesure
la luminance simulée : 334 ms passe, 333 ms échoue.

## Consignes relues en base revalidées

Chaque ligne est revalidée avec zod à la lecture. Une ligne illisible est ignorée.
