#!/usr/bin/env node
/* =====================================================================
   LIST COPY
   ---------------------------------------------------------------------
   index.html draws the list of programs with its script. Search engines
   and other tools that don't run scripts would see no programs at all,
   so the page also holds a plain copy of the list, made from PROGRAMS.
   The copy sits between the LIST COPY START and LIST COPY END lines in
   index.html. Visitors whose browsers run the script never see it.

   After changing PROGRAMS, refresh the copy:
       node _tools/list-copy.js
   To check that the copy matches PROGRAMS without changing anything:
       node _tools/list-copy.js --check

   It needs Node.js and nothing else. GitHub Pages doesn't publish this
   folder, because its name starts with "_".
   ===================================================================== */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const FILE = path.join(__dirname, "..", "index.html");
const START = "<!-- LIST COPY START: made by _tools/list-copy.js from PROGRAMS. Don't edit by hand. -->";
const END = "<!-- LIST COPY END -->";
const SITE_URL = "https://thechristmasgivinglist.org/";

const html = fs.readFileSync(FILE, "utf8");

// Read a value written as `const NAME = ...;` in the page's script
function readConst(name, open, close) {
  const at = html.indexOf("const " + name + " = " + open);
  if (at < 0) throw new Error("Couldn't find const " + name + " in index.html");
  const from = html.indexOf(open, at);
  const to = html.indexOf("\n" + close + ";", from);
  if (to < 0) throw new Error("Couldn't find the end of " + name + " in index.html");
  return vm.runInNewContext("(" + html.slice(from, to + 2) + ")");
}

const PROGRAMS = readConst("PROGRAMS", "[", "]");
const LABELS = readConst("LABELS", "{", "}");

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function longDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return MONTHS[m - 1] + " " + d + ", " + y;
}

// The ways to give, each with the day it ends: the same rows the cards show (rowsOf and rowEnd in index.html)
function rowsOf(p) {
  const rows = p.rows || p.ways.map((w, i) => ({ icon: w, name: LABELS.ways[w], ends: ((p.options || [])[i] || {}).ends }));
  return rows.map((r) => ({ name: r.name || LABELS.ways[r.icon], end: r.ends || p.deadline || null }));
}
// True when the ways to give end on different days, or some have a date and some don't
function datesVary(p) { return new Set(rowsOf(p).map((r) => r.end)).size > 1; }
// The earliest day any way to give ends, for sorting
function firstEnd(p) { return rowsOf(p).map((r) => r.end).filter(Boolean).sort()[0] || null; }

function deadlineText(p) {
  if (datesVary(p)) return "Deadline: depends on how you give (see below)";
  const end = rowsOf(p)[0] ? rowsOf(p)[0].end : p.deadline;
  if (end) return (p.mustArrive ? "Must arrive by " : "Deadline: ") + longDate(end);
  if (p.yearRound) return "Open all year";
  return p.openLabel || "Open now";
}

function waysText(p) {
  const vary = datesVary(p);
  return rowsOf(p).map((r) => r.name + (vary ? (r.end ? " (by " + longDate(r.end) + ")" : " (no set deadline)") : "")).join("; ");
}

// Where the main button goes: a web page, or an email address
function mainLink(p) {
  const a = p.action;
  if (a.type === "email") return { url: "mailto:" + a.email, text: a.label + " (" + a.email + ")" };
  if (a.type === "details") return { url: SITE_URL + "#t-" + p.id, text: a.label };
  return { url: a.url || p.source, text: a.label || "Go to the program" };
}

// Soonest deadline first, programs with no deadline last, then by name: the list's own first sort
const sorted = PROGRAMS.slice().sort((a, b) =>
  (firstEnd(a) || "9999").localeCompare(firstEnd(b) || "9999") || a.name.localeCompare(b.name));

