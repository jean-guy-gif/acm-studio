# Apprentissages — ce que l'atelier a appris en travaillant (tenu par les agents, relu par Jean-Guy)

Une ligne datée par apprentissage. Ce fichier est lu par l'architecte, le parcoureur et le testeur avant
de commencer. Ce qui devient une règle produit va dans `docs/DECISIONS.md` ; ici, c'est la cuisine.

## L'essai

- 25/10 · L'URL d'essai est protégée par Vercel Authentication : un navigateur sans session Vercel tombe
  sur `vercel.com/login`. Pour un téléphone ou un navigateur neuf, ouvrir une fois
  `https://acm-studio-essai.vercel.app/?x-vercel-protection-bypass=<E2E_VERCEL_BYPASS>&x-vercel-set-bypass-cookie=true`
  (jeton de 32 caractères dans `.env.e2e.local`, jamais dans un message ni un commit). En production, pas
  de protection.
- 25/10 · Les adresses `acm-studio-<hash>-jean-guy-s-projects.vercel.app` sont des aperçus de branche :
  utiles pour regarder, jamais pour valider. L'essai, c'est `acm-studio-essai.vercel.app`.
- 25/10 · `/api/version` dit le commit servi ; l'essai doit contenir le dernier commit de la branche
  avant tout parcours ou essai.
- 30/10 · M120 B · Le testeur a joué des copies temporaires de la démo e2e (`zz-…-tmp.spec.ts`), puis
  les a supprimées : impossible ensuite de savoir ce qu'il y avait changé. Règle de Jean-Guy : le
  testeur ne joue que le code de la branche, jamais une copie, et rejoue seulement ce qui a échoué.
- 30/10 · M120 B · « Préparation… » d'un courrier au-delà des 20 s du test, sans erreur au journal :
  le geste aboutit après coup (l'origine est écrite en base). Les fonctions tournent en iad1, la
  base à Paris : aléa de latence, la mission 128 les met en cdg1. Le rejeu suivant est vert.
- 30/10 · M120 B · La variable de contournement de l'essai s'appelle `E2E_VERCEL_BYPASS` : une
  attente de `/api/version` avec un autre nom tourne dix minutes sur une page 401 sans le dire.
- 05/11 · M128 · Mesurer une page qui part en flux : le premier octet arrive en 20 ms quelle que soit
  la région, il ne dit rien. On compare le chargement complet (`loadEventEnd`), médiane de trois
  chargements après un premier qui chauffe la fonction, connecté au compte de démo. La première
  mesure après un déploiement est plus lente (0,8 s puis 0,4 s sur /suivi).
- 05/11 · M128 · `x-vercel-id` dit l'entrée puis la fonction : `cdg1::iad1` avant, `cdg1::cdg1`
  après `"regions": ["cdg1"]` dans `vercel.json` ; /suivi 2,9 s → 0,4 s, /acquereurs 1,7 s →
  0,3 s, /builder 0,9 s → 0,2 s. La région se lit sur l'essai dès son déploiement.
- 05/11 · M128 B · Compter les requêtes d'une page dans les journaux de Supabase (`edge_logs`, une page à la fois, 4 s de silence entre deux) : les journaux perdent parfois une ligne (un `auth/v1/user` absent), et l'essai partage la base avec d'autres sessions (des lectures `buyer_*` d'un autre onglet sont tombées dans une fenêtre) ; lire le détail avant de conclure, faire deux passes, et donner les comptes à ±1.

- 09/11 · M147 A · `.env.e2e.local` a des lignes indentées : une lecture par `grep '^E2E_…='`
  ne trouve rien, et l'attente de `/api/version` a tourné dix minutes sur la page de protection de
  Vercel. Lire les clés en retirant les espaces de tête (`sed -nE 's/^[[:space:]]*CLE=//p'`).
- 09/11 · M147 A · Le parcours a échoué quatre fois de suite, à quatre endroits différents, tous
  réseau (`ERR_NETWORK_IO_SUSPENDED`, une connexion à 20 s, deux pages Concurrents dont l'événement
  `load` n'arrivait pas en 45 s) ; puis 60 requêtes sans lenteur, les pages mesurées entre 0,9 et
  1,7 s, et le parcours vert en 2,9 min. Avant de nommer un aléa après plusieurs échecs, mesurer
  le réseau du poste et la page en cause.
- 10/11 · M147 B · Le Mac s'est mis en veille en plein e2e (`pmset -g log` : réveil à 11:55) :
  six tests de `presentation-directe` rouges d'un coup (`ERR_NETWORK_IO_SUSPENDED`, connexion du
  compte en `chrome-error://`, la remise à zéro de la démo « connexion perdue »). Lancer un long
  passage sous `caffeinate -dimsu`, et lire `pmset -g log` avant de chercher un défaut.
- 10/11 · M147 B · Un passage e2e lancé par la Bash tool au-delà de 10 minutes part en tâche de
  fond sans le dire tout de suite : lancer chaque lot (moins de 10 minutes) avec la sortie dans un
  fichier, puis lire ce fichier à la notification.
- 14/11 · Correctif · Le parcours e2e rouge deux fois sur des coupures entre le poste et l'essai (`ERR_TIMED_OUT` sur `/synthese/…`, puis « L'inscription n'a pas été confirmée ») à des étapes que le correctif ne touchait pas, journal d'erreurs vide ; vert au troisième passage (3,3 min). Lire `app_errors` (colonnes `source`, `page`, pas `origin` ni `path`) avant de conclure à un défaut.

- 17/11 · M157 · La suite e2e jouée depuis une copie figée du dépôt (`git worktree`, pour pouvoir
  coder pendant qu'elle tourne) a besoin de `supabase/.temp` copié à côté de `.env.e2e.local` : sans
  lui, `supabase db query --remote` échoue et les specs qui lisent la base (`demo`,
  `depuis-mes-notes`) tombent, sans défaut du code. Une suite complète dure 36 à 38 min (28 specs).
- 17/11 · M157 · Le Mac a perdu Internet pendant une suite : 26 specs sur 28 rouges, toutes sur
  `ERR_INTERNET_DISCONNECTED` dès la page de connexion, et le nettoyage de l'agence de test laissé
  à moitié (8 lignes, vidées par `npm run nettoyer:test -- --supprimer`). Compter
  `ERR_INTERNET_DISCONNECTED` dans le journal avant de chercher un défaut.
- 17/11 · M157 · Après un `git switch essai` dans une chaîne de commandes, vérifier la branche
  courante avant le commit suivant : un commit est parti sur `essai` sans passer par la branche
  (repris par un `cherry-pick`, trouvé parce que le nombre de tests avait baissé de trois).
- 17/11 · M157 · Aléas du jour, verts au rejeu : `live-d-un-coup-d-oeil` (un enregistrement de fond
  coupé par le réseau, la bannière « Réponse non enregistrée » masque « Réglages ») et le parcours
  à la Prospection (geo.api.gouv.fr au-delà de son délai, deux fois au journal).

- 24/11 · Lancement · Un seul Playwright à la fois sur le poste, captures comprises : un script de
  captures lancé pendant `parcours` a fait échouer deux fois cette spec, sur deux actions sans
  rapport (un statut d'acquéreur « vérifiez la connexion », un « Réintégrer » sans effet), rien au
  journal d'erreurs ; seule, elle passe. Le même jour, le réseau du poste est tombé pendant un
  `git push origin main` enchaîné à `npm run verifier:production` : la poussée a échoué en silence
  (sa sortie passait par `tail`) et la vérification a attendu dix minutes pour rien. Après une
  poussée, lire `git log -1 origin/main` avant d'attendre la production.
- 24/11 · Lancement · Trois missions à la suite sur l'essai : chaque fusion bute sur
  `missions/PLUS_TARD.md`, où chaque branche ajoute ses lignes à la fin. Sur `essai`, prendre la
  version entrante quand elle part de `main` (`git checkout --theirs`), sinon garder les deux
  côtés. Et vérifier `git status` après le retour sur sa branche : une fusion interrompue avait
  laissé une copie de travail de `docs/DECISIONS.md` qui n'était celle d'aucune branche.

- 25/11 · `git merge --abort` peut échouer (« Entry … not uptodate. Cannot merge ») quand un outil
  a touché un fichier sans le changer pendant une fusion d'essai : `git update-index -q --refresh`,
  puis de nouveau `git merge --abort`. Vérifier ensuite que la tête est celle de la branche envoyée.
- 10/12 · Une coupure d'Internet du poste pendant une spec : `wait_essai` dit « pas à jour après 10 min », la spec tourne 46 min et finit sur « Le nettoyage de l'agence de test a échoué ». Rien n'était resté (`npm run nettoyer:test` : 0 ligne) ; le relecteur, lancé au même moment, s'arrête sur `ENOTFOUND` et reprend par un message, sans tout relire. Avant de conclure à un défaut, regarder l'heure de la coupure.

## La démo et les tests

- 10/12 · Ouvrir l'annonce · Aucune spec ne montre une carte de Prospection hors démo avec une
  annonce : les concurrents du parcours sont saisis sans annonce, et celles de la démo ont un hôte
  qui ne se résout pas (M114). Un geste qui dépend d'une vraie annonce sur ces cartes se prouve
  par le rendu du composant (`renderToStaticMarkup`) et se regarde en production, sans cliquer.
- 05/11 · M129 · Une recherche des nouveaux venus par point : des rendus faits À LA MAIN sur le
  dossier de Mougins (mise à jour, recherche, retenue) font tomber l'e2e démo suivant à la l.641
  (`newcomers-proposal` introuvable), qui réutilise les dossiers existants. Les rendus se font
  APRÈS l'e2e, puis « Remettre ma démo à zéro » ; trois passages rouges d'affilée le 05/11 pour
  cette seule raison, verts après remise à zéro (démo 4,5 min).
- 05/11 · M129 · Un testeur qui rend la main avec une tâche de fond encore active continue d'agir :
  il a refait ses rendus sur la démo pendant qu'un second testeur la rejouait. Le chef attend la
  fin d'un agent avant d'en lancer un autre sur la même démo.
- 05/11 · M129 · Le faux client Supabase répond d'après la dernière table appelée : une règle à
  tester dans un `Promise.all` (le report du plus dangereux) passe dans une fonction pure.
- 25/10 · L'e2e `demo` utilise le compte `demo@start-academy.fr`, le même que Jean-Guy et les closers :
  « Remettre ma démo à zéro » en début de passage efface les dossiers, sélections et liens de ce compte.
  Ne jamais essayer à la main pendant que le testeur tourne. À séparer (compte e2e dédié, à créer).
- 26/10 · « Remettre ma démo à zéro » met 15 à 25 s avant que les acquéreurs réapparaissent : attendre,
  pas conclure à un défaut.
- 24/10 · Aléas e2e connus, verts au second passage : le bouton « 10 » du Live en tablette ; le clic
  « Préparation » de Bienvenue. Un troisième passage rouge est un défaut, pas un aléa.
- 25/10 · Budgets e2e : démo et parcours 8 min (M125) ; la démo monte de 0,2 à 0,5 min à chaque mission
  acquéreur, surveiller.
- 25/10 · Un passage e2e interrompu (réseau) laisse un dossier « TEST AUTOMATIQUE … » dans l'agence de
  démo et fait rougir la démo suivante (cartes de Prospection partagées, M98) : nettoyer avant de rejouer.
- 29/10 · La remise à zéro de la démo écrit les photos en URL absolue de l'hôte où elle est faite. Faite
  depuis l'essai (protégé), la démo montre « Photo indisponible » en production, qui partage la base.
  Toujours des chemins relatifs dans ce que la démo écrit (M120 B, R3).
- 29/10 · M127 : une démo préparée AVANT une mission ne porte pas ses nouvelles données (les
  annonces qui disparaissent, mou-09 et mou-13) ; l'e2e démo ne prépare que si les dossiers
  manquent, donc rouge au premier passage, vert après « Remettre ma démo à zéro ». Quand une
  mission change le jeu de données, remettre la démo à zéro avant la suite e2e.
- 29/10 · `npx vitest run` seul laisse quatre fichiers rouges (« Missing required environment
  variable: NEXT_PUBLIC_SUPABASE_URL ») : lancer `npm test` avec les mêmes variables factices que
  le build (`NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x`).
- 29/10 · Durées de la mission 127 (une migration, 3 parties) : architecte 6 min, designer
  maquettes 13 min, gardien-sql 9 min, barrières ~3 min, relecteur 3 à 6 min par passage (quatre
  passages), testeur 31 min rendus compris (suite e2e 12,4 min : démo 5,2 à 6,9, parcours 5,5,
  bienvenue 0,9, Live tablette 0,6), parcoureur 9 min, designer sur les rendus 6,6 min ; de
  `/mission` (17:47) à l'essai (19:00) puis au Point marché prêt sur le compte de démo (19:50).
- 30/10 · M127 B · La démo e2e est passée à 7,9 min et a débordé une fois le budget de 8 min
  (« Test timeout of 480000ms exceeded » dans « Remettre ma démo à zéro ») : budget à 10 min
  (décision de Jean-Guy, 30/10). Chaque mission acquéreur ou Point marché l'allonge de 0,3 à
  0,5 min ; un jour, la couper en deux passages.
- 30/10 · M127 B · Le client factice (`fake-supabase.ts`) répond d'après la DERNIÈRE table
  appelée : trois lectures dans un `Promise.all` reçoivent toutes la réponse de la dernière. Pour
  qu'une écriture se prouve, lire ce qui a sa propre réponse AVANT le `Promise.all` (le dernier
  point dans `write-market-update.ts`), et faire les lectures à réponses distinctes une par une.
- 30/10 · M127 B · Un texte dans un SVG se coupe en plusieurs `<text>` : l'e2e ne le cherche pas
  par son texte, il compte des éléments (`[data-line="newcomers"] [data-testid="price-lines-point"]`).
- 30/10 · M127 B · Après un correctif, l'agent déjà lancé rejoue sur la vieille version si on ne
  le lui dit pas : chaque fusion dans `essai` s'accompagne d'un message au testeur en cours
  (« quand `/api/version` répond X, rejoue sur X »), et un seul rapport est demandé.
- 30/10 · M120 B · L'e2e démo joue les Keller APRÈS « Remettre ma démo à zéro » : aucun nouveau
  venu retenu chez M. Lefebvre, donc aucune carte de Prospection à deux origines dans ce parcours.
  Une mesure qui en dépend se fait à la main, après l'e2e (Point marché, retenir mou-07 : la carte
  de C, 8 allée du Décor, fusionne et porte les deux origines).
- 30/10 · M120 B · Une carte « Remis » n'affiche plus aucun « Préparer » : pour mesurer ses actions,
  « Annuler » la ramène d'un cran, puis « Marquer remis » la remet.
- 30/10 · M120 B · Le faux client Supabase répond à toutes les lectures d'un `Promise.all` avec la
  réponse de la dernière table : une lecture testée sort du `Promise.all`, ou sa règle passe dans
  une fonction pure testée à part (`newcomerSeenDays`).
- 04/11 · Les tests de l'atelier lisaient leurs journaux d'exemple (30/10) à l'heure réelle : au-delà
  de 24 h, la mission se ferme et trois tests tombaient seuls, sur `main` aussi. Un test qui dépend
  de « maintenant » reçoit une heure fixe.
- 05/11 · M128 · Un `loading.tsx` met la page en flux : un `notFound()` ou un `redirect()` sous lui
  répond 200 au lieu de 404 ou 307 (doc de Next 16 installée, « Status Codes »). Une attente se
  pose donc sur les listes seulement : un groupe `(liste)/` garde l'adresse et laisse les fiches
  hors de l'attente. Changer un filtre (`?origine=`, `?issue=`) ne montre pas le squelette,
  vérifié sur l'essai.
- 05/11 · Correctif 128 · Les `loading.tsx` de la M128, partis sans e2e (« barrières seulement »),
  cassaient deux gestes en production : après une action serveur qui revalide, le Suivi gardait
  l'ancien écran (la relance écrite en base n'apparaissait qu'au rechargement) ; un lien vers un
  espace déjà visité ouvrait une page au `main` vide (Prospection depuis le Suivi). Ni la
  documentation de Next 16 ni les barrières ne le disaient : l'e2e du parcours sur l'essai, rouge
  avec les attentes, vert sans elles (2,9 min), l'a prouvé. Une mission qui touche le rendu ou la
  navigation de l'App Router joue l'e2e, même « sans comportement nouveau ».
- 05/11 · Correctif 128 · Les journaux d'exécution Vercel répondent 403 par le connecteur ; la
  connexion du compte de test échoue sur un `next start` local en http : un défaut de l'essai se
  prouve sur l'essai, par une branche d'expérience fusionnée dans `essai`, puis retirée.
- 05/11 · M128 · `npm run typecheck` en local lit aussi `.next/dev/types`, les types d'un serveur
  de développement lancé plus tôt : déplacer une page y laisse une erreur que la CI, partie d'un
  dépôt propre, ne voit pas. Le build régénère `.next/types`, pas `.next/dev`.

- 05/11 · Correctif 129 · Après le retrait des `loading.tsx` (M128), `npm run typecheck` local tombe sur `.next/dev/types/validator.ts`, laissé par un ancien `next dev` (« Cannot find module …/builder/page.js ») : ce n'est pas le code, la CI part d'un dépôt propre ; on le vérifie avec un tsconfig temporaire qui exclut `.next/dev` (l'effacer demande l'accord de Jean-Guy).
- 05/11 · M128 B · Le poids de zod se mesure sur `next build` : le morceau qui contient `ZodError` (≈ 390 Ko non compressés) et les `page_client-reference-manifest.js` qui le citent (13 pages avant, 4 après). Un worktree avec `node_modules` en lien symbolique ne construit pas (Turbopack refuse un lien qui sort du dossier) : on construit `main` dans le dépôt, après un commit de la branche. Un composant client qui EXÉCUTE un schéma (Localisateur, réglages de la recherche) garde zod : le sortir demande de réécrire la validation.
- 05/11 · M128 B · Sous Vitest, le `cache` de React ne mémorise rien et un crochet ne joue pas ses effets (`renderToStaticMarkup`, environnement node) : la veille coupée du Localisateur n'est prouvée que sur le texte du crochet, faute d'outil de rendu avec effets.

