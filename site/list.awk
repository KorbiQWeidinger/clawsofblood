# Writes the pages that are made from tables alone: the index of everything below the address `here`, or the entry of one
# creature, biome or asset. Used by build.sh. Their look is site/look.css. FACTS is what `play.facts.main` prints. `mark` and
# those in `marks`, one for each biome, change with the files that draw them, so that no old one is taken from the cache.
#   awk -v here=assets -v mark=1 -v marks="voltwood=1 other=1" -f site/list.awk FACTS PAGES
function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
function safe(s) { gsub(/&/, "\\&amp;", s); gsub(/</, "\\&lt;", s); gsub(/"/, "\\&quot;", s); return s }
function up(n,  s) { s = ""; while (n-- > 0) s = s "../"; return s }
function below(a, b) { return index(a, b "/") == 1 }
function last_part(a) { sub(/.*\//, "", a); return a }
function above(a) { return sub(/\/[^\/]*$/, "", a) ? a : "" }
# From this page to an address: the way up to the start and down again.
function way(a) { return below(a, here) ? substr(a, length(here) + 2) (a ~ /\?/ ? "" : "/") : up(depth) a (a ~ /\?/ ? "" : "/") }
function is_entry(i) { return from[i] == "creature" || from[i] == "biome" || from[i] == "asset" }
function row(address, words, more) { return "<a class=\"row on-to\" href=\"" safe(address) "\"><span><b>" words "</b>" more "</span></a>" }

# What draws an entry, for site/live.ts: a creature by its folder, a biome by the asset that stands for it, an asset by its first number.
function shows(i, number,  biome) {
  if (from[i] == "creature") { painter["creature"] = 1; return "creature:" last_part(at[i]) }
  biome = from[i] == "biome" ? at[i] : above(at[i]); biomes[biome] = 1
  return last_part(biome) ":" (from[i] == "biome" ? more[i] : last_part(at[i]) ":" (number == "" ? first(i) : number))
}
function first(i,  n) { split(more[i], n, ","); return n[1] }
function live(what, whole) { return "<canvas class=\"live" whole "\" data-show=\"" what "\" aria-hidden=\"true\"></canvas>" }
# Every tile is the same: a live picture, a number, a name and its kind.
function tile(i) {
  return (i == me ? "<div class=\"tile\" aria-current=\"page\">" : "<a class=\"tile\" href=\"" way(at[i]) "\">") live(shows(i)) \
    "<i>" number[i] "</i><b>" name[i] "</b><span>" kind[i] "</span>" (i == me ? "</div>" : "</a>")
}

function begin() {
  print "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">"
  print "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">"
  print "<title>" name[me] " · Claws of Blood</title>"
  print "<link rel=\"icon\" href=\"" up(depth) "tab.png\" type=\"image/png\" sizes=\"64x64\">"
  print "<link rel=\"apple-touch-icon\" href=\"" up(depth) "apple-touch-icon.png\">\n<meta name=\"theme-color\" content=\"#050d26\">"
  print "<link rel=\"stylesheet\" href=\"" up(depth) "look.css\">\n</head>\n<body class=\"list\">\n<main>"
}
function end(  from, key, i) {
  print "</main>\n<script src=\"" up(depth) "look.js\"></script>\n<script>Look.page(document.querySelector('main'));</script>"
  print "<script src=\"" up(depth) "live.js?" mark "\"></script>"
  if ("creature" in painter) {
    from = up(depth) "assets/creatures/live/"
    print "<script>const FORMS = {};</script>\n<script src=\"" from "form.js?" mark "\"></script>\n<script src=\"" from "live.js?" mark "\"></script>"
  }
  # Only the biomes this page shows. The scripts of Voltwood still ask the page where they are; those of others find it out themselves.
  for (i = 1; i <= rows; i++) if (at[i] in biomes) {
    key = last_part(at[i]); from = up(depth) at[i] "/parts/"
    if (key == "voltwood") print "<script>const SHOW = 'assets', BASE = '" from "', MARK = '" mark_of[key] "';</script>"
    print "<script src=\"" from "pieces.js?" mark_of[key] "\"></script>\n<script src=\"" from "tiles.js?" mark_of[key] "\"></script>"
  }
  print "</body>\n</html>"
}

# The creatures that come from the same one share a pane, each after the one it evolves from. Everything else has a pane of its own.
function base(i,  steps) { while (from[i] == "creature" && more[i] in creature && steps++ < 9) i = creature[more[i]]; return i }
function line(b,  i, n) {
  print "<div class=\"line glass\">"
  for (i = 1; i <= rows; i++) if (is_entry(i) && base(i) == b) print (n++ ? "<i class=\"then\" aria-hidden=\"true\"></i>" : "") tile(i)
  print "</div>"
}
function index_of(address,  i, n, order, k) {
  for (i = 1; i <= rows; i++) if (is_entry(i) && above(at[i]) == address && base(i) == i) { for (k = n++; k > 0 && number[order[k]] > number[i]; k--) order[k + 1] = order[k]; order[k + 1] = i }
  print "<div class=\"" (address in many ? "grid" : "lines") "\">"
  for (k = 1; k <= n; k++) line(order[k])
  print "</div>"
}

function list(  i, others) {
  begin()
  print "<header><h1>" name[me] "</h1><a class=\"back glass\" href=\"../\">Back</a></header>"
  if (here in filled) index_of(here)
  else for (i = 1; i <= rows; i++) if (above(at[i]) == here) {
    if (from[i] == "list") { print "<h2>" name[i] "</h2>"; index_of(at[i]) }
    else others = others row(way(at[i]), name[i]) "\n"
  }
  if (others != "") print "<section class=\"glass\">\n" others "</section>"
  end()
}

function entry(  key, b, i, n, steps, numbers, look) {
  key = last_part(here); b = base(me)
  begin()
  if (from[me] != "asset") print "<script>if (location.search || location.hash) location.replace('3d/' + location.search + location.hash);</script>"
  print "<header><div><p class=\"small\">" number[me] " · " kind[me] "</p><h1>" name[me] "</h1></div><a class=\"back glass\" href=\"../\">Back</a></header>"
  print "<div class=\"entry\">\n" live(shows(me), " whole") "\n<div>\n<p class=\"about\">" text[me] "</p>"
  if (from[me] == "creature") {
    for (i = 1; i <= rows; i++) if (from[i] == "creature" && base(i) == b) {
      n++
      if (more[i] in creature && (i == me || creature[more[i]] == me)) steps = steps row("../evolutions/?step=" last_part(at[i]), name[creature[more[i]]] " to " name[i]) "\n"
    }
    if (n > 1) { print "<h2>Evolution</h2>"; line(b); if (steps != "" && evolutions) print "<section class=\"glass\">" steps "</section>" }
    if (values[key] != "") print "<h2>Base values</h2>\n<section class=\"glass bars\">" values[key] "</section>"
    if (attacks[key] != "") print "<h2>Attacks</h2>\n<section class=\"glass\">" attacks[key] "</section>"
  }
  if (from[me] == "asset") {
    n = split(more[me], numbers, ",")
    if (n > 1) {
      print "<h2>Versions</h2>\n<div class=\"grid\">"
      for (i = 1; i <= n; i++) print "<div class=\"line glass\"><a class=\"tile\" href=\"../parts/?" key "=" numbers[i] "\">" live(shows(me, numbers[i])) "<span>" numbers[i] "</span></a></div>"
      print "</div>"
    }
    look = row("../parts/?" key "=" numbers[1], name[me] " in 3D")
  }
  for (i = 1; i <= rows; i++) if (below(at[i], here) && !is_entry(i) && from[i] !~ /\/parts$/) look = look row(way(at[i]), name[i]) "\n"
  print "<h2>Look closer</h2>\n<section class=\"glass\">\n" look "</section>\n</div>\n</div>"
  if (here in filled) { print "<h2>What stands and grows here</h2>"; index_of(here) }
  end()
}

BEGIN { FS = "|"; depth = split(here, _, "/"); for (n = split(marks, _, " "); n > 0; n--) { split(_[n], pair, "="); mark_of[pair[1]] = pair[2] } }
/^[ \t]*(#|$)/ { next }
FNR == NR {
  key = trim($1); what = trim($3)
  if (trim($2) == "value") values[key] = values[key] "<div class=\"bar" (what == "Health" ? " health" : what == "Stamina" ? " stamina" : " steady") "\" style=\"--part:" trim($4) "\"><span>" what "</span><b>" trim($4) "</b><i></i></div>"
  if (trim($2) == "attack") attacks[key] = attacks[key] row("moves/?move=" trim($4), what, "<i>Damage " trim($5) " · Stamina " trim($6) "</i>")
  next
}
{
  rows++; at[rows] = trim($1); from[rows] = trim($2); name[rows] = safe(trim($3)); text[rows] = safe(trim($4))
  if (at[rows] == here) me = rows
  if (at[rows] == "assets/creatures/evolutions") evolutions = 1
  if (is_entry(rows)) {
    number[rows] = sprintf("%03d", trim($6)); kind[rows] = safe(trim($7)); more[rows] = trim($8); filled[above(at[rows])] = 1
    if (from[rows] == "creature") creature[last_part(at[rows])] = rows
    if (from[rows] == "asset") many[above(at[rows])] = 1
  }
}
END { if (is_entry(me)) entry(); else list() }
