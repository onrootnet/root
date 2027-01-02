// Input comes from JSON.stringify. Tokenize the serialized text directly so
// escape sequences, whitespace, key order and literal addresses stay intact.
const token = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null/g

function actionCode(json: string) {
  const code = document.createElement('code')
  let end = 0
  for (const match of json.matchAll(token)) {
    const value = match[0]
    code.append(json.slice(end, match.index))
    end = match.index + value.length
    const kind = value.startsWith('"') ? (json[end] === ':' ? 'key' : 'string')
      : /[-0-9]/.test(value[0]) ? 'number' : 'literal'
    const span = document.createElement('span')
    span.className = 'json-' + kind
    span.textContent = value
    code.append(span)
  }
  code.append(json.slice(end))
  return code
}

export function codeBlock(text: string, json: boolean) {
  const pre = document.createElement('pre')
  pre.className = 'action-json'
  if (json) pre.append(actionCode(text))
  else {
    const code = document.createElement('code')
    code.textContent = text
    pre.append(code)
  }
  return pre
}

export function messageCodeBlock(text: string) {
  if (/^\s*[[{]/.test(text)) {
    try {
      const pretty = JSON.stringify(JSON.parse(text), null, 2)
      // Don't silently round numbers, drop duplicate keys or reorder example data.
      const compact = (s: string) => s.replace(/"(?:[^"\\]|\\.)*"|\s+/g, part => part.startsWith('"') ? part : '')
      if (compact(pretty) === compact(text)) return codeBlock(pretty, true)
    } catch { /* Incomplete JSON and other languages stay literal. */ }
  }
  return codeBlock(text, false)
}
