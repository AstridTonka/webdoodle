# Security

## Reporting a vulnerability

Please **do not open a public issue**. Use “Report a vulnerability” in the “Security” tab of this repository. Only the maintainer can read the report. You can write in English or German.

Helpful details: the affected version, the steps to reproduce the problem and what an attacker could do with it.

webdoodle is maintained by one person. You will get an answer as soon as possible, but there is no guaranteed response time and no bug bounty.

## Supported versions

Security fixes go into the latest release. During the beta, older versions do not receive separate fixes.

## How webdoodle protects you

- The local studio only listens on your own computer (`127.0.0.1`) and rejects requests from other websites.
- The preview and your own HTML embeds run separately from the editor.
- Imported project files are checked and cleaned. Scripts in SVG files are removed.
- An OpenAI key you enter stays in memory and is not written to projects or exports.
- Contact forms run through a PHP script on your own web space. It checks the input and limits how often a form can be sent.

Your own HTML, CSS and script elements run on your published website. Only insert code you trust, and only open project files from people you trust.
