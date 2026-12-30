<p align="center"><img src="img/logo-webdoodle.svg" alt="webdoodle" width="260"></p>

<p align="center"><strong>A visual website builder that runs on your own computer or right in your browser.</strong><br>
No sign-up, no subscription. The finished website is plain HTML, CSS and JavaScript that belongs to you.</p>

<p align="center"><a href="README.de.md">Deutsch</a> · <a href="https://webdoodle.de/en-index.html">Website and guide</a> · <a href="https://webdoodle.de/studio/index.html?lang=en">Try it online</a> · <a href="../../releases">Download</a> · <a href="../../issues">Report a bug</a></p>

> **This is a beta.** webdoodle is usable, but expect rough edges. Save your project as a file from time to time (“Save project”).

![The webdoodle studio with a portfolio template](docs/images/studio-en.webp)

## What you can do with it

- Build pages by clicking and dragging: sections on a 12-column grid, flex and grid containers, layers
- Adjust layout and style separately for desktop, tablet and mobile
- Use texts with effects, galleries, sliders, videos, 3D models, accordions, tabs, opening hours, posts and forms
- Send forms through your own web space with the included PHP script, without a third-party service
- Publish a website in several languages, with a language switch and the right search engine data
- Export everything as a ZIP. Google Fonts are included as files, so your visitors do not contact Google
- Get a hint before the export if a legal notice, an alternative text or a link target is missing

The studio is available in English and German. [Adding another language](CONTRIBUTING.md#translating-the-studio) needs one command and a text file.

## Getting started

**Online:** Open the [online studio](https://webdoodle.de/studio/index.html?lang=en). Your projects stay in your browser.

**On your computer:**

1. Download the source code ZIP of the [latest release](../../releases) and unpack it completely.
2. Start webdoodle:
   - **Windows:** double-click `start-windows.cmd`. If Node.js is missing, the file offers to download the official version into this folder. Windows may show a warning because the file is not signed; choose “More info” and “Run anyway”.
   - **macOS and Linux:** install [Node.js](https://nodejs.org) 24.22.2 or newer, then run `sh start-mac-linux.command` in this folder.
3. Your browser opens `http://127.0.0.1:4173`. Keep the window with the server open while you work.

For the editor we recommend a window at least 1024 px wide.

The local studio also backs up your projects to the folder `.backups`. **When you update, copy this folder to the new version**, or save your projects as files first.

## Privacy

- The studio has no accounts, no tracking and no server that stores your projects.
- It loads Google Fonts from Google when you choose one.
- The AI tools of the local studio are optional. They use your own OpenAI key, which is kept in memory only, and send a request only when you click the button.

## License

webdoodle is free of charge and its source code is open to read, change and share under the [Functional Source License 1.1 (FSL-1.1-ALv2)](LICENSE). This is a “fair source” license, not an OSI-approved open source license:

- **Allowed:** private and commercial use, changes, sharing, and building, hosting and selling websites for yourself and your clients.
- **Not allowed:** offering the editor or a modified version as a commercial product or service that competes with webdoodle.
- Two years after its release, every version also becomes available under the Apache License 2.0.

Whatever the export writes into your website is yours to use without restrictions. Fonts, icons and libraries by others keep their own licenses, see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Contributing

Bug reports, ideas and translations are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems privately as described in [SECURITY.md](SECURITY.md).
