# VXV

Outil de guilde pour WoW Forever : addon en jeu, site web, bot Discord et app compagnon, autour d'une base Supabase.
Raids et soft reserves (SR), attribution et suivi du loot, paris, missions, titres, artisans, deathroll et classements.

- Les 16 phases du plan de développement (PDF « VXV - Plan de développement » v1.0) sont codées, sauf la P10, mise en
  production.
- Tests encore à faire en jeu (mesures manquantes et validations) : `docs/tests-en-jeu.md`. Un test fait sort de la
  liste ; une mesure faite va dans les résultats de la sonde.
- Résultats de la sonde sur WoW Forever : `docs/phase-0/resultats.md`, journaux dans `docs/phase-0/sessions/`.
- Charte graphique : `docs/design/` (spécification, maquettes HTML, captures du rendu attendu).
- Environnements, secrets, Discord et publications : `README.md`.

## Fonctionnalités

- **Socle `VXV/Core`** : modules, bus, stockage versionné, Compat ; fenêtre 1000×680 à un onglet par lieu (`/vxv`,
  icône de minimap) et mode réduit 420×600 (`/vxv` rouvre le dernier mode) ; messages entre addons (morceaux de
  255 octets, file 10 + 1/s, pause pendant les boss, versions, présence, `/vxv ping` ; aucun chuchotement à un membre
  que la liste de guilde dit déconnecté, et l'avis « Aucun joueur nommé … » du jeu masqué pour ceux que l'addon vient de
  chuchoter, `Core/OfflineWhispers.lua`) ; filtre de guilde
  (`Core/Config.lua` : guilde VxV du serveur officiel de Forever, monde PvP, Horde ; nom seul, casse ignorée) ;
  export de la liste de guilde (`/vxv liste`) ; données du site (`VXV.SiteData`) et changements faits en jeu (`VXV.PendingChanges`), en attente puis confirmés ou
  refusés par le site, relayés par un officier équipé pour les membres sans compagnon ; rolls lus dans le chat
  (`Core/Rolls.lua`, événement `roll`) ; `VXV.SayToGuild` ; pour les événements de la guilde (soirées de raid,
  événements PvP), la fenêtre « Mon inscription » (`VXV.OpenSignupDialog`, libellés `VXV.SignupLabels`), les rôles
  Discord apportés par le compagnon d'un officier (`VXV.EventRoles`, `Core/EventRoles.lua`) et leur choix aux
  flèches (`VXV.RoleStepper`) ; le tableau d'un classement à fanions, ses images et les portraits
  (`VXV.RankingBoard`, `Media/`), pour le Ranking et les duels ; pour Le Dé Pipé, les lignes communes des données du
  site et le grand livre des dettes (`VXV.DiceGames`), le joueur dans son cadre de classe (`VXV.PlayerCard`), les
  fenêtres à deux tailles (`VXV.CreateDialog` avec `onResize`, `VXV.ResizeDialog`) et les liens du chat qui ouvrent une
  fenêtre (`VXV.OnChatLink`, `VXV.LinkGuildAnnouncement` : lien d'addon `|Haddon:vxv:…|h` suivi par un crochet
  sécurisé sur `SetItemRef`, mesurés par la sonde T14). Installation : `tools/install-addon.sh`. Chat
  (décision du propriétaire du 10 octobre) : l'addon n'y écrit que les réponses aux commandes et aux clics du joueur,
  les refus du site (`PendingChanges`, « Site VXV, changement refusé ») et les appels à agir (invitations du raid,
  défis) ; ce qui arrive seul reste dans ses écrans : données chargées et modifications (Raid, Journal), données
  d'avant le verrouillage (badge du Raid pour un officier), mise à jour disponible (bas de la Taverne). Les annonces
  « [VXV] » des canaux de raid et de guilde restent visibles de tous. En combat (décision du propriétaire du
  11 octobre), seul le panneau Butin s'ouvre : ce qui arrive seul (défi et fenêtre d'un deathroll, alerte du prochain
  boss, avis du chat comme un refus du site ou les invitations du raid) attend la fin du combat du joueur
  (`VXV.AfterCombat`, `Core/Combat.lua`, `InCombatLockdown` relu chaque seconde : `PLAYER_REGEN_ENABLED` n'est pas
  mesuré) ; un défi de deathroll n'apparaît que s'il reste du temps pour y répondre.
- **Raid et SR** (`VXV/Raid`, site, bot) : un officier crée un événement (site, `/vxv_raid`, « Créer un événement » en
  jeu ; dates lues par `domain/raidStart.ts`), annoncé sur Discord ; supprimé par un officier sur sa page, avec motif
  (`event.delete`), tant qu'il n'a ni présents, ni loots, ni exploit du Hall of Fame (inscriptions, SR et message
  Discord partent avec lui ; demande du propriétaire du 3 novembre) ; inscriptions et SR depuis le site, le bouton du
  message Discord ou le jeu ; objets exclus par un officier ; SR verrouillées 30 minutes avant le raid ; rappel sur
  Discord. Le nombre de SR est fixé à la création, de 0 à 10 : à 0 (demande du propriétaire du 21 novembre, pour
  UBRS), soirée sans SR, chaque objet en roll libre, sans choix ni rappel des SR. Seuls les objets que la classe du
  personnage inscrit peut équiper se
  réservent (décision du propriétaire du 10 octobre, règles de Classic au niveau 60, `domain/equipment.ts`) : l'addon
  de chaque membre lit dans le jeu la catégorie, la sous-catégorie et l'emplacement des objets des raids
  (`VXV/Raid/ItemKinds.lua`, `C_Item.GetItemInfo`, relu toutes les 10 s tant qu'un objet manque au cache) et les envoie
  par le compagnon (`VXV-OBJETS-1`) ; le site garde la première lecture de chaque objet, refuse une SR impossible,
  ne propose pas la case, et dit à l'addon qui peut porter chaque objet (lignes `W`). Un objet pas encore lu, une
  cape, une bague ou un jeton vont à toutes les classes. « Réutiliser mes SR précédentes » (site et jeu, demande du
  propriétaire du 10 octobre) recoche en un clic les SR du personnage à sa dernière soirée sur les mêmes raids, moins
  les objets qu'il a obtenus et ceux qui ne passent plus (exclus, inéquipables, au-delà du nombre de SR) :
  `listPrevious`, `reusableReserves`, lignes `U` pour l'addon ; le joueur enregistre ensuite comme d'habitude. Chaque événement est réservé à un rôle Discord choisi à la création
  (`domain/eventRoles.ts`) : tout rôle du serveur sauf ceux de Discord (bots, boosters) et de VXV (classes, titres), ou
  @everyone pour tout le monde ; nom gardé tel qu'à la création, affiché partout, mentionné sans notification sur
  Discord. Salon de la soirée (demande du propriétaire du 8 décembre ; case « Créer un salon » sur le site, option
  `salon` de `/vxv_raid`, en jeu ; pas pour le calendrier) : `raid-JJ-MM` (date de Paris, Discord refuse le « / »),
  créé avec le message Discord de la soirée, dans la catégorie du salon des raids, visible des seuls membres de son
  rôle (`EventChannel`, `application/eventChannels.ts`, `createDiscordEventChannels`) ; supprimé quand un journal du
  raid porte la « Fin de raid », sinon par la tâche du récap à 7 h UTC le lendemain, et avec l'événement supprimé.
  Seuls ses membres s'inscrivent : rôles du joueur lus sur Discord à sa première inscription (un rôle donné à
  l'instant compte ; Discord muet, inscription refusée), une inscription déjà faite reste modifiable sans le rôle. En
  jeu, la liste des rôles vient du compagnon d'un officier, sans relais dans la guilde (socle, `VXV.EventRoles`). SR+ (`domain/softReserves.ts`), par personnage et par objet
  réservé : en remontant ses événements précédents, +10 quand il était présent, avait réservé l'objet et ne l'a pas
  obtenu ; neutre s'il était absent ou si l'événement n'avait pas le raid de l'objet ; arrêt à l'objet obtenu ou à une
  présence sans l'avoir réservé ; plafond +30. Conflits : le site fait foi, et la modification la plus récente gagne
  avant le verrouillage (un changement fait en jeu porte l'heure du jeu, ramenée à celle du site si elle la dépasse).
  Une heure avant une soirée de raid, avant le verrouillage, le salon des raids appelle une fois les inscrits (sauf
  absents) qui n'ont aucune SR : « Petit rappel… pensez à choisir vos SR » (demande du propriétaire du 10 octobre,
  `sendSoftReservesDue`) ; la base de production appelle le site toutes les 5 minutes (`supabase/schedules.sql`,
  pg_cron et pg_net, jeton de la table `scheduler`, `/api/cron/rappels-sr`) : Vercel gratuit ne planifie qu'une fois
  par jour.
  Calendrier des raids (demande du propriétaire du 30 novembre ; site `/calendrier`, `domain/raidSeries.ts`,
  `application/raidCalendar.ts`) : un officier programme une soirée chaque semaine dès une première (raids, SR, rôle
  Discord), jusqu'à l'arrêt de la programmation avec motif (`raidSeries.create`, `raidSeries.stop`). Ses soirées des
  8 semaines à venir sont gardées comme événements (`events.series_id`) ; une soirée supprimée n'est pas recréée.
  Seul le prochain raid de chaque rôle Discord est ouvert (demande du propriétaire du 4 décembre) : toute soirée de
  raid, programmée ou créée seule, s'ouvre (`events.opens_at`) le lendemain de la soirée du même rôle qui la précède,
  à 9 h, heure de Paris, aussitôt sans elle (`nightOpening`, `application/raidOpenings.ts`, recalculé pour les soirées
  pas encore ouvertes à chaque soirée créée ou supprimée ; une soirée ouverte le reste). Un officier publie une
  soirée avant son tour, avec motif (demande du propriétaire du 12 décembre ; « Publier maintenant » sur sa page, où
  mène le calendrier, `events.openNow`, `event.open`) : elle s'ouvre aussitôt, à côté de celle déjà ouverte. Avant, ni message Discord, ni
  inscription, ni SR, ni addon (qui ne voit que les soirées ouvertes), seulement « Je viens » ou « Je ne viens pas »
  dans le calendrier, sans personnage (`event_availabilities`, réservé au rôle de la soirée). La base de production
  appelle `/api/cron/calendrier` toutes les 5 minutes : soirées à garder, annonces des soirées ouvertes
  (`publishOpened`, qui republie aussi un événement ou le salon d'une soirée que Discord a manqués, un bot sans
  les droits nécessaires par exemple). Seule l'heure de début s'affiche (décision
  du propriétaire).
  Sur le site, un objet des raids s'affiche comme dans le jeu (demande du propriétaire du 10 décembre ; tableau des
  SR, correction des SR, historique du butin) : son icône, son nom dans la couleur de sa qualité et, au survol, son
  infobulle (`ItemName`, `/api/objets/<id>`), tirées des données des raids (`npm run fetch-items`, infobulles
  françaises de Wowhead, `data/raids/README.md`).
  En jeu : inscrits (icône de rôle, couleur de classe), mes SR, SR du raid avec SR+, invitations (Rejoindre invite les
  inscrits attendus avec leur personnage principal, Inviter tout le roster, passage en raid à la première
  acceptation).
