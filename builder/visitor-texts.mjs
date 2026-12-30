import {senderPHP, senderPHPEnglish} from './form-mailer-source.mjs';
// Fixed texts of the finished website (form messages, menu and gallery labels). They are written in
// German in the website code; pages in any other language get the English version, just like the form
// delivery files (see form-delivery-export.mjs). Texts the user wrote are never touched here.
export const usesEnglishTexts = lang => !/^de(?:-|$)/i.test(String(lang || 'de'));

// `${…}` stands for any inserted value; the English text takes them over in order.
export const visitorTexts = [
  // Menu and links
  ['Menü öffnen', 'Open menu'],
  ['Menü schließen', 'Close menu'],
  ['Hauptnavigation', 'Main navigation'],
  ['Fußnavigation', 'Footer navigation'],
  ['Rechtliches', 'Legal'],
  ['Sprachversionen', 'Language versions'],
  ['Weitere Links', 'More links'],
  // Pictures, galleries and sliders
  ['${…} von ${…}', '${1} of ${2}'],
  ['Bitte melde mich für den Newsletter an.', 'Please sign me up for the newsletter.'],
  ['Bild vergrößern', 'Enlarge image'],
  ['Bild vergrößert', 'Enlarged image'],
  ['Ganzes Bild anzeigen', 'Show whole image'],
  ['Bildergalerie', 'Image gallery'],
  ['Bildergalerie vergrößert', 'Enlarged image gallery'],
  ['Vergrößerte Ansicht schließen', 'Close enlarged view'],
  ['Video in vergrößerter Ansicht', 'Video in enlarged view'],
  ['Vorheriges Bild', 'Previous image'],
  ['Nächstes Bild', 'Next image'],
  ['Bild auswählen', 'Choose image'],
  ['Slide auswählen', 'Choose slide'],
  ['Vorherige Folie', 'Previous slide'],
  ['Nächste Folie', 'Next slide'],
  ['Folie auswählen', 'Choose slide'],
  ['Diashow starten', 'Start slideshow'],
  ['Diashow pausieren', 'Pause slideshow'],
  ['Hintergrund abspielen', 'Play background'],
  ['Hintergrund pausieren', 'Pause background'],
  // Videos, sounds, 3D models and downloads
  ['Abspielen', 'Play'],
  ['Pausieren', 'Pause'],
  ['Ton einschalten', 'Unmute'],
  ['Stummschalten', 'Mute'],
  ['Lautstärke einstellen', 'Set volume'],
  ['Videosteuerung', 'Video controls'],
  ['Audiosteuerung', 'Audio controls'],
  ['Wiedergabeposition', 'Playback position'],
  ['Wiedergabezeit', 'Playback time'],
  ['Vollbild', 'Full screen'],
  ['Vollbild verlassen', 'Exit full screen'],
  ['Vollbild ist hier nicht verfügbar.', 'Full screen is not available here.'],
  ['Wiedergabe konnte nicht gestartet werden. Bitte die Mediendatei prüfen.', 'Playback could not be started. Please check the media file.'],
  ['Die Mediendatei konnte nicht geladen werden.', 'The media file could not be loaded.'],
  ['Die Videodatei ist nicht verfügbar.', 'The video file is not available.'],
  ['Die Videodatei ist nicht verfügbar. Bitte erneut hochladen.', 'The video file is not available. Please upload it again.'],
  ['Bitte das Video über die Videosteuerung starten.', 'Please start the video using the video controls.'],
  ['Das Video konnte nicht abgespielt werden. Bitte Dateiformat und Browser-Unterstützung prüfen.', 'The video could not be played. Please check the file format and browser support.'],
  ['Das Video konnte nicht geladen werden. Bitte Datei und Browser-Unterstützung prüfen.', 'The video could not be loaded. Please check the file and browser support.'],
  ['3D-Objekt', '3D object'],
  ['3D-Modell', '3D model'],
  ['PDF-Dokument', 'PDF document'],
  ['Tabelle', 'Table'],
  ['Lautstärke', 'Volume'],
  ['Fenster schließen', 'Close window'],
  ['3D-Modell wird geladen …', 'Loading 3D model …'],
  ['Die 3D-Anzeige konnte nicht geladen werden.', 'The 3D viewer could not be loaded.'],
  ['Das 3D-Modell konnte nicht dargestellt werden. Bitte eine gültige GLB- oder eingebettete glTF-Datei verwenden.', 'The 3D model could not be displayed. Please use a valid GLB or embedded glTF file.'],
  ['Externes 3D-Modell ist deaktiviert. Über die Cookie-Einstellungen kannst du es freigeben.', 'The external 3D model is disabled. You can allow it in the cookie settings.'],
  ['Externe Medien sind deaktiviert. Bitte die Cookie-Einstellungen öffnen.', 'External media are disabled. Please open the cookie settings.'],
  ['Animation starten', 'Start animation'],
  ['Animation pausieren', 'Pause animation'],
  ['Download wird vorbereitet …', 'Preparing download …'],
  ['Download fehlgeschlagen', 'Download failed'],
  ['Die Datei überschreitet 100 MB.', 'The file is larger than 100 MB.'],
  ['Dieser Browser unterstützt keinen begrenzten direkten Download.', 'This browser does not support limited direct downloads.'],
  ['Datei ist leer', 'The file is empty'],
  ['Der direkte Download ist gerade nicht möglich. ', 'Direct download is not possible right now. '],
  ['Datei direkt öffnen', 'Open file directly'],
  // Forms
  ['Deine Nachricht wird gesendet …', 'Sending your message …'],
  ['Danke! Deine Nachricht wurde versendet.', 'Thank you! Your message has been sent.'],
  ['Formular ausgefüllt. In der Vorschau wird keine Nachricht verschickt.', 'Form completed. No message is sent in the preview.'],
  ['Der Versand ist noch nicht eingerichtet.', 'Sending has not been set up yet.'],
  ['Dieses Formular ist noch nicht verbunden. Bitte nutze eine andere Kontaktmöglichkeit.', 'This form is not connected yet. Please get in touch another way.'],
  ['Dein E-Mail-Programm wird geöffnet. Sende dort die vorbereitete Nachricht ab.', 'Your email program is opening. Please send the prepared message from there.'],
  ['Newsletter-Anmeldung', 'Newsletter sign-up'],
  ['Die Nachricht wurde nicht versendet. Bitte die Seite neu laden und erneut versuchen.', 'The message was not sent. Please reload the page and try again.'],
  ['Die Nachricht konnte nicht versendet werden. Bitte später erneut versuchen.', 'The message could not be sent. Please try again later.'],
  ['Das Formular ist auf dem Server noch nicht eingerichtet (formular/senden.php fehlt).', 'The form has not been set up on the server yet (formular/senden.php is missing).'],
  ['Der Server hat keine gültige Antwort geliefert. Bitte später erneut versuchen.', 'The server did not return a valid response. Please try again later.'],
  ['Der Versanddienst hat keine gültige Bestätigung geliefert.', 'The delivery service did not return a valid confirmation.'],
  ['Der Versanddienst unterstützt für dieses Formular noch keine Datei-Uploads. Bitte die Freischaltung beim Anbieter prüfen.', 'The delivery service does not support file uploads for this form yet. Please check with the provider.'],
  ['Der Versanddienst erlaubt weniger Dateien. Bitte die Auswahl verkleinern.', 'The delivery service allows fewer files. Please select fewer.'],
  ['Die Dateien überschreiten das Limit des Versanddienstes. Bitte kleinere Dateien wählen.', 'The files exceed the limit of the delivery service. Please choose smaller files.'],
  ['Der Versanddienst antwortet nicht. Bitte später erneut versuchen.', 'The delivery service is not responding. Please try again later.'],
  ['Der Versand ist fehlgeschlagen. Bitte später erneut versuchen.', 'Sending failed. Please try again later.'],
  ["Bitte höchstens ${…} Datei${…} auswählen.", 'Please select no more than ${1} file(s).'],
  ['„${…}“ ist zu groß. Erlaubt sind höchstens ${…} MB pro Datei.', '“${1}” is too large. The limit is ${2} MB per file.'],
  ['„${…}“ hat keinen erlaubten Dateityp (${…}).', '“${1}” is not an allowed file type (${2}).'],
  ['Bitte insgesamt höchstens 10 Dateien und 90 MB auswählen.', 'Please select no more than 10 files and 90 MB in total.'],
  // Spam protection
  ['Bitte zuerst den Spam-Schutz laden und bestätigen.', 'Please load and confirm the spam protection first.'],
  ['Der Spam-Schutz konnte nicht geladen werden. Bitte erneut versuchen.', 'The spam protection could not be loaded. Please try again.'],
  ['Bitte den Spam-Schutz erneut bestätigen.', 'Please confirm the spam protection again.'],
  ['Bitte den Spam-Schutz erneut laden.', 'Please load the spam protection again.'],
  ['Der Spam-Schutz wurde noch nicht vollständig eingerichtet.', 'The spam protection has not been fully set up yet.'],
  ['Spam-Schutz wird geladen …', 'Loading spam protection …'],
  ['Spam-Schutz bestätigt.', 'Spam protection confirmed.'],
  ['Der Spam-Schutz ist abgelaufen. Bitte erneut bestätigen.', 'The spam protection has expired. Please confirm again.'],
  ['Der Spam-Schutz ist nicht verfügbar. Bitte erneut laden.', 'The spam protection is not available. Please load it again.'],
  ['Bitte den Spam-Schutz bestätigen.', 'Please confirm the spam protection.']
];
const english = new Map(visitorTexts);
const quoted = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Bundlers may write umlauts as \xFC or \u201E; both spellings are recognized.
const inCode = text =>
  [...text]
    .map(char => {
      const code = char.codePointAt(0);
      if (code < 128) return quoted(char);
      const hex = code.toString(16),
        spellings = [quoted(char), '\\\\u' + hex.padStart(4, '0')];
      if (code < 256) spellings.push('\\\\x' + hex.padStart(2, '0'));
      return `(?:${spellings.map(value => value.replace(/[a-f]/g, letter => (value.startsWith('\\\\') ? `[${letter}${letter.toUpperCase()}]` : letter))).join('|')})`;
    })
    .join('');
