#!/usr/bin/env node
// Builds the site: one page, index.html, holding home, support and privacy as views at #home, #support
// and #privacy. 404.html sends /support and /privacy there. The privacy text is the notice bundled in the
// app, so there is only one copy to edit. It expects the app's repo next to this one, in ../choice;
// set CHOICE_APP to its path if it is somewhere else.
// Usage: node build.mjs          (write the site)
//        node build.mjs --check  (exit 1 if a file is out of date, or a blank is still to fill)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Keep this the same as the address in PrivacyNotice.md.
const EMAIL = "support@choicewithpip.com";
const APP_ID = "6852426781";
// No country in the link, so Apple can open the visitor's own store.
const APP_STORE = `https://apps.apple.com/app/id${APP_ID}`;

const root = dirname(fileURLToPath(import.meta.url));
const noticePath = join(process.env.CHOICE_APP ?? join(root, "../choice"), "Choice/Resources/PrivacyNotice.md");
const EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (s) => escape(s)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/\*(.+?)\*/g, "<em>$1</em>")
  .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]*\w/g, (m) => `<a href="mailto:${m}">${m}</a>`)
  .replace(/\bico\.org\.uk\b/g, '<a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>');

/** Only the Markdown the notice uses: headings, paragraphs, bullets and tables. */
function markdown(md) {
  return md.trim().split(/\n{2,}/).map((block) => {
    const lines = block.split("\n");
    const heading = block.match(/^(#{1,3}) (.+)$/);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    if (lines.every((l) => l.startsWith("- "))) return `<ul>\n${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("\n")}\n</ul>`;
    if (lines[0].startsWith("|")) {
      const cells = (l, tag) => `<tr>${l.split("|").slice(1, -1).map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join("")}</tr>`;
      return `<div class="scroll"><table>\n${cells(lines[0], "th")}\n${lines.slice(2).map((l) => cells(l, "td")).join("\n")}\n</table></div>`;
    }
    return `<p>${inline(lines.join(" "))}</p>`;
  }).join("\n");
}

const head = (title, extra = "") => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${extra}<link rel="icon" href="/assets/icon.png">
<link rel="stylesheet" href="/assets/style.css">
</head>
`;

// Shows one view at a time. Without JavaScript all three simply follow one another down the page.
const router = `const views = [...document.querySelectorAll("[data-title]")];
// A direct link such as /#privacy would otherwise scroll past the header.
for (const v of views) v.style.scrollMarginTop = "100vh";
function show(moved) {
  const id = location.hash.slice(1) || "home";
  const view = views.find((v) => v.id === id);
  if (!view && moved) return;
  const current = view ?? views[0];
  for (const v of views) v.hidden = v !== current;
  document.title = current.dataset.title;
  for (const a of document.querySelectorAll("header a, footer a")) {
    if (a.hash === "#" + current.id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  if (moved) current.querySelector("h1").focus({ preventScroll: true });
  if (moved || view) scrollTo(0, 0);
}
addEventListener("hashchange", () => show(true));
show(false);`;

const site = (views) => `${head(views[0].title, `<meta name="description" content="Log a choice in seconds, look back on how it felt, and see your path grow with Pip. Private by default.">\n<meta name="apple-itunes-app" content="app-id=${APP_ID}">\n`)}<body>
<a class="skip" href="#main">Skip to content</a>
<header><div class="wrap">
<a class="brand" href="#home"><img src="/assets/icon.png" alt="" width="40" height="40">Choice</a>
<a href="#support">Support</a>
<a href="#privacy">Privacy</a>
</div></header>
<main id="main" tabindex="-1">
${views.map((v) => `<div id="${v.id}" data-title="${escape(v.title)}">\n${v.html.replace("<h1>", '<h1 tabindex="-1">')}\n</div>`).join("\n")}
</main>
<footer><div class="wrap">
<nav aria-label="Footer"><a href="#support">Support</a><a href="#privacy">Privacy</a><a href="${EULA}">Terms of use</a></nav>
<p>© 2026 Cube Kit Ltd. Registered in England and Wales, company number 16665144. Registered office: 6 Langsett Grove, Harrogate, HG3 2FP.</p>
</div></footer>
<script>
${router}
</script>
</body>
</html>
`;

const notFound = `${head("Page not found · Choice", '<meta name="robots" content="noindex">\n')}<body>
<main class="wrap doc">
<h1>We can't find that page</h1>
<p><a href="/">Go to the Choice home page</a></p>
</main>
<script>
const view = location.pathname.match(/^\\/(support|privacy)\\/?$/i);
if (view) location.replace("/#" + view[1].toLowerCase());
</script>
</body>
</html>
`;

const home = `<section class="wrap hero">
<div>
<h1>Notice your choices, and how they feel later</h1>
<p class="lead">Log a choice in a few seconds. A day or a week on, Pip asks how it feels now. Over time, your choices become a path you can look back along.</p>
<a class="store-badge" href="${APP_STORE}"><img src="/assets/badges/app-store-badge.svg" alt="Download on the App Store" width="162" height="54"></a>
<p class="small">Free, with an optional Choice+ subscription. Needs an iPhone with iOS 17 or later.</p>
</div>
<img class="phone" src="/assets/journey.jpg" width="644" height="1400" alt="Choice's Journey screen: a winding path of choices, such as calling Mum for a catch-up, with the paths not taken branching off to the side.">
</section>
<section class="points"><div class="wrap">
<div><h3>Type it or say it</h3><p>Write what you chose and what you chose it over, or tell Pip out loud.</p></div>
<div><h3>Look back when it counts</h3><p>Some choices feel different a week later. Pip reminds you to check, never after 21:30.</p></div>
<div><h3>Imagine the other path</h3><p>If you turn on AI, “What if” pictures the option you didn't take. It's a reflection, not a prediction.</p></div>
<div><h3>See what repeats</h3><p>Patterns, such as how mornings compare with late nights, appear only once you've logged enough to support them.</p></div>
</div></section>
<section class="wrap private">
<h2>It stays on your phone</h2>
<p>Nothing you log leaves your phone unless you turn on sync or AI. Sync encrypts what you write before it's sent, with a key only your devices hold. AI is sent a short summary, never your name, email or location.</p>
<p>There are no ads, and we never sell your data. <a href="#privacy">Read the privacy notice</a></p>
</section>`;

const faq = [
  ["How do I back up my choices or use another iPhone?", "Open Settings in Choice, turn on Back up and sync, then sign in with Apple. Do the same on the other phone, using the same Apple Account. iCloud Keychain needs to be on for both, because it carries the key that unlocks what you wrote."],
  ["Why can't I see “What if” on a choice?", "It appears on choices where you filled in “Instead of”. You also need an internet connection, and AI features turned on in Settings."],
  ["How do I cancel Choice+?", "Apple handles the subscription. On your iPhone, open Settings, tap your name, then Subscriptions, and choose Choice. You keep Choice+ until the end of the period you've paid for."],
  ["I bought Choice+ but the app doesn't show it", "Open Settings in Choice and tap Restore purchases, under Choice+. Use the same Apple Account you bought it with."],
  ["How do I get a copy of my data?", "In Choice, go to Settings, find Your data and tap Prepare export. You get your data as CSV and JSON files."],
  ["How do I delete my account?", "In Choice, go to Settings, find Account and tap Delete account and data. This doesn't cancel Choice+, so cancel that with Apple first."],
];
const support = `<div class="wrap doc">
<h1>Support</h1>
<p class="lead">Email us at ${inline(EMAIL)} and tell us what happened and which iPhone you have. Please leave out anything private from your choices.</p>
<div class="note"><h3>If things feel heavy</h3>
<p>Choice isn't a crisis service. Free help is there day and night: Samaritans on <a href="tel:116123">116 123</a> in the UK and Ireland, <a href="tel:988">988</a> in the US and Canada, Lifeline on <a href="tel:131114">13 11 14</a> in Australia, and <a href="tel:1737">1737</a> in New Zealand. Elsewhere, <a href="https://befrienders.org/find-support-now/">Befrienders Worldwide</a> lists helplines by country. If you or someone else is in danger, call your local emergency number.</p></div>
<h2>Common questions</h2>
${faq.map(([q, a]) => `<details><summary>${escape(q)}</summary><p>${escape(a)}</p></details>`).join("\n")}
</div>`;

if (!existsSync(noticePath)) {
  console.error(`Can't find the privacy notice at ${noticePath}. Set CHOICE_APP to the app's folder.`);
  process.exit(1);
}
const notice = readFileSync(noticePath, "utf8");
const pages = {
  "index.html": site([
    { id: "home", title: "Choice: notice your choices", html: home },
    { id: "support", title: "Support · Choice", html: support },
    { id: "privacy", title: "Privacy notice · Choice", html: `<div class="wrap doc">\n${markdown(notice)}\n</div>` },
  ]),
  "404.html": notFound,
};

const check = process.argv.includes("--check");
let problems = 0;
for (const [name, html] of Object.entries(pages)) {
  const file = join(root, name);
  if (check) {
    if (!existsSync(file) || readFileSync(file, "utf8") !== html) { console.error(`${name} is out of date: run node build.mjs`); problems++; }
  } else {
    writeFileSync(file, html);
  }
  const blanks = [...new Set(html.match(/\[[a-z][a-z ]+\]/gi) ?? [])];
  if (blanks.length) { console.error(`${name} still has blanks: ${blanks.join(", ")}`); problems++; }
}
console.log(check ? (problems ? "Not ready to publish." : "Website is up to date and ready to publish.") : "Wrote the site");
if (check && problems) process.exit(1);