function item(p) {
  // Inside the sentence a borough's "The" is lowercase, as on the cards: "Gift goes to: the Bronx"
  const where = (p.areas || []).map((a) => LABELS.areas[a]).filter(Boolean).map((l) => l.replace(/^The /, "the "));
  const ways = waysText(p);
  const link = mainLink(p);
  const lines = [
    "<h3>" + esc(p.name) + "</h3>",
    "<p>" + esc(p.org) + "</p>",
    "<p>" + esc(p.summary) + "</p>",
    p.status === "waitlist" ? "<p><strong>Full.</strong> Waitlist only.</p>" : "",
    p.statusNote ? "<p><strong>Check first.</strong> " + esc(p.statusNote) + "</p>" : "",
    "<ul>",
    "  <li>" + esc(deadlineText(p)) + "</li>",
    where.length ? "  <li>Gift goes to: " + esc(where.join(", ")) + "</li>" : "",
    ways ? "  <li>How to give: " + esc(ways) + "</li>" : "",
    "  <li>Cost: " + esc(p.cost) + "</li>",
    "</ul>",
    '<p><a href="' + esc(link.url) + '">' + esc(link.text) + "</a>" +
      (p.source && p.source !== link.url ? ' · <a href="' + esc(p.source) + '">Where this information came from</a>' : "") + "</p>"
  ];
  return '  <li id="copy-' + esc(p.id) + '">\n' + lines.filter(Boolean).map((l) => "    " + l).join("\n") + "\n  </li>";
}

// The day a program fully ends: its set closing time, or the last day of its last way to give.
// Left out when any way to give has no end date, so the labels never claim a date the data doesn't have.
function endOf(p) {
  if (p.closesAt) return p.closesAt;
  const ends = rowsOf(p).map((r) => r.end);
  return ends.length && ends.every(Boolean) ? ends.sort().pop() : null;
}

// Each program as a way to donate (schema.org DonateAction), made only from the program's own fields
function donateAction(p) {
  const action = {
    "@type": "DonateAction",
    "name": p.name,
    "description": p.summary,
    "url": SITE_URL + "#t-" + p.id,
    "actionStatus": "https://schema.org/PotentialActionStatus",
    "recipient": { "@type": "Organization", "name": p.org, "description": p.about },
    "target": p.action.type === "link" && p.action.url ? p.action.url : (p.source || SITE_URL + "#t-" + p.id)
  };
  const end = endOf(p);
  if (end) action.endTime = end;
  return action;
}

// The same list as labels for search engines. "<" is written as < so the text can't end the script early.
const itemList = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  "name": "Holiday gift programs in New York City",
  "url": SITE_URL,
  "numberOfItems": sorted.length,
  "itemListElement": sorted.map((p, i) => ({ "@type": "ListItem", "position": i + 1, "item": donateAction(p) }))
};

const block = [
  START,
  '<section class="wrap list-copy" id="list-copy" aria-labelledby="list-copy-title">',
  '<h2 id="list-copy-title">All ' + sorted.length + " programs</h2>",
  "<p>Dates and openings can change, so confirm with the organization before you buy.</p>",
  '<ul class="list-copy-items">',
  sorted.map(item).join("\n"),
  "</ul>",
  '<script type="application/ld+json">',
  JSON.stringify(itemList, null, 1).replace(/</g, "\\u003c"),
  "</script>",
  "</section>",
  END
].join("\n");

const a = html.indexOf(START.slice(0, 20));
const b = html.indexOf(END);
if (a < 0 || b < 0) throw new Error("Couldn't find the LIST COPY START and END lines in index.html");
const next = html.slice(0, a) + block + html.slice(b + END.length);

if (process.argv.includes("--check")) {
  if (next !== html) {
    console.error("The list copy in index.html doesn't match PROGRAMS. Run: node _tools/list-copy.js");
    process.exit(1);
  }
  console.log("The list copy matches PROGRAMS (" + sorted.length + " programs).");
} else if (next === html) {
  console.log("The list copy was already up to date (" + sorted.length + " programs).");
} else {
  fs.writeFileSync(FILE, next);
  console.log("Refreshed the list copy in index.html (" + sorted.length + " programs).");
}
