# Contributing to webdoodle

Thank you for helping! You can write issues in English or German. / Du kannst gern auf Deutsch schreiben.

## Reporting a bug

Open an issue and choose “Bug report”. These details help most:

- what you did, what you expected and what happened instead
- your browser and whether you use the online studio or the local one
- a small project file that shows the problem (“Save project”). Remove private content first; the file contains your texts and images.

Please report security problems privately, see [SECURITY.md](SECURITY.md).

## Setting up the project

You need [Node.js](https://nodejs.org) 24.22.2 or newer.

```sh
npm ci                  # only needed for tests and styles
npm run dev             # http://127.0.0.1:4173
npm run hooks:install   # checks every commit before it is made
```

| Command | What it does |
|---|---|
| `npm run check` | checks the syntax of all JavaScript files |
| `npm run test:quick` | tests the data model, export and website scripts, under a minute |
| `npm test` | runs all tests, about 3 to 10 minutes |
| `npm run styles:build` | builds the CSS files after changes in `assets/scss` |
| `npm run i18n:extract` | updates the language files after changes to studio texts |

Browser checks (`npm run security:browser`) expect Google Chrome. Set `WEBDOODLE_BROWSER` to the path of the program if it is not found.

The structure of the code is described in [docs/ENTWICKLUNG.md](docs/ENTWICKLUNG.md) (German only for now).

## Translating the studio

German is the source language in the code. Every other language is a text file in `builder/lang/`:

```json
"Projekt speichern": "Save project",
```

**Improving a translation:** change the text on the right and send a pull request.

**Adding a language**, for example French:

1. Run `npm run i18n:new -- fr "Français"`. This creates `builder/lang/fr.json` and adds the language to the menu.
2. Fill in the empty texts on the right. `en.json` shows the English version of the same texts. Whatever is still empty appears in English, so you can work step by step.
3. Start the studio with `npm run dev` and choose the language in the top right corner.
4. Run `npm test`.

Please keep these parts unchanged in a translation:

- placeholders such as `{count}` or `{page}`
- line breaks and tags such as `<br>` and `<strong>`

Some German words have two meanings. A note after `##` tells them apart: `Links##Verweise` means hyperlinks, `Links` means the left side. The note never appears in the studio, so do not translate it.

The language file covers the studio. Fixed texts on the finished websites, such as “Close” or “Next image”, are in `builder/visitor-texts.mjs`, currently in German and English.

## Changing code

- Write texts in the studio in German with `t('…')`, run `npm run i18n:extract` and fill in the English translation. The tests fail if one is missing.
- Make things work by tapping first. Dragging and hovering may only be extras.
- Add a test for every fixed bug and every new function.
- Do not add dependencies that the studio or the finished website has to load at runtime.

## License of your contribution

Your contribution is published under the license of this project, [FSL-1.1-ALv2](LICENSE). Only contribute work that you wrote yourself or are allowed to pass on under this license.
