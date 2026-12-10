import { describe, expect, it } from "vitest";
import { parseWowheadTooltip } from "./wowheadTooltip.ts";

/** Wowhead's French tooltip of Perce-rêves (278202), as nether.wowhead.com/forever served it on 10 December. */
const DREAMPIERCER =
  '<table><tr><td><!--nstart--><b class="q4">[Dreampiercer]</b><!--nend--><!--ndstart--><!--ndend--><span class="q"><br>Niveau d\'objet <!--ilvl-->65</span><!--bo--><br>Lié quand ramassé<!--ue--><!--ue--><table width="100%"><tr><td>Deux mains</td><th><!--scstart2:6--><span class="q1">Armes d\'hast</span><!--scend--></th></tr></table><!--rf--><table width="100%"><tr>\n    <td><span><!--dmg-->Dégâts : 147 - 222</span></td>\n    <th>Vitesse <!--spd-->3.00</th>\n</tr></table><!--dps-->(61.50 dégâts par seconde)<br><span><!--stat4-->+21 Force</span><br><span><!--stat7-->+18 Endurance</span><br><span><!--stat6-->+14 Esprit</span><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--><!--rs--><!--e--><!--ps--></td></tr></table><table><tr><td>Niveau <!--rlvl-->60 requis<br><!--rr--><!--useText:0:1--><span id="useText1" class="q2">Chances quand vous touchez : <!--useEffect:0:1--><a href="/forever/fr/spell=16908/dissipation-de-la-magie" class="q2">Dissipe un effet magique sur l\'adversaire actuel.</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class="whtt-sellprice">Prix de Vente: <span class="moneygold">10</span> <span class="moneysilver">53</span> <span class="moneycopper">42</span></div><div class="whtt-extra whtt-droppedby">Dépouillé sur: </div><div class="whtt-extra whtt-dropchance">Chance de Butin: 7.02%</div></td></tr></table>';

/** A set token: classes in links, a grey quote with entities, Wowhead's drop lines and no sell price. */
const TOKEN =
  '<table><tr><td><!--nstart--><b class="q4">Espauliers corrompus du gardien</b><!--nend--><span class="q whtt-extra whtt-ilvl"><br>Niveau d\'objet <!--ilvl-->65</span><!--bo--><br>Lié quand ramassé<div class="wowhead-tooltip-item-classes">Classes : <a href="/forever/fr/class=3/chasseur" class="c3">Chasseur</a>, <a href="/forever/fr/class=8/mage" class="c8">Mage</a></div></td></tr></table><table><tr><td>Niveau <!--rlvl-->60 requis<br><span class="q0">&quot;Usé&nbsp;par le temps&quot;</span><div class="whtt-extra whtt-droppedby">Dépouillé sur: </div><div class="whtt-extra whtt-dropchance">Chance de Butin: 33.33%</div></td></tr></table>';

describe("parseWowheadTooltip", () => {
  it("reads a weapon's lines under its name, a slot and its type on one line, the effect in green, the sell price last", () => {
    expect(parseWowheadTooltip(DREAMPIERCER)).toEqual([
      { text: "Niveau d'objet 65", tone: "yellow" },
      { text: "Lié quand ramassé" },
      { text: "Deux mains", right: "Armes d'hast" },
      { text: "Dégâts : 147 - 222", right: "Vitesse 3.00" },
      { text: "(61.50 dégâts par seconde)" },
      { text: "+21 Force" },
      { text: "+18 Endurance" },
      { text: "+14 Esprit" },
      { text: "Niveau 60 requis" },
      { text: "Chances quand vous touchez : Dissipe un effet magique sur l'adversaire actuel.", tone: "green" },
      { text: "Prix de vente : 10 po 53 pa 42 pc" },
    ]);
  });

  it("keeps the classes of a token, decodes entities and leaves out where the item drops", () => {
    expect(parseWowheadTooltip(TOKEN)).toEqual([
      { text: "Niveau d'objet 65", tone: "yellow" },
      { text: "Lié quand ramassé" },
      { text: "Classes : Chasseur, Mage" },
      { text: "Niveau 60 requis" },
      { text: '"Usé par le temps"', tone: "grey" },
    ]);
  });
});
