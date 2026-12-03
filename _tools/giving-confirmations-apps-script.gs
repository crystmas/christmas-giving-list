/**
 * The Christmas Giving List: giving confirmations
 *
 * Saves "I gave" answers from thechristmasgivinglist.org in the "Responses" tab of this Sheet.
 * It never sends saved answers back to anyone.
 *
 * Requests are JSON sent as plain text, with one of three actions:
 *   create:   { action, id, program, programName, method, status, source, version }
 *   followup: { action, id, answer }   answer: yes, no, not-sure or skipped
 *   withdraw: { action, id }           marks the answer "withdrawn" (Undo)
 * Every reply is JSON: { ok: true, id } after the Sheet is updated, or { ok: false, error }.
 *
 * This is a copy for the record. The live script is in the Sheet (Extensions > Apps Script). After changing it there,
 * use Deploy > Manage deployments > Edit > Version: New version, so the web app address stays the same.
 */

const TAB = 'Responses';
const HEADERS = ['Submission ID', 'Date', 'Program ID', 'Program name', 'Giving method',
  'Giving status', 'Would have given anyway', 'Source', 'Status', 'Feature version'];
const COL = { id: 1, followup: 7, state: 9 };
const METHODS = ['ship', 'money', 'drop', 'mail', 'wish'];
const GIVING_STATUS = ['completed', 'pledged'];
const SOURCES = ['contextual', 'footer'];
const ANSWERS = ['yes', 'no', 'not-sure', 'skipped'];
const MAX_PER_MINUTE = 60;           // requests accepted per minute, from everyone together
const TIME_ZONE = 'America/New_York';

// Run this once from the editor. It adds the Responses tab and its headings, and asks for permission.
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

// Opening the address in a browser shows only this line, never the answers.
function doGet() {
  return ContentService.createTextOutput('This address only accepts answers from The Christmas Giving List.');
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return reply({ ok: false, error: 'bad_request' });
  }
  if (!data || typeof data !== 'object' || !isId(data.id)) return reply({ ok: false, error: 'bad_request' });

  // One request at a time, so a retry sent at the same moment can't add a second row
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply({ ok: false, error: 'busy' });
  try {
    if (tooMany()) return reply({ ok: false, error: 'busy' });
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB) || setup();
    const row = findRow(sheet, data.id);
    if (data.action === 'create') return create(sheet, row, data);
    if (data.action === 'followup') return update(sheet, row, data.id, COL.followup, data.answer, ANSWERS);
    if (data.action === 'withdraw') return update(sheet, row, data.id, COL.state, 'withdrawn', ['withdrawn']);
    return reply({ ok: false, error: 'bad_request' });
  } catch (err) {
    return reply({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

function create(sheet, row, d) {
  if (row) return reply({ ok: true, id: d.id, duplicate: true });   // a retry of an answer already saved
  const program = String(d.program || '');
  const name = cleanName(d.programName);
  const version = Number(d.version);
  const statusOk = d.method === 'wish' ? GIVING_STATUS.indexOf(d.status) >= 0 : d.status === 'completed';
  if (!(program === 'unknown' || /^[a-z0-9-]{1,40}$/.test(program)) || METHODS.indexOf(d.method) < 0 || !statusOk ||
      SOURCES.indexOf(d.source) < 0 || !Number.isInteger(version) || version < 1 || version > 99) {
    return reply({ ok: false, error: 'bad_request' });
  }
  const date = Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd');
  sheet.appendRow([d.id, date, program, name, d.method, d.status, '', d.source, 'active', version]);
  SpreadsheetApp.flush();   // save the row now, before the lock is released and before replying ok
  return reply({ ok: true, id: d.id });
}

function update(sheet, row, id, col, value, allowed) {
  if (allowed.indexOf(value) < 0) return reply({ ok: false, error: 'bad_request' });
  if (!row) return reply({ ok: false, error: 'not_found' });
  sheet.getRange(row, col).setValue(value);
  SpreadsheetApp.flush();   // save the change now, before the lock is released and before replying ok
  return reply({ ok: true, id: id });
}

// The row number for a submission ID, or 0
function findRow(sheet, id) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const cell = sheet.getRange(2, COL.id, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return cell ? cell.getRow() : 0;
}

// Apps Script can't see who sent a request, so this limits everyone together
function tooMany() {
  const cache = CacheService.getScriptCache();
  const key = 'count-' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 120);
  return n > MAX_PER_MINUTE;
}

function isId(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// Program names come from the website. Keep them short, and never let one start like a formula.
function cleanName(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120).replace(/^[=+\-@\s]+/, '');
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