- 05/11 · M130 A · Le testeur a lancé l'e2e en tâche de fond et n'a jamais rendu son second rapport : le chef a joué démo et parcours lui-même. Règle de Jean-Guy depuis : e2e au premier plan, et le chef le joue après 20 minutes sans rapport (`testeur.md`, `mission.md`).
- 05/11 · M130 A · Un `<Link>` vers la même page avec d'autres paramètres (`/suivi?point=…`) ne remonte pas les composants clients : leur `useState` initial ne relit pas l'adresse. Deux défauts e2e en sont venus (« Faire le point », « Relancer » sans effet) ; le remède : un état dérivé du changement de prop pendant le rendu, et un événement pour un second clic sur le même lien.
- 05/11 · M130 A · Le parcours e2e a trouvé un texte en double que rien d'autre ne voyait (« Ce qui lui manquait pour être à 10 » dans le détail ET dans « Ce que le vendeur a dit ») : `getByText` en mode strict est un bon détecteur de doublons d'écran.
- 05/11 · M130 A · `npm test` sans les deux variables Supabase factices de la CI fait tomber six fichiers au chargement (« Missing required environment variable ») : ce n'est pas le code ; les exporter avant (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- 05/11 · M130 A · Durées : démo 4,3 à 4,5 min, parcours 2,8 à 3,0 min ; relecteur sept passages (2 bloquants), designer et parcoureur une fois chacun, en parallèle.

