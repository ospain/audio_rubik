/* Convierte una frase en una orden.
   interpret(texto) devuelve:
     { cmd: 'mezclar' | 'cronometrar' | ... , ... }      una orden de control
     { cmd: 'mover', moves: ["R", "U'"], label }         una secuencia
     { cmd: 'corregir', mark: "'", rest }                «prima» o «dos» que llegan tarde, para el giro anterior
     { error: 'texto' }                                  se entendió, pero no existe
     null                                                no se entendió
   Es todo o nada: si una palabra no encaja no se mueve nada, porque media secuencia estropea el cubo. */

const words = (names, value) => Object.fromEntries(names.split(' ').map(n => [n, value]));

// Cómo suele escribir el reconocedor cada letra
const MOVE_WORDS = {
  ...words('r erre ere are ar derecha right', 'R'), ...words('l ele el ele left izquierda', 'L'),
  ...words('u uh you arriba up', 'U'), ...words('d de dee di abajo down', 'D'),
  ...words('f efe jefe ef front frente frontal', 'F'), ...words('b be bee v ve uve trasera detras back', 'B'),
  ...words('m eme em', 'M'), ...words('e he', 'E'), ...words('s ese es ess', 'S'),
  ...words('x equis ex', 'x'), ...words('ye', 'y'), ...words('z zeta ceta seta', 'z'),
};
const PERM_LETTERS = {
  ...words('a ah ha', 'A'), ...words('e he', 'E'), ...words('f efe jefe ef', 'F'), ...words('g ge je gue', 'G'), ...words('h hache', 'H'),
  ...words('j jota jay', 'J'), ...words('n ene en', 'N'), ...words('r erre ere are ar', 'R'), ...words('t te tea ti', 'T'), ...words('u uh you', 'U'),
  ...words('v uve ve b be bee', 'V'), ...words('y ye i why', 'Y'), ...words('z zeta ceta seta', 'Z'),
};
const VARIANTS = { ...words('a ah ha', 'a'), ...words('b be bee ve v uve', 'b'), ...words('c ce se', 'c'), ...words('d de dee', 'd') };
const PERM_DEFAULT = { A: 'Aa', G: 'Ga', J: 'Jb', N: 'Na', R: 'Ra', U: 'Ua' };
const PERM = /^(permutacion|permutaciones|permuta|perm|perms|pll|perma|palm|firm)$/;
// «prima» y lo que el reconocedor escribe en su lugar
const PRIMA = /^(prima|primas|primo|primos|prime|primer|primera|primero|prim|prisma|brima|rima|grima|trima|clima|firma|encima)$/;
const BEFORE_PRIMA = { ...words('su tu un una o hu', 'U'), ...words('la le al lo il', 'L'), ...words('mi me im', 'M'), se: 'S', re: 'R', fe: 'F', y: 'y' };
const PRIME = /^(prima|primas|primo|primos|prime|primer|primera|primero|prim|prisma|brima|rima|grima|trima|clima|firma|encima|inversa|inverso|invertida|invertido|menos|apostrofe|antihorario|antihoraria|contraria|contrario|reves|inverse)$/;
const FILLER = /^(haz|hazme|hace|hacer|has|aplica|ejecuta|mueve|gira|girar|rota|rotar|rotacion|giro|movimiento|cara|capa|luego|despues|entonces|ahora|y|un|una|la|al|por|favor|vale|ok|okay|the|and|then|do|cubo)$/;
const NOT_MOVES = /^(se|le|me|del|les|sur|ser|sed|fue|red|desde|eres|debe|sube|suele|bebe|sus|mes|us|bus|club|blue|feed|seed|bed|sub)$/;

const SMALL = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ');
const ENGLISH = 'zero one two three four five six seven eight nine ten'.split(' ');
const TENS = { treinta: 30, cuarenta: 40, cincuenta: 50 };
// Lee un número en la posición i: [valor, siguiente posición] o null
function readNumber(t, i) {
  const w = t[i];
  if (w === undefined) return null;
  if (/^\d+$/.test(w)) return [+w, i + 1];
  if (w in TENS) {
    const unit = t[i + 1] === 'y' ? SMALL.indexOf(t[i + 2]) : -1;
    return unit > 0 && unit < 10 ? [TENS[w] + unit, i + 3] : [TENS[w], i + 1];
  }
  const n = SMALL.indexOf(w === 'un' || w === 'una' ? 'uno' : w), e = ENGLISH.indexOf(w);
  return n >= 0 ? [n, i + 1] : e >= 0 ? [e, i + 1] : null;
}

