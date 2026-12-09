/**
 * Lança — API (Google Apps Script)
 * Projeto independente: não interfere nos scripts que já existem na planilha.
 * Implantar como App da Web → Executar como: Eu → Quem pode acessar: Qualquer pessoa.
 */
const SPREADSHEET_ID = '1tMMC8jhRAZhc2uE1FFKA3thaKXOoBDczqXoiW1mKjKM';
const TZ = 'America/Sao_Paulo';
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const SH_USERS = '_Lanca_Usuarios';
const SH_HIST = '_Lanca_Historico';
const PRIMEIRA_LINHA = 25;
const COLUNA_PAGTO = { cc: 'S', pb: 'U', pt: 'W' };
const NOME_PAGTO = { cc: 'Cartão de crédito', pb: 'Pixb', pt: 'Pixbt' };
const SENHA_INICIAL_ADMIN = 'lanca2026';
const HORAS_SESSAO_CURTA = 12;
const DIAS_SESSAO_LONGA = 60;

/* ============ Instalação (rodar uma vez no editor) ============ */
function setup() {
  const ss = ss_();
  let u = ss.getSheetByName(SH_USERS);
  if (!u) {
    u = ss.insertSheet(SH_USERS);
    u.appendRow(['usuario', 'hash', 'salt', 'admin', 'config', 'criado_em']);
    u.setFrozenRows(1);
  }
  let h = ss.getSheetByName(SH_HIST);
  if (!h) {
    h = ss.insertSheet(SH_HIST);
    h.appendRow(['id', 'data_hora', 'usuario', 'aba', 'tipo', 'valor', 'categoria', 'forma_pagto', 'parcelas', 'descricao', 'celula', 'lancado_em']);
    h.setFrozenRows(1);
  }
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!listUsers_().some(function (x) { return x.admin; })) { // nenhum administrador: (re)cria o admin
    if (findUser_('admin')) usersSheet_().deleteRow(findUser_('admin').row);
    addUser_('admin', SENHA_INICIAL_ADMIN, true);
    Logger.log('Usuário "admin" criado com a senha "' + SENHA_INICIAL_ADMIN + '". Troque-a no app em Configurações.');
  }
  props.deleteProperty('DEC_SEP');
  Logger.log('Separador decimal das fórmulas: "' + decSep_() + '"');
  Logger.log('Aba ativa agora: ' + activeTab_(ss));
  Logger.log('Pronto. Agora implante como App da Web.');
}

/* ============ HTTP ============ */
function doGet() {
  return json_({ ok: true, app: 'Lança API', versao: 1 });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json_(Object.assign({ ok: true }, route_(req)));
  } catch (err) {
    return json_({ ok: false, code: err.code || 'ERRO', msg: String((err && err.message) || err) });
  }
}

function route_(r) {
  if (r.action === 'login') return login_(r.usuario, r.senha, !!r.lembrar);
  const me = auth_(r.token);
  switch (r.action) {
    case 'state':    return state_(me);
    case 'lancar':   return lancar_(me, r.item || {});
    case 'history':  return history_();
    case 'settings': return saveSettings_(me, r.settings || {});
    case 'password': return changePassword_(me, r.atual, r.nova, !!r.lembrar);
    case 'users':    admin_(me); return { users: listUsers_() };
    case 'userAdd':  admin_(me); addUser_(r.usuario, r.senha, !!r.admin); return { users: listUsers_() };
    case 'userDel':  admin_(me); delUser_(me, r.usuario); return { users: listUsers_() };
    case 'userPw':   admin_(me); setPassword_(r.usuario, r.senha); return { users: listUsers_() };
  }
  fail_('ACAO', 'Ação desconhecida.');
}

/* ============ Planilha ============ */
function ss_() { return SpreadsheetApp.openById(SPREADSHEET_ID); }