- 05/11 · M130 B · Première mission en équipe allégée : une passe de relecteur (0 bloquant, 4 « à corriger »), la suite e2e jouée par le chef au premier plan, verte du premier coup (démo 4,5 min, parcours 2,8 à 3,1 min, bienvenue et Live tablette 40 s).
- 05/11 · M130 B · Le test de vocabulaire refuse « disponible » partout sur les pages acquéreur (M118), même dans « indisponible » : un message d'échec s'écrit « illisible pour l'instant ».
- 05/11 · M130 B · Une colonne posée « à la création » (`buyers.status_changed_at = now()`) n'est pas un fait : un « dernier échange » calculé dessus aurait dit « aujourd'hui » pour une fiche neuve ; lire la migration avant de dater un fait.
- 05/11 · M131 · Un fork en parallèle (l'Étude de marché, ses fichiers à lui seul, sans commit ni e2e) pendant que le chef codait le Live : 9 min, rien à reprendre ; la frontière de fichiers écrite dans la consigne a suffi.
- 05/11 · M131 · Le compilateur React (`preserve-manual-memoization`) refuse une fonction qui lit une valeur mémorisée déclarée PLUS BAS (`pages` lu par la sortie de l'écran du prix) : déplacer la fonction après la valeur, pas la sortir du composant.
- 05/11 · M131 · Le test « rien en dehors de guardedSave » refuse tout `await` d'une fonction maison dans la scène du Live, même si elle passe elle-même par `guardedSave` : l'appeler avec `void`.
- 05/11 · M131 · E2E d'un réglage enregistré « dès qu'il change » (transition) : attendre que les choix se réactivent avant de recharger, sinon le rechargement coupe l'action et l'ancien choix revient ; `innerText` rend les libellés en capitales (CSS) : comparer sans la casse.
- 05/11 · M131 · `comparables.price` est NOT NULL : un cas de test « concurrent sans prix » ne s'insère pas ; le gardien proposait une défense pour ce cas, gardée, mais son test retiré.
- 06/11 · M132 · Deux `parisDay` existent : celui de `point-day.ts` rend « jj/mm/aaaa » (affichage), celui de `follow-up-contacts` « aaaa-mm-jj » (calcul) ; compter des jours avec le premier donnait des écarts faux. Pour un calcul, `parisDay` de `follow-up-contacts` et `daysBetween`.
- 06/11 · M132 · Une regex de clés d'environnement `^[A-Z_]+=` ne lit pas `E2E_EMAIL` (le chiffre) ; et `npm test` hors CI exige `NEXT_PUBLIC_SUPABASE_URL` et `…_ANON_KEY` (six fichiers tombent sans elles, sur `main` aussi) : les poser comme la CI, valeurs factices.
- 06/11 · M132 · Le serveur local (`next dev`) parle à la base Supabase LOCALE (127.0.0.1:54321) : sans `supabase start`, la connexion répond « indisponible ». Une mise en page se mesure plus vite sur l'essai (déploiement ≈ 3 min, script Playwright avec l'en-tête de contournement Vercel) ; e2e parcours 2,7 à 2,8 min, la saisie rapide 1,8 s (Playwright tape d'un coup : les 30 s se vérifient au pouce).
- 06/11 · M133 · Insertion groupée PostgREST : une colonne présente sur certaines lignes et absente des autres vaut NULL sur celles-ci, pas sa valeur par défaut — les dates de création données aux seuls acquéreurs de Vence faisaient échouer « Préparer ma démo » (`created_at` NOT NULL) ; l'e2e l'a vu (« Aucun acquéreur ne correspond »), pas les tests unitaires : chaque ligne porte toutes ses colonnes, et un test le vérifie.
- 06/11 · M133 · Un fichier `'use server'` n'exporte que des fonctions asynchrones : une constante exportée (un message) casse le build seul, pas le typecheck ni les tests ; les messages vont dans un service.
- 06/11 · M133 · Un élément `fixed` placé dans une barre qui a `backdrop-blur` se positionne par rapport à la barre (le filtre crée un bloc conteneur) : la pastille va dans la barre, l'écran plein reste au niveau de la scène.
- 06/11 · M133 · Le test « jamais côté vendeur » (M96) lit le TEXTE des fichiers du Live : importer `follow-up-contacts` pour un simple `parisDay` le fait tomber ; passer par un service hors de ces dossiers. Durées : architecte 6 min, gardien-sql 2 min, relecteur 5 min ; e2e de la boucle 1,1 à 1,3 min, suite complète 7,8 min ; une base locale en retard de migrations se rattrape dans la transaction annulée du test (migrations utiles + test, puis rollback).
- 06/11 · M134 · Le client factice partagé (`fake-supabase`) choisit sa réponse sur le DERNIER `from` noté : des lectures parties ensemble (`Promise.all`) reçoivent toutes la même table. Pour un chargeur qui lit plusieurs tables à la fois, un petit client qui répond table par table (dans le test lui-même).
- 06/11 · M134 · Une retenue de concurrent s'achève juste après « Import en cours… » : un e2e qui ouvre le Suivi aussitôt ne voit pas encore la tâche ; relire la page (`expect.poll` avec `page.goto`) jusqu'à elle. Avant d'accuser le code, sonder la page en question sur l'essai (un script Playwright de 20 lignes avec l'en-tête de contournement) : la tâche y était.
- 06/11 · M134 · Safari et iPad refusent une copie ou une fenêtre ouverte APRÈS l'attente d'une action serveur : préparer d'abord par un geste à part (« Préparer son lien »), puis copier ou ouvrir dans le geste suivant. Le relecteur l'a vu, pas les tests.
- 06/11 · M134 · Une liste lue sans `.range` est coupée à 1 000 lignes sans erreur : un chargeur de toute l'agence lit par pages (`readPages`, `.order('id')`). Durées : architecte 6 min, gardien-sql 3 min, relecteur 6 min puis 1,5 min sur le delta ; suite e2e 10,2 min (9 tests).
- 06/11 · M135 · Une nouvelle donnée de démo change les comptes des e2e qui la traversent : les deux refus semés des Keller ont fait passer « 6 réponses » à 8 dans `demo.spec.ts`, rouge deux fois sans défaut de l'outil ; avant de semer, chercher dans les e2e les comptes des fiches touchées.
- 06/11 · M135 · Le relecteur a fait tomber deux fois le même bloquant : un message dit à un client (« coche ce que vous cherchez ») doit se juger sur TOUTES les ★, pas sur la liste utile au rapprochement (une sélection déjà retenue n'a pas forcément passé ses règles) ; et `price ?? 0` fait remplir une ★ budget à un prix inconnu.
- 06/11 · M135 · Une contrainte qui « plafonne » un nombre de lignes (deux relances) se vérifie sous verrou (`perform … for update` sur la ligne parente), et les colonnes d'un fait daté se figent à la mise à jour : le gardien-sql l'a vu, pas les tests. Durées : architecte 7 min, gardien-sql 2 min, relecteur 4,5 min puis 1 min deux fois sur les deltas ; e2e de la boucle 2,8 min, suite complète 10,8 min.
- 06/11 · M136 · Une mesure payante avant de coder a changé la conception : `fromCreatedAt` est
  ignoré par Stream Estate (même total de 2 802 biens, même avec une date de 2030), `order[createdAt]`
  est honoré ; 4 appels, 0,04 €, hors compteur de l'agence. La veille trie donc par création, 20
  annonces au plus. Mesurer avec un paramètre absurde (2030) dit tout de suite s'il est lu.
- 06/11 · M136 · Un résultat payé gardé pour plus tard (les biens de la veille) se juge comme l'écran
  le jugera : le relecteur a trouvé qu'une tâche « 2 nouveaux biens » pouvait ouvrir une page qui en
  montrait 1 (un indispensable que la requête ne filtre pas). Le même classement à l'écriture ET à
  la lecture, sur la fiche du jour.
- 06/11 · M136 · La démo n'avait aucune annonce libre pour un nouveau bien des Keller : toutes celles
  de Mougins sous leur plafond étaient déjà concurrentes du mandat (donc connues de l'agence). Deux
  annonces ajoutées au jeu (mou-14, mou-15), loin du prix de la villa et sous la fourchette des
  nouveaux venus, pour ne bouger ni les concurrents ni le Point marché ; les Keller devenus prêts
  ont changé le compte « Prêt à visiter » de l'e2e démo (5 → 6), vu à la suite complète.
- 06/11 · M136 · `cat > fichier` sans `<<EOF` attend l'entrée standard et fige la commande jusqu'au
  délai : toujours un heredoc. Le nettoyage de fin d'e2e (CLI Supabase) a échoué une fois, vert au
  passage suivant : aléa connu. Suite e2e complète 10,7 min (démo 3,8 à 4,9 min).
- 06/11 · M137 A · Une route ajoutée sans être relue dans le middleware ne s'ouvre pas : la tâche de
  nuit de la veille (M136) partait vers /login, trouvée en écrivant le chemin public du bon. Un test
  exige désormais que chaque cron de `vercel.json` soit un chemin public ; les barrières et l'e2e ne
  voient pas une tâche planifiée, seul un test de configuration la voit.
- 06/11 · M137 A · Un verrou « jamais modifié » doit laisser passer les `on delete set null` (auteur,
  fiche) : la leçon de la M109 rejouée par le gardien-sql, qui a aussi fait calculer l'empreinte par
  la base plutôt que la croire du serveur. Le relecteur a trouvé le « Garantie financière : »
  doublé dans les courriers : un texte « recomposé » se relit dans tous les documents qui le lisent.
- 06/11 · M137 A · E2E : lire `page.url()` juste après un clic de lien donne l'ancienne adresse ; on
  clique le bouton de la page suivante, ou on attend `toHaveURL`. L'adresse de l'agence de démo
  n'avait ni code postal ni commune (« Fait à » vide) : une donnée de démo réglée à la main se
  vérifie en base avant d'écrire un e2e qui la lit. Suite e2e 10,5 min ; un ECONNRESET sur le
  parcours, vert au second passage.
- 06/11 · M137 B · Deux genres de documents dans une même table (bon, offre) : chaque lecture filtre
  sur le genre. Le relecteur a trouvé que la visite affichait l'offre comme son « bon signé » (un
  lien vers une page introuvable, le vrai bon caché) ; un rattachement partagé (`buyer_document_visits`)
  se lit toujours avec le genre du document.
- 06/11 · M137 B · Un correctif annoncé « testé » doit l'être : une réécriture de test par script a
  échoué en silence (Prettier avait déjà reformaté le bloc visé) ; le relecteur l'a vu sur le delta.
  Après une édition scriptée, relire le fichier ou compter les tests avant de l'annoncer.
- 06/11 · M137 B · Un texte « mot pour mot » a des formats aussi : « ( 136 / 10 000 èmes) » (chiffres
  groupés, lettres « dix millièmes ») ne se devine pas depuis la fiche, il se vérifie sur le modèle
  (Jean-Guy) ; « troisièmes » : ne retirer le « s » que de « cents » et « vingts ». Suite e2e
  13/13 au premier passage, 13,1 min.
- 06/11 · M138 · Une clé React faite de la fiche et du genre de tâche confond deux tâches d'une même
  fiche (deux offres répondues) : l'état d'un panneau passait de l'une à l'autre. Une tâche qui porte
  un objet (une offre) a son identifiant dans la clé ; l'e2e met les deux tâches côte à côte.
- 06/11 · M138 · Un « appliquée » recollé n'est pas une migration appliquée : la liste en ligne
  (`migration list --remote`) se relit avant d'enchaîner, à chaque fois.
- 06/11 · M138 · Une tâche ajoutée en tête pousse les autres derrière « Voir les N autres tâches » :
  un e2e qui clique une tâche ouvre d'abord la liste repliée si elle y est. La démo d'avant la mission
  (préparée par l'ancien code) a fait rougir l'e2e démo une fois ; vert au second passage, après sa
  remise à zéro. Suite : 12 sur 13 au premier passage (11,0 min), démo 4,6 min au second.
- 06/11 · Finitions · Un nom qui en contient un autre (« M. et Mme Lambert-Duval », « M. et Mme
  Lambert ») fait correspondre deux lignes à un filtre `hasText` de Playwright : le filtre de
  l'acquéreur devient une expression qui refuse la suite (`/Lambert(?!-)/`) ; un test vérifie que
  les cinq vendeurs de la démo sont cinq foyers, aucun au nom d'un acquéreur.
- 06/11 · M139 · Une insertion groupée met NULL sur la colonne qu'une ligne n'a pas (postgrest-js,
  `defaultToNull`) : un champ facultatif ajouté à un seul acquéreur de démo (la langue des Wilson)
  cassait « Préparer ma démo » sur une colonne `not null`. Chaque ligne d'un lot porte chaque
  colonne ; les types ne le voient pas (relecteur).
- 06/11 · M139 · Une action qui revalide la page démonte le composant qui l'a appelée quand la ligne
  change de liste (« À planifier » → « Visites faites ») : son état d'après (« messages prêts »)
  disparaît. Ce qui doit suivre un enregistrement se porte par l'adresse (`?messages=<id>`), pas par
  l'état du formulaire (relecteur).
- 06/11 · M139 · Le client factice partagé (`fakeSupabase`) répond selon la DERNIÈRE table appelée :
  deux lectures en parallèle (`Promise.all`) y reçoivent la même réponse. Un test de lectures
  parallèles prend un client par table ; une action testée par lui lit en séquence.
- 06/11 · M139 · Un test de modèle a trouvé « la visite de le bien » : la préposition se met dans
  la forme du bien que la phrase attend (« du bien », « de la maison ») ; chaque langue, chaque avis,
  chaque suite sont joués par un test. En e2e, un élément qui change à l'ouverture (« Écarter pour
  lui » remplacé par ses raisons) se tient par son libellé, jamais par le filtre qu'il ne remplit
  plus. Suite e2e : 13 sur 14 (13,4 min), le test de la mission vert après correction du test.
- 07/11 · M140 A · Déplacer les textes d'un écran vers un fichier de langue coupe les phrases
  françaises de leurs espaces insécables (« «\u00a0Avec les nouveaux venus\u00a0» », « 64\u00a0jours ») :
  une recherche-remplacement exacte échoue en silence ou les perd. Avant de copier, lister les
  caractères U+00A0 et U+202F de la source d'origine (`git show main:<fichier>`), pas de la branche
  déjà modifiée ; puis un test de rendu « sans langue, le français d'avant ».
- 07/11 · M140 A · Un garde « jamais côté vendeur » qui refuse `.title` dans le code d'un document
  refuse aussi une clé de texte nommée `title` (`t.title`) : les clés des documents s'appellent
  `coverTitle`. Un détecteur de mots en `\b` sans drapeau `u` ne voit pas « étude » ni « à » : les
  frontières se prennent en Unicode (`(?<!\p{L})…(?!\p{L})`, drapeau `u`).
- 07/11 · M140 A · Un document relu tel qu'il a été écrit (le Point marché, son `summary` en
  français) ne se traduit pas en relisant ses libellés : ils se recomposent depuis les champs, hors
  français seulement, pour laisser le français identique. La suite e2e : 15 sur 15 au premier
  passage (13,8 min) ; la spec de la langue, 48 à 60 s.
- 07/11 · M140 B · Un même déroulé sert deux lecteurs : l'acquéreur dans sa langue, le conseiller
  en français. Le traduire pour l'un faisait passer l'anglais sur les écrans de l'autre (« Avant de
  présenter », la fiche). Le remède : calculer les deux sur les mêmes faits, en une seule lecture,
  et prendre au déroulé français ses libellés et ses critères ; ses mots et ses phrases « Pourquoi »
  restent ceux que l'acquéreur lira. Une langue « choisie mais cachée » (M139) se garde sur la
  fiche et retombe en français au seul moment d'écrire au client (`spokenLanguage`).
- 07/11 · M140 B · Un refus du serveur traduit par l'écran se reconnaît à son texte français exact :
  c'est une égalité de chaînes, pas un code. Un texte de refus qu'on change d'un côté sans l'autre
  retombe sur le message générique. Les constantes du serveur se lisent donc dans `FRENCH_TEXTS`,
  là où l'écran les compare. Une offre signée qui ne garde pas tous ses champs ne se traduit pas
  après coup : la traduction jointe attend une migration (`docs/IDEES.md`). Suite e2e : 16 sur 16
  (14,6 min) au premier passage ; les deux specs de langue en 1,4 min.

- 07/11 · M141 · Les sources publiques se mesurent avant de coder, puis se rejouent en vrai sur
  deux ou trois adresses (Vence, Paris 15e, Boulogne) par un test jetable qui appelle les vraies
  lectures hors de la base. Quatre écarts ne se voyaient qu'ainsi :
  - les argiles répondent par un corps vide hors zone (ce n'est pas une panne) ;
  - la sismicité rend aussi les communes voisines ;
  - le registre des copropriétés écrit « 32 r de la convention » ;
  - geo.api rend « Paris » quand les fichiers de ventes sont par arrondissement.

  Une vente symbolique à 1 € cassait la relecture du bloc : la liste d'autorisation passe aussi à
  l'écriture. Les durées de construction : 3 s à Paris 15e, 6 s à Vence, 13 s à Boulogne.

- 07/11 · M141 · Le client factice des tests (`fake-supabase`) note tous les appels d'un client
  dans une seule liste : trois lectures lancées ensemble par `Promise.all` y répondent toutes comme
  la dernière. L'action lit donc à la suite, le dossier d'abord. Suite e2e : 17 sur 17 au premier
  passage (16,5 min, en quatre groupes de moins de 10 minutes pour rester au premier plan).

- 07/11 · M142 · Ce qui part vers le client se relit champ par champ, même un objet « interne » :
  la fiche « Vivre ici » partait entière vers le lien, clé du bien comprise, et cette clé peut
  contenir l'adresse d'une annonce (`listing:<URL>`). Le relecteur l'a vu ; une fonction
  `publicSheet()` et un test qui cherche « https » dans la charge l'empêchent désormais.
- 07/11 · M142 · Un écran client a plusieurs états : le lien d'un acquéreur montre le déroulé, le
  merci après sa réponse, ou « Ce que nous avons vu ensemble ». « Vivre ici » n'était branché que
  sur le premier, alors que les visites naissent surtout des deux autres. Et l'e2e ne jouait que ce
  premier cas : un e2e doit jouer le chemin le plus fréquent, pas le plus simple à semer.
- 07/11 · M142 · zod 4 refuse une clé ABSENTE même quand le schéma accepte `undefined`
  (« expected nonoptional ») : un champ caché ajouté à un formulaire relu par une liste de champs
  doit entrer dans cette liste. OpenStreetMap (Overpass) répond en 30 s environ pour une fiche, et
  refuse une requête sans `User-Agent` (406) : d'où la tâche de fond. Une semence de démo qui donne
  une sélection aux Wilson a cassé la spec qui partait d'une sélection vide : relire les specs des
  acquéreurs semés quand on sème. Suite e2e : 18 sur 18, un aléa (deux specs qui remettaient la même
  démo à zéro en même temps), une spec ajustée.
- 07/11 · M143 · Un bouton qui reprend le nom d'une fiche ou d'un dossier (« Prévenir la famille
  Keller », « Faire le Live avec Exemple — M. et Mme Démo ») casse les locators `getByRole({ name })`
  sans `exact: true` : la correspondance est partielle et insensible à la casse. Chercher un nom de
  fiche ou de dossier toujours avec `exact: true`.
- 07/11 · M143 · Un champ dont la valeur envoyée vit dans un champ caché (le prix groupé du Live) :
  `input[name=…]` désigne alors le champ caché, que Playwright ne remplit pas ; l'e2e passe par
  `data-price-for`. Masquer un bloc d'une fiche (la vente des Keller) casse les specs qui y
  naviguaient par clic : passer par l'adresse de la page.
- 07/11 · M143 · Changer la couleur d'un bouton (`bg-brand` → `bg-brand-deep`) le fondait dans la
  barre du Live sombre, déjà de cette couleur : relu par le relecteur, pas par le test de contraste.
  Toute couleur de bouton changée se vérifie aussi sous `stage:`. E2e au premier plan : 18 sur 18,
  démo 4,7 min, présentation directe 5,7 min, parcours 2,8 min, les six autres 2,7 min ; trois
  échecs du premier passage étaient des specs à mettre à jour, aucun défaut du code.
- 07/11 · M144 · Mesurer avant de corriger : l'écran vide de 3 à 4 s de l'audit ne s'est reproduit
  ni en Chrome bridé (4G rapide et lente, processeur ×4), ni en WebKit (iPad émulé), essai comme
  production ; il venait d'un navigateur qui simulait une tablette. La mesure qui a servi : un relevé
  de chaque image (`requestAnimationFrame` : écran, opacité, texte, première photo) et des requêtes
  datées, dans un script hors du dépôt, puis un e2e chronométré (`live-sans-trou.spec.ts`, 2,5 min
  pour les deux réseaux).
- 07/11 · M144 · Les fichiers de `public/` sont servis par Vercel en « max-age=0, must-revalidate » :
  un préchargement ne sert à rien sans en-tête de cache, chaque affichage refait un aller-retour
  (186 ms de cadre vide en 4G rapide, 581 ms en 4G lente). C'est l'e2e chronométré qui l'a montré,
  pas la lecture du code ; l'en-tête se pose dans `next.config.ts`.
- 07/11 · M144 · Rendre un bouton cliquable pendant une attente (pour le montrer pressé) fait perdre
  en silence les touchers des AUTRES attentes (le plus proche choisi en directe) : trouvé par l'e2e,
  l'état « pressé » est réservé à ce que le bouton attend lui-même. Un paramètre ajouté mais pas
  transmis (le mode de présentation de la borne de reprise) n'a été vu que par l'avertissement de
  lint « assigned but never used » : lire les avertissements nouveaux, pas seulement les erreurs.
- 07/11 · M144 · Changer ce qu'ouvre une adresse sans numéro d'écran a cassé le « Live rejoué en
  tablette » de la démo et du parcours, qui comptaient sur l'introduction : les specs demandent
  désormais `?fiche=0`. Le nettoyage de fin de l'agence de test a échoué une fois (l'outil, pas la
  base : le recomptage disait 0 ligne). Suite : démo 4,5 min, parcours 2,9 min, présentation
  directe 6,0 min, Live sans trou 2,5 min ; un aléa (la langue du vendeur, vert au second passage).

- 07/11 · M145 A · Une remise à zéro de la démo par un script n'est finie ni au premier « 6 dossiers »
  ni au clic : les anciens restent affichés quelques secondes. Le script a rendu la main sur les six
  anciens ; l'e2e a vu 0 dossier en pleine remise à zéro, a cliqué « Préparer ma démo » : 12
  dossiers. Attendre que les liens changent ET que la liste reste stable 20 s ; une nouvelle remise
  à zéro rattrape tout (elle retire tous les dossiers marqués du closer).
- 07/11 · M145 A · Les vérifications « si préparée » de l'e2e démo sont sautées quand la démo existe
  déjà (remise à zéro faite avant le passage) : une règle nouvelle de la boucle se prouve dans une
  spec qui remet elle-même la démo à zéro (`presentation-directe`, `freshDemo`).
- 07/11 · M145 A · Un fichier `'use server'` n'exporte que des fonctions async : une constante de
  message y casse le build ; elle va dans un service. Et, rappel de la M127 B, le faux client
  répond par la dernière table : les deux lectures du contrôle de sélection sont écrites en série.
- 07/11 · M145 A · Un test « écrit d'abord » se prouve rouge après coup : remettre un instant les
  fichiers de `main` (`git show main:…`), jouer les nouveaux tests (6 rouges), restaurer.
- 07/11 · M145 A · Une règle produit qui change (« seul un mandat signé se propose ») rend fausses
  des attentes e2e qui la décrivaient : la spec M134 (un concurrent retenu faisait naître la
  tâche), la fiche du parcours (« Trouver ses biens idéaux »), le nombre de dossiers de démo en
  six endroits. Chercher l'ancien comportement dans `tests/e2e` avant de pousser. Durées : relecteur
  3,5 min, démo 4,6 min, présentation directe 6,0 min, parcours 2,6 min, les autres 2,9 + 5,2 min,
  CI 3,5 à 4,3 min.
- 08/11 · M145 B · Remplacer des numéros de ligne dans une spec par un script (« le `reload` de la
  ligne 540 devient `openToday` ») a frappé un `reload` qui n'était pas celui d'une tâche : la fiche
  des Keller rechargée était devenue « Aujourd'hui », rouge deux fois, une erreur de la spec et
  non du code. Remplacer par le texte qui entoure, jamais par le numéro de ligne.
- 08/11 · M145 B · Une page qui regroupe des tâches en séries repliées cache leurs boutons : l'e2e
  ouvre la page par un `openToday` qui déplie chaque série, et la relit (plutôt qu'un `reload`)
  après un geste. Une règle qui dépend du jour (le point de la semaine, lundi à mercredi soir) se
  joue conditionnellement dans l'e2e et à dates fixes en test unitaire.
- 08/11 · M145 B · Un acquéreur de démo qui devient prêt change des comptes ailleurs : six prêts au
  lieu de cinq, et le mandat signé que le passage de l'e2e conclut lui est proposé tant que ce
  dossier existe (il part en fin de passage). Relire en base, en lecture seule
  (`db query --remote --read-only`), ce qu'un écran propose avant de corriger la spec ou le code.
- 08/11 · M145 B · L'aléa du 08/11 : juste après la remise à zéro, l'e2e démo a lu 5 dossiers sur 6,
  vert au second passage ; « Votre démo est prête » devrait attendre les six (noté pour la 147).
  Durées : relecteur 5,5 min, démo 4,5 min, parcours 2,6 à 3,0 min, présentation directe 6,6 à
  6,9 min, Live sans trou 3,2 min, CI 4 min.

- 08/11 · M146 A · L'émulation de la souris de Playwright lance un glisser-déposer HTML5 mais ne
  dépose jamais (mesuré sur l'essai : `dragover` accepté, aucun `drop`, `dragend` en « none »), et
  `dragTo` sur une poignée de 8 px ne lance même pas le glisser. L'e2e envoie donc les événements
  eux-mêmes, avec un même `DataTransfer` (`dragCompetitor`) ; un glisser à la vraie souris n'est
  prouvé par aucun test. Une spec jetable sur un dossier de la démo le modifie : remettre l'état.
- 08/11 · M146 A · Le contrôle « au plus un bouton plein » (`expectOneFilled`, la classe repère
  `btn-filled` posée sur `btnPrimary`) trouve ce qu'aucune maquette ne montre : « Construire le
  dossier d'adresse » plein à côté d'« Enregistrer ». Un bouton plein écrit à la main (la scène du
  Live) doit porter le repère, sinon le contrôle ne le voit pas.
- 08/11 · M146 A · Un état d'affichage calculé sur une donnée serveur (`property != null`) change
  sous les yeux du conseiller quand une action la crée et rafraîchit la page : le pli des imports se
  fermait pendant la récupération des photos et effaçait son message. Le figer au premier rendu
  (`useState`). Un test unitaire lancé seul tombe sur `NEXT_PUBLIC_SUPABASE_URL` : `npm test` se
  joue avec `.env.local` chargé. Durées : relecteur 4,7 min, suite e2e 13,7 à 19,4 min (un aléa
  réseau, `ECONNRESET` sur l'export), parcours 3,0 min.

- 08/11 · M148 · Mesurer un écran du Live à plusieurs tailles ne demande pas un Live par taille :
  un seul Live de démo, et à chaque écran `setViewportSize` aux trois tailles puis retour (l'état
  du Live ne bouge pas) — 41 écrans mesurés en un passage. Le script vit le temps de la mesure dans
  `tests/e2e/` (`./support` importable), jamais commité, la démo remise à zéro dans son `finally`.
- 08/11 · M148 A · Une largeur de texte s'estime sur une mesure, pas au jugé : les sept polices de
  charte embarquées, mesurées dans Chromium (une page `file://`, pas `setContent`, sinon les
  polices ne se chargent pas), font au plus 6,0 px par caractère à 0,68 rem ; l'estimation au jugé
  (6,9) faisait passer à tort le dossier 868af175 en repères numérotés.
- 08/11 · M148 A · Une mise en page rendue au serveur pour plusieurs largeurs se choisit sur la
  largeur du conteneur (`@container`, `@min-[620px]:block`), jamais sur celle de l'écran : marges
  et barre de défilement la rétrécissent sous la largeur de calcul (trouvé par le relecteur). Et
  un e2e qui lit `getByText(…).first()` tombe alors sur une variante masquée : il filtre sur
  `{ visible: true }`.
- 08/11 · M148 A · `npm test` dans un shell neuf : onze fichiers ne se chargent pas sans
  `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` ; poser les valeurs factices de la
  CI (`https://example.supabase.co`, `ci-fake-anon-key`). `npm run format:check` lit aussi
  `.impeccable/hook.cache.json`, exclu de git mais pas de Prettier : rouge en local seulement ;
  `npx prettier --check src tests` dit l'essentiel. Aléas : `langue-du-vendeur` (« Réglages » du
  Live) et un nettoyage de fin de passage (CLI Supabase), verts au second passage. Durées :
  relecteur 4,4 min, démo 4,8 min, parcours 2,9 min, suite complète ≈ 22 min en trois lots, CI
  6 min.
- 08/11 · M148 B · Mesurer une mise en page sur l'aperçu Vercel de la branche
  (`acm-studio-git-<branche>-jean-guy-s-projects.vercel.app`, même jeton de contournement que
  l'essai) laisse l'essai à l'étape interne ; chaque itération coûte un déploiement (≈ 3 min). Une
  variante de la spec hors du dépôt (config Playwright du scratchpad qui importe celle du dépôt,
  `node_modules` en lien) relève tous les écrans d'un passage au lieu de s'arrêter au premier.
- 08/11 · M148 B · Le réseau du poste a lâché plusieurs fois en cours de mesure
  (`ERR_NETWORK_CHANGED`, « Failed to fetch » sur « Remettre ma démo à zéro », la page
  « Un incident est survenu » sans erreur serveur au journal, mais les 6 dossiers bien recréés en
  base) : lire `app_errors` et les `projects` de démo en lecture seule
  (`supabase db query --remote --read-only`) avant de soupçonner le code.
- 08/11 · M148 B · Une présentation directe commencée sans aucune réponse se rouvre sur
  l'introduction (la borne de M144 est la dernière réponse) : un script qui reprend un Live passe
  d'abord l'introduction. Et une boucle qui lit l'étape (`[data-live-step]`) attend que `main`
  ait quitté `intro`, où l'étape ne s'affiche pas.
- 08/11 · M148 B · Retirer les `truncate` (« rien ne disparaît ») allonge les écrans : chaque retrait
  a fait réapparaître un dépassement de 4 à 29 px, en anglais surtout (raisons de la durée,
  analyse des prix). Seul l'e2e aux trois tailles ET dans les deux langues l'a vu ; la bascule de
  langue par « Réglages » sur chaque écran coûte ≈ 2 s et fait passer la spec à 2,6 min.
- 08/11 · M148 B · Une classe de couleur ajoutée après un jeton qui porte déjà `stage:text-white`
  ne l'emporte pas (l'ordre de la feuille décide, pas celui de la chaîne) : « Votre réponse » est
  resté blanc sur la révélation, vu sur une capture. Une couleur conditionnelle se compose sur une
  base SANS couleur ; un jeton à variantes (`screenBody`) se décline en constantes complètes plutôt
  que surchargé.
- 08/11 · M148 B · Durées : relecteur 10 min (première passe), 0,7 à 1,7 min sur les deltas ; spec
  `live-d-un-coup-d-oeil` 2,6 min ; démo 4,6 à 4,9 min ; parcours 2,9 à 3,1 min (un aléa côté
  présentation acquéreur, vert au second passage) ; suite complète ≈ 25 min en quatre lots.
- 09/11 · M146 B · `expectOneFilled` comptait un bouton plein caché dans un `<details>` fermé
  (« Enregistrer » de la fiche acquéreur) : Chromium garde une taille au contenu d'un `<details>`
  fermé. Le contrôle lit `element.checkVisibility({ contentVisibilityAuto: true,
visibilityProperty: true })`, jamais la seule boîte englobante.
- 09/11 · M146 B · Ranger un geste dans « … » peut en perdre un : la carte « à vérifier » prête
  avait perdu « Marquer remis » et le choix de la version du dossier (M84). Seul le parcours e2e
  l'a vu ; avant de déplacer une action, relire chaque état de la carte qui la portait. Un lien de
  menu se lit par son `href` (rôle `menuitem`), pas par un clic qui navigue.
- 09/11 · M146 B · Un mot banni par le test de vocabulaire peut se glisser dans un libellé neuf
  (« revenir d'un cran ») : `npm test` avant le push, pas seulement le typecheck. Une commande
  Playwright `--last-failed` mal placée a vidé `test-results` : la démo a dû être rejouée.
- 09/11 · M146 B · La CI de GitHub a refusé de démarrer toute la matinée (« recent account payments
  have failed or your spending limit needs to be increased »), même après le passage du compte en
  Pro ; relancée l'après-midi, elle est partie aussitôt et verte (checks 3 min 28, sql 2 min 14).
  Un refus de facturation se lit dans l'annotation de la course, pas dans un job rouge. Durées :
  relecteur ≈ 6 min, démo 6,0 min, suite e2e 21 sur 21 ; une remise à zéro de la démo a ramené
  « Première connexion » avec les six dossiers bien en base (aléa, noté pour la 147).
- 09/11 · CI allégée · Deux workflows (`ci.yml`, `sql.yml`) ; un filtre de chemins GitHub se lit
  dans l'ordre, le dernier motif qui correspond l'emporte : `'**'`, puis `'!docs/**'`, `'!**/*.md'`,
  puis `docs/DEMO.md` et `docs/extension-store.md` réinclus, que lisent deux tests. Le pathspec de
  git ne réinclut pas après un `':!docs'` : `valide.md` fait deux `git log` et garde le plus récent.
  Un test unitaire lisait la liste des tests SQL dans `ci.yml` : il lit `sql.yml`.

- 09/11 · M147 A · `npm test` en local sans les variables de `.env.local` : sept fichiers échouent
  au chargement (« Missing required environment variable: NEXT_PUBLIC_SUPABASE_URL »), Vitest ne
  lisant pas `.env.local`. Lancer `set -a; . ./.env.local; set +a` d'abord ; la CI les a.
- 09/11 · M147 A · Un sélecteur e2e par le seul type (`input[type="url"]`) casse dès qu'un champ
  du même type s'ajoute à la page (le lien « Vivre ici » d'Academia sur Bien vendeur) : viser le
  champ par son nom ou son libellé.
- 09/11 · M147 A · Le client factice (`fake-supabase.ts`) répond selon la DERNIÈRE table appelée :
  deux lectures lancées ensemble (`Promise.all`) reçoivent la même réponse. Une requête qui en fait
  deux se teste en les faisant l'une après l'autre.
- 09/11 · M147 A · Un fichier `'use server'` n'exporte que des fonctions asynchrones : un texte
  partagé avec l'écran (le message « lien illisible ») vit dans un module à part (`services/`).
- 10/11 · M147 B · La spec `demo` a 8 minutes de budget et en prend 5,9 : y ajouter une remise à
  zéro au début et une tournée des photos l'a fait déborder (tuée au Live en tablette). Une garde
  nouvelle va dans sa propre spec (`demo-photos`, 55 s) plutôt que dans la spec de la démo.
- 10/11 · M147 B · Un passage e2e dont le nettoyage échoue (`supabase db query --remote`) laisse
  son dossier « TEST AUTOMATIQUE » dans l'agence de démo, et le passage suivant ne retient plus les
  mêmes concurrents : « Aucune baisse simulée ». Après un nettoyage en échec, le rouge suivant est
  à lire comme une suite, pas comme un défaut.
- 10/11 · M147 B · Six specs avaient chacune leur copie de la remise à zéro de la démo, qui
  attendait que la PREMIÈRE adresse de la liste change ; avec la barre des étapes, la liste
  disparaît (liste vide = condition remplie) puis l'ancienne revient avant le rafraîchissement :
  le test lisait un dossier déjà joué. Une seule aide partagée (`resetDemoByScreen`) attend
  « Votre démo est prête » puis cinq adresses de dossier neuves (« À relancer » mène au Suivi,
  la même adresse d'une démo à l'autre).
- 10/11 · M147 B · Le client factice partagé ne sait pas répondre à un `Promise.all` (chaque
  requête reçoit la réponse de la dernière table). Le test des dates relatives a son propre client,
  une chaîne par requête et une petite base en mémoire : la démo s'y sème en entier (175 dates).
- 10/11 · M147 B · Un logo SVG « sans police » : `fontTools` (dans un environnement Python jetable
  du bloc-notes) trace le texte en chemins depuis la Montserrat embarquée, à la graisse voulue
  (`instantiateVariableFont`) ; l'aperçu se fait par Chromium (`playwright`).
- 10/11 · M147 B · Une page qui lit un fichier de `public/` au serveur (les photos et le logo de la
  démo) l'embarque par `outputFileTracingIncludes` : « Ma démo » et « Bienvenue » portent les
  actions de la démo et s'ajoutent à la fiche du bien vendeur ; le `.nft.json` du build le prouve.
- 10/11 · M149 · L'agence de démo est partagée par des personnes, pas seulement par l'e2e : une
  fiche acquéreur saisie à la main avec le compte de démo (« Natacha ») a fait compter 10 fiches à
  la spec `demo` au lieu de 9, et la remise à zéro ne la retire pas (elle n'a pas la marque de la
  démo). Avant de chercher un défaut sur un compte qui ne tombe pas juste, lire en base (lecture
  seule) ce qui a été créé hors de la démo semée.
- 10/11 · M149 · `supabase db query` refuse d'écrire sans `--yes` dans un passage d'agent, et une
  lecture passe par `--read-only` (sans demande) ; `--linked` est déprécié, `--remote` le remplace.
- 10/11 · M150 · Mesurer un portail « dans le vrai Chrome » : la page ne peut rien envoyer au
  poste — un `fetch` vers 127.0.0.1 et `navigator.clipboard.writeText` restent bloqués sur une
  permission que Chrome demande (accès au réseau local, presse-papiers) et l'onglet ne répond plus
  45 s. Ce qui marche : passer par l'application elle-même (un dossier « TEST » sur une agence
  réelle, l'adresse collée, « Ouvrir / Lire mes recherches »), et lire les pages des portails dans
  un onglet à part, par de petites évaluations (titre, compte, chemins sans paramètres).
- 10/11 · M150 · L'outil du navigateur masque les paramètres d'une adresse (« [BLOCKED: … query
  string] ») : lire `pathname`, les seuls NOMS des paramètres, une valeur épelée lettre à lettre,
  ou l'adresse que la liste des onglets affiche en clair.
- 10/11 · M150 · L'agence de démonstration simule toute lecture de portail (M114) : une mesure de
  portail se fait sur une agence réelle, jamais sur la démo. Le conseiller se connecte lui-même ;
  aucun mot de passe n'est saisi à sa place.
- 10/11 · M150 · Les portails changent leurs adresses sans prévenir : SeLoger met désormais
  l'identifiant de commune dans le chemin (`/recherche/…/vence-06140/ad08fr2109`), Maisons &
  Appartements redirige sa page de commune vers l'accueil, Figaro ne donne plus prix ni surface au
  lecteur. Les pages de test (`__fixtures__`) restent vertes : seul un passage dans le vrai
  navigateur le voit.
- 11/11 · M152 · 0 · La spec `demo` reprend la démo déjà préparée si elle existe : lancée sur une
  démo préparée la veille, elle échoue sur les dates (« relance prévue le 10/11, en retard d'un
  jour »), puis, au second passage, sur ce que le premier a laissé (la sélection des Keller). Ce
  n'est pas un défaut : la remise à zéro par l'écran (`resetDemoByScreen`) se fait AVANT la suite,
  comme le dit `/mission`. Le chef l'avait sautée.
- 11/11 · M152 · 0 · En local, 8 fichiers de test échouent au chargement faute de
  `NEXT_PUBLIC_SUPABASE_URL` (aussi sur `main`) : la CI pose des valeurs factices
  (`ci.yml`). `npm test` se juge avec ces valeurs (`https://example.supabase.co`,
  `ci-fake-anon-key`), jamais avec les vraies.
- 11/11 · M152 · 0 · Les lignes de `.env.e2e.local` commencent par des espaces : `grep '^E2E_…='`
  ne trouve rien et l'en-tête de contournement de l'essai part vide (302, « Protected by Vercel
  Authentication »). Lire avec `sed -n 's/^[[:space:]]*E2E_VERCEL_BYPASS=//p'`.
- 11/11 · M152 · 0 · Une commande de plus de 10 minutes passe en arrière-plan : la suite e2e se
  joue par groupes de moins de 8 minutes (démo 5,9 min ; parcours 3,1 ; bienvenue, Live tablette,
  présentation directe, confirmer la visite et photos de la démo ensemble 10,4, trop long ; langues
  2,4 ; Live d'un coup d'œil et Live sans trou 6,4). Relecteur : 2,5 min.
- 11/11 · M152 A · Un bouton ajouté sur un écran du Live se mesure en 1280 × 720 aussi : le test
  `demo` l'a trouvé (« + Ajouter un commentaire » passé sous la barre du bas), pas le test de la
  mission, joué en 1280 × 800 ; une place sur une ligne existante plutôt qu'une ligne de plus. Le
  panneau du prix s'anime avec `transform` (`both`) : un élément `fixed` qu'il contient reste
  enfermé dedans, la couche passe par un portail vers la racine `[data-stage]`. Un test qui ne
  remet la démo à zéro que si elle est vide rejoue sur l'état laissé par son échec : remettre à
  zéro par l'écran avant le second passage, sinon l'aléa et le défaut se confondent. Les relevés
  d'annonce sont communs à l'agence : une date de constat peut venir d'un autre dossier (« constaté
  il y a 5 jours ») ; un test n'attend pas « aujourd'hui ». Durées : e2e complet ≈ 25 min par
  groupes, relecteur 4 min puis 0,5 min sur le delta.
- 11/11 · M152 B · Un fichier `'use server'` n'exporte que des fonctions asynchrones : une
  constante exportée passe le typage et Vitest, et ne casse qu'au `npm run build` (Turbopack) ; les
  messages vont dans un module à part. Un texte validé par la juriste prime sur le test de
  vocabulaire : l'exception s'écrit dans le test, pour cette seule phrase et cette seule page. La
  suite e2e complète (23 specs) a pris 29,8 min, la spec `demo` 6 min ; un échec de la remise à zéro
  de la démo (« la connexion a été perdue ») était un aléa, vert au second passage. Relecteur
  4 min.

- 12/11 · M151 · Dans un shell sans `.env.local` chargé, 8 fichiers de tests échouent à l'import
  (« Missing required environment variable ») et l'on croit à une régression : `set -a; .
./.env.local; set +a` avant `npm test` (la CI fournit ces variables). `format:check` en local
  signale `.impeccable/hook.cache.json`, un cache d'outil exclu de git : sans effet sur la CI.
- 12/11 · M151 · L'e2e `depuis-mes-notes` laisse dans l'agence de démo une fiche « M. et Mme Arnaud »
  archivée et marquée démo, jusqu'à la remise à zéro suivante : une fiche de plus au comptage des
  acquéreurs, attendue, pas une fuite.
- 12/11 · M151 · Bedrock, sorties structurées : 16 paramètres `anyOf` au plus par schéma ; au-delà,
  refus avant tout appel. Les mesures sur le vrai modèle (Sonnet 4.6, profil UE, température 0) se
  jouent hors des tests, par `missions/M151-essais/mesure.mjs`, et ne se renotent qu'avec
  `M151_MODELES` posé, sinon le bilan est écrasé.

- 12/11 · M153 · La démo fraîche n'a qu'une visite sur une annonce du marché, celle de Mr and Mrs
  Wilson à Antibes ; les visites des Keller sur les annonces naissent pendant la spec `demo`. Une
  spec qui finit sur une page sans menu (l'offre signée, `(print)`) ne peut pas remettre la démo à
  zéro par l'écran : revenir d'abord sur une page de l'application. Relecteur 4 min : trois bloquants
  que ni les tests ni l'e2e n'avaient vus (une opposition non lue sans courrier, la couverture de
  l'offre, la copropriété perdue). Suite e2e complète 32 min.

- 12/11 · M154 · La production et l'essai partagent la base et le compte de démo : une remise à
  zéro faite par un autre code (la production, ou un onglet de l'essai chargé avant le déploiement)
  efface ce que l'essai vient de semer, et une page non rechargée garde l'ancien formulaire. Avant
  de donner un parcours à Jean-Guy : relire l'état en base après la dernière remise à zéro, et lui
  demander un onglet neuf rechargé (⌘⇧R), sans la production ouverte. La suite e2e et Jean-Guy sur
  le même compte de démo se gênent : une agence de démo réservée aux e2e est proposée.
- 12/11 · M154 · Plusieurs blocs de boutons radio dans un formulaire doivent avoir chacun leur
  groupe (`useId`) : sous un même `name`, choisir un titre sur un bien décochait l'autre ; trouvé
  par la seule spec e2e. Relecteur 5 min : un bloquant (la clé d'un titre de collaboration sans le
  n° du mandat imprimait un n° faux). Suite e2e complète 35 min, quatre specs touchées 16 min.

- 12/11 · M154 · Un interrupteur qui ouvre une fonction ailleurs qu'en production se teste avec sa
  valeur en paramètre (`tourVoucherOpen(env, lit)`) : l'allumer ne casse pas les tests qui prouvent
  qu'éteint, la production reste fermée.
- 14/11 · M155 (lot 1) · Douze dossiers de démo créés un par un faisaient passer la remise à zéro de 21 à 43 s : le serveur les crée désormais en deux groupes de six, en même temps. Mesurer la remise à zéro dès qu'un scénario s'ajoute.
- 14/11 · M155 (lot 1) · La spec `demo` réutilisait l'état laissé par un passage précédent (une sélection des Keller déjà présentée : « Revoir la présentation » au lieu de « Présenter ») : elle part désormais toujours d'une démo remise à zéro, et finit par une remise à zéro qui compte douze dossiers.
- 14/11 · M155 (lot 1) · Avec huit mandats, leurs concurrents prenaient presque toutes les annonces du jeu, et les biens idéaux du marché n'avaient plus rien à montrer : des annonces marquées « marché seulement » ne sont jamais semées comme concurrents. Vérifier ce qui reste au marché quand le jeu grossit.
- 14/11 · M155 (lot 1) · Une base qui pose l'heure d'un fait à l'insertion (`buyer_proposals.sent_at`) démentait la démo semée « il y a 3 jours » (« proposé aujourd'hui ») : chercher, avant de semer des dates, les colonnes que la base date elle-même.
- 14/11 · Correctif · Un correctif urgent se fait dans un worktree depuis `main` pendant qu'une mission occupe le dépôt : Turbopack y refuse `node_modules` en lien symbolique (panique), le build se prouve donc par la CI ; `git diff` n'emporte pas les fichiers neufs, à copier à la main ; les tests unitaires locaux demandent les variables factices de la CI (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`), sans elles 8 fichiers tombent à l'import.
- 14/11 · M155 (photos) · `npm run demo:fiches` ne tourne plus depuis le lot 1 : Node lit `scenarios.ts` sans compilation et ne résout pas les imports `@/…` (le JSON des jeux de photos). Contourné en lançant le script par `jiti` avec l'alias `@` → `src` ; à réparer dans le script avant le prochain jeu. Seule la fiche du scénario dont les photos changent se recommite (les autres ne diffèrent que par leur date de fabrication).
- 14/11 · M155 (photos) · Les photos du bien vendeur d'un dossier de démo sont COPIÉES dans le stockage à la remise à zéro : un jeu remplacé ne se voit sur un dossier qu'après une nouvelle remise à zéro, alors que les fichiers de `public/demo/photos` sont servis tout de suite. Pour prouver un jeu sur l'essai : remise à zéro avec le compte e2e, puis la page Bien vendeur, `expectPhotosLoaded` à 6.
- 14/11 · M155 (photos) · Des images générées par IA se regardent en grand ET par zones agrandies : les défauts trouvés ne se voyaient pas en vignette (une prise australienne, des volets à l'intérieur des pièces, une terrasse quatre fois trop grande pour l'annonce, un faux texte sur les livres et les fours).
- 14/11 · M155 (photos, second lot) · Des jeux de photos livrés en deux envois : sans garde, la démo branchait un dossier dès sa première photo. La règle « un jeu ne s'affiche que complet » (les vues de sa fiche) laisse ranger un envoi partiel sans rien montrer ; quatre noms envoyés différaient de la fiche (`05-salle-de-bains`, `04-suite-parentale`) : la fiche gagne, et un test refuse désormais tout fichier qui n'est pas une vue de sa fiche. Suite e2e complète : 28 sur 28 au premier passage, 37 min.

- 17/11 · M157 · Le premier vrai appel à une API d'un partenaire : garder au journal, dès le
  premier jour, ce qu'elle a rendu (statut HTTP, code et message d'erreur, noms des champs d'une
  réponse inattendue, jamais une valeur ni la clé). Sans ce détail, « unavailable » ne disait rien ;
  avec lui, trois appels ont suffi à trouver deux écarts au contrat (un champ refusé, `statut` au
  lieu de `etat` et des noms en camelCase). L'appel se fait depuis le serveur de l'essai, par un
  petit script Playwright avec le compte de démo e2e (la clé n'est que dans Vercel).

- 17/11 · M158 · Une API d'un partenaire dont la réponse n'est pas documentée se lit d'abord par
  une sonde temporaire, sur l'essai seulement et réservée à l'agence de démonstration (la clé n'est
  que dans Vercel) : trois passages ont suffi pour trouver les vraies routes
  (`/dossiers/{id}/bien?type&pieces&surface`, `?vue=` ignoré) ; la sonde a été retirée de l'essai
  aussitôt, jamais dans `main`. La vraie réponse, fictive, sert ensuite de jeu d'essai des tests.
- 17/11 · M158 · Un appel lent à un service extérieur ne se fait jamais dans le corps d'une page :
  « Avant le rendez-vous » attendait Academia (jusqu'à 2 × 8 s) avant de s'afficher, ce qu'aucun
  test ne voyait ; le bloc se lit dans sa propre limite (`Suspense`), prouvé par un rendu en flux
  (`react-dom/server.edge`) avec un service qui ne répond jamais.
- 17/11 · M158 · Un remplacement de texte par script échoue sans rien écrire quand Prettier a déjà
  reformaté le passage (une signature passée sur plusieurs lignes) : relire le fichier avant.
- 17/11 · M158 · Durées : suite e2e complète 39 min (28 sur 28), les sept specs qui passent par
  « Avant le rendez-vous » 24 min ; relecteur une passe, 3 min.
- 19/11 · M161 · Un composant serveur ne doit rien écrire pendant son rendu, même « en passant »
  (l'état d'une demande relu chez Academia, un lien renouvelé) : le relecteur l'a vu, la règle de
  CLAUDE.md le refuse ; l'écriture passe par une action, déclenchée une fois à l'ouverture par un
  petit composant client (`RenewLinkOnOpen`).
- 19/11 · M161 · Une relecture en échec ne se lit jamais comme une attente : un 429 ou un 503 pendant
  qu'Academia prépare le dossier disait « 20 à 60 secondes » et écrivait au journal toutes les 5 s.
- 19/11 · M161 · Sans DOM dans les tests, une cadence (toutes les 5 s, 24 fois au plus) se prouve en
  sortant sa logique du composant (`startAcademiaRefresh`) et en avançant des minuteries simulées
  (`vi.useFakeTimers`).
- 19/11 · M161 · Un fichier « use server » n'exporte que des actions : une fonction pure qui y était
  (le message du plafond) doit vivre dans un service à part.
- 19/11 · M161 · Prettier écrit les espaces insécables en clair (« \u00a0 » devient le caractère) :
  un remplacement par script qui cherche l'échappement ne trouve plus rien.
- 19/11 · M161 · Durées : suite e2e complète 37 min (27 sur 29, deux échecs de connexion du compte de
  test verts au rejeu en 3,8 min) ; relecteur 3 min ; l'essai de Jean-Guy dans Start Academy, dossier
  neuf prêt en 17 s chez Academia.
- 19/11 · Correctifs 161 · Des exemples d'API qui ne montrent pas tout ne prouvent pas un lecteur :
  ceux de Laurent n'avaient ni « chantier_ouvert » ni la rue inventée dans un permis, et nos tests
  passaient ; le relecteur a lu les `enum` des schémas eux-mêmes. Lire les valeurs permises du
  schéma, pas seulement l'exemple, et écrire un test par valeur que le code traduit.
- 19/11 · Correctifs 161 · Un contrôle de schéma maison (`json-schema-check.ts`, sans dépendance)
  suffit aux tests s'il refuse tout mot-clé qu'il ne lit pas : sinon une réponse passerait sans être
  vérifiée.
- 19/11 · Correctifs 161 · `supabase db query --linked` est refusé en mode agent (« Confirmation
  required ») ; une lecture passe par `--remote --read-only`.
- 19/11 · Correctifs 161 · Le contournement de la protection de l'essai se lit dans
  `E2E_VERCEL_BYPASS` (`.env.e2e.local`), à côté de `E2E_BASE_URL` ; sous un autre nom, la boucle
  d'attente du déploiement tourne dix minutes sur « Protected by Vercel Authentication ».
- 19/11 · Correctifs 161 · Avant de changer ce qu'un instantané déjà enregistré montre au Live,
  compter en base ceux qu'il touche (ici 0 sur 2) : un écran retiré en plein Live décalerait
  « Reprendre ». Durées : les trois specs Academia 3,6 à 4,4 min ; relecteur 2,7 min.
- 19/11 · Ouverture d'Academia · Ouvrir un interrupteur à « toutes » ouvre aussi l'agence des
  tests automatiques, qui est une vraie agence : l'e2e aurait pu appeler l'API réelle. Avant
  d'élargir un accès, chercher quelles specs tournent sur une vraie agence et la fermer à part.
- 19/11 · Ouverture d'Academia · Un texte validé par la juriste se relit contre le code avant d'être
  publié : « une référence sans signification » datait du contrat du 14/11, et le champ avait été
  retiré le 17/11 ; le relecteur compare le texte publié au texte validé, mot pour mot, par programme.
- 19/11 · M162 · Un PDF se juge sur le vrai PDF, page par page : Chrome (`page.pdf`, média « print »)
  puis pdf.js dans Chromium pour les images (aucun outil sur le poste) ; une planche de toutes les
  pages (`planche.mjs`) montre d'un coup les pages à moitié vides. Garder le dossier mené
  (`M162_KEEP`) et réimprimer le même (`M162_ID`) en 15 s donne un avant et un après comparables.
- 19/11 · M162 · Le serveur local (`.env.local`) parle à une base locale, pas à celle de l'essai :
  pour imprimer un vrai dossier, déployer sur l'essai et réimprimer ; une passe complète prend
  environ 5 min (déploiement compris).
- 19/11 · M162 · `break-after: avoid` ne retient pas un titre dans une colonne flexible de Chrome :
  le titre et le premier bloc dans un même groupe `break-inside-avoid` le font. Un grand bloc
  insécable laisse une demi-page vide : ne garder insécable que sa tête (titre et frise), le tableau
  qui suit répète son en-tête de lui-même.
- 19/11 · M162 · Une correction « pour l'impression » se pose en `print:` : le relecteur a vu que
  l'élargissement des anneaux et le tableau changeaient aussi l'écran et le lien public. Le test
  des positions du dessin sans `paper` garde le Live tel qu'il était.
- 19/11 · M162 · Une branche rebasée ne se repousse pas sous son nom (refus « fast-forward ») : nouvelle
  branche `-v2` (M98). Durées : suite e2e complète 42 min (30 sur 30) ; relecteur 2 min.
- 18/11 · M159 · Le faux client Supabase (`fake-supabase`) répond selon la DERNIÈRE table de la
  chaîne : trois lectures lancées ensemble (`Promise.all`) reçoivent toutes la réponse de la dernière
  et un garde passe par accident ; dans une action testée ainsi, les lectures gardées se font l'une
  après l'autre (ou le test prend un faux client qui répond par table).
- 18/11 · M159 · Une colonne `updated_at` n'est pas forcément tenue : celle de `subject_properties`
  n'avait ni déclencheur ni écriture par le code (seules les tables des diagnostics et de la
  copropriété la posaient) ; le relecteur l'a vu en lisant l'upsert. Avant de bâtir une règle sur
  une date, vérifier QUI l'écrit (déclencheur dans la base, ou le code).
- 18/11 · M159 · Une spec e2e qui lance le Live attend la fin du préchargement des photos
  (`[data-photos-preloaded="true"]`) avant « Démarrer la présentation », sinon le clic ne fait rien ;
  et une remise à zéro dans un `finally` part d'une page qui a le menu (`/builder`), jamais de la
  scène du Live, sinon son échec masque l'erreur d'origine.
- 18/11 · M159 · Une capture de l'écran fautif, prise dans la copie figée de la spec juste avant
  la mesure (`page.screenshot`), a montré en une passe le débordement (la cinquième case des risques
  sous la barre à 1024 × 700) que la capture d'échec, prise après la remise à zéro, ne montrait pas.
- 18/11 · M159 · Durées : suite e2e complète 48 min (26 sur 29, trois aléas verts au rejeu en
  9,9 min) ; la spec du quartier 1,7 min ; relecteur 5 min puis 1,3 min sur le delta ; gardien-sql
  2 min puis 0,5 min.
- 18/11 · M160 · Un lien posé sur un texte déjà cherché par les specs change ce qu'elles trouvent :
  `getByRole('link', { name: 'Ouvrir le dossier' })` attrapait aussi le nom du vendeur, dont le
  libellé accessible commence pareil (« Ouvrir le dossier de … ») ; viser un repère (`data-testid`)
  plutôt qu'un nom qui peut se répéter. Un rendu statique (`renderToStaticMarkup`) ne garde pas
  l'ordre des attributs qu'on croit : chercher l'attribut dans la balise (`[^>]*`), pas à une place.
- 18/11 · M160 · Durées : suite e2e complète 46 min (28 sur 29, un aléa vert au rejeu en 1,4 min) ;
  relecteur une passe, 1,6 min.

- 20/11 · M163 A · Essai très chargé : la suite complète a pris 1 h 12 (`carte-academia`
  18 min) et 8 specs sont tombées sur des remises à zéro de la démo de plus de 3 min ou des pages
  à plus de 45 s ; 7 vertes au rejeu, `demo` rouge deux fois à deux endroits différents (partie
  acquéreurs, hors mission), puis verte rejouée seule (6,8 min). Deux échecs à des étapes
  différentes sur un essai lent pointent l'essai, pas le code ; un troisième passage seul tranche.
- 20/11 · M163 A · Deux défauts de la spec, pas du produit, au premier passage : un repère de test
  (`study-chapter-title`) porté aussi par le résumé, et un `data-testid` posé sur le corps de la
  page alors que le titre est dans le bandeau. Viser une page par `[data-study-page="…"]` puis son
  titre.
- 23/11 · M163 C · Chercher un montant interdit (l'analyse du conseiller) dans une page par ses
  chiffres donne de faux rouges : dans la démo, l'analyse de Mme Garcia (740 000 €) et celle de
  M. Lefebvre (1 690 000 €) sont aussi des prix de concurrents. Le chercher hors des pages qui
  listent les concurrents, et prouver la charge par un test unitaire avec un montant piège
  (987 654), posé aussi sur la colonne figée de la ligne que le chargeur lit
  (`frozen_advisor_analysis`).
- 23/11 · M163 C · Un dossier e2e dans le scratchpad peut être vidé par un nettoyage du système
  (le 23/11, `.git` et `supabase/.temp` partis) : `git worktree prune`, en recréer un, `npm ci`,
  copier `.env.e2e.local` ET les fichiers de `supabase/.temp` du dépôt (`project-ref`,
  `linked-project.json`…), sans quoi le nettoyage de fin de passage échoue (« dépôt non lié »)
  alors que les specs passent.

- 23/11 · Correctifs 163 · Chaque passage de l'e2e de l'Étude remet la démo à zéro : les dossiers
  changent d'identifiant. Un générateur de PDF qui garde des identifiants d'avant tombe sur « Page
  introuvable » : relire les identifiants en base juste avant d'imprimer.
- 23/11 · Correctifs 163 · Le compte de démo des tests n'est pas dans l'agence de démo de Jean-Guy
  (deux agences `is_demo`) : ses dossiers ne s'ouvrent pas avec lui, on imprime ceux du compte des
  tests, dans le même état (le quartier coché par l'écran).
- 23/11 · Correctifs 163 · Une coupure d'Internet du poste pendant la suite complète (1 h 24) a fait
  20 rouges sur 32 (`ERR_INTERNET_DISCONNECTED`, `ERR_NAME_NOT_RESOLVED`) ; au rejeu, 18 verts, puis
  `demo` et `live-sans-trou` (4G rapide) verts au troisième passage, seuls, chacun rouge deux fois
  pour deux causes différentes. Lire la cause de chaque échec avant de parler de défaut.

- 23/11 · E2E, photos du stockage · Dès qu'une route Playwright existe (`page.route`,
  `context.route`), le cache du navigateur est coupé pour tout le contexte : chaque page
  retéléchargerait ses scripts et les photos de la démo. Pour remplacer quelques adresses sans
  toucher au cache, l'interception passe par le protocole de Chromium (`Fetch.enable` avec un
  motif d'adresse, une session par page, `tests/e2e/test.ts`). Toutes les specs importent `test`
  de `./test` ; une spec qui vérifie les photos elles-mêmes écrit `test.use({ realPhotos: true })`.
- 23/11 · E2E, photos du stockage · Le trafic d'un passage se lit dans les journaux de Supabase
  (`edge_logs`, `response.headers.content_length`, chemin `/storage/v1/object/sign/project-photos/`),
  filtrés sur la fenêtre du passage et sur le navigateur des tests (« Windows NT 10.0 … Chrome/153 »,
  celui de Playwright) ; les réponses de la base n'ont pas de taille dans ces journaux. Un passage
  complet dure 43 minutes : il se lance en tâche de fond depuis une copie de travail à part, pour ne
  pas bloquer le dépôt.

- 24/11 · Lancement 9 · Mesurer avant de coder a trouvé un défaut que personne ne voyait : trois
  appels à la fois, 14 à 16 s par appel de huit annonces et dix critères, donc trois vagues et plus
  que le délai de 30 s pour une recherche de 60 annonces — les dernières restaient « non lues ».
  Huit appels ensemble : 15,9 s, aucun refus. La mesure tourne par la configuration de Vitest de
  `missions/L9-essais/`, qui importe la vraie consigne de `src/` : ce qui est mesuré est ce qui
  part en production. Durées : relecteur 7 à 12 min par mission (trois missions), une spec e2e de
  la fiche 45 s à 8 min.

- 25/11 · Lancement 11 · Sur un compte réel, un acquéreur de test ne retient JAMAIS un vrai mandat
  de l'agence : sa visite « faite » reste comptée sur la carte du Suivi de ce mandat même après
  l'archivage de la fiche, et rien à l'écran ne l'annule. Lui donner des critères qui ne
  correspondent qu'au dossier TEST, ou décocher les vrais mandats avant « Retenir la sélection ».
- 25/11 · Lancement 11 · Un dossier TEST conclu ne s'archive plus depuis l'écran (« Supprimer le
  dossier… » n'existe que sur un dossier en cours, M93). Pour un parcours de test sur un compte
  réel : convenir AVANT avec Jean-Guy du retrait par la base, ou s'arrêter avant « Conclure ».
- 25/11 · Lancement 11 · Dans le Chrome piloté, `element.click()` ne déclenche pas tous les
  boutons (« Lancer devant le vendeur », le lien « Terminer le rendez-vous ») : un vrai clic aux
  coordonnées, après une capture. « Terminer le rendez-vous » est un lien, pas un bouton.
- 25/11 · Lancement 11 · Une photo noire dans une galerie n'est pas forcément un défaut
  d'affichage : lire le poids du fichier (5 Ko pour 1 024 px de large : elle est noire à la source).
- 25/11 · `npm test` sans `NEXT_PUBLIC_SUPABASE_URL` : 12 fichiers tombent à l'import (« Missing
  required environment variable »), les autres passent. Lire la liste des FAIL avant de chercher
  un défaut ; avec la variable (comme la CI), 463 fichiers verts.

- 25/11 · Lancement 3 (suite) · Le fournisseur de la recherche (Stream Estate) rend un même bien
  sous des annonces différentes d'une recherche à l'autre : ne jamais reconnaître un bien du
  marché par sa seule annonce. Son identifiant (`property.uuid`) est gardé dans le `snapshot`
  d'un bien de sélection, sous `key`, et dans les trouvailles de la veille.
- 25/11 · « La connexion du compte de test a échoué » n'est pas toujours le réseau du poste. Lu
  dans les journaux de Supabase le 25/11 : juste après une remise à zéro de la démo par une spec
  (environ 450 écritures et 60 photos en 30 secondes), la base met dix à vingt secondes à
  répondre à TOUT, même à la lecture d'une ligne (14 h 10, 14 h 13, 14 h 51), et une minute et
  demie à 11 h (`postgrest_logs` : « Timed out acquiring connection from connection pool »). La
  connexion elle-même avait réussi (`auth_audit_logs`) : c'est la page d'arrivée qui attend,
  l'écran restant sur « / ». C'est la plus petite base de l'offre Pro (`max_connections` 60,
  1 Go) sous la charge des tests : rejouer la spec seule, c'est un aléa. Et c'est la base de la
  production : la suite complète ne tourne que la nuit (règle du 23/11), en journée les seules
  specs concernées. Pour voir un tel moment : `query_logs`, `edge_logs` par tranches de 5
  secondes, `response.origin_time` (moyenne, maximum) et le nombre d'écritures. Quand treize specs
  tombent d'affilée avec le bouton « Connexion… » resté grisé, c'est bien le réseau du poste.
- 25/11 · Une preuve e2e qui attend « la page est rendue de nouveau » (une adresse signée
  neuve) n'est pas sûre : sans nouveau rendu, elle tombe sans défaut. La rendre conditionnelle,
  et garder la preuve ferme dans un test unitaire.
- 25/11 · Le relecteur coupé par la limite d'usage du modèle : le relancer aussitôt sur un autre
  modèle (`model`), avec la même consigne, plutôt qu'attendre l'heure de remise à zéro.

- 25/11 · Lancement 13 · Une erreur du journal vient-elle de la production ? Sa `version` est un
  commit : `git branch -r --contains <version>` ne rend que `origin/essai` pour une ligne de
  l'essai. Côté hébergeur, `get_runtime_logs` avec `environment: production` et
  `level: [error, fatal]` sur sept jours donne la liste propre ; les « Invalid Refresh Token »
  sont des sessions expirées, pas des défauts.
- 25/11 · Un `-g` de Playwright filtre TOUTES les specs de la commande : jouer à part les specs
  qu'on veut entières, sinon elles sont ignorées sans un mot (« 1 passed »).
- 25/11 · Base d'essai · Un module importé par `playwright.config.ts` ou par une spec ne contient
  ni `import.meta` ni `await` au premier niveau : Playwright le compile à sa façon et charge alors
  0 spec, sans erreur lisible. `npx playwright test --list` le prouve sans jouer aucune spec ; un
  test des barrières le fait à chaque passage (`base-des-tests.test.ts`, 37 specs).
- 25/11 · Mission 10 bis · Un localisateur de Playwright se relit à chaque attente : attendre
  « ouvert » sur un localisateur défini comme « pli fermé » échoue toujours après le clic. On
  compte les plis fermés qui restent (`reveal`, `unfoldBuyerSheet`). Dans un pli fermé
  (`<details>`), `toHaveText` et `toHaveCount` passent sur un élément caché, `toBeVisible` et
  `click` non ; `getByRole` l'ignore, `getByText` le trouve.
- 25/11 · Mission 10 bis · Un `<details open={…}>` rendu par le serveur : React ne touche
  l'attribut que si la valeur change. Un pli ouvert à la main reste ouvert après une action qui
  rafraîchit la page ; pour le rouvrir (ou le refermer) de force, changer sa `key`.
- 25/11 · Sur la base d'essai (vide, « Micro »), les specs vont plus vite que sur la base commune :
  `demo` 6,3 min (8 à 9 avant), `parcours` 3,2 min, les huit parcours de `presentation-directe`
  6,2 min. La première remise à zéro part d'une démo vide (« Préparer ma démo »), que l'aide
  `resetDemoByScreen` sait faire. Les dix specs adaptées à la fiche repliée sans pouvoir les jouer
  sont passées du premier coup : deux contrôles à froid avaient précédé (aucun repère lu par une
  spec n'avait disparu du code, aucun texte retiré n'était encore attendu).
- 25/11 · La suite complète au premier plan, par tranches (un appel de terminal est borné à dix
  minutes) : onze tranches de trois à six minutes, 40 minutes en tout sur la base d'essai.
  `langue-du-vendeur` reste un aléa, base d'essai comprise (le passage du Live en anglais par
  « Réglages ») : vert au rejeu.
- 25/11 · Dans le Chrome de Jean-Guy, `resize_window` ne prend effet qu'après quelques secondes,
  et pas sur un onglet neuf (page interne du navigateur) : ouvrir d'abord la page, redimensionner,
  attendre, puis relire `window.innerWidth` et `innerHeight` avant toute mesure ou capture ; la
  hauteur demandée est celle de la fenêtre, barres comprises (65 px de moins pour la page). Une
  capture prise « réduite » s'enregistre réduite : pour un fichier, la prendre à l'échelle 1.
- 25/11 · Capturer une vraie fiche pour le dépôt (celle des Mercier) : flouter AVANT de capturer —
  une feuille de style glissée dans la page, retirée ensuite — le téléphone, la phrase de la
  recherche et ce qui parle d'une autre personne, puis couper le menu (`sips -c … --cropOffset`) ;
  mesurer par des nombres (hauteurs, comptes, repères), jamais en relevant le texte de la fiche.
- 26/11 · Refonte, lot A · Une colonne `sticky` est un monde à part : la feuille qui en déborde
  (`z-50`) y reste enfermée, et tout élément positionné de la page, venu après dans le document,
  se peint dessus — photos (`relative`), barre « Enregistrer » (`z-40`). Le défaut ne se voyait
  sur aucune page vide ni à la largeur de l'ordinateur : il a fallu une page avec des photos sous
  la feuille. Remède : donner son rang à la colonne seulement pendant que la feuille est ouverte
  (`md:has-[[role=menu]]:z-[45]`) — un rang permanent aurait fait passer sous elle les menus
  « … » des cartes de gauche.
- 26/11 · Refonte, lot A · Une preuve se joue d'abord ROUGE : la première version de la spec de
  tablette, écrite pour le bloquant, passait sur le code d'avant la correction (sur la fiche du
  bien, la barre « Enregistrer » ne touche pas la feuille : 13 px d'écart mesurés). Une sonde
  posée dans la page au rang de son contenu (`position:fixed; inset:0; z-index:40`), puis
  `elementFromPoint` sur trois points de chaque entrée, ne dépend plus de ce que la page montre
  ce jour-là : rouge avant, verte après.
- 26/11 · Refonte, lot A · Le menu change sous toutes les specs (elles passent par le compte du
  conseiller pour remettre la démo à zéro) : la suite complète, 37 parcours, en sept tranches de
  4 à 6 minutes, 36 minutes sur la base d'essai ; trois passages dans la soirée (avant la
  relecture, les specs touchées après, puis tout sur le code final), aucun aléa.
