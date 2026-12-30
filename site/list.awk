# Writes the pages that are made from pages.txt alone: a list of everything below the address `here`, or the page of one
# creature. Used by build.sh. Their look is site/look.css. FACTS is what `play.facts.main` prints, and `mark` changes with
# the files that draw the creatures, so that no old one is taken from the cache.
#   awk -v here=assets -v mark=1 -f site/list.awk FACTS PAGES
function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
function safe(s) { gsub(/&/, "\\&amp;", s); gsub(/</, "\\&lt;", s); gsub(/"/, "\\&quot;", s); return s }
function up(n,  s) { s = ""; while (n-- > 0) s = s "../"; return s }
function below(a, b) { return index(a, b "/") == 1 }
function last_part(a) { sub(/.*\//, "", a); return a }
# From this page to an address: the way up to the start and down again.
function way(a) { return below(a, here) ? substr(a, length(here) + 2) (a ~ /\?/ ? "" : "/") : up(depth) a (a ~ /\?/ ? "" : "/") }
function live(key, more) { return "<canvas class=\"live" more "\" data-creature=\"" key "\" aria-hidden=\"true\"></canvas>" }
function row(i, more) { return "<a class=\"row" more "\" href=\"" safe(way(at[i])) "\"><span><b>" name[i] "</b></span></a>" }

function begin() {
  print "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">"
  print "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">"
  print "<title>" name[me] " · Wildbeat</title>"
  print "<link rel=\"icon\" href=\"" up(depth) "tab.png\" type=\"image/png\" sizes=\"64x64\">"
  print "<link rel=\"apple-touch-icon\" href=\"" up(depth) "apple-touch-icon.png\">\n<meta name=\"theme-color\" content=\"#050d26\">"
  print "<link rel=\"stylesheet\" href=\"" up(depth) "look.css\">\n</head>\n<body class=\"list\">\n<main>"
}
function end(  from) {
  from = up(depth) "assets/creatures/live/"
  print "</main>\n<script src=\"" up(depth) "look.js\"></script>\n<script>Look.page(document.querySelector('main'));</script>"
  if (alive) print "<script>const FORMS = {};</script>\n<script src=\"" from "form.js?" mark "\"></script>\n<script src=\"" from "live.js?" mark "\"></script>"
  print "</body>\n</html>"
}

# The creatures that come from the same one stand together, each after the one it evolves from.
function base(i,  steps) { while (of[i] != "" && of[i] in entry && steps++ < 9) i = entry[of[i]]; return i }
function tile(i) {
  alive = 1
  return (i == me ? "<div class=\"tile\" aria-current=\"page\">" : "<a class=\"tile\" href=\"" way(at[i]) "\">") live(last_part(at[i])) \
    "<i>" number[i] "</i><b>" name[i] "</b><span>" kind[i] "</span>" (i == me ? "</div>" : "</a>")
}
function line(b,  i, n) {
  print "<div class=\"line glass\">"
  for (i = 1; i <= rows; i++) if (from[i] == "creature" && base(i) == b) print (n++ ? "<i class=\"then\" aria-hidden=\"true\"></i>" : "") tile(i)
  print "</div>"
}
function index_of_creatures(  i) {
  print "<div class=\"lines\">"
  for (i = 1; i <= rows; i++) if (from[i] == "creature" && base(i) == i) line(i)
  print "</div>"
}

function list(  i, open, top, level, section) {
  begin()
  print "<header><h1>" name[me] "</h1><a class=\"back glass\" href=\"../\">Back</a></header>"
  if (here == creatures) index_of_creatures()
  else {
    print "<div class=\"wide\">"
    for (i = 1; i <= rows; i++) {
      if (!below(at[i], here) || below(at[i], creatures)) continue
      # On a page with sections, whatever belongs to none of them is one itself.
      if (from[i] == "list" || (section != "" && !below(at[i], section))) {
        while (open > 0) { print "</li></ul>"; open-- }
        if (section != "") print "</section>"
        section = at[i]
        print "<section class=\"" (section == creatures ? "all" : "glass") "\">"
        if (from[i] == "list") print "<h2>" name[i] "</h2>"
        if (section == creatures) index_of_creatures()
        if (from[i] == "list") continue
      }
      if (section == "") { section = here; print "<section class=\"glass\">" }
      # An entry stands below the last one whose address starts its own.
      level = open > 0 && below(at[i], top) ? 2 : 1
      if (level == 1) top = at[i]
      if (level > open) { print "<ul>"; open = level }
      else { while (open > level) { print "</li></ul>"; open-- } print "</li>" }
      print "<li>" row(i)
    }
    while (open > 0) { print "</li></ul>"; open-- }
    if (section != "") print "</section>"
    print "</div>"
  }
  end()
}

function creature(  key, b, i, n, steps) {
  key = last_part(here); b = base(me); alive = 1
  begin()
  print "<script>if (location.search) location.replace('3d/' + location.search + location.hash);</script>"
  print "<header><div><p class=\"small\">" number[me] " · " kind[me] "</p><h1>" name[me] "</h1></div><a class=\"back glass\" href=\"../\">Back</a></header>"
  print "<div class=\"entry\">\n" live(key, " whole") "\n<div>\n<p class=\"about\">" text[me] "</p>"
  for (i = 1; i <= rows; i++) if (from[i] == "creature" && base(i) == b) {
    n++
    if (of[i] in entry && (i == me || entry[of[i]] == me)) steps = steps "<a class=\"row on-to\" href=\"../evolutions/?step=" last_part(at[i]) "\"><span><b>" name[entry[of[i]]] " to " name[i] "</b></span></a>\n"
  }
  if (n > 1) { print "<h2>Evolution</h2>"; line(b); if (steps != "" && evolutions) print "<section class=\"glass\">" steps "</section>" }
  if (values[key] != "") print "<h2>Base values</h2>\n<section class=\"glass bars\">" values[key] "</section>"
  if (attacks[key] != "") print "<h2>Attacks</h2>\n<section class=\"glass\">" attacks[key] "</section>"
  print "<h2>Look closer</h2>\n<section class=\"glass\">"
  for (i = 1; i <= rows; i++) if (below(at[i], here)) print row(i, " on-to")
  print "</section>\n</div>\n</div>"
  end()
}

BEGIN { FS = "|"; depth = split(here, _, "/"); creatures = "assets/creatures" }
/^[ \t]*(#|$)/ { next }
FNR == NR {
  key = trim($1); what = trim($3)
  if (trim($2) == "value") values[key] = values[key] "<div class=\"bar" (what == "Health" ? " health" : what == "Stamina" ? " stamina" : " steady") "\" style=\"--part:" trim($4) "\"><span>" what "</span><b>" trim($4) "</b><i></i></div>"
  else attacks[key] = attacks[key] "<a class=\"row on-to\" href=\"moves/?move=" trim($4) "\"><span><b>" what "</b><i>Damage " trim($5) " · Stamina " trim($6) "</i></span></a>"
  next
}
{
  rows++; at[rows] = trim($1); from[rows] = trim($2); name[rows] = safe(trim($3)); text[rows] = safe(trim($4))
  if (at[rows] == here) me = rows
  if (at[rows] == creatures "/evolutions") evolutions = 1
  if (from[rows] == "creature") { entry[last_part(at[rows])] = rows; number[rows] = sprintf("%03d", trim($6)); kind[rows] = safe(trim($7)); of[rows] = trim($8) }
}
END { if (from[me] == "creature") creature(); else list() }
