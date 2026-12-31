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
const DESCRIPTION = "Choice maps the small decisions you make, and the paths you didn't take, with a little companion called Pip. Free on iPhone.";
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

const site = (views) => `${head(views[0].title, `<meta name="description" content="${DESCRIPTION}">\n<meta name="apple-itunes-app" content="app-id=${APP_ID}">\n<meta property="og:title" content="Meet the you who stayed on the sofa">\n<meta property="og:description" content="${DESCRIPTION}">\n<meta property="og:image" content="https://choicewithpip.com/assets/icon.png">\n<meta property="og:url" content="https://choicewithpip.com/">\n`)}<body>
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
${forkScript}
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

// Pip, drawn from the app's own artwork (docs/mockups/html/pip-avatar.html), without the grain.
const PALETTES = { peach: ["#FFD9B3", "#EE8B5C", "#E07A4F"], lilac: ["#E4DAFF", "#8D78E4", "#7C67D3"], sky: ["#D4EDFF", "#5EA6E6", "#4A92D4"] };
const pipDefs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${Object.entries(PALETTES).map(([name, [light, deep, limb]]) => `<radialGradient id="g-${name}" cx="38%" cy="30%" r="80%"><stop stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></radialGradient>
<symbol id="pip-${name}" viewBox="0 0 120 120"><ellipse cx="60" cy="112" rx="30" ry="5" fill="#2E2440" opacity=".12"/>
<g fill="${limb}"><ellipse cx="48" cy="105" rx="9" ry="5.5"/><ellipse cx="72" cy="105" rx="9" ry="5.5"/><ellipse cx="24" cy="72" rx="6" ry="10" transform="rotate(20 24 72)"/>${name === "peach" ? '<ellipse cx="100" cy="46" rx="6" ry="10" transform="rotate(30 100 46)"/>' : '<ellipse cx="96" cy="72" rx="6" ry="10" transform="rotate(-20 96 72)"/>'}</g>
<path d="M60 18C86 18 98 40 98 66C98 92 82 106 60 106C38 106 22 92 22 66C22 40 34 18 60 18Z" fill="url(#g-${name})"/>
<ellipse cx="45" cy="38" rx="12" ry="6" fill="#fff" opacity=".4" transform="rotate(-28 45 38)"/>
<path d="M60 19C60 13 61 9 63 5" stroke="#5E9E6E" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M61.5 10C53 3 44 6 46 12C52 15 58 13 61.5 10Z" fill="#7FB98A"/><path d="M62.5 7.5C68-1 78 1 77 8C71 12 66 11 62.5 7.5Z" fill="#9BCC9F"/>
<g fill="#2E2440"><ellipse cx="50" cy="62" rx="4.2" ry="5.4"/><ellipse cx="70" cy="62" rx="4.2" ry="5.4"/></g><g fill="#fff"><circle cx="51.5" cy="60" r="1.4"/><circle cx="71.5" cy="60" r="1.4"/></g>
<g fill="#FF7E9A" opacity=".38"><ellipse cx="41" cy="72" rx="6.5" ry="3.6"/><ellipse cx="79" cy="72" rx="6.5" ry="3.6"/></g><path d="M55 73Q60 78.5 65 73" stroke="#2E2440" stroke-width="2.4" fill="none" stroke-linecap="round"/></symbol>`).join("\n")}
</defs></svg>`;
const pip = (palette, cls = "") => `<svg class="pip ${cls}" viewBox="0 0 120 120" aria-hidden="true"><use href="#pip-${palette}"/></svg>`;

// The fork at the top of the page: pick a path, and see what the other you is doing.
// Written by hand for the website. In the app, What if imagines the other path from your own choice.
const FORKS = [
  { ask: "It's 7pm. Gym or sofa?", paths: [
    { name: "Gym", other: "Other you is in the shower, feeling unbearably smug." },
    { name: "Sofa", other: "Other you is three episodes in and has found the good biscuits." }] },
  { ask: "Mum's ringing. Pick up or text later?", paths: [
    { name: "Pick up", other: "Other you now knows everything about next door's extension." },
    { name: "Text later", other: "Other you has typed “Sorry, just saw this!” It is Thursday." }] },
  { ask: "Way home. Scenic route or quick way?", paths: [
    { name: "Scenic", other: "Other you met a very good dog." },
    { name: "Quick way", other: "Other you is home already, wondering what to do with 11 minutes." }] },
];

const badge = `<a class="store-badge" href="${APP_STORE}"><img src="/assets/badges/app-store-badge.svg" alt="Download on the App Store" width="162" height="54"></a>`;
const screen = (file, alt) => `<div class="screen"><img src="/assets/${file}.webp" width="720" height="1565" loading="lazy" alt="${escape(alt)}"></div>`;

