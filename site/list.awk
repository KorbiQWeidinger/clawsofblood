# Writes one list page: everything in pages.txt below the address `here`. Used by build.sh. Its look is site/look.css.
#   awk -v here=assets -f site/list.awk PAGES
function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
function safe(s) { gsub(/&/, "\\&amp;", s); gsub(/</, "\\&lt;", s); gsub(/"/, "\\&quot;", s); return s }
function up(n,  s) { s = ""; while (n-- > 0) s = s "../"; return s }
function close_to(level) { while (open > level) { print "</li></ul>"; open-- } }
function pane(on) { if (panes && !on) print "</section>"; if (on) print "<section class=\"glass\">"; panes = on }
BEGIN { FS = "|"; depth = split(here, _, "/"); open = 0 }
/^[ \t]*(#|$)/ { next }
{ at = trim($1); from = trim($2); name = safe(trim($3)); text = safe(trim($4)); picture = safe(trim($6)) }
at == here {
  title = name
  print "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">"
  print "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">"
  print "<title>" title " · Wildbeat</title>"
  print "<link rel=\"icon\" href=\"" up(depth) "favicon.png\" type=\"image/png\" sizes=\"64x64\">"
  print "<link rel=\"apple-touch-icon\" href=\"" up(depth) "apple-touch-icon.png\">\n<meta name=\"theme-color\" content=\"#050d26\">"
  print "<link rel=\"stylesheet\" href=\"" up(depth) "look.css\">\n</head>\n<body class=\"list\">\n<main>"
  print "<header><h1>" title "</h1><a class=\"back glass\" href=\"../\">Back</a></header>"
  if (text != "") print "<p class=\"small\">" text "</p>"
  print "<div class=\"wide\">\n<div class=\"shown\" aria-hidden=\"true\"><img alt=\"\"></div>\n<div>"
  next
}
index(at, here "/") == 1 {
  rest = substr(at, length(here) + 2)
  # On a page with sections, whatever belongs to none of them is one itself.
  if (from == "list") {
    close_to(0); pane(0); pane(1); section = at
    print "<h2><a href=\"" rest "/\">" name "</a></h2>" (text == "" ? "" : "\n<p class=\"small\">" text "</p>")
    next
  }
  if (section != "" && index(at, section "/") != 1) { close_to(0); pane(0); section = at }
  if (!panes) pane(1)
  # An entry stands below the last one whose address starts its own.
  level = 1
  if (open > 0 && index(at, top "/") == 1) level = 2
  else top = at
  if (level > open) { print "<ul>"; open = level }
  else { close_to(level); print "</li>" }
  inside = (picture == "" ? "" : "<img alt=\"\" src=\"" up(depth) "pictures/" picture ".webp\">") "<span><b>" name "</b>" (text == "" ? "" : "<i>" text "</i>") "</span>"
  if (from == "later") print "<li><button type=\"button\" class=\"row\" aria-disabled=\"true\">" inside "</button>"
  else print "<li><a class=\"row\" href=\"" safe(rest (at ~ /\?/ ? "" : "/")) "\">" inside "</a>"
}
END {
  close_to(0); pane(0)
  print "</div>\n</div>\n</main>\n<script src=\"" up(depth) "look.js\"></script>\n<script>"
  # The large picture is that of the row that is selected.
  print "Look.page(document.querySelector('main'));"
  print "const shown = document.querySelector('.shown'), big = shown.firstElementChild, all = document.querySelectorAll('.row img');"
  print "const show = row => { const from = row.querySelector('img'); if (!from || big.src === from.src) return; big.src = from.src; shown.classList.remove('pop'); void shown.offsetWidth; shown.classList.add('pop'); };"
  print "if (all.length) show(all[0].parentNode); else shown.remove();"
  print "for (const kind of ['pointerover', 'focusin']) document.addEventListener(kind, e => { const row = e.target.closest('.row'); if (row) show(row.querySelector('img') ? row : row.closest('ul ul')?.parentNode.firstElementChild ?? row); });"
  print "</script>\n</body>\n</html>"
}