- **Butin et journal** (`VXV/Raid`) : quand le maître du butin ouvre le corps, la fenêtre Butin s'ouvre chez tout le
  raid avec chaque objet et ses SR (`LootPanel`, rouverte par le bouton « Butin » de l'écran Raid ou `/vxv butin`) ;
  il choisit un objet, puis « Lancer l'attribution » (demande du propriétaire du 10 octobre). L'addon donne l'objet au
  gagnant dès qu'il est connu, sans clic (`GiveMasterLoot`, vu fonctionner par le propriétaire), le corps ouvert ;
  sinon un message, et « Donner à … » une fois le corps rouvert, ses objets renumérotés (`BossLoot`). Chaque objet
  donné affiche son gagnant chez tout le raid ; le maître du butin garde le récapitulatif des rolls. Attribution : une
  SR, sans roll ; plusieurs, roll entre elles avec le SR+ ; aucune, roll libre, réservé aux classes
  qui peuvent équiper l'objet (les autres n'ont pas la fenêtre de roll, et leur jet ne compte pas) ; objet exclu, loot
  council. Rolls suivis en direct, annonces dans le canal du groupe. Journal du raid diffusé par le
  maître du butin, tenu seulement en groupe de raid, d'une heure avant le début de la soirée à six heures après
  (`RaidLog.Recording` ; un boss tué en donjon ou un autre soir n'y entre pas) : boss tués, présents, morts, objets, dégâts et soins du compteur du jeu sur chaque boss tué
  (`Meter.lua`), résurrections acceptées (`Raised.lua`) ; envoyé par le compagnon ou exporté (`/vxv journal`), importé
  sur le site, corrigé par un officier avec motif. Tous les loots sont gardés avec leur mode (SR, SR+, roll libre,
  loot council) ; présences et loots nourrissent le SR+. Récap Discord à la fin du raid (demande du propriétaire du
  14 octobre) : un officier clique « Fin de raid » (écran Raid), la fin va dans le journal de chaque membre (ligne `F`)
  et le site publie le récap dès qu'un compagnon d'officier l'apporte (après un `/reload`) ; sans elle, le lendemain à
  7 h UTC.
- **PvP** (site `/pvp`, bot, `VXV/PvP`) : deux onglets, Événements et Duels, sur le site comme en jeu. Événements
  PvP créés par un officier (site, `/vxv_pvp`, en jeu) comme les soirées de raid, avec un titre à la place des raids
  et sans SR (`events.kind`, `domain/events.ts`) : même rôle Discord réservé, mêmes inscriptions et rappels, message
  dans le salon PvP (`DISCORD_PVP_CHANNEL_ID`, salon des raids sans lui), page `/pvp/evenements/<id>`. Duels
  (`domain/duels.ts`, `/pvp/duels`) : un membre en défie un autre à une date, une heure et un lieu ; le défié est
  appelé sur Discord (salon des duels, `DISCORD_DUELS_CHANNEL_ID`, salon PvP sans lui) et répond avant l'heure. Défi
  relevé : un pari ordinaire s'ouvre jusqu'à l'heure du duel (un choix par joueur, règles des paris, sans les deux
  joueurs). Résultat lu en jeu, sinon reconnu par le perdant ; un officier peut saisir le vainqueur ou annuler, avec
  motif ; annulé, les mises sont rendues. Classement Elo recalculé des duels joués dans l'ordre : départ 0 (une cote se lit en points gagnés ou perdus,
  affichée avec son signe),
  E = 1 / (1 + 10^((Rb − Ra) / 400)), R' = R + 20 × (résultat − E) ; montré comme le Ranking (fanions des trois
  premiers, records des duels : plus de victoires, plus de duels, plus longue série ; suite du classement, position du
  joueur). En jeu : défier sa cible ou un « Prénom Nom », relever, refuser, reconnaître sa défaite, annuler ; le
  résultat d'un duel du joueur est lu dans le canal système avec les formats du jeu (`DUEL_WINNER_KNOCKOUT`,
  `DUEL_WINNER_RETREAT`, par `Compat.Resolve`, non mesurés) et envoyé au site, qui garde le premier.
- **Prochain boss** (`VXV/Raid`) : dans l'instance d'un raid, son premier boss pas encore tué à l'événement (ordre des
  données du raid) ; ailleurs, le premier boss debout des raids de l'événement ; un joueur arrivé en retard apprend du maître du
  butin (ou du chef) les boss tués. Panneau en tête des SR du raid et dans le mode réduit ; alerte (message au milieu
  de l'écran, son de l'avertissement de raid) une fois par boss où le joueur a une SR, désactivable (`/vxv alerte`).
  Position relue toutes les 5 s (`Place.lua`, événement `raid.place`).