/** Aba do mês seguinte, se existir; senão a do mês atual; senão a mais recente anterior. Só nomes de 3 letras. */
function activeTab_(ss) {
  const names = ss.getSheets().map(function (s) { return s.getName(); });
  return pickTab_(names, Number(Utilities.formatDate(new Date(), TZ, 'M')) - 1);
}
function pickTab_(names, cm) {
  let best = null, bestOff = -99;
  names.forEach(function (n) {
    const m = MESES.indexOf(n);
    if (m < 0) return;
    let off = (m - cm + 12) % 12;
    if (off > 1) off -= 12;
    if (off > bestOff) { bestOff = off; best = n; }
  });
  if (!best) fail_('SEM_ABA', 'Nenhuma aba de mês (Jan, Fev, …) encontrada.');
  return best;
}
function monthTabs_(ss) {
  return ss.getSheets().map(function (s) { return s.getName(); }).filter(function (n) { return MESES.indexOf(n) >= 0; });
}

const norm_ = function (s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase(); };

/** Categorias da coluna F a partir da linha 25 (para após 10 linhas vazias seguidas). */
function readCats_(sh) {
  const last = Math.max(sh.getLastRow(), PRIMEIRA_LINHA);
  const vals = sh.getRange(PRIMEIRA_LINHA, 2, last - PRIMEIRA_LINHA + 1, 7).getValues(); // B..H
  const cats = [];
  let vazias = 0;
  for (let i = 0; i < vals.length; i++) {
    const r = vals[i], nome = String(r[4]).trim(); // F
    if (!nome) { if (++vazias >= 10) break; continue; }
    vazias = 0;
    const res = norm_(r[0]) === norm_(nome); // B == F na mesma linha
    cats.push({ row: PRIMEIRA_LINHA + i, name: nome, H: num_(r[6]), C: res ? num_(r[1]) : null, res: res });
  }
  return cats;
}
function num_(v) { const n = Number(v); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }

function state_(me) {
  const ss = ss_(), tab = activeTab_(ss), sh = ss.getSheetByName(tab);
  return {
    tab: tab,
    monthTabs: monthTabs_(ss),
    cats: readCats_(sh),
    f16Busy: String(sh.getRange('F16').getValue()).trim() !== '',
    me: { usuario: me.usuario, admin: me.admin, config: me.config }
  };
}

/** Separador decimal que setFormula aceita nesta planilha (descoberto uma vez). */
function decSep_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('DEC_SEP');
  if (s) return s;
  const cell = ss_().getSheetByName(SH_USERS).getRange('H1');
  cell.setFormula('=1.5');
  SpreadsheetApp.flush();
  s = Number(cell.getValue()) === 1.5 ? '.' : ',';
  cell.clearContent();
  props.setProperty('DEC_SEP', s);
  return s;
}
function fmtNum_(v) {
  let s = String(Math.round(v * 100) / 100);
  if (decSep_() === ',') s = s.replace('.', ',');
  return s;
}

