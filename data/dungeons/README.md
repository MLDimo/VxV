# Données des donjons

Un fichier JSON par donjon, pour la quête « Donjons en guilde » : un donjon compte quand le groupe tue son dernier
boss, avec un autre membre de la guilde équipé de VXV. Ajouter un donjon, c'est ajouter un fichier ici : aucun code à
modifier. `npm run check` valide tous les fichiers ; `npm run generate` en tire les données de l'addon
(`addon/VXV/Missions/Dungeons.lua`, à valider avec le JSON : un test vérifie qu'il est à jour).

Le nom du fichier est l'identifiant du donjon : minuscules et tirets, par exemple `salle-des-thanes.json`. Un donjon à
plusieurs ailes a un fichier par aile, avec la même instance et le dernier boss de l'aile (`hache-tripes-est.json`) ;
un donjon ne compte qu'une fois par passage, jusqu'à ce que le joueur en sorte. Exemple :

```json
{
  "name": "La salle des Thanes",
  "instanceId": 3065,
  "lastBoss": { "encounterId": 3496, "name": "Durgen Mornemartel" }
}
```

| Champ | Sens | Où le trouver en jeu |
| --- | --- | --- |
| `name` | Nom affiché du donjon | — |
| `instanceId` | Identifiant de l'instance (table `Map` du client) | `/vxvtest loot status`, valeur « id » |
| `lastBoss.encounterId` | Identifiant de la rencontre du dernier boss (table `DungeonEncounter`), unique entre tous les fichiers | Événement `ENCOUNTER_END` dans le journal de la sonde |
| `lastBoss.name` | Nom du dernier boss | — |

Aucun identifiant deviné : il ne compterait rien, ou compterait un autre boss. Les donjons de Forever ne gardent pas
tous les identifiants de Classic (Edwin VanCleef : 2747).

## Fichiers actuels

Les 26 donjons et ailes de Classic et les 9 nouveaux donjons de Forever, lus le 8 décembre dans les tables `Map` et
`DungeonEncounter` du client (1.60.1.71309), déchiffrées avec les clés de son cache pour les nouveaux donjons. Le
dernier boss est celui du bout du donjon, pas toujours le dernier du journal des rencontres (boss rares, boss
invoqués). À confirmer en jeu (`docs/tests-en-jeu.md`) : le Temple englouti, refait par Forever, dont l'ordre du journal
n'est plus celui de Classic, et le nom de La Cité engloutie (carte encore chiffrée).
