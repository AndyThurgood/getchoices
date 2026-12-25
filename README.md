# choicewithpip.com

The website for Choice: a single page app in plain HTML, CSS and a few lines of JavaScript, served by GitHub Pages.

`index.html` holds three views: `#home`, `#support` and `#privacy`. `404.html` sends `/support` and `/privacy` to them.

Don't edit the HTML by hand: `build.mjs` writes it.

- **Home and support text:** edit `build.mjs`.
- **Privacy text:** edit `Choice/Resources/PrivacyNotice.md` in the app's repo, which should sit next to this one in `../choice`.
- **Build:** `node build.mjs`
- **Check before publishing:** `node build.mjs --check` fails if a file is out of date or still has a blank to fill.
- **Look at it locally:** `python3 -m http.server 8143 --bind 127.0.0.1`

The Outfit font is used under the SIL Open Font License, in `assets/OFL-Outfit.txt`.
