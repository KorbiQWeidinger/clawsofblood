# Turns the C header `blood build --emit-header` writes into a TypeScript interface. Used by scripts.sh.
# A slice in Blood is two numbers here: where it starts, as `At<Float32Array>`, and how many items it has.
BEGIN {
  number["float"] = number["double"] = number["bool"] = number["size_t"] = "number"
  number["int8_t"] = number["int16_t"] = number["int32_t"] = "number"
  number["uint8_t"] = number["uint16_t"] = number["uint32_t"] = "number"
  number["int64_t"] = number["uint64_t"] = "bigint"
  number["void"] = "void"
  array["float"] = "Float32Array"; array["double"] = "Float64Array"; array["bool"] = "Uint8Array"
  array["int8_t"] = "Int8Array"; array["int16_t"] = "Int16Array"; array["int32_t"] = "Int32Array"
  array["uint8_t"] = "Uint8Array"; array["uint16_t"] = "Uint16Array"; array["uint32_t"] = "Uint32Array"
  array["int64_t"] = "BigInt64Array"; array["uint64_t"] = "BigUint64Array"
  title = ""
  count = split(name, words, /[^A-Za-z0-9]+/)
  for (i = 1; i <= count; i++) title = title toupper(substr(words[i], 1, 1)) substr(words[i], 2)
  print "// Made by scripts.sh from the exports of the Blood package `" name "`."
  print "interface " title "Module extends BloodModule {"
}
function type(kinds, c) {
  if (c in kinds) return kinds[c]
  print "doors.awk: no TypeScript type for " c " in: " $0 > "/dev/stderr"
  failed = 1
  return "never"
}
/^extern .*\);$/ {
  open = index($0, "(")
  head = substr($0, 8, open - 8)
  args = substr($0, open + 1, length($0) - open - 2)
  gives = head; sub(/ .*/, "", gives)
  door = head; sub(/.* /, "", door)
  line = ""
  n = args == "void" ? 0 : split(args, each, /, */)
  for (i = 1; i <= n; i++) {
    arg = each[i]; sub(/^const /, "", arg)
    c = arg; sub(/ .*/, "", c)
    what = arg; sub(/.* /, "", what)
    if (sub(/^\*/, "", what)) t = "At<" type(array, c) ">"
    else t = type(number, c)
    line = line (i > 1 ? ", " : "") what ": " t
  }
  print "  " door "(" line "): " type(number, gives) ";"
}
END { print "}"; exit failed }