const home = `${pipDefs}
<section class="wrap hero">
<div>
<h1>Meet the you who stayed on the sofa</h1>
<p class="lead">Every choice leaves another you on the path you didn't take. Choice maps both, one small decision at a time, with a little companion called Pip.</p>
${badge}
<p class="small">Free on iPhone</p>
</div>
<div class="fork" data-pick="0">
<p class="ask" id="ask">${escape(FORKS[0].ask)}</p>
<svg class="roads" viewBox="0 0 400 120" aria-hidden="true"><path class="r0" d="M200 14C200 70 100 50 100 116"/><path class="r1" d="M200 14C200 70 300 50 300 116"/><circle cx="200" cy="14" r="11"/></svg>
<div class="paths" role="group" aria-labelledby="ask">
${FORKS[0].paths.map((p, i) => `<button type="button" aria-pressed="${i === 0}">${pip("peach", "you")}${pip("lilac", "other")}<span>${escape(p.name)}</span></button>`).join("\n")}
</div>
<p class="line" aria-live="polite">${escape(FORKS[0].paths[1].other)}</p>
<button type="button" class="next">Try another choice</button>
</div>
</section>

<section class="wrap panels three" id="how">
<div class="panel peach"><h2>Log it before the kettle boils</h2><p>“Took the scenic route home instead of the quick way.” Type it or just say it.</p>${screen("log", "Logging a choice: took the scenic route home instead of the quick way.")}</div>
<div class="panel lilac"><h2>Find out if you were right</h2><p>A day or a week later, Pip asks how it feels now. Prepare to be surprised by yourself.</p>${screen("lookback", "Looking back on putting £20 into savings, with five faces from Wish I hadn't to Really glad.")}</div>
<div class="panel ink"><h2>Watch your path grow</h2><p>Every choice becomes a bend in the road, with the ones you didn't make branching off.</p>${screen("journey", "The Journey: a winding path of choices, with Pip at the top and the paths not taken to the side.")}</div>
</section>

<section class="whatif"><div class="wrap">
<div>
<h2>So, what if you'd gone the other way?</h2>
<p class="lead">Pick a choice, tap “See the other path”, and Pip imagines how it might have gone. The gym you skipped. The message you didn't send. The jacket you put back.</p>
<p class="small">What if uses AI and is off until you turn it on. It's a daydream, not a prediction.</p>
</div>
${screen("whatif", "What if: a fork with you on one path after the gym, and other you on the path of staying in.")}
</div></section>

<section class="wrap panels two">
<div class="panel sky"><h2>Your 9pm decisions might need a word</h2><p>Mornings or late nights? Long sleep or short? Pip spots what your best choices have in common.</p>${screen("insights", "Insights: choices in the morning tend to feel better later, based on 36 rated choices.")}</div>
<div class="panel peach"><h2>Some places bring out the best in you</h2><p>See where you do your choosing, and how it tends to feel afterwards. Yes, including the supermarket.</p>${screen("map", "The Choice map: a map of London with 51 choices at Home and 17 across the river.")}</div>
</section>

<section class="meet"><div class="wrap">
<div class="trio">${pip("lilac")}${pip("peach")}${pip("sky")}</div>
<div>
<h2>This is Pip. Pip thinks you're doing fine.</h2>
<p class="lead">Pick a colour, choose a name, and take Pip along for the walk. The more you choose, the more Pip's sprout grows, from two small leaves to full flower at 300 choices.</p>
<p>Miss a day? Miss a month? Pip never shrinks, sulks or tells you off.</p>
</div>
</div></section>

<section class="wrap price">
<h2>Free to wander. A bit more if you're curious.</h2>
<div class="panels two">
<div class="panel plain"><h3>Free</h3><p class="cost">£0</p><ul><li>Log as many choices as you like</li><li>Your Journey, the map and look-backs</li><li>Everyday patterns, like your best time of day</li><li>2 what-ifs a month</li></ul></div>
<div class="panel lilac"><h3>Choice+</h3><p class="cost">£1.99 <span>a month</span></p><ul><li>Up to 30 what-ifs a month</li><li>A weekly letter from Pip</li><li>Everything Pip has noticed about places, sleep and what matters to you</li></ul><p>Or £14.99 a year, with the first 7 days free.</p></div>
</div>
<p class="small">UK prices. The app shows the price where you are. Subscriptions renew until you cancel, which you can do any time in your Apple Account settings.</p>
</section>

<section class="get"><div class="wrap">
<div>
<h2>Your next choice is an easy one</h2>
<p class="lead">Download Choice, log one small thing, and see where it goes.</p>
${badge}
<p class="small">For iPhone with iOS 17 or later. Ages 16 and over. No ads. <a href="#privacy">Privacy</a></p>
</div>
<div class="qr"><img src="/assets/app-store-qr.svg" alt="QR code that opens Choice on the App Store" width="164" height="164"><span>On a computer? Scan with your iPhone.</span></div>
</div></section>`;

const forkScript = `const forks = ${JSON.stringify(FORKS)};
const fork = document.querySelector(".fork"), options = [...fork.querySelectorAll(".paths button")];
let n = 0;
function pick(chosen) {
  fork.dataset.pick = chosen;
  options.forEach((b, i) => b.setAttribute("aria-pressed", i === chosen));
  fork.querySelector(".line").textContent = forks[n].paths[1 - chosen].other;
}
options.forEach((b, i) => b.addEventListener("click", () => pick(i)));
fork.querySelector(".next").addEventListener("click", () => {
  n = (n + 1) % forks.length;
  fork.querySelector(".ask").textContent = forks[n].ask;
  options.forEach((b, i) => { b.querySelector("span").textContent = forks[n].paths[i].name; });
  pick(0);
});`;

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
    { id: "home", title: "Choice: see the paths you didn't take", html: home },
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
