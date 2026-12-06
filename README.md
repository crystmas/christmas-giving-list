# The Christmas Giving List

A one-page website that lists programs where you can give a gift at Christmas, to a child, a teen, an adult, or an older adult. Each listing shows the cost, the deadline, and how to give.

**Visit the site:** https://thechristmasgivinglist.org/

## About

- Every program on the list helps people in New York City.
- It is not a complete list of every program.
- The site is independent. It is not part of any organization on the list.
- Each listing links to the page its information came from. Dates and openings change, so confirm with the organization before you buy a gift.

## See a mistake, or know a program that belongs here?

Tell us with this short form. You do not need to give your name.

https://docs.google.com/forms/d/e/1FAIpQLSfdwLZCQvjUqEZg6rhdhUFrDyp4WQBQvWkwpQ0rKYL52Z11yQ/viewform

## How it is built

- `index.html` holds the list and its script. The PROGRAM FIELDS note at the top of the script lists every field a program can have and the values each one can take.
- `about.html` is the About page.
- `styles.css` is shared by both pages.
- `fonts/` holds the self-hosted fonts.
- `favicon-192.png` (192 by 192 pixels) is the site icon in browser tabs and bookmarks. `apple-touch-icon.png` (180 by 180) is the icon for phone home screens.
- `favicon.ico` is the same picture at 16, 32 and 48 pixels, for older browsers and tools that look for `/favicon.ico` instead of reading the page. The pages don't link to it.
- `robots.txt` and `sitemap.xml` tell search engines they may read the site and which pages it has.
- `index.html` also holds a plain copy of the list, between the LIST COPY START and LIST COPY END lines, for search engines and browsers that don't run scripts. `_tools/list-copy.js` makes it from PROGRAMS. GitHub Pages doesn't publish `_tools/`.
- Giving confirmations: after a visitor clicks a giving button and comes back at least a minute later, that card asks "Did you end up giving?", and the footer has a "Did this website help you give back?" section. Answers go to a private Google Sheet through a Google Apps Script web app. The GIVING CONFIRMATIONS note in the script explains how it works and holds the web app address. `_tools/giving-confirmations-apps-script.gs` is a copy of the Apps Script for the record; the live one is in the Sheet.
- There are still no libraries and no build step: the published files are the files in this repository.
- A GitHub check (`.github/workflows/list-copy.yml`) runs on every pull request and every change to `main`. It only checks that the list copy matches PROGRAMS; it never changes anything. If it fails, GitHub shows a red ✗ and emails whoever made the change.
- GitHub Pages publishes the site from the `main` branch.

## How to edit

- Whenever `styles.css` changes, change the `v=` value in both pages (for example, to today's date plus a number), so visitors' browsers download the new file instead of reusing an old one.
- The 'Updated' date in the footer of index.html shows when the list's information last changed. When a change adds or removes a program, or changes a program's details (deadline, cost, steps, about text, status or links), set that date to the day of the change in New York time. Change both the datetime value and the text. Don't change it for changes that only affect the look or the code.
- Change a program's 'checked' date only when its details have been confirmed against the organization's own page.
- Whenever og-image.png changes, change the v= value on og:image and twitter:image in both pages, so link previews use the new picture.
- Whenever favicon-192.png or apple-touch-icon.png changes, change the v= value on the icon and apple-touch-icon lines in both pages, so browsers show the new icon. apple-touch-icon.png is the same picture at 180 by 180 pixels. Remake favicon.ico from the new picture too.
- After any change to PROGRAMS, run `node _tools/list-copy.js` and commit the changed index.html along with your edit. Don't edit the list copy by hand. `node _tools/list-copy.js --check` tells you whether it's up to date.
- When a page is added or removed, add or remove its line in `sitemap.xml`.
- This repository is public, so keep commit messages and pull request titles and descriptions to what changed. Don't say why a change was made, who asked for it, or what anyone said.
- Records taken off the list go in `_archive/programs-2026.json`, which isn't published: GitHub Pages skips folders whose names start with "_". Each entry keeps the date it was archived, the reason, and the record as it was. The file is public on GitHub, so keep the reason short and factual (for example, "Deadline passed" or "Removed at the organization's request"), and leave out who said what.

Made by Crystal M.