- 26/11 · Refonte, lot A · Une seule navigation dans le document, rendue autrement par le CSS aux
  trois tailles (`flex`, `hidden md:flex`, `hidden xl:flex`), garde un seul repère par entrée :
  les specs comptent les liens visibles (`getByRole` ignore ce qui est caché). Deux menus (un par
  taille) auraient doublé les repères et cassé le mode strict de Playwright.
- 26/11 · Refonte, lot A · Capturer une page entière avec un menu fixé en bas : agrandir la
  fenêtre à la hauteur du document, puis une capture ordinaire — `fullPage` laisse la barre fixée
  au milieu de l'image. Pour montrer un écran à la charte d'une autre agence sans toucher aux
  données : poser dans la page les jetons que l'application poserait (`--color-brand…`,
  `--font-sans`), lus en base, et le dire dans le nom du fichier.
- 26/11 · Refonte, lot A · Un test qui lit le texte d'un fichier source casse au premier
  remaniement (`welcome.test.ts` cherchait `{ href: '/bienvenue', label: 'Aide'` dans le
  service) : prouver le comportement (`NAV_ITEMS`, `accountMenuFor`), pas l'écriture.
- 26/11 · Refonte, lot B · Quand seule l'adresse change (`?personne=`), React garde l'état des
  composants qui restent à la même place : le geste ouvert pour une personne (le message préparé,
  « J'ai relancé ») restait sous le nom de la suivante. Une liste et son détail sur la même page :
  une `key` par personne sur le détail, et jamais le rang pour clé d'une tâche. La preuve e2e :
  marquer le nœud du détail (`data-probe`), choisir quelqu'un d'autre, le repère doit avoir
  disparu — sans la clé, React réemploie le nœud et le repère reste.
- 26/11 · Refonte, lot B · Une attente écrite en regardant une démo déjà utilisée ment : la veille
  au soir la famille Moreau avait deux choses à faire, trois sur la démo remise à zéro que joue la
  spec. Lire l'écran APRÈS une remise à zéro avant d'écrire l'attente, et compter sur l'écran
  (« autant de lignes que le nombre annoncé ») plutôt que figer un nombre.
- 26/11 · Refonte, lot B · `expectNoHorizontalScroll` se joue aussi geste OUVERT : c'est le
  message préparé d'une relance (un lien de 70 caractères dans un paragraphe
  `whitespace-pre-line`) qui faisait défiler le téléphone de 219 px, pas la page au repos.
  `break-words` sur tout paragraphe qui peut porter un lien.
