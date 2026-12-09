# Données des raids

Un fichier JSON par raid. Ajouter un raid, c'est ajouter un fichier ici : aucun code à modifier.
`npm run check` valide tous les fichiers ; `npm run generate` en tire les données de l'addon
(`addon/VXV/Data/Raids.lua`, à valider avec le JSON : un test vérifie qu'il est à jour) et celles de la base.

## Format

Le nom du fichier est l'identifiant du raid : minuscules et tirets, par exemple `mont-hyjal.json`.
Exemple tiré de La salle des Thanes, le donjon de la bêta, devenu le raid de test des tests de bout en bout
(`apps/web/e2e/raids/salle-des-thanes.json`) :

```json
{
  "name": "La salle des Thanes",
  "instanceId": 3065,
  "bosses": [
    {
      "encounterId": 3493,
      "name": "Faldrim Courbenclume",
      "loot": [{ "itemId": 271096, "name": "Brassards brindecieux" }]
    }
  ]
}
```

| Champ | Sens | Où le trouver en jeu |
| --- | --- | --- |
| `name` | Nom affiché du raid | — |
| `instanceId` | Identifiant de l'instance (facultatif tant qu'il n'est pas relevé) | `/vxvtest loot status`, valeur « id » |
| `bosses` | Boss dans l'ordre habituel des combats (vide tant qu'ils ne sont pas relevés) | — |
| `encounterId` | Identifiant de la rencontre | Événement `ENCOUNTER_START` dans le journal de la sonde |
| `loot` | Objets que le boss peut donner (vide tant qu'ils ne sont pas connus : pas de SR sur ce boss) | Lignes « butin attribué » de la sonde, ou objets donnés du journal du raid (le journal d'aventure est vide sur Forever) |
| `itemId` | Identifiant de l'objet | Nombre après `item:` dans un lien d'objet |

Règles vérifiées : champs obligatoires et sans faute de frappe, identifiants uniques entre tous les raids, et un même objet toujours sous le même nom.

Le type des objets (tissu, mailles, dague, arme à deux mains…) ne s'écrit pas ici : l'addon de chaque membre le lit
dans le jeu et l'envoie au site par le compagnon, qui en déduit les classes qui peuvent les équiper.

## Fichiers actuels

- `ubrs.json`, le Pic Blackrock supérieur, raid à 10 de la guilde (demande du propriétaire du 21 novembre) : valeurs de
  WoW Classic, à vérifier en jeu (`docs/tests-en-jeu.md`). Objets rares et épiques propres à chaque boss, d'après les
  tables de Wowhead Classic, sans ceux de Season of Discovery (absents de Forever) ; ceux de Gyth avec Rend, de la même
  rencontre. Jed Runewatcher et Goraluk Brisenclume n'y sont pas : sans identifiant de rencontre connu.

- `profondeurs-des-tertres.json`, `sommet-hyjal.json` et `repaire-onyxia.json`, les raids qui ouvrent le 9 décembre
  (raids de 10, 20 et 40), nommés avant leur ouverture (décision du propriétaire du 30 novembre) pour programmer les
  soirées. Instances et rencontres lues dans le client (8 décembre) : Onyxia 249 (rencontre 1084), Sommet d'Hyjal 2981 ;
  les boss d'Hyjal et des Profondeurs, chiffrés dans le client, s'ajoutent à l'ouverture des raids. Butin vide
  (décision du propriétaire du 9 décembre ; le journal d'aventure du client est vide) : pas de SR ni de rappel des SR
  tant qu'il manque, il se remplit des objets donnés aux premières soirées. Le client nomme « Les profondeurs des
  Saisons » la seule autre carte de raid neuve (3052), à confirmer comme celle des Profondeurs des tertres.

La salle des Thanes, donjon de la bêta, n'est pas un raid : elle ne sert plus qu'aux tests de
bout en bout.