function lancar_(me, it) {
  const v = Math.round(Number(it.valor) * 100) / 100;
  if (!it.id || !(v > 0) || v > 10000000) fail_('DADOS', 'Lançamento inválido.');
  if (it.tipo !== 'parcelado' && !COLUNA_PAGTO[it.pagto]) fail_('DADOS', 'Forma de pagamento inválida.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = ss_(), hist = ss.getSheetByName(SH_HIST);
    const dup = hist.getRange('A:A').createTextFinder(String(it.id)).matchEntireCell(true).findNext();
    if (dup) return { duplicado: true, registro: rowToHist_(hist.getRange(dup.getRow(), 1, 1, 12).getValues()[0]) };

    let tab = it.aba && MESES.indexOf(it.aba) >= 0 && ss.getSheetByName(it.aba) ? it.aba : activeTab_(ss);
    const sh = ss.getSheetByName(tab);
    const cat = readCats_(sh).filter(function (c) { return norm_(c.name) === norm_(it.categoria); })[0];
    if (!cat) fail_('CATEGORIA', 'Categoria "' + it.categoria + '" não existe na aba ' + tab + '.');

    let ref;
    if (it.tipo === 'parcelado') {
      const n = Math.round(Number(it.parcelas));
      const desc = String(it.descricao || '').trim().slice(0, 80);
      if (!(n >= 2 && n <= 48) || !desc) fail_('DADOS', 'Parcelas ou descrição inválidas.');
      if (String(sh.getRange('F16').getValue()).trim() !== '') fail_('F16_OCUPADA', 'Uma compra parcelada ainda está sendo computada');
      sh.getRange('F16:H16').setValues([[v, n, cat.name]]);
      sh.getRange('J16').setValue(desc);
      ref = 'F16:J16';
    } else {
      const col = COLUNA_PAGTO[it.pagto];
      const cell = sh.getRange(col + cat.row);
      const f = cell.getFormula();
      if (f) {
        cell.setFormula(f + '+' + fmtNum_(v));
      } else {
        const atual = cell.getValue();
        cell.setFormula('=' + (Number(atual) ? fmtNum_(Number(atual)) + '+' : '') + fmtNum_(v));
      }
      ref = col + cat.row;
    }
    SpreadsheetApp.flush();
    const lin = sh.getRange(cat.row, 2, 1, 7).getValues()[0];
    const H = num_(lin[6]), C = cat.res ? num_(lin[1]) : null;
    const reg = [String(it.id), new Date(Number(it.criadoEm) || Date.now()), me.usuario, tab,
      it.tipo === 'parcelado' ? 'parcelado' : 'avista', v, cat.name,
      it.tipo === 'parcelado' ? 'Cartão de crédito' : NOME_PAGTO[it.pagto],
      it.tipo === 'parcelado' ? Number(it.parcelas) : '', it.tipo === 'parcelado' ? String(it.descricao).trim() : '',
      tab + '!' + ref, new Date()];
    hist.appendRow(reg);
    return { registro: rowToHist_(reg), H: H, C: C, tab: tab, f16Busy: it.tipo === 'parcelado' };
  } finally {
    lock.releaseLock();
  }
}

function rowToHist_(r) {
  const d = r[1] instanceof Date ? r[1].getTime() : new Date(r[1]).getTime();
  return { id: String(r[0]), ts: d, usuario: r[2], aba: r[3], tipo: r[4], valor: Number(r[5]), categoria: r[6],
    pagto: r[7], parcelas: r[8] || '', descricao: r[9] || '', celula: r[10] };
}

function history_() {
  const h = ss_().getSheetByName(SH_HIST), last = h.getLastRow();
  if (last < 2) return { history: [] };
  const n = Math.min(last - 1, 1500);
  const lim = Date.now() - 40 * 864e5;
  const rows = h.getRange(last - n + 1, 1, n, 12).getValues().map(rowToHist_)
    .filter(function (x) { return x.ts >= lim; }).reverse();
  return { history: rows };
}

