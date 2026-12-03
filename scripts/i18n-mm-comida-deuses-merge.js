// 03/12/2026: a comida dos DEUSES (o banquete do Céu) e o terceiro caixa do Empório.
// Pedido do Alex: um caixa por dieta — Raposa (carne), Vampiro (sangue) e o dos deuses; os monstros
// bebem sangue e os humanos (Sergio, Ekaterina) comem carne. Os 17 pratos do Céu são PARES dos da
// Raposa com os mesmos números (back: utils/meuMundoLife.js GOD_PAIRS). Apelidos da alma = `soulFood*_deus`.
// Idempotente. Chaves novas = fill-if-absent. node <script> [pasta]
const fs = require("fs")
const path = require("path")
const DIR = process.argv[2] || path.join(__dirname, "..", "messages")

// [chave, pt, en, es]
const NEW = [
  ["item_ambrosia_dourada", "Ambrosia dourada do banquete do Céu", "Golden ambrosia from the Sky banquet", "Ambrosía dorada del banquete del Cielo"],
  ["item_faisao_celeste", "Faisão celeste com ervas de nuvem", "Celestial pheasant with cloud herbs", "Faisán celeste con hierbas de nube"],
  ["item_prato_salao_dourado", "Prato do salão dourado (grãos de ouro, assado e folhas do Céu)", "Golden hall plate (golden grains, roast and Sky greens)", "Plato del salón dorado (granos de oro, asado y hojas del Cielo)"],
  ["item_figos_ouro", "Cesto de figos e uvas de ouro", "Basket of golden figs and grapes", "Cesta de higos y uvas de oro"],
  ["item_ovos_fenix", "Ovos de fênix na frigideira de ouro", "Phoenix eggs in a golden pan", "Huevos de fénix en sartén de oro"],
  ["item_creme_nuvem", "Creme de nuvem com mel do Céu", "Cloud cream with Sky honey", "Crema de nube con miel del Cielo"],
  ["item_sopa_estrelas", "Sopa de estrelas", "Star soup", "Sopa de estrellas"],
  ["item_prato_banquete", "Prato do banquete (cordeiro dourado, pão de mel e uvas)", "Banquet plate (golden lamb, honey bread and grapes)", "Plato del banquete (cordero dorado, pan de miel y uvas)"],
  ["item_torta_celeste", "Torta celeste de carne e mel", "Celestial meat and honey pie", "Pastel celeste de carne y miel"],
  ["item_pernil_celeste", "Pernil dourado na brasa do Céu", "Golden leg roasted on Sky embers", "Pernil dorado a la brasa del Cielo"],
  ["item_espeto_trovao", "Espeto do trovão", "Thunder skewer", "Brocheta del trueno"],
  ["item_bolinho_ambrosia", "Bolinho de ambrosia frito", "Fried ambrosia fritter", "Buñuelo de ambrosía frito"],
  ["item_doce_ouro", "Doce de ouro em folha", "Gold-leaf sweet", "Dulce de oro en hoja"],
  ["item_caldo_nuvem", "Caldo de nuvem", "Cloud broth", "Caldo de nube"],
  ["item_lascas_ouro", "Lascas de pão de ouro", "Golden bread crisps", "Láminas de pan de oro"],
  ["item_biscoito_estrela", "Biscoito de estrela", "Star biscuit", "Galleta de estrella"],
  ["item_espumante_uva_ouro", "Espumante de uva dourada", "Golden grape sparkler", "Espumoso de uva dorada"],
  ["soulFoodSalmon_deus", "Ambrosia", "Ambrosia", "Ambrosía"],
  ["soulFoodChicken_deus", "Faisão", "Pheasant", "Faisán"],
  ["soulFoodWholegrain_deus", "Prato dourado", "Golden plate", "Plato dorado"],
  ["soulFoodFruit_deus", "Figo de ouro", "Golden fig", "Higo de oro"],
  ["soulFoodOmelette_deus", "Ovo de fênix", "Phoenix egg", "Huevo de fénix"],
  ["soulFoodYogurt_deus", "Creme de nuvem", "Cloud cream", "Crema de nube"],
  ["soulFoodSoup_deus", "Sopa de estrelas", "Star soup", "Sopa de estrellas"],
  ["soulFoodPF_deus", "Banquete", "Banquet", "Banquete"],
  ["soulFoodBurger_deus", "Torta celeste", "Sky pie", "Pastel celeste"],
  ["soulFoodPizza_deus", "Pernil dourado", "Golden roast", "Pernil dorado"],
  ["soulFoodHotdog_deus", "Espeto do trovão", "Thunder skewer", "Brocheta del trueno"],
  ["soulFoodCoxinha_deus", "Bolinho de ambrosia", "Ambrosia fritter", "Buñuelo de ambrosía"],
  ["soulFoodChocolate_deus", "Doce de ouro", "Gold sweet", "Dulce de oro"],
  ["soulFoodNoodles_deus", "Caldo de nuvem", "Cloud broth", "Caldo de nube"],
  ["soulFoodChips_deus", "Lascas de ouro", "Gold crisps", "Láminas de oro"],
  ["soulFoodCookie_deus", "Biscoito de estrela", "Star biscuit", "Galleta de estrella"],
  ["soulFoodSoda_deus", "Espumante", "Sparkler", "Espumoso"],
  ["mkCounter_carne", "Caixa da Raposa", "Fox checkout", "Caja del Zorro"],
  ["mkCounter_sangue", "Caixa do Vampiro", "Vampire checkout", "Caja del Vampiro"],
  ["mkCounter_deus", "Caixa dos Deuses", "Gods' checkout", "Caja de los Dioses"],
  ["mkNotYourDiet", "Não é da dieta do seu personagem", "Not your character's diet", "No es de la dieta de tu personaje"],
  ["pvDietNote_deus", "Aqui os deuses só tomam a água da fonte. O banquete do Céu fica no caixa dos Deuses, no Empório.", "Gods can only have spring water here. The Sky banquet is at the Gods' checkout, in the Emporium.", "Aquí los dioses solo toman agua de la fuente. El banquete del Cielo está en la caja de los Dioses, en el Emporio."],
]

const LOCS = ["pt-BR", "en", "es"]
for (const [i, loc] of LOCS.entries()) {
  const file = path.join(DIR, `${loc}.json`)
  const dict = JSON.parse(fs.readFileSync(file, "utf8"))
  const mm = (dict.MeuMundo = dict.MeuMundo || {})
  for (const row of NEW) if (!(row[0] in mm)) mm[row[0]] = row[1 + i]
  fs.writeFileSync(file, JSON.stringify(dict, null, 2) + "\n")
}
console.log("ok: comida dos deuses e o caixa dos Deuses")