- **Compagnon** (`apps/companion`, Electron, Windows et Mac) : liaison au compte en un clic (navigateur, PKCE, jeton
  haché côté site, rôles relus sur Discord chaque heure) ; mises à jour depuis `MLDimo/vxv-compagnon`. Toutes les
  5 minutes, il écrit les données du site dans la boîte de réception de `VXV/Sync`, lue au `/reload` ; après chaque
  `/reload` ou déconnexion, il envoie au site ce que l'addon a rangé dans `VXV_SyncDB`. Dans les raids, il lit le
  journal de combat au fil de l'eau et envoie chaque boss tué. Rien d'autre ne passe du jeu au compagnon sans
  `/reload`, et pas de bouton ni de commande qui recharge l'interface (décision du propriétaire). Un nouveau lieu ne demande pas de nouvelle
  version : il recopie toute donnée de bundle que le site fournit et envoie tous les textes de `VXV_SyncDB.texts`.
- **Paris** (`VXV/Paris`, Le Dé Pipé › Paris ; site `/paris`) : ouverts par un officier (site, `/vxv_pari`, « Ouvrir un
  pari » en jeu, `UI/BetDialog.lua`), de 2 à 10 choix avec une heure de fermeture. Pièces d'or entières ; une mise par
  membre et par pari, modifiable ou retirable jusqu'à la fermeture tant qu'elle n'est pas notée payée. Part de
  l'organisation : 10 % de la cagnotte, jamais plus que les mises perdantes ; gains au prorata des mises, arrondis à la
  po inférieure, le reste à la caisse (`domain/bets.ts`). Résultat ou annulation par un officier. Seul le trésorier
  note l'or qui change de mains (`/paris/tresorerie`) ; une mise perdue non payée devient une dette, et à partir de
  100 po de dettes en tout (paris, deathroll, Chi Fou Mi ; `DEBT_LIMIT`, `application/debts.ts`, décision du
  propriétaire du 9 novembre) paris, deathrolls et Chi Fou Mi sont bloqués ; en dessous, le membre joue encore. Paris et deathroll sont réservés au rôle
  Discord « Membre » (décision du propriétaire du 10 octobre : un nouveau venu n'apporte pas d'or issu du RMT, qui
  ferait bannir d'autres joueurs) : rôle `confirmed` (`DISCORD_ROLE_CONFIRMED`, `canGamble`), sans lequel le site
  refuse la mise et écarte les paris d'un deathroll, et l'addon refuse défis et paris (lignes `N`) ; relu comme les
  autres rôles (connexion au site, chaque clic sur Discord, toutes les heures par le compagnon). Caisse de la guilde en ajout seul (part des
  paris, dons, dépenses, récompenses ; une erreur se corrige par un autre mouvement), sur la page gauche du Journal.
  Saisons lancées par un officier. Message Discord de chaque pari à jour à chaque mise, boutons « Miser » et « Retirer
  ma mise ».
- **Missions** (`VXV/Missions`, Quêtes ; site `/quetes`, `/vxv_mission`) : pêche (statistique 1456), herboristerie,
  minage et dépeçage (le jeu ne les compte pas : une fenêtre de butin avec une herbe, un minerai ou un cuir compte
  pour une récolte, `Gathering.lua`), victoires honorables (`GetPVPLifetimeStats`), gain de niveau et course au
  niveau 60 (demande du propriétaire du 3 novembre ; niveau lu dans la liste de guilde, `GetGuildRosterInfo`, mesuré),
  donjons finis et champs de bataille gagnés avec un autre membre connecté avec VXV dans le groupe (même demande ;
  comptés par l'addon, `GuildRuns.lua` : un donjon au dernier boss tué (un par aile), une fois par passage, d'après
  `data/dungeons` généré dans `Missions/Dungeons.lua` ; une victoire lue par `GetBattlefieldWinner` et `UnitFactionGroup`, par `Compat.Resolve`,
  non mesurés, interrogés toutes les 2 s dans un champ de bataille).
  Score : ce que gagnent les compteurs de tous les personnages liés du membre pendant la mission ; dans la course au 60,
  le plus haut niveau atteint par ses personnages, sans ceux déjà 60 au départ ; à égalité, le premier à l'atteindre. Seuls ceux qui
  atteignent le niveau 60 montent sur le podium, dans l'ordre d'arrivée ; personne au 60 à la fin, pas de gagnant
  (décision du propriétaire du 10 novembre, `missionWinners`). Compteurs
  lus à la connexion puis chaque minute hors combat. Résultat validé par un officier ; récompense 70 / 20 / 10 % versée
  par le trésorier depuis la caisse ; hall of fame. Message Discord avec le classement en direct ; à la validation, les résultats (podium et récompenses)
  dans un message à eux du salon des quêtes (`publishResults`, demande du propriétaire du 14 octobre). Écran Quêtes comme la
  maquette `AddonMissions.html` : quête épinglée sur son parchemin (sceau VXV, lots, cinq premiers, progression jusqu'au
  podium par `missionProgress`), À venir, Terminées sous leur tampon, Hall of fame et zone officier ; en jeu, images
  dans `VXV/Missions/Media`, et « Publier une quête » comme `/vxv_mission` (type aux flèches, titre sinon celui du type,
  récompense, jours depuis la publication en jeu, motif), envoyée au site comme changement fait en jeu.
- **Titres** (`VXV/Titles` ; règles dans `domain/titles.ts`) : chaque titre va au membre en tête de sa règle sur la
  saison (à égalité, le premier à l'atteindre ; sans score positif, à personne), réattribué chaque mercredi à 5 h UTC,
  avec l'historique, un rôle Discord « ◆ <titre> » et l'annonce de la semaine (salon des titres,
  `DISCORD_TITLES_CHANNEL_ID`, salon des raids sans lui). Grand duelliste : le premier de l'Elo des duels (tous les
  duels, comme le classement), s'il a une cote positive. Princesse : soins reçus sur les boss
  tués en raid VXV, lus dans le journal de combat, que l'addon allume avec son mode avancé dans l'instance d'un raid
  connu et éteint en sortant s'il l'a allumé (`VXV/Raid/CombatLogging.lua`) ; le site garde le relevé le plus
  complet de chaque combat et retrouve les joueurs par prénom parmi les présents du journal du raid
  (`domain/bossFights.ts`). Un titre dont la mesure peut manquer des données (`OFFICER_TITLES`) se donne aussi par un
  officier sur Ranking › Titres, pour la semaine affichée, avec motif (`title.give`) ; le mercredi le recalcule.
  Titres faits main (`domain/customTitles.ts`, table `custom_titles`) : un officier les crée sur Ranking › Titres
  (nom, membre, motif affiché avec le titre) jusqu'au reset du mercredi ou pour une durée indéterminée, et les retire
  avec motif (`title.custom`, `title.takeBack`) ; rôle Discord, annonce du mercredi et lignes `T` de l'addon comme les
  autres, jamais comptés dans le classement des titres. En
  jeu, un seul titre par membre, le plus stylé (décision du propriétaire du 26 novembre : `TITLES_BY_STYLE`, les
  titres faits main d'abord ; le site les envoie dans cet ordre, et le Ranking montre le même) : une ligne dans
  l'infobulle d'un membre, son titre avant ses messages dans le canal de guilde et après son nom dans la liste de
  guilde ; un nouveau titre ne demande pas de mise à jour de l'addon.
- **Artisans** (`VXV/Artisans` ; site `/artisans`) : niveaux des métiers relus à chaque connexion, recettes apprises à
  l'ouverture de la fenêtre du métier, pour chaque personnage du compte (seulement les métiers du joueur, au niveau de
  sa liste). La lecture la plus récente gagne ; un niveau relu sans ses recettes garde les recettes connues. Partage
  dans la guilde : chaque addon dit ses métiers quand ils changent et, à la connexion, la liste de ce qu'il a ; il
  demande en chuchotement ce qui lui manque ; un officier équipé du compagnon envoie au site ce qu'il entend. « Qui peut
  fabriquer… ? » sans accents ni casse (`VXV.Fold`, `VXV.Matches`), qui trouve en jeu un métier comme une recette.
  Métier vu comme un lien du chat (demande du propriétaire du 9 novembre) : à l'ouverture de sa fenêtre de métier,
  l'addon lit son lien (`C_TradeSkillUI.GetTradeSkillListLink`, sonde T13, 70 octets, sans les recettes) et le partage
  avec les recettes ; un clic sur un artisan de l'annuaire en jeu ouvre la vraie fenêtre de son métier
  (`SetItemRef`, `Artisans/Links.lua`), ce que le jeu ne fait que s'il est connecté (liste de guilde) ; sinon un
  message. Hors ligne, une fenêtre de l'addon viendra plus tard. L'annuaire du site n'arrive que par le compagnon (trop gros pour le relais des
  officiers). Infobulle d'un objet de recette (`RecipeItems.lua`) : « Recette possédée par VXV » en vert ou « Recette
  non possédée par VXV » en rouge, le nom après « : » comparé sans accents ni casse ; rien sur les livres.