/* ============ Usuários e sessão ============ */
function usersSheet_() {
  const s = ss_().getSheetByName(SH_USERS);
  if (!s) fail_('SETUP', 'Rode a função setup() no editor do Apps Script.');
  return s;
}
function findUser_(usuario) {
  const s = usersSheet_(), last = s.getLastRow();
  if (last < 2) return null;
  const vals = s.getRange(2, 1, last - 1, 5).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).toLowerCase() === String(usuario || '').toLowerCase()) {
      let cfg = {};
      try { cfg = JSON.parse(vals[i][4] || '{}'); } catch (e) {}
      return { row: i + 2, usuario: String(vals[i][0]), hash: vals[i][1], salt: vals[i][2], admin: vals[i][3] === true || vals[i][3] === 'TRUE', config: cfg };
    }
  }
  return null;
}
function hash_(senha, salt) {
  let h = salt + ':' + senha;
  for (let i = 0; i < 300; i++) {
    h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8)
      .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  }
  return h;
}
function login_(usuario, senha, lembrar) {
  const cache = CacheService.getScriptCache(), key = 'fail_' + String(usuario).toLowerCase();
  const fails = Number(cache.get(key) || 0);
  if (fails >= 8) fail_('BLOQUEADO', 'Muitas tentativas. Aguarde 10 minutos.');
  const u = findUser_(usuario);
  if (!u || hash_(String(senha || ''), u.salt) !== u.hash) {
    cache.put(key, String(fails + 1), 600);
    fail_('LOGIN', 'Usuário ou senha incorretos.');
  }
  cache.remove(key);
  const exp = Date.now() + (lembrar ? DIAS_SESSAO_LONGA * 864e5 : HORAS_SESSAO_CURTA * 36e5);
  return { token: sign_({ u: u.usuario, s: u.salt.slice(0, 8), exp: exp }), exp: exp, me: { usuario: u.usuario, admin: u.admin, config: u.config } };
}
function sign_(payload) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(payload));
  return body + '.' + mac_(body);
}
function mac_(body) {
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret) fail_('SETUP', 'Rode a função setup() no editor do Apps Script.');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, secret));
}
function auth_(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || mac_(parts[0]) !== parts[1]) fail_('AUTH', 'Sessão inválida. Entre novamente.');
  const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (!(p.exp > Date.now())) fail_('AUTH', 'Sessão expirada. Entre novamente.');
  const u = findUser_(p.u);
  if (!u || u.salt.slice(0, 8) !== p.s) fail_('AUTH', 'Sessão encerrada. Entre novamente.');
  return u;
}
function admin_(me) { if (!me.admin) fail_('PERMISSAO', 'Apenas o administrador pode fazer isso.'); }

function validPw_(s) { if (String(s || '').length < 4) fail_('DADOS', 'A senha precisa de pelo menos 4 caracteres.'); }
function addUser_(usuario, senha, admin) {
  usuario = String(usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) fail_('DADOS', 'Usuário: 3 a 30 letras/números, sem espaços.');
  validPw_(senha);
  if (findUser_(usuario)) fail_('DADOS', 'Esse usuário já existe.');
  const salt = Utilities.getUuid();
  usersSheet_().appendRow([usuario, hash_(senha, salt), salt, !!admin, '{}', new Date()]);
}
function setPassword_(usuario, senha) {
  validPw_(senha);
  const u = findUser_(usuario);
  if (!u) fail_('DADOS', 'Usuário não encontrado.');
  const salt = Utilities.getUuid(); // trocar o salt encerra as sessões abertas
  usersSheet_().getRange(u.row, 2, 1, 2).setValues([[hash_(senha, salt), salt]]);
}
function changePassword_(me, atual, nova, lembrar) {
  if (hash_(String(atual || ''), me.salt) !== me.hash) fail_('DADOS', 'Senha atual incorreta.');
  setPassword_(me.usuario, nova);
  return login_(me.usuario, nova, lembrar);
}
function delUser_(me, usuario) {
  const u = findUser_(usuario);
  if (!u) fail_('DADOS', 'Usuário não encontrado.');
  if (u.usuario === me.usuario) fail_('DADOS', 'Você não pode remover a si mesmo.');
  usersSheet_().deleteRow(u.row);
}
function listUsers_() {
  const s = usersSheet_(), last = s.getLastRow();
  if (last < 2) return [];
  return s.getRange(2, 1, last - 1, 4).getValues().map(function (r) { return { usuario: String(r[0]), admin: r[3] === true || r[3] === 'TRUE' }; });
}
function saveSettings_(me, st) {
  const cfg = {
    favs: (Array.isArray(st.favs) ? st.favs : []).slice(0, 5).map(String),
    ordem: ['planilha', 'alfa', 'recentes'].indexOf(st.ordem) >= 0 ? st.ordem : 'planilha'
  };
  usersSheet_().getRange(me.row, 5).setValue(JSON.stringify(cfg));
  return { config: cfg };
}

/* ============ util ============ */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fail_(code, msg) { const e = new Error(msg); e.code = code; throw e; }