- 26/11 · Refonte, lot B · Un seul bouton plein, c'est aussi les gestes ouverts : un panneau
  ouvert dans une carte qui ne mène pas l'écran apportait son propre bouton plein (« J'ai
  relancé »). Le style du bouton qui conclut se décide comme celui qui ouvre
  (`taskConfirmClass`), et la spec compte les pleins panneaux ouverts.
- 26/11 · Refonte, lot B · Une mise en page qui dépend d'un état tenu par un composant enfant (un
  geste ouvert qui doit prendre la largeur) : l'enfant pose un repère (`data-task-open`), le
  parent le lit en CSS (`has-[[data-task-open]]:`), sans état partagé.
- 26/11 · Refonte, lot B · Sans `loading.tsx` (refusé, M128), un lien qui relit la page au serveur
  ne dit rien pendant une seconde : `useLinkStatus` (Next 16), dans un petit composant client
  posé DANS le lien, rend tout de suite le contour de la ligne choisie.
- 26/11 · Refonte, lot B · Les captures d'un lot se prennent sur une démo remise à zéro (les specs
  qui viennent de tourner y laissent des messages préparés, des relances notées) : un script hors
  du dépôt rejoue « Remettre ma démo à zéro » par l'écran, et refuse toute autre adresse que
  l'essai. Regarder aussi la tablette en portrait (768 px) : le détail y est deux fois plus
  étroit qu'en paysage, et c'est une vraie taille d'iPad.
