# Writes one list page: everything in pages.txt below the address `here`. Used by build.sh.
#   awk -v here=assets -f site/list.awk PAGES
function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
function safe(s) { gsub(/&/, "\\&amp;", s); gsub(/</, "\\&lt;", s); gsub(/"/, "\\&quot;", s); return s }
function up(n,  s) { s = ""; while (n-- > 0) s = s "../"; return s }
function close_to(level) { while (open > level) { print "</li></ul>"; open-- } }
BEGIN { FS = "|"; depth = split(here, _, "/"); open = 0 }
/^[ \t]*(#|$)/ { next }
{ at = trim($1); from = trim($2); name = safe(trim($3)); text = safe(trim($4)) }
at == here {
  title = name
  print "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">"
  print "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">"
  print "<title>" title " · Wildbeat</title>"
  print "<link rel=\"icon\" href=\"" up(depth) "favicon.png\" type=\"image/png\" sizes=\"64x64\">"
  print "<link rel=\"apple-touch-icon\" href=\"" up(depth) "apple-touch-icon.png\">\n<meta name=\"theme-color\" content=\"#0a1216\">"
  print "<link rel=\"stylesheet\" href=\"" up(depth) "look.css\">\n</head>\n<body>\n<main>"
  if (depth > 1) print "<nav><a href=\"../\">All assets</a></nav>"
  else print "<nav><a href=\"../\">Play Wildbeat</a></nav>"
  print "<h1>" title "</h1>"
  if (text != "") print "<p>" text "</p>"
  next
}
index(at, here "/") == 1 {
  rest = substr(at, length(here) + 2)
  # On a page with sections, whatever belongs to none of them is one itself.
  if (from == "list" || (section != "" && index(at, section "/") != 1)) {
    close_to(0); section = at
    print "<h2><a href=\"" rest "/\">" name "</a></h2>" (text == "" ? "" : "\n<p>" text "</p>")
    next
  }
  # An entry stands below the last one whose address starts its own.
  level = 1
  if (open > 0 && index(at, top "/") == 1) level = 2
  else top = at
  if (level > open) { print "<ul>"; open = level }
  else { close_to(level); print "</li>" }
  link = rest (at ~ /\?/ ? "" : "/")
  print "<li><a href=\"" safe(link) "\"><b>" name "</b>" (text == "" ? "" : "<span>" text "</span>") "</a>"
}
END { close_to(0); print "</main>\n</body>\n</html>" }