- **Pêche en un bouton** (`VXV/Fishing`, Artisans › Pêche ; demande du propriétaire du 8 novembre, maquette
  `AddonPeche`) : réservée aux personnages qui ont la Pêche (ligne de métier 356) ; sans toucher au son du joueur.
  « Lancer une session de pêche » (onglet, mode réduit, `/vxv peche`) garde les armes en main (gardées aussi dans les
  données, rendues à la connexion suivante après un `/reload`) et équipe la canne des sacs. La touche de pêche (F,
  choisie dans l'onglet) n'est liée que pendant la session, à un bouton sécurisé (`VXV_FishingButton`, seul moyen de
  lancer un sort) : elle lance la ligne, puis le temps de la ligne ferre le bouchon (`INTERACTTARGET`, cible
  d'interaction du jeu), puis relance. Fenêtre de session posée sur le jeu (prises, durée, appât, « Quitter la
  session ») ; le bouton « Appât » pose le meilleur appât des sacs sur la canne. Un combat (`PLAYER_REGEN_DISABLED`)
  rend les armes (`C_Item.EquipItemByName`, mesuré en combat ; repli : la touche, macro `/equip [combat]`) ; la
  session se ferme 3 s après le combat, avec son récapitulatif. La fenêtre tient des boutons sécurisés : elle ne change qu'hors combat
  et Échap ne la ferme pas. Le jeu ne dit le niveau d'une eau qu'en refusant un lancer (`UI_ERROR_MESSAGE` après
  `UNIT_SPELLCAST_FAILED`, textes `SPELL_FAILED_*` du client) : refusé pour le niveau, la session s'arrête et la zone
  retient le niveau demandé (`Waters.lua`, données du compte, tous ses personnages), puis une session ne s'y lance plus
  en dessous, avec un message ; ligne hors de l'eau, le bouton se grise jusqu'au lancer suivant (demande du
  propriétaire du 8 novembre).
- **Deathroll** (`VXV/Deathroll`, Le Dé Pipé › Deathroll ; site `/paris/deathroll`) : défi chuchoté à un membre
  connecté avec VXV, accepté ou refusé dans la minute, un seul à la fois (demande du propriétaire du 10 novembre :
  pas de nouveau défi tant que le précédent attend sa réponse) ; annonce à la guilde, avec un lien « [Regarder] » qui ouvre la
  fenêtre chez qui clique (demande du propriétaire du 9 novembre), et 30 s de paris (pas les joueurs, pas un
  membre à 100 po de dettes ou sans le rôle Membre) ; puis chacun roll à son tour de 0 au résultat précédent
  (`RandomRoll`), le défié en premier, fin au premier 0 (`LOSING_ROLL`). Fenêtre du duel comme la maquette
  `AddonDeathroll` : joueurs dans leur cadre de classe avec portrait (lignes `A`), plaque, titres et rôle, cadre du
  joueur dont c'est le tour qui clignote or ; dé VXV qui flotte puis roule pendant le tirage (quatre quarts de tour
  dans `VXV/Deathroll/Media` : le jeu ne fait pas tourner les textures), chiffres qui défilent et ralentissent, fond
  qui rougit à l'approche de 0 (`deathroll-cold`, `deathroll-hot`), « VICTOIRE » et « A goûté le sol » ; le résultat
  d'un roll, son historique et le tour suivant n'apparaissent qu'une fois les chiffres arrêtés. Deux tailles, comme la
  fenêtre du Chi Fou Mi (bouton « - » / « + », choix gardé). Partie finie envoyée au site, renvoyée au compagnon à chaque
  lancement tant qu'elle est gardée (le site ne la compte qu'une fois), qui la vérifie, crée et règle le pari de la
  guilde avec les règles des paris ; dette du perdant jusqu'à la confirmation du gagnant (site ou jeu), gardée dans
  l'historique des dettes de chacun (site et onglet) une fois payée. Entre deux joueurs, les dettes d'un même jeu se
  compensent (demande du propriétaire du 9 novembre, `pairDebts`, `settlePair` ; `VXV.DiceGames` en jeu) : égales,
  elles s'annulent et leurs parties sont réglées à l'enregistrement ; sinon seul l'écart est dû, et la confirmation de
  celui à qui il est dû règle toutes leurs parties. Le membre à défier se cherche par son nom, sans accents ni casse
  (`VXV.MemberPicker`, `VXV.Fold`, `VXV.Matches`). Les dernières parties des deux jeux sont aussi
  dans le Journal (site et addon). Parties de 1 000 po et plus annoncées dans le salon des deathrolls
  (`DISCORD_DEATHROLLS_CHANNEL_ID`, salon des paris sans lui).