let codeRules;
const rulesForCode = () =>
  (codeRules ??= visitorTexts.map(([de, en]) => [
    new RegExp(`(['"\`])${de.split('${…}').map(inCode).join('(\\$\\{[^}]*\\})')}\\1`, 'g'),
    (match, quote, ...values) => quote + en.replace(/\$\{(\d)\}/g, (all, index) => values[index - 1]) + quote
  ]));
// The PHP script answers in the language of the project. Both versions match line by line, so the fixed
// answers can be translated on pages in another language without a second script on the server.
let serverAnswers;
function answersOfServer() {
  if (serverAnswers) return serverAnswers;
  const answer = /wd_respond\(false, '([^'\\]+)', \d+\)/,
    translated = senderPHPEnglish.split('\n');
  serverAnswers = {};
  for (const [i, line] of senderPHP.split('\n').entries()) {
    const de = line.match(answer)?.[1],
      en = translated[i]?.match(answer)?.[1];
    if (de && en) serverAnswers[de] = en;
  }
  return serverAnswers;
}
export function localizeRuntime(code, lang) {
  if (!code || !usesEnglishTexts(lang)) return code;
  for (const [pattern, replacement] of rulesForCode()) code = code.replace(pattern, replacement);
  return code
    .replace(/(language: ?)(['"])de\2/g, '$1$2en$2')
    .replace(/\bresult\.message\b/g, () => `(${JSON.stringify(answersOfServer())}[result.message] || result.message)`);
}
const labelPatterns = [
  [/^(Bild|Video) (\d+) anzeigen$/, (all, kind, number) => `Show ${kind === 'Bild' ? 'image' : 'video'} ${number}`],
  [/^Slide (\d+) anzeigen$/, 'Show slide $1'],
  [/^Folie (\d+)$/, 'Slide $1'],
  [/^(.*?)(\d+) von (\d+)$/s, '$1$2 of $3'],
  [/^Bild (\d+) vergrößern$/, 'Enlarge image $1'],
  [/^(.+) vergrößern$/s, 'Enlarge: $1'],
  [/^(.+) abspielen$/s, 'Play: $1']
];
function label(text) {
  if (english.has(text)) return english.get(text);
  for (const [pattern, replacement] of labelPatterns) if (pattern.test(text)) return text.replace(pattern, replacement);
  return text;
}
export function localizeMarkup(html, lang) {
  if (!usesEnglishTexts(lang)) return html;
  return html
    .replace(/(\s(?:aria-label|title|aria-valuetext)=")([^"]+)"/g, (all, start, text) => `${start}${label(text)}"`)
    .replace(/(class="footer-dot">✦<\/span>) Mit guten Ideen beginnt alles\./g, '$1 Every good thing starts with an idea.')
    .replace(/(aria-roledescription=")Folie"/g, '$1slide"')
    .replace(/(<model-viewer[^>]* alt=")3D-Modell"/g, '$13D model"')
    .replace(/(class="model-load-status" role="status">)3D-Modell wird geladen …/g, '$1Loading 3D model …')
    .replace(/(data-model-playback hidden>)Animation pausieren</g, '$1Pause animation<')
    .replace(/(class="scene-label">)EINE NEUE PERSPEKTIVE /g, '$1A NEW PERSPECTIVE ')
    .replace(/(class="scene-caption">)Mit Maus oder Pfeiltasten drehen\./g, '$1Rotate with the mouse or arrow keys.')
    .replace(/(class="scene-caption">)3D-Objekt</g, '$13D object<')
    .replace(/(rel="noopener">)PDF in neuem Fenster öffnen</g, '$1Open PDF in a new window<')
    .replace(/(aria-hidden="true">▧<\/span><strong>)Raum für deine Perspektive\./g, '$1Room for your perspective.')
    .replace(/(<span>)Video abspielen(<\/span><\/button><span class="gallery-video-status")/g, '$1Play video$2')
    .replace(/(<form method="dialog"><button class="site-button">)Schließen</g, '$1Close<')
    .replace(/(class="site-modal-preview-label">)Fenster</g, '$1Window<')
    .replace(/(rel="noopener">)Datenschutzhinweise(<\/a><\/span><\/label>)/g, '$1Privacy policy$2')
    .replace(/(<option value="">)Bitte auswählen(<\/option>)/g, '$1Please choose$2')
    .replace(/(<label>)Dieses Feld bitte leer lassen(<input)/g, '$1Please leave this field empty$2')
    .replace(
      /(<small id="form-[^"]*-hint">)(?:Bis zu (\d+) Dateien|Eine Datei) · maximal ([\d.]+) MB pro Datei/g,
      (all, start, count, size) => `${start}${count ? `Up to ${count} files` : 'One file'} · up to ${size} MB per file`
    )
    .replace('<p>Spam-Schutz mit Cloudflare Turnstile. Beim Laden wird eine Verbindung zu Cloudflare hergestellt.</p>', '<p>Spam protection by Cloudflare Turnstile. Loading it connects to Cloudflare.</p>')
    .replace(/(data-captcha-load[^>]*>)Spam-Schutz laden</g, '$1Load spam protection<')
    .replace(/(data-consent-placeholder>)Externe Inhalte sind deaktiviert\. (<button[^>]*>)Auswahl ändern</g, '$1External content is disabled. $2Change selection<')
    .replace(/(<button[^>]*data-consent-settings[^>]*>)Cookie-Einstellungen</g, '$1Cookie settings<');
}