- 26/11 · Refonte, lot B · « Le Live sans trou » sur la 4G rapide : rouge deux fois de suite à la
  même étape (après « Valider », l'écran suivant n'arrivait pas en 60 s), juste après des
  déploiements de l'essai, puis vert au troisième passage sur les deux réseaux ; aucun fichier du
  Live touché, journal d'erreurs vide. Le dire tel quel : deux rouges, un vert, la cause non
  établie.
- 26/11 · Refonte, lot C · La démo n'est pas « vide » pour une personne : les Keller ont une
  sélection en cours de trois biens, et un mandat qui leur correspond passe avant leurs biens de
  la veille. Une spec qui suppose « 0 retenu sur 3 » ou « la veille en première tâche » tombe dès
  la mise en place. Regarder l'état réel de la personne sur une démo neuve avant d'écrire, et
  mettre la démo dans l'état voulu PAR L'ÉCRAN, comme le ferait le conseiller.
- 26/11 · Refonte, lot C · Un écran pensé pour un cas « propre » (une sélection vide) doit être
  regardé dans le cas « plein » : sélection complète, le parcours s'arrêtait avant de montrer le
  premier bien. C'est la capture d'échec de la spec qui l'a montré.
- 26/11 · Refonte, lot C · `toHaveText` lit le texte caché : un élément qui porte deux écritures
  du même mot, une par taille d'écran (`md:hidden`, `hidden md:inline`), se lit avec
  `{ useInnerText: true }` — `locator('visible=true')` garde l'élément, pas son texte visible.
- 26/11 · Refonte, lot C · Mesurer que les gestes TIENNENT dans l'écran (`y + hauteur ≤ hauteur
de la fenêtre`), pas seulement qu'ils existent : sur ordinateur, « Écarter » et « Proposer »
  étaient 19 px sous l'écran. Une hauteur qui dépend de l'écran s'écrit avec lui
  (`clamp(180px, calc(100dvh - 490px), 410px)`), pas en comptant sur un rétrécissement flex.
- 26/11 · Refonte, lot C · Une barre fixée en bas avec des marges négatives suppose la marge de
  la page : 4 px de trop sur téléphone. Les deux gardes du lot A (une barre du bas tient compte
  du menu ; « biens retenus » est refusé) ont attrapé le nouvel écran dès le premier `npm test`.
- 26/11 · Refonte, lot C · Un geste qui bascule (retenir / retirer) branché sur une touche du
  clavier se joue deux fois si la touche est répétée avant le rendu : le second appel défait le
  premier. Pour un geste « un sens seulement », écrire l'ajout seul (jamais la bascule), et un
  verrou synchrone (`useRef`) devant un appel au serveur.
- 26/11 · Refonte, lot C · Après une action serveur qui revalide, la page courante se relit : dans
  une liste et son détail, la tâche qui portait le détail peut disparaître, et le détail passer à
  la personne suivante en plein geste. Un détail que ses propres gestes peuvent vider de sa liste
  se tient par L'ADRESSE (`?personne=…&biens=1`), jamais par la liste : c'est le relecteur qui l'a
  vu (écarter le dernier bien de la veille faisait disparaître le parcours, « Annuler » avec lui),
  la première réponse — mener ailleurs à la fin — ne couvrait qu'un des chemins.
- 26/11 · Refonte, lot C · Un commit poussé sur `essai` peut ne déclencher aucun déploiement
  (Vercel, 07 h 10) : si `/api/version` ne bouge pas en quatre minutes, lire la liste des
  déploiements avant d'attendre plus ; un commit vide relance.
- 26/11 · Refonte, lot C · Un geste qui a l'air fini (« Proposer ») mais ne change que la mémoire
  de l'écran perd son travail sans rien dire au premier lien suivi. Trois choses ensemble : dire
  que ce n'est pas enregistré, offrir l'enregistrement tout de suite (en contour), demander avant
  de quitter (`useLeaveConfirm`, dans l'écran).
- 26/11 · Refonte, lot C · Le second toucher d'un double toucher tombe sur ce qui vient
  d'apparaître sous le doigt : le bien suivant (un second « Proposer »), une raison d'écarter (au
  hasard). Un court silence après l'arrivée (0,4 s, `data-ready` pour que la spec attende comme la
  main), et le bouton qui annule à la place exacte de celui qui ouvre. `dblclick()` de Playwright
  le prouve.
- 26/11 · Refonte, lot C · Comparer la PLACE de deux boutons (« Garder » où était « Écarter ») a
  trouvé un défaut que rien d'autre ne voyait : sur ordinateur, les raisons ouvertes dans le flux
  poussaient les gestes sous l'écran. Ce qui s'ouvre au-dessus d'un geste s'ouvre par-dessus
  (`absolute`, `bottom-full`), sans rien déplacer.
- 26/11 · Refonte, lot C · Les nombres d'une maquette sont une règle : « 4 nouveaux biens » sur la
  ligne, « Bien 1 sur 4 » dans le détail. Le parcours montrait aussi les biens de l'agence
  (« Bien 1 sur 4 » pour « 2 nouveaux biens ») ; relire les maquettes côte à côte, pas une à une.
- 26/11 · Refonte, lot D · `supabase db query` (sortie JSON) rend une ligne de la base dans une
  chaîne : ses guillemets y sont échappés (`\"fields_to_verify\":[\"name\"]`). Une expression
  qui attend `"name"` ne trouve rien et l'assertion compare une chaîne vide ; lire avec `\\?"`, ou
  décoder la sortie.
- 26/11 · Refonte, lot D · La limite d'un modèle (Fable) arrête la session entière, pas seulement
  l'agent qui l'atteint : rien n'a bougé de 11 h 15 à 17 h 10, jusqu'à « relance avec opus ». Le
  relecteur se lance alors sur Opus (`model: "opus"`), et le chef le dit dans le rapport.
- 26/11 · Refonte, lot E · Ranger un bloc dans un pli fermé (`<details>`) casse en silence ce qui
  y menait : une ancre (`#acquereurs`) fait seulement défiler la page, sans ouvrir le pli (Next 16) ;
  `getByRole` ne trouve plus un groupe caché ; `expectOneFilled` ne voit plus le contenu du pli.
  Une adresse qui l'ouvre (`?tout=1`) règle les trois ; chercher toute ancre, tout lien et toute
  spec qui touchent le bloc déplacé avant de pousser.