function tokenize(text) {
  return text.toLowerCase()
    .replace(/['’‘´`′ʼʹ]|-(?=\s|$)/g, ' prima ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

const splitAlg = alg => alg.split(' ');
const invertMove = m => m.endsWith('2') ? m : m.endsWith("'") ? m.slice(0, -1) : m + "'";
const invertAlg = moves => [...moves].reverse().map(invertMove);

function readCommand(t) {
  const s = t.join(' '), has = re => re.test(s);
  if (t.length > 9) return null;
  const stop = has(/\b(para|parar|deten|detener|stop|cancela|cancelar|termina|terminar)\b/);
  if (has(/\b(deja de escuchar|para de escuchar|no escuches|silencio|apaga el micro\w*)\b/)) return { cmd: 'callar' };
  if (has(/\b(ayuda|comandos|help|que puedo decir)\b/)) return { cmd: 'ayuda' };
  if (has(/^(cierra|cerrar)\b/) && !has(/\bcamara\b/)) return { cmd: 'cerrar' };
  if (has(/\bmas (rapido|deprisa|velocidad)\b/)) return { cmd: 'velocidad', by: .65 };
  if (has(/\bmas (lento|despacio)\b/)) return { cmd: 'velocidad', by: 1.5 };
  if (has(/^(vista|centra|centrar|endereza)\b/)) return { cmd: 'vista' };
  if (has(/^(repite|repetir|repitelo|otra vez|de nuevo|again)$/)) return { cmd: 'repetir' };
  if (/^(deshacer|deshaz|deshace|deshazlo|anula|anular|undo)$/.test(t[0])) return { cmd: 'deshacer', n: (readNumber(t, 1) || [1])[0] || 1 };
  const timer = has(/\b(cronometr\w*|cronometro|contabiliz\w*|tiempo|timer|temporizador|resolucion)\b/);
  if (has(/\b(camaras?|webcam|manos?)\b/)) return { cmd: 'camara', on: !stop && !has(/\b(apag\w*|quit\w*|desactiv\w*|cierra|cerrar|sin)\b/) };
  if (stop && (timer || t.length <= 2)) return { cmd: 'parar' };
  const scramble = has(/\b(mezcl\w*|revuelv\w*|revolver|desorden\w*|desarma\w*|baraja\w*|(es|s)?cramb\w*|escrambol)\b/);
  if (timer) return { cmd: 'cronometrar', scramble };
  if (scramble) return { cmd: 'mezclar' };
  if (has(/\b(reinici\w*|resete\w*|reset|resuelv\w*|resolver|resuelto|restablec\w*)\b/)) return { cmd: 'reiniciar' };
  return null;
}

// Secuencias con nombre en la posición i: { moves, name, next }, { error } o null
function readAlg(t, i) {
  const w = t[i], named = (key, next) => ({ moves: splitAlg(NAMED[key].alg), name: NAMED[key].name, next });
  // OLL, también deletreado «o ele ele» o confundido con «ole» u «hola» si sigue un número
  let j = 0;
  if (/^(oll|ole|olle|ol|oel|oele|hola|all|oeleele)$/.test(w)) j = i + 1;
  else if (w === 'o' && /^(l|ele|el)$/.test(t[i + 1]) && /^(l|ele|el)$/.test(t[i + 2])) j = i + 3;
  else if (w === 'o' && t[i + 1] === 'doble' && /^(l|ele)$/.test(t[i + 2])) j = i + 3;
  else if (w === 'o' && t[i + 1] === 'll') j = i + 2;
  if (j) {
    while (/^(numero|caso|el|la)$/.test(t[j])) j++;
    const n = readNumber(t, j);
    if (n) return OLL[n[0] - 1] ? { moves: splitAlg(OLL[n[0] - 1]), name: 'OLL ' + n[0], next: n[1] } : { error: 'Los casos OLL van del 1 al 57.' };
    return /^oll?$/.test(w) || w === 'o' ? { error: 'Dime también el número, por ejemplo «OLL 21».' } : null;
  }
  // Permutaciones: «permutación T», «PLL G a», «T perm»
  let k = 0;
  if (PERM.test(w)) k = i + 1;
  else if (/^(p|pe)$/.test(w) && /^(l|ele|el)$/.test(t[i + 1]) && /^(l|ele|el)$/.test(t[i + 2])) k = i + 3;
  const readLetter = p => {
    const glued = t[p] && Object.keys(PLL).find(n => n.length === 2 && n.toLowerCase() === t[p]);
    if (glued) return [glued, p + 1];
    let f = PERM_LETTERS[t[p]], q = p + 1;
    if (t[p] === 'i' && t[q] === 'griega') q++;
    if (!f) return null;
    if (!PERM_DEFAULT[f]) return [f, q];
    const v = f + (VARIANTS[t[q]] || '');
    return v.length === 2 && PLL[v] ? [v, q + 1] : [PERM_DEFAULT[f], q];
  };
  const perm = (name, next) => ({ moves: splitAlg(PLL[name]), name: 'Permutación ' + name, next });
  if (k) {
    while (/^(de|en|la|letra|tipo)$/.test(t[k])) k++;
    const r = readLetter(k);
    return r ? perm(...r) : { error: 'No conozco esa permutación. Di, por ejemplo, «permutación T».' };
  }
  const before = readLetter(i);
  if (before && PERM.test(t[before[1]]) && !readLetter(before[1] + 1)) return perm(before[0], before[1] + 1);

  if (/^(sex[iy]|seksi|sexis|sexymove)$/.test(w)) {
    let n = i + 1;
    if (/^(mo|mu|bo)/.test(t[n])) n++;
    return /^(izquierd[ao]|zurd[ao]|left)$/.test(t[n]) ? named('sexyL', n + 1) : named('sexy', n);
  }
  if (/^(antisune|antisun|antisuni|antisoon)$/.test(w)) return named('antisune', i + 1);
  if (/^(anti|ante)$/.test(w) && /^(sun|suni|sune|soon|zune|sung|sunee)$/.test(t[i + 1])) return named('antisune', i + 2);
  if (/^(sun|suni|sune|soon|zune|sung|sunee)$/.test(w)) return named('sune', i + 1);
  if (/^(sledgehammer|sledge|slash|martillo|eslechamer)$/.test(w)) return named('sledge', /^(hammer|jamer|hamer)$/.test(t[i + 1]) ? i + 2 : i + 1);
  if (/^(hedgeslammer|hedge)$/.test(w)) return named('hedge', /^(slammer|eslamer)$/.test(t[i + 1]) ? i + 2 : i + 1);
  if (/^(niklas|nicolas|niclas)$/.test(w)) return named('niklas', i + 1);
  if (w === 'tablero' || w === 'ajedrez') return named('chess', t[i + 1] === 'ajedrez' ? i + 2 : t[i + 2] === 'ajedrez' ? i + 3 : i + 1);
  if (w === 'cubo' && t[i + 1] === 'en') { const e = t.indexOf('cubo', i + 2); if (e > 0 && e < i + 5) return named('cubes', e + 1); }
  return null;
}

// Letras de movimiento en la posición i: { faces: ['R'], next, prime } o null
function readFaces(t, i) {
  const w = t[i], next = t[i + 1];
  const fused = /^(\w{1,4})prim[aoe]s?$/.exec(w);                          // «reprima» = R prima
  if (fused) {
    const f = BEFORE_PRIMA[fused[1]] || MOVE_WORDS[fused[1]];
    if (f) return { faces: [f], next: i + 1, prime: true };
  }
  if (PRIMA.test(next) || (w === 'y' && PRIME.test(next))) {               // «su prima», «la prima», «mi prima»
    const f = BEFORE_PRIMA[w];
    if (f) return { faces: [f], next: i + 1 };
  }
  if (w === 'y' && (t.length === 1 || next === '2' || next === 'dos' || /^(rota|rotar|rotacion|gira)$/.test(t[i - 1]))) return { faces: ['y'], next: i + 1 };
  if (w === 'i' && next === 'griega') return { faces: ['y'], next: i + 2 };
  if (MOVE_WORDS[w]) return { faces: [MOVE_WORDS[w]], next: i + 1 };
  if (/^[rudfblmse]{2,}$/.test(w) && !NOT_MOVES.test(w)) return { faces: [...w.toUpperCase()], next: i + 1 };   // «rur»
  return null;
}

function readSequence(t) {
  const out = [], names = [];
  let i = 0, plain = false;
  while (i < t.length) {
    let chunk, name = null, half = false;
    if (t[i] === 'doble' && readFaces(t, i + 1)) { half = true; i++; }
    const alg = readAlg(t, i);
    if (alg && alg.error) return alg;
    if (alg) { chunk = alg.moves; name = alg.name; i = alg.next; }
    else {
      const f = readFaces(t, i);
      if (!f) {
        if (FILLER.test(t[i])) { i++; continue; }
        return null;
      }
      i = f.next;
      let last = f.faces.pop(), prime = !!f.prime;
      if (/^(w|ancha|ancho|wide|minuscula|uve doble)$/.test(t[i]) && /[RUDFBL]/.test(last)) { last = last.toLowerCase(); i++; }
      if (t[i] === 'al' && t[i + 1] === 'reves') i++;
      if (PRIME.test(t[i])) { prime = true; i++; }
      const n = readNumber(t, i), times = n && /^(veces|vez|times)$/.test(t[n[1]]);
      if (!times && (/^doble$/.test(t[i]) || (n && n[0] === 2))) { half = true; i = n ? n[1] : i + 1; if (PRIME.test(t[i])) i++; }
      else if (!times && n && n[0] === 3) { prime = !prime; i = n[1]; }
      else if (!times && n) return null;
      chunk = [...f.faces, last + (half ? '2' : prime ? "'" : '')];
      plain = true;
    }
    if (name) {
      if (t[i] === 'a' && t[i + 1] === 'la') i += 2;
      if (t[i] === 'al' && t[i + 1] === 'reves') i++;
      if (PRIME.test(t[i])) { chunk = invertAlg(chunk); name += ' inversa'; i++; }
    }
    const at = t[i] === 'por' ? i + 1 : i, n = readNumber(t, at);
    const vez = n && /^(veces|vez|times)$/.test(t[n[1]]);
    if (n && (vez || at > i)) {
      if (n[0] < 1 || n[0] > 20) return { error: 'Puedo repetir entre 1 y 20 veces.' };
      chunk = Array(n[0]).fill(chunk).flat();
      if (name) name += ` por ${n[0]}`;
      i = n[1] + (vez ? 1 : 0);
    }
    out.push(...chunk);
    if (name) names.push(name);
  }
  if (!out.length) return null;
  return { cmd: 'mover', moves: out, label: names.length && !plain ? names.join(', ') : '' };
}

// Con una pausa, «U prima» llega como dos frases: «U» y «prima»
function readLate(t) {
  const mark = PRIME.test(t[0]) ? "'" : t.length === 1 && /^(2|dos|doble)$/.test(t[0]) ? '2' : '';
  if (!mark) return null;
  const rest = t.length > 1 ? readSequence(t.slice(1)) : { moves: [] };
  return rest && !rest.error ? { cmd: 'corregir', mark, rest: rest.moves } : rest;
}

const NOTATION = /^(?:[RUDFBL]w?|[MESrudfblxyz])(?:2'?|')?$/;
function interpret(text, typed = false) {
  if (typed && /[A-Zxyz]/.test(text)) {                                    // notación escrita: distingue R de r
    const parts = text.replace(/[’‘´`′]/g, "'").replace(/[()]/g, ' ').replace(/([RUDFBLMESrudfblxyz])(?=[RUDFBLMESrudfblxyz])/g, '$1 ').replace(/(['2])(?=[A-Za-z])/g, '$1 ').trim().split(/\s+/);
    if (parts.every(p => NOTATION.test(p))) return { cmd: 'mover', label: '', moves: parts.map(p => p.replace("2'", '2').replace(/^(.)w/, (_, f) => f.toLowerCase())) };
  }
  const t = tokenize(text);
  if (!t.length) return null;
  return readCommand(t) || readLate(t) || readSequence(t);
}

/* El reconocedor da varias transcripciones: gana la primera que tenga sentido entero.
   A veces pierde el «prima» o el «dos» en la primera y lo acierta en otra, o lo oyó a mitad de la frase (heard).
   Si otra versión tiene los mismos giros y solo añade esas marcas, es la buena: nadie las oye donde no están. */
function interpretBest(options, heard = []) {
  let problem = null, best = null;
  for (const text of options) {
    const r = interpret(text);
    if (r && !r.error) { best = { text, result: r }; break; }
    if (r && !problem) problem = { text, result: r };
  }
  if (!best) return problem || { text: options[0], result: null };
  if (best.result.cmd !== 'mover') return best;
  const marks = r => r.moves.filter(m => m.length > 1).length;
  for (const text of [...options, ...heard]) {
    const r = interpret(text), old = best.result;
    if (r?.cmd === 'mover' && r.moves.length === old.moves.length && marks(r) > marks(old)
      && old.moves.every((m, i) => m === r.moves[i] || (m.length === 1 && r.moves[i][0] === m))) best = { text, result: r };
  }
  return best;
}
