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
| `icon`, `quality`, `tooltip` | Icône, qualité (0 médiocre à 7 héritage) et lignes de l'infobulle, montrées par le site comme dans le jeu (facultatifs) | `npm run fetch-items -w @vxv/data-generator` |

Règles vérifiées : champs obligatoires et sans faute de frappe, identifiants uniques entre tous les raids, et un même objet toujours sous le même nom.

L'icône, la qualité et l'infobulle de chaque objet viennent des infobulles françaises de Wowhead :
`npm run fetch-items -w @vxv/data-generator` les ajoute aux objets qui n'en ont pas (tous avec `-- --refresh`) et
copie les icônes dans `apps/web/public/images/objets`. Le nom reste celui du fichier, lu dans le client : Wowhead
n'a pas encore les noms français des objets de Forever. Ce qu'il ajoute à ses infobulles (où l'objet tombe, sa
chance) est laissé de côté.

Le type des objets (tissu, mailles, dague, arme à deux mains…) ne s'écrit pas ici : l'addon de chaque membre le lit
dans le jeu et l'envoie au site par le compagnon, qui en déduit les classes qui peuvent les équiper.

## Fichiers actuels

- `ubrs.json`, le Pic Blackrock supérieur, raid à 10 de la guilde (demande du propriétaire du 21 novembre) : valeurs de
  WoW Classic, à vérifier en jeu (`docs/tests-en-jeu.md`). Objets rares et épiques propres à chaque boss, d'après les
  tables de Wowhead Classic, sans ceux de Season of Discovery (absents de Forever) ; ceux de Gyth avec Rend, de la même
  rencontre. Jed Runewatcher et Goraluk Brisenclume n'y sont pas : sans identifiant de rencontre connu.

- `profondeurs-des-tertres.json`, `sommet-hyjal.json` et `repaire-onyxia.json`, les raids ouverts le 9 décembre
  (raids de 10, 20 et 40). Instances, rencontres et leur ordre lus dans le client le 10 décembre, après l'ouverture :
  Onyxia 249 (rencontre 1084), Sommet d'Hyjal 2981 (13 boss), Profondeurs des tertres 3052 (9 rencontres, que le
  client nomme « Les profondeurs des Saisons » ; Umbrinoth n'a pas encore de butin connu). Butin d'après les tables
  par boss de Wowhead (guides du butin d'Hyjal, des Profondeurs et d'Onyxia, 10 décembre), relié aux rencontres par
  leurs noms : celles d'Hyjal « Chevaucheur d'hippogryphe » (Sylvestris Dusksong, liée à sa monture Stormwraith),
  « Prêtresse de l'éclipse » (Anara Chillwind) et « Restaurer le dieu polaire » (Elder Minderel) sont déduites du
  butin, à confirmer par le premier journal de raid. Puis 77 objets de plus, les 10 et 12 décembre, d'après les
  infobulles de Wowhead (« Dropped by » ; Vaelorian et Elder Sendariel sont le Conseil des Épines) ; trois épiques
  tombés sur des créatures absentes des raids et des journaux de combat (Valdrus Blackthorne, Lady Starsong, Enslaved
  Felhunter) sont laissés de côté. Un boss sans butin connu n'a pas de SR. Noms français lus dans le client, une fois
  les objets vus en jeu (`ItemSparse` et son cache) ; Kathris la Hantée nommée comme dans le journal de combat.

La salle des Thanes, donjon de la bêta, n'est pas un raid : elle ne sert plus qu'aux tests de
bout en bout.