- 26/11 · Refonte, lot E · Une liste qui reprend les tâches d'un autre écran reprend son ORDRE
  (les lignes du bloc d'« Aujourd'hui ») au lieu de les retrier : retrier par `sortDueTasks`
  perdait la règle de M145 B (la relance qui porte l'argument en tête), et le bouton plein
  changeait de carte.
- 27/11 · Refonte, lot F · `projects.updated_at` ne dit pas quand un dossier a été travaillé :
  saisir le bien, retenir un concurrent ou décider le prix écrivent dans d'autres tables. Pour
  « modifié dans les 14 derniers jours », prendre la plus récente des dates du dossier et de ses
  parties ; la spec ne le voyait pas, ses dossiers étant créés le jour même (trouvé par la
  relecture).
- 27/11 · Refonte, lot F · Les tests unitaires ont tourné 14 minutes au lieu de deux sur une machine
  surchargée (des processus de test qui ne démarrent pas, des délais de 5 s dépassés) : onze échecs
  sans rapport avec le code, tous verts au rejeu. Un lot d'échecs éparpillés dans des fichiers non
  touchés, avec « Timeout waiting for worker », se rejoue avant de se lire.
- 27/11 · Refonte, mise en production · Fusionner les lots empilés dans `main` fait un conflit dans
  le tableau de `LANCEMENT.md` à chaque lot (l'état « en production » d'un côté, la section du lot
  de l'autre). Un `git merge … && git commit` enchaîné enregistre alors les marqueurs de conflit :
  arrivé au lot B (réparé tout de suite, le code n'était pas touché). Lire `git diff --name-only
--diff-filter=U` après chaque fusion, et résoudre avant d'enregistrer.
- 27/11 · Refonte · Le Mac s'est endormi pendant la suite de la nuit malgré `caffeinate -dimsu` :
  le parcours en cours a perdu le réseau (`ERR_NETWORK_IO_SUSPENDED`), vert au rejeu le matin.

- 27/11 · Lot A · Les outils d'écriture de Claude Code (Write, Edit, et le texte d'une commande)
  décodent `\uXXXX` en caractère : un échappement `\u00a0` voulu dans un fichier s'y écrit en
  espace insécable brute, et un double antislash en donne deux. Pour poser un échappement, un
  script qui construit l'antislash (`chr(92)`, `String.fromCharCode(92)`), puis relire le fichier
  octet par octet.
- 27/11 · Lot A · Une conversion de texte par script doit laisser le CSS : `@page :first` écrit
  dans un gabarit avait reçu une espace insécable, Chromium jetait la règle et la couverture
  imprimée débordait (2 → 3 pages sur le PDF d'essai du relecteur) ; ni l'e2e ni le banc de l'Étude ne l'ont vu, le
  relecteur oui, par un `page.pdf()` sur la synthèse. Un test garde désormais le CSS.
- 27/11 · Lot A · Convertir des textes : les tests qui normalisent ce qu'ils reçoivent (`plain`,
  `.replace(/[  ]/g, ' ')`) gardent l'espace ordinaire dans leurs attentes ; les titres de
  `describe` / `it` ne sont pas des textes de l'application ; un test qui lit du code source
  (`&& !`, `?? []`) ne se convertit pas ; une vérification négative non convertie devient sans
  objet. Repris fichier par fichier après une première passe trop large (82 fichiers en échec,
  dont la moitié par excès de conversion).
- 27/11 · Lot A · Playwright normalise les espaces quand on cherche un texte (`getByText('…')`,
  `toHaveText('…')`), pas quand on cherche une regex (`getByText(/…/)` lit le texte brut) : une
  regex de spec qui lit nos textes écrit `\s` devant « : ; ? ! ».
- 27/11 · Lot A · L'essai s'est figé de 16 h 30 à 16 h 52 : la remise à zéro de la démo restée à
  « 12 dossiers » sans erreur, la recherche simulée des nouveaux venus muette ; aucun journal
  (base d'essai, Vercel) ne l'a vu ; vert au second passage, sur le même code.
- (03/12, lot B) Une page ouverte avant un déploiement garde l'ancienne version chez Vercel, écran et
  serveur, tant qu'elle n'est pas rechargée : mesuré sur l'essai le 28/11 (une offre signée sans la
  question nouvelle). Un changement de règle au serveur ne protège donc pas une page déjà ouverte :
  on déploie quand personne n'est connecté (`npm run base:qui`), le soir une fois les agences
  ouvertes (CLAUDE.md, 03/12).
- (03/12) Le scratchpad de la session peut être vidé pendant une pause (redémarrage) : les outils de
  l'essai (le worktree, l'attente du déploiement, les tranches de specs, les comptes) se recréent ;
  `git worktree prune` d'abord.
- (03/12) Une migration appliquée aux bases avant que son code soit dans `main` casse le nettoyage de
  l'agence de test des autres branches (`nettoyer-test.mjs` refuse une table qu'il ne classe pas) :
  la même ligne de classement va dans chaque branche qui joue les specs.
- (04/12) Lot H — une spec qui finit sur « la connexion a été perdue » à la remise à zéro de la
  démo, puis échoue sur la page de connexion pour chaque test suivant, c'est le réseau du poste :
  rejouée, 8 sur 8. Aucune spec ne joue la lecture des portails (pas d'extension dans les tests) :
  elle se prouve par des tests unitaires et par l'essai de Jean-Guy sur son agence.
- (04/12) Lot H — le robots.txt de SeLoger interdit `/classified-search?` à une lecture
  automatique (M50) : lire ses recherches passe toujours par des onglets que le conseiller voit
  (M69), jamais par la fenêtre discrète de l'extension, et jamais par un navigateur automatisé du
  chef pour « mesurer ». La base d'essai ne sert pas à essayer les portails : elle n'a que le compte
  de démonstration (Stream Estate simulé) et celui des tests ; Jean-Guy essaie en production.
- (04/12) Lot H, corrections — « SeLoger : aucune annonce lue » venait d'un dossier sans code postal :
  la page de commune de SeLoger sans département est une page d'erreur. Avant de chercher dans le
  lecteur, regarder ce que le portail a reçu (l'adresse ouverte) ; le chef ne peut pas ouvrir
  SeLoger lui-même, c'est l'essai de Jean-Guy qui a tranché.
- (04/12) Lot H2 — un `safeParse` avec `.max()` sur ce que lit l'extension refuse tout le lot dès
  qu'un portail rend plus que prévu (SeLoger : 60 cartes par commune, quatre communes) : tronquer,
  jamais refuser en bloc (bloquant du relecteur).
- (07/12) Lot J — mesurer un portail commence par son robots.txt, lu avec le nom du robot d'ACM :
  Green Acres le sert et permet ses pages de commune (cinq pages lues, deux secondes d'écart) ;
  Maisons & Appartements refuse ce robot, robots.txt compris (403) : sa mesure se fait à la main,
  dans le Chrome de Jean-Guy, jamais en pilotant son navigateur pour passer un blocage. Une page
  de commune sans département dans son adresse appelle la question des homonymes (relecteur).
- (07/12) Lot I — dans le client factice (`fakeSupabase`), `calls` cumule TOUS les appels du client :
  pour lire le dernier `from` ou le dernier `rpc`, `[...calls].reverse().find(…)`, jamais le premier
  trouvé. Une fixture de carte de portail porte le type canonique (`apartment`) : « Appartement »
  est écarté par le filtre des types et le classement rend 0 bien sans rien dire.
- (07/12) Lot I — une mesure qui ne s'écrit que sur une vraie recherche payante (la démo et le dossier
  d'exemple écartés) reste vide sur l'essai : les specs ne paient jamais. Sa preuve est le test SQL,
  les tests des actions sur client factice, et la première recherche de Jean-Guy en production.
  Une tranche de huit specs acquéreur passe les 10 minutes d'un appel : trois ou quatre par tranche.
- (07/12) Relire les portails — l'extension crée ses onglets en arrière-plan, et `chrome.tabs.query`
  par adresse ne voit un onglet qu'une fois son adresse reçue (pas son `pendingUrl`) : toute lecture
  qui suit une ouverture doit attendre les onglets. La première recherche le cachait (Stream Estate
  laissait le temps) ; un chemin plus rapide qu'elle (relecture, recherche sans Stream Estate) le
  révèle. Aucune spec ne charge l'extension : un défaut de ce chemin ne se voit qu'en production.
- 08/12 · Lot K · Un agent qui relit en faisant `git checkout` dans le même dossier de travail déplace le chef avec lui : le commit suivant est tombé sur la branche relue, pas sur la sienne (rien de perdu, la branche remise en place à la main). Dire à chaque agent de relire par `git diff` et `git show <commit>:<chemin>`, sans `checkout` ni `switch`, et vérifier `git branch --show-current` avant chaque commit.
- 08/12 · Lot K · À minuit, le dossier de travail temporaire de la séance a été en partie vidé : les deux scripts d'aide (l'attente de l'essai, la tranche de specs) ont disparu et le worktree de l'essai a perdu son lien (`git worktree prune` puis un worktree neuf). Rien de ce qui compte ne doit vivre seulement là.
- 08/12 · Lot K · La spec `demo` échoue entre minuit et 1 h (2 h l'été) : la démo date la relance par le jour UTC (`PLUS_TARD.md`). Un rouge dans cette heure-là sur « relance prévue aujourd'hui » n'est pas un défaut du code testé : rejouer après 1 h.
- 09/12 · Lot L · Faire du compte des tests partagé un opérateur l'ouvrirait aussi à la lecture des
  notes par l'IA (payante) et à d'autres écrans : des specs de la nuit tomberaient (relecteur). Une
  vue d'opérateur se joue avec son propre compte, opérateur sur l'essai seulement.
- 09/12 · Lot Point marché · L'extension lit la page telle que Chrome l'affiche CHEZ LE
  CONSEILLER : les blocs qu'y injectent ses autres extensions en font partie. Castorus (historique
  des prix) met son abonnement, « 30€/mois », dans chaque annonce ; le lecteur générique « prix … € »
  l'a pris quand le portail ne donnait aucun prix. Un prix absurde en base se cherche d'abord dans la
  page vue dans le Chrome du conseiller, pas seulement dans les pages du dépôt.
- 09/12 · Lot Point marché · L'outil du navigateur refuse de rendre le HTML brut d'une page
  (« Cookie/query string data », données encodées) : une fixture ne sort pas du Chrome de Jean-Guy
  par lui. Ce qu'il rend : du JSON structuré et les attributs courts — le bloc de Castorus en est
  sorti à l'octet (empreinte comparée). Le reste s'assemble de pièces réelles, et se dit tel quel.
- 09/12 · Lot Point marché · Reproduire un défaut avec le code de `main` sans toucher la branche :
  un worktree détaché dans le dossier temporaire, `node_modules` en lien, la fixture copiée, un
  test d'une ligne ; puis le worktree retiré (lien d'abord, `git worktree remove --force`).
- 09/12 · Lot Point marché · `getByText('2/2')` d'une galerie trouvait aussi « 05/12/2026 » (le
  texte contient « 2/2 ») : un compteur de photos se cherche avec `{ exact: true }`.

## La base

- 29/10 · `npx supabase db push --linked` est refusé par la garde de permissions de Claude Code (lu comme
  un déploiement). C'est Jean-Guy qui l'applique, dans un terminal, après le rapport du gardien-sql et
  l'accord donné ici.
- 01/10 · Une migration verte en local sur base vide n'est pas vérifiée : compter sur la vraie base avant,
  prédire après, et la transaction doit pouvoir annuler.
- 08/11 · M145 B · `migration up --local` refuse quand l'historique local est désaligné : la seule
  migration de la mission se joue en local par `docker exec -i supabase_db_acm-studio psql … <
fichier`, puis son test SQL. `npm run gen:types` sur une base locale incomplète produit un diff
  faux : générer par `gen types typescript --schema public --linked`, puis retirer l'en-tête
  `__InternalSupabase`. Appliquée par le chef sur l'ordre de Jean-Guy (`db push --linked --yes`),
  après `migration list`, la sauvegarde et le comptage prédit, conforme.
- 08/11 · M145 B · Le bloquant du relecteur venait d'une règle juste sur le papier (« une relance
  fait revenir la ligne ») et fausse à l'usage : la ligne revenait le jour même de la relance.
  Écrire, pour chaque règle « fait revenir », le scénario du lendemain du geste.
- 29/10 · Réécrire une fonction dans une migration : le gardien-sql diffe contre la version posée
  par la migration précédente (`chiffres_justes.sql` pour `conclude_meeting`) et y a trouvé un
  changement non annoncé du prédicat de statut ; le faire soi-même avant de soumettre.
- 29/10 · Pendant que Jean-Guy applique la migration, le chef continue : code, barrières, commit,
  push de la branche (la CI tourne) et trois passages du relecteur ; seule la fusion dans `essai`
  attend « appliquée ».
- 04/11 · La CLI Supabase 3.0 refuse toute requête sur la base en ligne en mode agent sans
  confirmation (« Confirmation required »). En lecture : `npx supabase db query --remote --read-only
"…"`, sans confirmation. `--linked` est déprécié au profit de `--remote`, et `migration list
--linked` échoue sur la configuration locale : lire `supabase_migrations.schema_migrations`.
- 05/11 · M131 · La CLI Supabase s'est mise à jour seule sur le poste (2.101.0 → 3.0.0, par `npx
supabase` sans version) : `db push` refusait `[inbucket]` (devenu `[local_smtp]`, que la 2.101.0
  refuse à son tour) et `npm run sauvegarde` cassait au comptage (« Unexpected end of JSON input ») :
  hors mode agent, la 3.0.0 rend un tableau dessiné, pas du JSON. Une seule CLI désormais, épinglée
  partout : `npx --yes supabase@3.0.0` (sauvegarde, nettoyage de l'agence de test, e2e, `gen:types`,
  procédure d'effacement) et `version: 3.0.0` dans la CI, avec `--remote`, `--output-format json
--agent no` pour lire, `--read-only` pour compter, `--yes` pour écrire. Le stockage exige encore
  `--experimental`, `db dump` encore Docker lancé, `gen types` n'a plus `--local` (local par
  défaut). Une montée de version se décide, puis se prouve par `npm run sauvegarde` et la CI.
- 30/10 · M120 B · Le gardien-sql a fait trois passages sur la migration (six « à corriger ») :
  une copie cible doit être une copie RETENUE de la même annonce, un bien démarché déjà présent se
  complète sans écraser, et le complément ne pose jamais un mandat à côté d'une collaboration
  obtenue (CHECK de M115). Un miroir de fonction se relit cas par cas contre l'original.
- 30/10 · M120 B · L'état d'hier en base ne se retrouve plus après une remise à zéro de la démo :
  pour vérifier un défaut constaté la veille, demander l'heure du constat et lire le journal
  d'erreurs, avant toute remise à zéro.

- 07/11 · Retrait du dossier « Martin » (avant la M145) : `storage rm -r` sur le dossier d'un projet
  répond « Object not found » ; on supprime fichier par fichier, les chemins lus par
  `storage ls -r`, puis on relit le dossier vide. Le comptage suit les clés étrangères depuis
  `projects` (lues dans `pg_constraint`), plus ce qui se rattache par une clé texte (« Vivre ici »,
  biens écartés, sélections).

- 09/11 · M147 A · Lire les droits du navigateur sur une table : `has_table_privilege('authenticated',
'public.x', 'UPDATE')`. `information_schema.role_table_grants` revient VIDE pour le rôle de la CLI
  en lecture seule (`supabase_read_only_user`) : il ne montre que les droits dont ce rôle est
  bénéficiaire ou accordant. Une lecture vide n'est pas « aucun droit » ; un témoin (une table aux
  droits connus) le dit.
- 09/11 · M147 A · Jean-Guy a resserré la contrainte d'un lien avant l'application : `[^\s]+`
  laissait passer « ? », « # » et un « / » de plus ; le jeton seul (`[A-Za-z0-9._~-]+`). Une règle
  sur une adresse web se juge sur ce qu'elle laisse passer, pas seulement sur ce qu'elle refuse.
- 11/11 · M152 · 0 · Supprimer une table que le code de production écrit encore se fait en deux
  mises en production : d'abord le code sans elle, puis la migration. Avant, lire en base ce qui
  la relie au reste (`pg_constraint` pour les clés et leur `confdeltype`, `pg_trigger`, et les
  fonctions qui la citent par `pg_get_functiondef`, filtrées sur `prokind = 'f'` : la fonction
  échoue sur un agrégat). Les 4 fiches « Vivre ici » restantes étaient des clés `listing:` : aucun
  concurrent ne les touchait.
- 11/11 · M152 · 0 · La migration de suppression : `db push --remote --yes` est passé sans refus de
  la garde de permissions, cette fois. La base locale était en retard (37 tables contre 50) : la
  migration n'y a pas été jouée et les types ont été corrigés à la main ; la CI SQL, qui rejoue tout
  sur une base neuve, a fait la preuve. Le comptage du gardien-sql (une requête valable avant et
  après) s'est vérifié point par point. Une sauvegarde garde aussi le journal d'erreurs : le nom
  d'une table supprimée y reste dans les messages (16 lignes du 07/11), sans son contenu, jusqu'à la
  purge des 90 jours. Durées : architecte 1,7 min, gardien-sql 3,6 min, relecteur 1,6 min, e2e
  complet 27 min par groupes.
- 11/11 · M152 A · Le fake Supabase des tests (`fakeSupabase`) ne distingue pas deux requêtes
  lancées ensemble (`Promise.all`) : la réponse suit le dernier `from` ; deux lectures qui se
  suivent dans une action testée se font l'une après l'autre. Une date posée par le navigateur et
  lue pour un rappel (`listings_checked_at`) se fait poser par la base (déclencheur), sinon une date
  dans l'avenir cache le rappel (gardien-sql). Un `cron.job` se lit en `reset role` dans un test SQL
  joué sous `service_role`. Un retrait sans date propre (`listing_withdrawn`) n'a pas de date :
  `updated_at` n'est jamais une date de retrait (bloquant du relecteur). Gardien-sql 3 min puis
  0,7 min sur la correction ; sauvegarde 2,5 min.

- 11/11 · M152 B · En SQL, `-` se lie avant `#-` : `snapshot #- '{a,b}' - 'title'` se lit
  `snapshot #- ('{a,b}' - 'title')` (« operator is not unique: unknown - unknown ») ; parenthéser et
  typer (`::text[]`, `::text`). La base locale était en retard de vingt migrations : la compter, puis
  `db reset --local` avant de jouer un test SQL neuf. Une lecture sur la vraie base passe par
  `db query --remote --read-only` (sans lui, la CLI refuse en mode agent) ; `db push --remote` exige
  `--yes`, à ne passer qu'après l'accord de Jean-Guy. `npm run gen:types` a rendu un fichier de 1 590
  lignes au lieu de 3 825 : remis tel quel, cause à trouver avant la prochaine migration. Gardien-sql
  2,6 min puis 1,3 min sur le delta ; architecte 3,5 min ; sauvegarde 2 min.

- 12/11 · M151 · Une empreinte de fonction se dit avec sa méthode : `md5(prosrc)` (le corps) et
  `md5(pg_get_functiondef(…))` (la définition entière) n'ont rien de commun ; la prédiction portait
  sur le corps, le premier relevé « après » sur la définition, d'où un faux écart, levé en mesurant
  les deux sur la base locale. Sauvegarde 1 min, vérification par restauration 2 min.

- 17/11 · M157 · La CLI Supabase passe un fichier de migration en transaction IMPLICITE : un
  `lock table` au premier niveau y est refusé (« can only be used in transaction blocks ») ; il se
  pose dans un bloc `do $$ … $$`, où il tient jusqu'à la fin du fichier. Le verrou avant un
  comptage-garde suivi d'un `drop` est nécessaire : un `count(*)` seul n'empêche pas une insertion
  entre les deux (gardien-sql).
- 18/11 · M159 · Une table figée (« jamais modifiée ») qui porte une clé étrangère `on delete set
null` doit laisser passer la seule mise à nul de cette clé, sinon la suppression d'un compte casse
  (gardien-sql, le défaut de la M135 refait) ; et le refus de clés interdites dans un `jsonb` se fait
  à tous les niveaux (`jsonb_path_exists(blocks, '$.**.cle', '{}', true)`, silencieux), pas
  seulement au premier.
- 23/11 · Coupure Supabase · Un 402 (Payment Required) partout, projet marqué « sain » : le
  quota gratuit de trafic sortant est dépassé, pas une panne. Le diagnostic se fait dans les
  journaux (`edge_logs`, `response.headers.content_length` par chemin et par navigateur) : les
  photos signées du stockage téléchargées par l'e2e faisaient deux tiers du trafic (≈ 3 Go en
  11 jours). Les tâches `pg_cron` tournent quand même, seules les requêtes venues de l'extérieur
  sont refusées (`docs/PASSAGE_PAYANT.md`).

- 23/11 · M164 · Dans un test SQL, un refus attendu se prouve en levant l'échec HORS du bloc qui
  attend le refus : `begin perform f(); raise exception 'FAIL'; exception when raise_exception then
null; end;` passe toujours, que la fonction refuse ou non (l'échec, lui aussi P0001, est avalé, et
  tout le sous-bloc est annulé). Forme juste : un booléen posé dans le `exception`, relu après le
  bloc, avec le message attendu (`sqlerrm`). Trouvé par le gardien-sql dans le test de la M104.
- 23/11 · M164 · Docker éteint sur le poste : pousser la branche tôt, la CI SQL rejoue tous les
  tests SQL sur une base neuve en 5 minutes, pendant que le gardien-sql relit. Remplacer un montant
  par recherche dans un test touche aussi les identifiants qui le contiennent (`10411111-…`) :
  relire le diff des lignes retirées. Une fonction remplacée se vérifie après l'application par
  `md5(prosrc)`, que le gardien-sql prédit depuis le fichier. Durées : architecte 8 min, gardien-sql
  12 min, CI SQL 5 min.
- 23/11 · Méthode · Vercel fabrique une prévisualisation pour chaque branche poussée ; son adresse
  se lit sur le commit (`gh api "repos/{owner}/{repo}/deployments?sha=…"`, puis ses `statuses`), et
  elle répond aux tests avec le contournement de `.env.e2e.local` (`/api/version` rend le commit).
  En local, `.env.local` vise la base locale, qui demande Docker : la prévisualisation est le plus
  simple.
- 24/11 · Lancement 3 · La prévisualisation d'une branche n'a ni l'adresse du site
  (`NEXT_PUBLIC_SITE_URL` : les liens publics y pointent vers `localhost:3000`), ni la clé de
  recherche (le bloc « Réglages de la recherche » n'y existe pas) : `demo`, `langue-de-l-acquereur`,
  `parcours` et `fiche-complete` y échouent sans défaut du code. Le local ne les joue pas non plus
  (base locale). Ces quatre specs se jouent sur l'essai, où le chef fusionne sa branche ; les autres
  sur la prévisualisation. Une attente de l'essai par `curl` demande le contournement de
  `.env.e2e.local` : sans lui, la boucle tourne à vide (sept minutes perdues).

- 24/11 · Correctif du règlement de l'IA · Un argument `undefined` disparaît de l'appel d'une
  fonction de la base : PostgREST cherche alors une fonction à un argument de moins et répond
  « Could not find the function … in the schema cache ». `settle_ai_budget` était appelée sans le
  nombre de mentions personnelles pour le classement : depuis le 12/11, aucun classement n'était
  réglé, chaque réservation restait comptée au pire. Les types générés disaient l'argument
  obligatoire, un `as number` l'avait fait taire, et le client factice des tests accepte tout : le
  défaut ne s'est vu que dans le journal d'erreurs de la production. Un argument facultatif part
  toujours, `null` s'il le faut ; et le test compare ce qui part vraiment (`JSON.stringify`).

- 25/11 · Lancement 12 · `npm run sauvegarde` prend désormais 5 min 40 (1 041 fichiers du stockage,
  téléchargés un par un) et s'arrête si la base change pendant qu'elle tourne : la lancer quand
  aucune spec e2e ne tourne. La sauvegarde quotidienne de Supabase (offre Pro) ne prend PAS les
  fichiers du stockage : la nôtre reste la seule copie des photos et des signatures.

- 25/11 · Lancement 11 · Dans une session sans écran, le connecteur Supabase refuse un `delete`
  (« SQL execution was declined ») et laisse passer un `update` par identifiant exact. Pour
  retirer une ligne de test d'un compte réel : archiver ou annuler (réversible) ; l'effacement
  réel reste un geste de Jean-Guy, ou d'une session où il peut confirmer. Une visite « faite »
  ne s'annule pas telle quelle (contrainte `cancelled_not_visited`) : son compte rendu se vide
  d'abord, dans la même écriture.

- 25/11 · Base d'essai · Dans Supabase, la base de la production s'appelle `acm-studio-staging`
  (son nom d'origine). La CLI écrit « · production » après le nom de TOUT projet (sa branche
  principale) : seul le nom compte. `--remote` vise le projet lié au dépôt, `--remote=<référence>`
  un autre ; `db query --read-only` lit comme un rôle en lecture seule, catalogues et
  `auth.sessions` compris ; `projects list --output-format json` rend `{ "projects": [...] }`.

- 25/11 · Base d'essai · Un projet Supabase neuf ne ressemble plus à la production. Depuis le
  30/05/2026 il ne donne plus d'office aux trois rôles de l'application leurs droits sur ce que
  crée une migration, il peut aussi retirer à tous le droit d'exécuter une fonction neuve, et il
  porte sans doute les seules nouvelles clés. Nos migrations comptent sur ces droits d'office
  (aucune ne donne un droit de table au rôle du serveur) : ils se posent AVANT la première
  migration, sur une base vide — ils ne valent que pour ce qui est créé ensuite. `alter default
privileges for role postgres grant execute on functions to public` (sans schéma) rend le
  réglage d'origine de Postgres et supprime la ligne du catalogue : prouvé sur la base locale,
  dans une transaction annulée (`docker exec -i supabase_db_acm-studio psql …`, `begin` …
  `rollback`). Pour lire une page publique sans outil de lecture : l'agent `web-fetch`.

- 25/11 · Base d'essai, le soir même · Le projet neuf était réglé comme la production (les 36
  droits donnés d'office présents, aucun droit global retiré, pas de RLS automatique) : le regarder
  en lecture seule avant de construire a évité toute surprise. `db push --remote=<référence>` n'a
  pas demandé le mot de passe de la base ; la CLI écrit alors « Target: project … (not the linked
  project) ». Les nouvelles clés (« Publishable », « Secret ») marchent telles quelles avec
  `@supabase/ssr` 0.12 et `supabase-js` 2.110 : connexion, `getClaims`, lectures, client du serveur.

- 25/11 · Base d'essai, le soir même · Passer de « Micro » à « Small » : 1 min 55 d'arrêt mesuré
  (19 h 06 min 30 s → 19 h 08 min 25 s), `max_connections` de 60 à 90. La sonde
  (`npm run base:sonde`) tourne en tâche de fond pendant le geste de Jean-Guy et se lit à son
  « ok ». Une longue réponse d'outil qui porte des valeurs (la liste des variables de Vercel) se
  fait lire par un agent qui ne rend que les colonnes utiles : la preuve reste vérifiable
  (identifiants et dates recopiés) et rien de sensible n'entre dans le fil.

- 28/11 · Sauvegarde · `supabase storage cp -r` (CLI 3.0.0) copie un fichier à la fois (`--jobs` vaut
  1), s'arrête net au premier fichier en erreur (« HttpClientError: Decode error (200 GET …) », une
  erreur passagère, environ une photo sur 500 : deux échecs de suite le 28/11 à midi) et refuse
  d'écrire par-dessus un fichier déjà là (« EEXIST: file already exists ») : une reprise retire
  d'abord la copie partielle. Le dossier copié se pose sous la destination, sous son propre nom, et
  une seconde copie s'y fond. Un appel de la CLI coûte environ 3 s, une photo 0,6 s dans `cp -r`.
  La taille enregistrée par le stockage (`metadata->>'size'`) est celle du fichier téléchargé : vu
  sur les 1 062 fichiers de la sauvegarde du 25/11. Le chemin des reprises s'éprouve avec la vraie
  CLI, sur les logos (aucune donnée personnelle) : le test seul n'avait pas vu le refus d'écrire.
- 07/12 · Lot I · Une fonction qui crée une ligne au premier appel puis la complète aux suivants
  (`record_search_mix`) : `insert … on conflict (id) do nothing`, puis `if found then return`, puis
  `select … for update` — deux premiers appels au même instant (un double clic) se rangent sur la
  même ligne au lieu de finir en clé dupliquée (relevé du gardien-sql). La comparaison de l'empreinte
  de la fonction (`md5(prosrc)`) entre l'essai et la production prouve en une ligne que c'est la même.
- 09/12 · Lot L · Un seuil « rien sous trois faits » ne protège pas seul : le gardien-sql a trouvé
  deux fuites qu'aucun test de valeur ne voit — des bornes au jour près (deux fenêtres qui se
  recouvrent isolent un fait) et le total moins les autres agences. Refuser les bornes hors du 1er du
  mois, masquer le total dès qu'une agence est sous le seuil, et le prouver dans le test SQL.
- 09/12 · Lot L · Prouver sur une base hébergée une fonction réservée à la clé de service :
  `db query --read-only` refuse `set role`, et son rôle n'a pas le droit d'exécuter la fonction
  (« permission denied » : c'est la preuve de la fermeture) ; `set role service_role; select …` passe
  sans `--read-only`, avec `--yes`, sur la base d'essai seulement.

## Les rendus

- 07/12 · Espaces perdus · Une coquille à l'écran qui n'est pas dans la source se cherche dans le
  rendu compilé (`.next/server/chunks/ssr/*.js`), pas dans le fichier : « Sur ",30,"jours » y
  montrait le compilateur, et la règle se prouve avec `next/dist/build/swc` sur trois lignes. Une
  espace que Prettier ne garde pas (`{' '}`) n'est pas une correction : l'essayer d'abord sur un
  extrait.

- 05/11 · M129 · `meetingDay()` écrit la date en toutes lettres (« 9 octobre 2026 ») : coupée à cinq
  caractères pour une étiquette, elle donnait « 9 OCT » et « 30 OC ». Une étiquette courte lit une
  date `jj/mm`.
- 05/11 · M129 · `break-after: avoid` sur un titre ne tient pas dans un conteneur flex sous Chromium :
  le titre « 02 » restait seul en bas de page. Une section de fiches commence une page neuve
  (`print:break-before-page`).
- 05/11 · M129 · Le cadre du plus dangereux, en `amber-600`, avait la couleur du tiers « attention » :
  le designer l'a vu sur la planche côte à côte, aucun test. Une couleur qui porte un sens n'en sert
  qu'un. Mesurer qu'une page A4 tient (9 biens : 926 px pour 1 017) se fait sur un rendu imprimé de
  la feuille de style construite, pas à l'œil.
- 25/10 · Un test vert ne dit pas qu'un document donne envie : le testeur produit le PDF et les captures,
  le parcoureur joue le scénario, Jean-Guy et son relecteur produit regardent AVANT l'essai humain.
- 26/10 · Une réponse touchée sur un téléphone peut tomber sur une barre fixée en bas : jamais de bouton
  sous une barre fixe, et le bouton choisi devient plein, les autres en contour.
- 29/10 · Une capture pleine page cache ce qui est sous le pli : les boutons « Enregistrer » et
  « Télécharger le PDF » du courrier étaient invisibles en 1280 × 800 dans un panneau collant, et les
  18 captures étaient « sans défaut ». Le testeur vérifie désormais chaque action principale dans la
  fenêtre sans défiler, et chaque image chargée (M120 B, R1 et R3).
- 29/10 · Une règle de placement qui compare des prix ne garantit rien sur des étiquettes : après
  un correctif « un côté chacun » Jean-Guy a encore vu deux étiquettes chevauchées sur l'essai. La
  règle qui tient compare des largeurs estimées (6,5 px par caractère, ligne de 700 px) sur trois
  niveaux de chaque côté, dans un service pur testé sur le cas exact de l'essai.
- 29/10 · Deux bloquants que la suite verte n'a pas vus, trouvés par le designer sur les rendus et
  par le relecteur : sur téléphone les repères colorés avaient quitté la ligne (`hidden sm:flex`
  emportait le trait avec le texte) ; une annonce disparue sans durée connue se lisait « toujours
  en vente ». Un rendu lu et une relecture à regard neuf restent indispensables.
- 30/10 · M127 B · La figure des trois lignes s'est validée sur une maquette SVG du designer
  (générateur `node`, règle de placement incluse) AVANT le code, puis sur un rendu Chromium de la
  figure réelle (un test écrit le HTML, Playwright le capture, Read le lit) : trois défauts vus
  avant l'essai (étiquettes hors page, flèche partant du trait de la médiane, légende sans la
  flèche). Un rendu lu vaut dix descriptions.
- 30/10 · M127 B · « Ça gêne » du parcoureur sur un détail de données de démo (photos mélangées,
  prix de vente estimé juste avant le prix du vendeur) : à noter, pas à corriger ; la règle de
  l'agence et l'ordre des phrases sont des décisions, pas des défauts.

- 20/11 · M163 A · Le PDF A4 d'un document se mesure sans l'essai : un test écrit le HTML du
  document (fixture Academia de démonstration), relié au CSS de `npm run build`
  (`.next/static/chunks/*.css`), Chromium l'imprime (`page.pdf`) et `rendre-pages.mjs` en fait des
  images. Trois tours de 3 min ont trouvé ce que la maquette ne disait pas : le texte courant à
  10,8 pt au lieu de 9,4 pt (racine à 14 px à l'impression), la page des ventes et celle du
  quartier qui débordaient de quelques millimètres (267 mm sur 271). Mesurer chaque page en
  millimètres (`getBoundingClientRect`, média « print ») permet de caler une estimation de hauteur.
- 20/11 · M163 A · Un résumé qui cite des numéros de page ne peut pas reposer sur une estimation
  seule : la coupe doit être faite par le code (classement coupé à 9 lignes, quartier sur deux
  pages au-delà d'une hauteur estimée) ; l'e2e compare le nombre de pages du PDF de Chromium
  (`/Type /Page`) au nombre de pages du document (`studyPrintedPages`).

- 23/11 · Correctifs 163 · Les pages imprimées se mesurent en émulant l'impression à 794 px de
  large (A4 à 96 points par pouce) : les hauteurs du code (`study-print.ts`) ont été réglées bloc par
  bloc contre ces mesures (attribut `data-mm` de chaque bloc imprimé), à quelques millimètres près ;
  l'espace après le dernier bloc d'une page ne compte pas. Chromium imprime les marges `@page` (« 2 /
  7 »), le navigateur de Jean-Guy non : un numéro de page s'écrit dans la page.

- 23/11 · Correctifs 163 (avis) · Une hauteur estimée au nombre de caractères ne tient ni d'une
  langue ni d'une police à l'autre : des pages sortaient de leur feuille (une seule case du quartier,
  l'anglais), et le PDF gagnait une feuille qui faussait numéros et renvois. Les hauteurs viennent
  maintenant de la géométrie imprimée et de la largeur de chaque caractère par police
  (`print-font-metrics.generated.json`, à refaire par `node scripts/print-font-metrics.mjs` quand une
  police change). `npm run banc:etude` (après `npm run build`, environ 3 min) imprime 8 000 Études
  dans Chromium et échoue si une page déborde : à lancer dès qu'on touche à un bloc de l'Étude
  imprimée. C'est le relecteur qui a trouvé le défaut, en imprimant des Études que la démo n'a pas.

- 23/11 · Correctifs 163 (avis) · Dans l'outil, la charte est posée à la racine : tout le texte
  prend la police de l'agence ; sur le lien public, seuls les titres. Une boucle e2e qui injectait la
  police dans `[data-synthesis]` ne changeait que les titres et ne prouvait rien : le banc joue les
  deux rendus.

- 23/11 · Correctifs 163 (avis) · Pour comparer la production et l'essai sans rien écrire : imprimer
  les mêmes Études avec le compte de démo des tests sur les deux adresses (la base est commune) et
  comparer le texte page à page ; les identifiants se relisent en base après chaque spec, qui remet
  la démo à zéro.

- 25/11 · Lancement 13 · Un document à imprimer (le guide) : le skill `print-html-pdf` demande
  Playwright pour Python, absent du poste ; le Playwright du dépôt fait le même travail avec les
  mêmes réglages (format en mm, fonds imprimés, marges à zéro), sans rien installer
  (`scripts/guide-pdf.mjs`). Les polices embarquées du dépôt se citent par un chemin relatif
  depuis le HTML ; la sous-police « latin » n'a ni « → » ni « ★ » : « › » et un dessin en SVG.
  Le texte tient-il dans la page ? Le mesurer (dernier bloc contre le pied de page), une page
  en `overflow: hidden` coupe sans le dire. Prettier reformate le HTML sans changer le rendu
  (pages comparées au pixel près).

- 11/12 · Lot Guide · Changer un mot du guide : `prettier --write` sur le HTML d'abord (la ligne
  raccourcie se rewrappe, sinon `format:check` échoue), puis `npm run guide:pdf` ; la preuve que
  rien d'autre ne change est `pdftotext -layout` de l'ancien PDF (`git show HEAD:…`) et du nouveau,
  comparés : seule la phrase changée diffère.

## L'atelier et les hooks

- 10/12 · Bascule des liens · `atelier/cartes.test.mjs` (« la dernière fusion se lit par
  ls-remote seul ») échoue en local sur `objects/maintenance.lock` : c'est la maintenance de git
  sur la machine, pas le code (le même échec sans le changement, `git stash` du seul fichier) ; la
  CI passe. Le comparer ainsi avant d'y voir un défaut.
- 10/12 · Bascule des liens · Ce que publie le Chrome Web Store se constate sans compte :
  `curl -sL` avec un User-Agent de navigateur sur la fiche (`/detail/<identifiant>`) rend la
  version, « Dernière mise à jour » et l'adresse de la politique de confidentialité.
- 29/10 · Les hooks de `.claude/settings.json` et les fiches de `.claude/agents/` ne prennent effet
  qu'au démarrage d'une session Claude Code : après la mission 126 (ou un nouvel agent), relancer
  la session, sinon l'atelier reste muet et « Agent type 'architecte' not found ».
- 29/10 · Contrat documenté des hooks (code.claude.com/docs/en/hooks, lu le 29/10, à confirmer sur
  une vraie session) : stdin JSON avec `session_id`, `cwd`, `hook_event_name` ; `UserPromptSubmit`
  reçoit `prompt` tel que tapé (`/mission 120`) ; `SubagentStart`/`SubagentStop` reçoivent
  `agent_type` (le `name` de la fiche) et `agent_id`, le Stop aussi `last_assistant_message` ;
  `PostToolUse` reçoit `tool_name`, `tool_input`, `tool_response` ; le filtre `if` d'un hook
  (`Bash(git push *)`) est « au mieux », jamais une garde ; `$CLAUDE_PROJECT_DIR` est fourni. Un hook
  de journal sort toujours en 0 : un code 2 bloque.
- 29/10 · La mission n'est pas dans les hooks : elle se lit dans la branche (`mission-NN-…`), et
  pour un `/mission NN` tapé depuis `main`, dans le prompt, retenu par session. Le chef crée donc la
  branche AVANT de lancer un agent.
- 29/10 · Playwright vide `test-results/` à chaque passage : les rendus vont hors du dépôt,
  `~/acm-studio-rendus/<mission>/`, et le journal de l'atelier hors du dépôt,
  `~/acm-studio-atelier/journal.jsonl`.
- 29/10 · `git pull` sur `essai` depuis une chaîne de commandes échoue sur un auto-stash
  (« fatal: stash failed ») : `git fetch` puis `git merge --ff-only origin/essai`.
- 29/10 · Premier `/mission` avec les hooks actifs (M126) : `PostToolUse` porte bien `agent_type`
  pour un sous-agent (les lignes du relecteur et du testeur sont à leur nom) ; le filtre `if` d'un
  hook n'est PAS honoré — trois handlers `PostToolUse` sur Bash écrivaient trois lignes par
  commande — : un seul handler, le script filtre ; `last_assistant_message` d'un `SubagentStop`
  est souvent vide quand l'agent répond par `SubagentHandback` (« Terminé »).
- 29/10 · Le serveur de l'atelier de Jean-Guy est mort à 15:48 : le parcoureur, à qui le chef avait
  donné le port 4871, a fait `pkill -f "atelier/serveur.mjs"` puis occupé le port avec ses exemples.
  Règle (testeur.md, parcoureur.md, mission.md) : un agent ne tue jamais un processus qu'il n'a pas
  lancé, un serveur d'essai prend `--port 0` ; l'atelier tient désormais `serveur.log`, refuse
  proprement un port pris, et chaque lecture de carte a son délai (entrée fermée, groupe tué).
- 29/10 · Barrières toujours ; la suite e2e complète seulement si `src/`, `extension/` ou `supabase/`
  changent (décision de Jean-Guy) : la 126, pure outillage, n'avait pas à la jouer.
- 29/10 · Conséquences acceptées de la règle du chef (bleu « attend ses agents » dès qu'un agent
  tourne, orange seulement sans agent et avec une question posée) et de la fermeture à 24 h : une
  permission demandée PENDANT qu'un agent tourne s'écrit « attend Jean-Guy » mais s'affiche en bleu
  jusqu'à la fin de l'agent, et une permission accordée dans la boîte de Claude Code ne laisse
  aucune ligne — l'orange reste jusqu'au prochain prompt ou à une note du chef ; après 24 h sans
  ligne, une migration encore en attente dans un worktree quitte la page avec sa mission ; un agent
  dont le `SubagentStop` n'arrive jamais laisse le chef « attend ses agents » jusqu'à la fermeture.
- 29/10 · Soir du 29/10 : ghcr.io a jeté « toomanyrequests » sur toutes les courses de la CI
  (tâche `sql`), identifiées ou non, trois relances comprises ; `checks` verte à chaque fois. Décision
  de Jean-Guy : une CI rouge pour une cause extérieure (registre, réseau) ne bloque pas une mission
  sans migration (`valide.md`). `supabase db start` tire QUATRE images (postgres, gotrue, realtime,
  storage-api), pas une : la branche `ci-image-postgres` les garde dans le cache des Actions.
- 29/10 · Durées de la mission 126 (outillage) : barrières ~3 min, suite e2e 12,8 min (jouée une
  fois, avant la règle « e2e seulement si src/, extension/ ou supabase/ changent »), relecteur 4 à
  6 min par passage (six passages), designer sur les rendus 2 min, parcoureur 6,5 min.
- 29/10 · Première mission en « mode autonome » (M127) : les neuf questions de l'architecte et les
  six du designer tranchées par le chef, un seul arrêt (la migration), tous les « à corriger »
  appliqués sans demander ; les deux remontées produit (concurrents hors Live, 3 photos par fiche)
  tranchées dans la ligne de DECISIONS et dites au rapport. Jean-Guy a ensuite demandé deux
  corrections à vue sur l'essai (étiquettes, couverture), barrières seules, 10 min chacune.
- 30/10 · M127 B · Une relecture par delta après chaque correction (sept passages, 4 bloquants
  trouvés dont deux sur des régressions de corrections précédentes : un panneau démonté par le
  refresh, un e2e qui cherchait un texte changé). Le relecteur sur le delta coûte 3 à 6 min et a
  rattrapé ce que les barrières ne voient pas. Durées : architecte 4 min, designer 7 + 12 min,
  testeur 20 à 30 min par passage (quatre), parcoureur 9 min, designer sur les rendus 7 min.
- 09/12 · Lot L · L'outil d'écriture des fichiers a écrit en caractères bruts des `\u00a0` et
  `\uFEFF` tapés en échappement (gabarits, certaines chaînes) : après chaque fichier neuf, compter
  `$'\xc2\xa0'` et `$'\xef\xbb\xbf'` avec `grep -c`, et réécrire en échappements.
- 09/12 · Lot L · `timeout` n'existe pas sur le Mac : `timeout 540 gh run watch` rend la main
  aussitôt, sans rien attendre ; appeler `gh run watch` seul, dans la limite de l'appel.