- **Chi Fou Mi** (`VXV/Chifoumi`, Le Dé Pipé › Chi Fou Mi ; site `/paris/chifoumi` ; demande du propriétaire du
  14 octobre) : pierre, feuille, ciseaux au meilleur des trois manches, une égalité rejouée (`domain/chifoumis.ts`).
  Défi chuchoté comme au deathroll, pour une mise choisie par les joueurs, 0 compris ; une ligne « Chi Fou Mi : X
  contre Y » dans le chat de guilde, avec son lien « [Regarder] », et aucune fenêtre ne s'ouvre seule chez les autres,
  qui regardent et parient depuis le lien ou l'onglet ; 30 s de paris, mêmes droits (dettes, rôle Membre). Un coup est d'abord verrouillé sans être dit, puis chaque addon
  dit le sien quand les deux joueurs ont joué (l'addon officiel ne montre rien avant). Partie finie envoyée au site,
  qui la vérifie, règle le pari de la guilde et garde la dette du perdant (mise non nulle) jusqu'à la confirmation du
  gagnant. Fenêtre de la partie comme la maquette `AddonChifoumi` (canevas de la charte, 15 octobre) : joueurs dans
  leur cadre de classe avec leur portrait (lignes `A` de `VXV-CHIFOUMIS-3`), plaque, rôle, pastilles des manches ;
  arène aux deux cases (coup scellé, « Chi… Fou… Mi ! », coups révélés, gagnant cerclé d'or), trois coups illustrés,
  manches jouées, paris en bas, « VICTOIRE » ou « Plié en trois » ; images dans `VXV/Chifoumi/Media` et
  `apps/web/public/images/chifoumi`. Taille réduite : le score entre les noms, la manche, les coups et les paris. Le
  guide la rejoue (« Essaie un Chi Fou Mi »). Ce que partagent les deux jeux : `domain/diceGames.ts` (paris de la guilde, partie classée),
  `application/diceGames.ts` (joueurs, pari), `application/debts.ts`, `application/addonGames.ts`. Pas d'annonce
  Discord.
- **Ranking** (`VXV/Ranking` ; site `/ranking`) : Paris, Deathroll et Chi Fou Mi au gain net, Quêtes aux points de places (3, 2 et
  1 par quête validée), Titres aux semaines détenues (`domain/rankingBoards.ts`, égalités départagées par le nom), par
  période (toujours, mois, saison). Fanions des trois premiers, trois records, suite du classement, position du joueur
  en bas, comme la capture `docs/design/captures/ranking.jpg`. Le jeu ne fait pas tourner les cadres : pas de
  balancement des fanions.
- **Hall of Fame** (site `/hall-of-fame`, maquettes `HallOfFame` et `HallOfFameMobile` ; `domain/legend.ts`) : couloir
  de tableaux à parcourir de gauche à droite, une porte par chapitre (créé par un officier), plan du couloir, filtres
  par type et « Mes exploits ». Un membre propose un exploit (récit, phrase, chiffres, jusqu'à 4 captures réduites par
  le navigateur, soirée de raid facultative) ; un officier l'accroche dans un chapitre avec sa rareté (Rare, Épique,
  Légendaire, cadre et taille du tableau), son MVP et son butin notable, ou le refuse avec motif (`legend.chapter`,
  `legend.publish`, `legend.refuse`). Sur le tableau : J'y étais, présents de la soirée de raid, commentaires. Captures
  gardées dans la base (`legend_images`), servies aux membres connectés par `/api/hall-of-fame/images/<id>`.

## Design (charte « La Taverne »)

- Référence : `docs/design/VXV_Design_Spec.md`, maquettes HTML (valeurs CSS de référence) et captures (rendu attendu).
- Jetons dans `packages/design/src/tokens.ts`, seule source des couleurs et des polices. `npm run generate` écrit `tokens.css` (thème Tailwind du site) et `VXV/Core/UI/Tokens.lua` ; un test vérifie que les fichiers générés sont à jour.
- Pixel art : aucun arrondi (retirés du thème), reliefs en anneaux d'ombres pleines, survol prune et or, zones officier à liseré or.
- Pixelify Sans pour les titres, onglets, plaques, boutons et gros chiffres ; Manrope pour le texte, noms de joueurs compris.
  Dans nos fichiers de Pixelify Sans (site et addon), le 2, le 5, le C et le c sont redessinés sur sa grille : base
  plate pour le 2, haut plat et carré pour le 5, pour ne plus se lire Z et S ; C et c ouverts à droite entre deux
  courts retours, pour ne plus se lire O et o (licence OFL : modification permise). Polices et images servies par le site (`apps/web/public`), licences OFL à côté des polices. Chinois et coréen : familles de polices qui prennent celles du jeu pour ces alphabets.
- Un lieu = un onglet, même nom partout : Taverne, Raid, PvP, Le Dé Pipé, Quêtes, Ranking, Artisans, Journal. PvP est le mur des avis de recherche.
- Fond de chaque écran : la taverne cadrée sur son lieu, très sombre (`backdrop` de `packages/design/src/places.ts`),
  dans l'addon comme sur le site (`PlaceBackdrop`, pages rattachées à leur lieu par `placeOfPath`).
- Taverne des fêtes de WoW, par date et selon le calendrier du jeu (`packages/design/src/seasons.ts`, jours de
  France) : Voile d'hiver, De l'amour dans l'air, Jardin des nobles (semaine de Pâques), solstice d'été, Fête des
  Brasseurs, Sanssaint, et chaque mois la Foire de Sombrelune (règle de Classic : du lundi qui suit le premier
  vendredi au dimanche ; elle cède la place aux autres fêtes). Chaque fête a son image, aux mêmes dimensions et avec
  les lieux aux mêmes places (`apps/web/public/images/tavernes/<id>.jpg`, `VXV/Core/Media/Tavernes/<id>.png`) ; le
  site la choisit par `tavernPicture`, l'addon par `TavernPicture`, d'après les jours que `npm run generate` écrit
  dans `Tokens.lua`.
- Noms de joueurs toujours dans leur couleur de classe (`CLASS_COLORS`), jusque sur Discord par la couleur des rôles de
  classe (`classRole`, rendue par le bot à un rôle d'une autre couleur), et ces couleurs ne servent à rien d'autre. Sur
  parchemin, la même couleur foncée à l'encre du parchemin pour rester lisible (`CLASS_COLORS_ON_PARCHMENT`, 30 %).
- Avatars : portraits de la charte choisis par race, classe et sexe du personnage principal (transmis par l'addon), avec repli.
- Le site est réservé aux membres : un visiteur ne voit que la page de connexion et le guide du membre, public
  (décision du propriétaire du 9 octobre) : `/guide`, page autonome `apps/web/public/guide/index.html` (polices et
  images du site, émojis du bot et captures de la charte copiés à côté), tenue à jour avec les fonctionnalités.
- Addon : `VXV.Theme` (couleurs, polices, panneaux, boutons, anneaux) et `VXV.CreateDialog` ; aucun modèle de cadre ou de bouton du jeu (`UIPanelButtonTemplate`…), sauf la zone de saisie défilante de la fenêtre de copier-coller et les boutons sécurisés de la pêche (`SecureActionButtonTemplate`, invisible sous notre habillage).
- Un module branche un lieu par `tab = { place, Build(content), Card(), Compact(content) }` : écran de la grande fenêtre, carte sous la Taverne (rafraîchie par l'événement `tavern.changed`), écran du mode réduit. Les écrans se construisent avec `VXV.Screen` (en-tête, badges, liste qui suit les événements du bus, écran simple du mode réduit) et `VXV.RowList` (lignes à la molette, `RowList.Row`) ; les deux fenêtres partagent `UI/PlaceWindow.lua` (onglets par lieu, position gardée). Plusieurs modules sur un même lieu ont chacun leur sous-onglet (`tab.name`, `tab.order`) ; la carte et le mode réduit viennent du premier qui les fournit. Le Dé Pipé : Paris, Deathroll, Chi Fou Mi ; Artisans : Annuaire, Pêche.
- Dégradés et lueurs en petites images PNG (`VXV/Core/Media`) : `CreateColor`, nécessaire aux dégradés du jeu, n'est pas mesuré sur Forever.
- Un cadre posé sur un autre (page sur une couverture, carte sur un panneau) en est l'enfant : le jeu dessine les textures des cadres de même niveau calque par calque, et le fond du dessous recouvrirait celui du dessus.
- Bot Discord : couleurs des messages tirées des jetons (raids améthyste, Le Dé Pipé sakura, Quêtes vert, titres or,
  PvP rouge) ; icônes en émojis de l'application (`packages/bot/emojis`, écrits par identifiant par
  `packages/bot/src/emojis.ts`), jamais en pied de message (Discord ne les y affiche pas). Message d'un événement, raid
  ou PvP, à la manière de Raid-Helper : titre en capitales encadrées, date, heure et nombre de venus, une colonne Tank
  puis une par classe, chaque joueur sous l'icône de sa spé (sinon de sa classe, la spé en toutes lettres) avec son
  numéro d'arrivée (`signups.signed_up_at`, `arrivalNumbers`), puis les autres réponses ; trop rempli pour les
  6 000 caractères d'un message, il perd les icônes de ses joueurs.

## Structure du dépôt

Dépôt unique, espaces de travail npm (`apps/*`, `packages/*`, outils), Node 22 ou plus, npm 11 ou plus (npm 10.9 plante sur les dépendances optionnelles de Vitest 4). `npm audit` doit rester à zéro vulnérabilité.
La table complète est dans le README. Règles :

- Un dossier n'est créé que quand il a du contenu (YAGNI).
- `apps/` contient les applications déployées, `packages/` le code TypeScript partagé, `addon/VXV` l'addon.
- Paquets nommés `@vxv/<nom>`. Une application ne dépend jamais d'une autre application, seulement de `packages/`.

## Principes non négociables

- **DRY, SOLID, KISS, YAGNI, SRP** sur tout le code, sans exception.
- **Clean architecture** : le domaine ne dépend de rien ; l'infrastructure (Blizzard, Supabase, Discord) est derrière des adaptateurs.
- **Un seul addon, des parties indépendantes** : un dossier `VXV`, une case à cocher dans la liste des addons du jeu
  (demande du propriétaire). Chaque fonctionnalité est une partie, dans son dossier, avec son espace de noms privé
  (`Core`, `Sync`, `Raid`, `Paris`, `Deathroll`, `Chifoumi`, `Missions`, `Titles`, `Artisans`, `Fishing`, `Ranking`, `PvP`), et ne dépend que
  du socle (`Core`).
- La base de données fait foi. Discord, le site, le compagnon et l'addon ne sont que des points d'accès.
- Droits contrôlés par le serveur, jamais par l'addon ni le compagnon. Rôles cumulables (Membre, officier, trésorier, GM) ; seul le trésorier a les droits de trésorerie ; tout membre du serveur Discord est membre de la guilde, mais seul le rôle Discord « Membre » ouvre paris et deathroll.
- Toute action d'officier passe par un journal non effaçable avec motif obligatoire.
- Nouveau raid = nouvelles données (JSON), jamais de modification de code. Un raid annoncé avant son ouverture
  peut n'être que nommé (sans instance ni boss), et un boss peut être sans butin tant qu'il n'est pas connu : ses
  soirées se programment, sans SR tant que son butin manque.
- Membres : zéro effort. Installer l'addon suffit. L'addon n'est ouvert à la guilde qu'une fois tout terminé.

## Workflow git et tests

- Commits au format Conventional Commits : `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`.
- Une branche par changement, fusionnée dans `main` par pull request une fois la CI verte.
- `npm run check` lance toutes les vérifications. Le hook `pre-push` (activé par `npm install`) bloque tout push si l'une échoue. Ne jamais le contourner (`--no-verify` interdit).
- `main` n'est pas protégée côté GitHub : la discipline repose sur le hook et la CI.
- À chaque push, décider explicitement si la nouveauté mérite un test unitaire, et le justifier dans la pull request.
- Flux GitHub : `tests.yml` (réutilisable, seul endroit où sont définis les tests) ; `ci.yml` (demandes de fusion et `main` : tests puis déploiement du site) ; `deploy-database.yml` ; `release-addon.yml` ; `release-companion.yml` (étiquettes `compagnon-v<semver>`, installeurs publiés dans `MLDimo/vxv-compagnon`). Tout déploiement dépend de `tests.yml`.
- Versions de l'addon : étiquettes `v<semver>` sur `main`, publiées sur GitHub et CurseForge (projet 1774406) ; la
  première est la `v1.0.0`.

## Conventions Lua (addon)

- Lua 5.1, `## Interface: 16001` (WoW Forever, API Mainline 12.x avec restrictions Midnight).
- Code, noms et commentaires en anglais. Textes affichés aux joueurs en français.
- Un espace de noms privé par partie, créé par `Namespaces.lua` : chaque fichier commence par
  `local ns = select(2, ...).<Partie>` et ne voit que le sien (vérifié par le banc). Aucune globale hors SavedVariables,
  slash commands, `VXV_RaidData` et fichiers `External/`.
- Le socle expose une seule globale, `VXV` : l'API publique des parties (modules, bus interne, messages entre addons, événements du jeu, fenêtres, infobulle), décrite dans `addon/VXV/Core/Api.lua`. Les parties ne voient rien d'autre du socle, et n'y ajoutent que ce qu'elles utilisent.
- Données des raids : `addon/VXV/Data/Raids.lua`, écrit par `npm run generate` depuis `data/raids` (jamais modifié à la
  main, versionné : un test vérifie qu'il est à jour), chaque raid dans `VXV_RaidData[raidId]`, chargé avec le jeu ;
  `VXV/Raid` y trouve le raid de l'instance où se trouve le joueur.
- Données sauvegardées (`VXV_DB`) : numéro de schéma, et migrations appliquées au chargement ; une migration publiée ne change plus.
- Un fichier = une responsabilité. Module exposé via `ns.<Module>` ; dépendances lues en tête de fichier (`local Util = ns.Util`).
- Nommage : `PascalCase` pour modules et fonctions publiques, `camelCase` pour locales, `UPPER_SNAKE_CASE` pour constantes. Pas de nombre magique.
- Indentation 4 espaces, 120 caractères max, lint via `.luacheckrc`.
- Tout appel à une API Blizzard dont le nom varie passe par `Compat` (contrat `ok, ...` façon `pcall`).
- Toute valeur venant du client peut être « secrète » : passer par `VXV.IsSecret` (`Util.IsSecret`) avant de comparer, concaténer ou stocker.
- SavedVariables lues uniquement dans `ADDON_LOADED` de l'addon, jamais au chargement du fichier.
- `ReloadUI()` est protégée sur Forever : demander au joueur de taper `/reload`.
- Ordre de chargement dans `VXV.toc` : `Namespaces.lua`, le socle, les données des raids, puis chaque partie à la suite
  (outillage, modules métier, interface, son `Bootstrap.lua` en dernier). Un nouveau fichier ou dossier demande de
  relancer le jeu, pas seulement `/reload`.
- La sonde `tools/VXV_Probe` passe `npm run check` avant `tools/install-probe.sh` ; le banc vérifie aussi ses lignes et ses globales.

## Formats échangés

Textes en lignes : la première porte le format et sa version (tout changement de format incrémente le numéro), puis une
ligne par enregistrement, son type en premier champ. Le détail de chaque ligne est dans le fichier qui l'écrit ou la lit
(`domain/` est `packages/server/src/domain/`, l'addon est dans `addon/`).

| Format | Sens | Écrit par | Lu par |
| --- | --- | --- | --- |
| `VXV-ROSTER-1` (`Prénom;Nom;CLASSE`, classe = jeton du jeu) | addon → site | `VXV/Core/Core/Roster.lua` (`/vxv liste`) | `domain/roster.ts` |
| `VXV-LOG-3` (journal d'un raid, fin de raid comprise) | addon → site | `VXV/Raid/RaidLog.lua` | `domain/raidLog.ts` |
| `VXV-METIERS-1` (métiers d'un personnage) | addon → site | `VXV/Artisans/Website.lua` | `domain/artisans.ts` |
| `VXV-DEATHROLL-1` (une partie, ligne `Y` : paiement confirmé) | addon → site | `VXV/Deathroll/Games.lua` | `domain/deathrolls.ts` |
| `VXV-CHIFOUMI-1` (une partie, ses manches ; ligne `Y` : paiement confirmé) | addon → site | `VXV/Chifoumi/Games.lua` | `domain/chifoumis.ts` |
| `VXV-OBJETS-1` (catégorie, sous-catégorie et emplacement des objets des raids) | addon → site | `VXV/Raid/ItemKinds.lua` | `domain/itemKinds.ts` |
| `VXV-COMBAT-1` (boss tués, soins reçus) | compagnon → site | `apps/companion/src/domain/combatLog.ts` | `domain/bossFights.ts` |
| `VXV-RAID-5` (événement, qui peut porter chaque objet et SR réutilisables compris) | site → addon | `domain/addonExport.ts` | `VXV/Raid/EventData.lua` |
| `VXV-ROLES-1` (rôles d'un événement, pour les officiers) | site → addon | `domain/addonEventRoles.ts` | `VXV/Core/Core/EventRoles.lua` |
| `VXV-PARIS-1` | site → addon | `domain/addonBets.ts` | `VXV/Paris/BetsData.lua` |
| `VXV-QUETES-2` (réponses aux quêtes publiées en jeu comprises) | site → addon | `domain/addonMissions.ts` | `VXV/Missions/QuestsData.lua` |
| `VXV-TITRES-1` (noms et règles compris) | site → addon | `domain/addonTitles.ts` | `VXV/Titles/TitlesData.lua` |
| `VXV-ARTISANS-1` (annuaire) | site → addon | `domain/addonArtisans.ts` | `VXV/Artisans/ArtisansData.lua` |
| `VXV-DEATHROLLS-3` (limite et dettes de chacun, sans le rôle Membre, portraits, parties à payer, 50 dernières avec leur paiement) | site → addon | `domain/addonGames.ts` | `VXV/Core/Core/DiceGames.lua` (`VXV/Deathroll/DeathrollData.lua`) |
| `VXV-CHIFOUMIS-3` (les mêmes lignes) | site → addon | `domain/addonGames.ts` | `VXV/Core/Core/DiceGames.lua` (`VXV/Chifoumi/ChifoumiData.lua`) |
| `VXV-RANKING-1` (25 premiers de chaque tableau) | site → addon | `domain/addonRanking.ts` | `VXV/Ranking/RankingData.lua` |
| `VXV-PVP-2` (événements PvP, duels, classement Elo et records) | site → addon | `domain/addonPvp.ts` | `VXV/PvP/PvpData.lua` |

- Vers le site : chaque texte se lit avec `domain/textFormat.ts` (lignes numérotées, un lecteur par type de ligne,
  `TextFormatError`).
- Vers l'addon : chaque format commence par les mêmes lignes `P` (export), `O` (officiers) et `M` (personnages des
  membres, lus par `VXV.MemberOf`), écrites par `addonHead` (`domain/addonText.ts`), et porte les réponses aux
  changements faits en jeu. `VXV.SiteData` (`VXV/Core/Core/SiteData.lua`) les lit, les garde, les prend du compagnon,
  du collage d'un officier (`/vxv importer`) et du relais des officiers (`Core/SharedData.lua`). Confiance entre
  addons : des données ne sont gardées que si leur expéditeur figure parmi les officiers nommés par le site, dans les
  nouvelles données comme dans celles déjà gardées.
- Compagnon ↔ addon : il écrit `VXV/Sync/External/Inbox.lua` (`ns.Inbox`, sans globale, format numéroté) et lit
  `VXV_SyncDB` sans l'exécuter (`@vxv/lua`) ; contrats dans `addon/VXV/Sync/Companion.lua` et `Outbox.lua`, et
  `apps/companion/src/domain/inbox.ts` et `outbox.ts`. Les autres parties passent par le bus du socle : `sync.inbox`
  (données apportées), `sync.put` (kind, clé, valeur à envoyer), `modules.started` (tous les modules démarrés) ; les
  textes à envoyer vont dans `VXV_SyncDB.texts`, par type puis clé (le site lit les types qu'il connaît).
- Compagnon ↔ site : `apps/web/app/api/compagnon` (`jeton`, `moi`, `donnees`, `envoi`), jeton porteur.

## Zéro erreur Lua chez les joueurs

Chaque famille d'erreur courante des addons est couverte par un test automatique avant toute version publiée.

| Erreur courante | Prévention | Test automatique |
| --- | --- | --- |
| API absente du client (anciennes globales, fonctions renommées) | Couche Compat uniquement | Toute globale lue par l'addon figure dans la liste des API mesurées sur Forever (inventaire de la sonde, base d'API capturée) |
| Événement inconnu ou interdit (`COMBAT_LOG_EVENT_UNFILTERED`) | Liste fermée d'événements | Chaque événement enregistré figure dans la liste validée par la sonde |
| SavedVariables lues trop tôt ou absentes au premier lancement | Lecture dans `ADDON_LOADED`, valeurs par défaut, migrations versionnées | Scénarios « première installation » et « mise à jour depuis la version précédente » |
| Valeurs secrètes comparées ou concaténées | `Util.IsSecret` | Simulateur renvoyant des noms secrets en combat |
| Action protégée en combat (cadres sécurisés, bouton minimap, `ReloadUI`) | Aucune action protégée, report après le combat | Simulateur avec `InCombatLockdown()` vrai, aucun `ADDON_ACTION_BLOCKED` |
| Bouton minimap : base de position nulle, forme de minimap inconnue, doublon avec le compartiment d'addons | Création après `ADDON_LOADED`, valeurs par défaut | Scénario sans données sauvegardées, et minimap sans `GetMinimapShape` |
| Objet pas encore en cache (`C_Item.GetItemInfo` renvoie nil) | Attente de `ITEM_DATA_LOAD_RESULT` | Simulateur renvoyant nil au premier appel |
| Globales qui fuient ou écrasent une autre addon, remplacement de fonctions Blizzard (taint) | Espace de noms privé, `hooksecurefunc` seulement | Analyse statique des globales (luacheck ou équivalent) en CI |
| Syntaxe hors Lua 5.1 | — | Analyse de syntaxe Lua 5.1 |
| Messages addon trop longs, trop rapides ou pendant un boss | File d'envoi du socle | Tests de la file : découpage 255 octets, débit, verrou de rencontre |
| Troncature d'un nom accentué au milieu d'un caractère | Découpage UTF-8 sûr | Tests sur des noms comme « Ðéjà Vu » |
| Ordre de chargement des parties | Un seul `.toc`, le socle en premier | Chargement de l'addon dans l'ordre du `.toc` par le simulateur |

Outil : le banc d'essai `tools/addon-harness` (fengari + client simulé, tests Vitest) charge l'addon comme le jeu, d'après son `.toc` (le socle et les parties d'un test seulement), et porte ces scénarios.

## Architecture du serveur (`@vxv/server`)

Partagé par le site et le bot. Trois couches, vérifiées par ESLint :
- `domain/` : règles pures, aucune dépendance.
- `application/` : cas d'usage ; ne connaissent que les interfaces de `ports.ts` (dépôts, unité de travail, horloge) et de `discordPorts.ts` (serveur de la guilde, annonces du bot).
- `infrastructure/` : SQL brut sur PostgreSQL (`SqlClient` : pg en production, PGlite dans les tests).
Dans une transaction, une requête après l'autre : le client d'une transaction n'en exécute qu'une à la fois (pg
déprécie la file d'attente), donc pas de `Promise.all` dans `application/` ni `infrastructure/` (règle ESLint).
`createApplication` assemble le tout. Les composants exécutés dans le navigateur n'importent que `@vxv/server/domain/*` (pur, sans pilote PostgreSQL), jamais `@vxv/server`. Chaque cas d'usage s'exécute dans une transaction (`UnitOfWork`), journal compris. Les tests des cas d'usage tournent sur une vraie base migrée (PGlite), sans doublure.

## Conventions TypeScript (site, bot, compagnon, outils)

- TypeScript strict (`tsconfig.base.json` : `strict`, `noUncheckedIndexedAccess`), modules ES, Node 22 ou plus.
- Chaque paquet étend `tsconfig.base.json` et expose `typecheck` (`tsc --noEmit`) et `test` (`vitest run`).
- Paquets internes consommés depuis leurs sources TypeScript (`exports` vers `src/index.ts`), sans étape de build. Scripts lancés avec `tsx`.
- ESLint (`typescript-eslint` strict) et Prettier (largeur 120) sur tout le code. Markdown et Lua ne sont pas formatés par Prettier.
- `npm run check` = formatage, lint, typage, tests unitaires, tests de bout en bout. C'est la commande de la CI et du hook `pre-push`.
- Tests unitaires avec Vitest, à côté du code testé (`*.test.ts`). Les paquets qui démarrent PGlite (PostgreSQL en WebAssembly) limitent Vitest à 2 processus et portent les délais à 30 s : chaque instance coûte de la mémoire, et un poste de 8 Go sature au-delà. Le banc de l'addon aussi : ses scénarios à plusieurs joueurs simulés dépassaient les 5 s par défaut sur ce poste chargé (jeu ouvert), sans rien changer à ce qu'ils vérifient, le temps du jeu étant simulé.
- Compagnon (`apps/companion`) : mêmes couches que le serveur (`domain`, `application` avec ses ports, `infrastructure`), plus `main` (Electron) et `renderer` (fenêtre). esbuild regroupe tout dans `dist`, l'application n'embarque aucun `node_modules` ; Electron est épinglé à une version exacte (electron-builder l'exige). Fenêtre isolée : `contextIsolation`, `sandbox`, CSP stricte, actions nommées vérifiées par le processus principal.
- Tests de bout en bout avec Playwright (`apps/web/e2e/*.spec.ts`) : le site construit (`next start`) sur une base PGlite migrée et préparée par les vrais cas d'usage. Chaque parcours visible par un joueur ou un officier y a au moins un test.
- Une variable d'environnement facultative du site reste commentée dans `apps/web/.env.example` : la CI exige sur Vercel toutes les autres.

## Base de données (Supabase)

- Migrations SQL dans `supabase/migrations`, nommées `AAAAMMJJHHMMSS_sujet.sql`, jamais modifiées une fois fusionnées : toute évolution passe par une nouvelle migration.
- Toutes les tables activent la sécurité par ligne sans politique : seul le serveur (rôle service) lit et écrit.
- Le journal (`journal`) est en ajout seul, motif obligatoire, garanti par des triggers.
- Déploiement : `tools/deploy-database.sh` (migrations puis données de raid), automatique vers test, manuel vers production (voir le README).
- Une migration lue par le code fusionné se déploie en production aussitôt la fusion faite (`deploy-database.yml`, cible production) : le site part en production automatiquement, la base non.
- Les règles d'intégrité vivent dans le schéma (contraintes) et sont couvertes par des tests PGlite (`supabase/tests`). `@vxv/database/testing` fournit une base migrée pour les tests des autres paquets.

## Contraintes WoW Forever

Mesurées par la sonde (détail et journaux : `docs/phase-0/resultats.md`).

- Client moderne : utiliser uniquement les API `C_*`. Les anciennes globales sont absentes (`SendAddonMessage`, `GetLootMethod`, `InviteUnit`, `ConvertToRaid`, `GetNumSkillLines`, `GetNumTradeSkills`).
- SavedVariables relues après `/reload` et après redémarrage. Un fichier Lua réécrit par un programme externe est relu au `/reload` ou au lancement suivant (jusqu'à 2 Mo au moins).
- Pas de royaume côté joueur. Un personnage = prénom + nom de famille, couple unique dans tout le jeu (clé naturelle) : `UnitName` renvoie le prénom puis le nom de famille à la place du royaume, `GetUnitName(unit, true)` renvoie « Prénom Nom ». Pas de serveur mais un type de monde (PvE, PvP, RP, HC), que `GetRealmName()` reflète (ex. « Classic Beta PvP ») : il est commun à toute la guilde, donc hors de l'identité d'un personnage.
- Noms secrets : seulement ceux des ennemis en combat. Joueurs et membres du groupe restent lisibles, même pendant un boss.
- Messages addon : 255 octets maximum (au-delà, tronqués sans erreur), 10 envois d'affilée par préfixe puis 1 par seconde, et bloqués pendant une rencontre de boss uniquement (`AddOnMessageLockdown`, verrou levé juste après ENCOUNTER_END). Expéditeur au format « Prénom Nom ». Sur GUILD, l'expéditeur ne reçoit pas ses propres messages (contrairement à PARTY).
- Boss tué = `ENCOUNTER_END` avec succès ; `BOSS_KILL` et `ENCOUNTER_LOOT_RECEIVED` ne se déclenchent pas.
- Gagnant d'un objet en butin de groupe : `C_LootHistory.GetSortedInfoForDrop` (nom, classe, GUID, jet).
- Maître du butin : interface classique présente (`MasterLooterFrame`, `GiveMasterLoot`, captable par `hooksecurefunc`). L'addon peut appeler `GiveMasterLoot`, même pendant un boss. Liste de guilde : `GetGuildRosterInfo`, pas plus d'une demande toutes les 10 s.
- Sans clic du joueur (réaction à un événement) : `C_PartyInfo.InviteUnit`, `C_PartyInfo.ConvertToRaid`, `C_ChatInfo.SendChatMessage` sur le canal du raid (hors boss) et `RandomRoll` fonctionnent ; un message du chat de guilde ne part que d'un clic (sonde T14, 10 novembre), comme l'annonce d'une partie du Dé Pipé, envoyée par le clic « Accepter » du défié.
- `/roll` : lu dans CHAT_MSG_SYSTEM avec le format du jeu `RANDOM_ROLL_RESULT`, pour tous les joueurs.
- Pendant une rencontre de boss : envoi de chat bloqué (ADDON_ACTION_BLOCKED, même depuis un clic), messages du groupe et messages système secrets (`/roll` compris). Tout redevient normal après ENCOUNTER_END.
- Statistiques lisibles hors combat (196 compteurs), dont « Poissons et autres objets pêchés » (1456) et « Nombre total de victoires honorables » (588) ; aucun compteur de récoltes (herbes, minerais, peaux).
- `string.format` du jeu (Lua 5.1) refuse `nil` et les booléens ; le banc d'essai est aussi strict.
- Compteur de dégâts du jeu (`C_DamageMeter`) : secret pendant le combat, lisible après pour tout le groupe ; nom secret pour un joueur qui a quitté le groupe.
- Morts du groupe : `UnitIsDeadOrGhost` et les noms des membres restent lisibles pendant un boss.
- Affichage : infobulles via `TooltipDataProcessor`, canal de guilde via le filtre des messages, liste de guilde moderne (`CommunitiesFrame`) via `ScrollUtil.AddInitializedFrameCallback`.
- Métiers : `GetProfessions` et `GetProfessionInfo` (nom, niveau, maximum, ligne de compétence) ; recettes connues via `C_TradeSkillUI` (`GetBaseProfessionInfo`, `GetAllRecipeIDs`, `GetRecipeInfo` avec `learned`), une seconde après `TRADE_SKILL_SHOW`, quand la fenêtre du métier est ouverte. `TRADE_SKILL_UPDATE` refusé (`TRADE_SKILL_LIST_UPDATE` accepté).
- `COMBAT_LOG_EVENT_UNFILTERED` interdit : le client émet ADDON_ACTION_FORBIDDEN, sans erreur Lua.
- Journaux écrits par le jeu : l'addon allume sans clic `LoggingCombat(true)`, `LoggingChat(true)` et le mode avancé
  (`advancedCombatLogging`). Le journal de combat (`Logs/WoWCombatLog-*.txt`) s'écrit pendant la partie (soins reçus
  et rencontres de boss compris ; joueurs par prénom et GUID, sans nom de famille) ; le journal du chat n'est écrit qu'à la fermeture du jeu.
  Canal de discussion privé : envois sans clic bloqués.
- Pêche (sonde, 8 novembre) : un bouton sécurisé de l'addon lance la Pêche au clic et par une touche que l'addon lie
  (`SetOverrideBindingClick`) ; l'addon équipe la canne (`C_Item.EquipItemByName`) et lit sacs, mains et appât
  (`C_Container`, `GetInventoryItemID`, `GetWeaponEnchantInfo`). La cible d'interaction suit les objets proches
  (`SoftTargetInteract` à 3 par défaut, `PLAYER_SOFT_INTERACT_CHANGED`), le bouchon dès le lancer sauf si une créature
  est plus près ; pas de commande `/interact`. Ligne à l'eau 30 s (`UnitChannelInfo`), prise reconnue par
  `IsFishingLoot`, zone par `C_Map`. Refus lus dans les textes du client : `SPELL_FAILED_LOW_CASTLEVEL` (« Niveau de
  la technique insuffisant »), `SPELL_FAILED_FISHING_TOO_LOW` (« Requiert %d en Pêche »), `SPELL_FAILED_NOT_FISHABLE`.
- `PlaySound` et `SOUNDKIT` présents ; événements `PLAYER_ENTERING_WORLD` et `ZONE_CHANGED_NEW_AREA` acceptés.
- Habillage : textures PNG et TGA de l'addon affichées nettes en `NEAREST`, même hors puissance de deux ; polices TTF de l'addon chargées en différé (premier `SetFont` à `false`) ; chinois et coréen absents de nos polices, affichés par une famille de polices (`CreateFontFamily`) qui prend les polices du jeu pour ces alphabets ; `RAID_CLASS_COLORS`, `C_ClassColor`, `UnitRace`, `UnitSex` et `UnitClass` présents.

## graphify

Graphe du code, de la documentation et du schéma SQL dans `graphify-out/`, local à chaque machine (ignoré par git ;
`.graphifyignore` écarte les fichiers générés, les journaux de la sonde et les médias).

- Pour une question sur le code, d'abord `graphify query "<question>"`, puis `graphify path "<A>" "<B>"` pour le lien
  entre deux éléments et `graphify explain "<concept>"` pour un concept : ils renvoient un sous-graphe ciblé, plus court
  que `graphify-out/GRAPH_REPORT.md` ou une recherche brute.
- `graphify-out/GRAPH_REPORT.md` seulement pour une vue d'ensemble de l'architecture.
- Après une modification du code ou un `git pull` : `graphify update .` (analyse locale, sans appel à un modèle).
- Pas de `graphify hook install` : les hooks git du projet vivent dans `.githooks` (dont le `pre-push`).
