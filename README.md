# Pocketable

[![test](https://github.com/mustashar-dz/pocketable/actions/workflows/test.yml/badge.svg)](https://github.com/mustashar-dz/pocketable/actions/workflows/test.yml)

Turn a website you own into a real iPhone and Android app, not a web page in a frame. A skill for Claude Code and other AI coding agents, with three scripts that also work alone.

![Pocketable in 23 seconds](media/pocketable.gif)

It reads your products, articles, pages, colours, contact and opening hours, and writes a React Native app with Expo: native tabs, lists, search, detail screens, saved items, sharing, dark mode, right-to-left layout, and a copy of the content that works without a connection.

![A seed shop website on the left. On the right, two screens of its app: home, and a product](preview.png)

*The website and the app of the lab in this repository, an invented shop. The app screens were taken in a browser at phone size. On a phone, the system draws its own tab bar.*

## What it reads

```
$ npx github:mustashar-dz/pocketable inspect http://localhost:4020

http://localhost:4020/: Peascod (en, left to right)

  products    12   12 with a price, in 4 categories
  articles     5   5 with their full text
  pages        2   About, Delivery
  menu         4   Seeds, Journal, About, Visit
  contact          phone, email, address, opening hours
  colour           #14150f with #6b3fd4 and #c9f24d, icon large enough

Could not read or find:
  Structured data that is not valid JSON on 1 page: /seeds/surprise-packet
      Repair the JSON-LD on the site, or add these items to the blueprint by hand
  Anything behind a login, in a form, in a PDF or a video
      Decide with the owner whether the app needs it

25 requests. Wrote blueprint.json
```

The second half matters as much as the first. What cannot be read is listed, never invented.

## Why not a WebView

Apple refuses apps that are only a repackaged website ([App Review Guideline 4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)), and Google Play has [a similar rule](https://support.google.com/googleplay/android-developer/answer/9898783). A WebView also shows nothing when the train enters a tunnel.

Real screens are only the start. The skill makes your agent ask what the app does that the site does not, and build that. No tool can promise that a store accepts an app, and this one does not.

## Install

In Claude Code:

```
/plugin install pocketable --marketplace mustashar-dz/pocketable
```

Then ask in your own words: *"Make an app from my shop, https://..."*, *"Apple rejected my WebView app"*, *"I want my blog on Google Play"*.

In another agent that reads `SKILL.md` files, copy the folder [`skills/pocketable`](skills/pocketable). It works on its own.

## Use the scripts alone

Node 20 or later. The app itself needs Node 22.13 or later, as Expo SDK 58 does.

```bash
npx github:mustashar-dz/pocketable inspect https://your-site.com --owned
npx github:mustashar-dz/pocketable create blueprint.json my-app --id com.company.app
npx github:mustashar-dz/pocketable ready my-app
```

| Script | What it does | Exit code 1 |
|---|---|---|
| `inspect` | Reads JSON-LD, Open Graph, RSS, the menu and the style sheets. Writes `blueprint.json`, which you can edit. It is not replaced without `--force` | Too little content was found |
| `create` | Writes the app, its icons and its pictures. The same blueprint gives the same files | |
| `ready` | Looks for what stops a release: placeholder identifiers, icon errors, missing privacy policy, permissions without a reason, example text, an empty app, a website in a frame | Something must be fixed |

Exit code 2 means that the script could not run. Add `--json` for data, or `--help` for the options. The scripts have no dependencies and need no account and no paid API.

## Try it safely

[`lab/`](lab) is a small seed shop with a journal, in English and in Arabic. All of it is invented, and it has one broken page on purpose.

```bash
git clone https://github.com/mustashar-dz/pocketable && cd pocketable
node lab/server.mjs                 # add --arabic for the Arabic shop, port 4021
```

In a second terminal:

```bash
node cli/pocketable.mjs inspect http://localhost:4020
node cli/pocketable.mjs create blueprint.json ../peascod
cd ../peascod && npm install && npx expo start
```

## Your site and your visitors

- A site that is not local needs `--owned`, your confirmation that you own it or have written permission.
- `inspect` respects robots.txt, stays on one host, waits half a second between requests, and stops at 40 requests unless you allow more. `create` follows robots.txt for pictures too.
- Text from the site is written as data, never as source code. Links are limited to http, https, mailto and tel.
- The app has no trackers, no ads and no account, and asks for no permission. It contacts only your site and the hosts of its pictures. Pictures on another host travel inside the app only if you name that host with `--pictures-from`.
- The scripts send nothing to us.

## What it does not do

- **It was not tested on a real phone or in a simulator.** Verified: types, `expo-doctor`, the iOS and Android bundles, the generated native projects, and the screens in a browser. Test on your own phone before you publish.
- "Buy" opens the product page of your site inside the app. There is no native basket or checkout. The skill explains how to add one.
- It reads what the server sends. A site drawn entirely by JavaScript gives little. Products need JSON-LD or Open Graph data.
- It does not keep every price up to the minute. Lists, feeds and opening hours are read again at start, at most every 6 hours. Products with data only on their own pages follow in turn, 12 per update, and the one somebody opens is checked at once. A price that was not confirmed today shows the date of its copy.
- Other pages, address and phone number stay as shipped until your next version.
- It holds 1,000 products, 1,000 articles and 40 pages at most. What is left out is reported.
- A price that could mean two things ("10-20", "1.299") is left empty and listed. Of several currencies, only the first is shown.
- One app has one language. The interface texts exist in English, Arabic, French, Spanish, Persian, Hebrew and Urdu. Ask a native speaker to read them.
- Tablets are off by default, and there are no push notifications.
- It does not submit anything. You publish with your own accounts, as Apple's guideline 4.2.6 asks.

## Contribute

A site that is read badly is the most useful report. Open an issue with the smallest piece of HTML that shows it. To report a weakness in Pocketable itself, see [SECURITY.md](SECURITY.md).

## License

MIT. Made by [Mustashar](https://mustashar.org). The letters on generated icons come from Rubik, and the lab uses Gabarito and Alexandria, all three under the SIL Open Font License. The tab bar of the web preview is adapted from Expo's template, [MIT](skills/pocketable/template/THIRD_PARTY.txt). This is an independent project, not a product of Anthropic, Apple, Google or Expo.
