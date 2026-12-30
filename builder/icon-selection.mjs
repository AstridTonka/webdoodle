import {t, sourceText} from './i18n.mjs';
// Deliberate website vocabulary; full font metadata is retained only for old projects.
// Material name, Awesome name, label (German key, translated), category, search aliases, list marker.
const choices = [
  ['check', 'check', t('Häkchen'), 'zeichen', 'erledigt richtig done', 1],
  ['check_circle', 'circle-check', t('Haken im Kreis'), 'zeichen', 'bestätigt erfolgreich', 1],
  ['done_all', 'check-double', t('Doppelhaken'), 'zeichen', 'erledigt fertig', 1],
  ['star', 'star', t('Stern'), 'zeichen', 'bewertung favorit', 1],
  ['favorite', 'heart', t('Herz'), 'zeichen', 'liebe favorit heart', 1],
  ['arrow_forward', 'arrow-right', t('Pfeil rechts'), 'navigation', 'weiter forward', 1],
  ['chevron_right', 'chevron-right', t('Winkel rechts'), 'navigation', 'weiter pfeil', 1],
  ['verified', 'certificate', t('Siegel'), 'zeichen', 'qualität geprüft zertifikat', 1],
  ['bolt', 'bolt', t('Blitz'), 'zeichen', 'schnell energie', 1],
  ['eco', 'leaf', t('Blatt'), 'zeichen', 'natur nachhaltig umwelt', 1],
  ['thumb_up', 'thumbs-up', t('Daumen hoch'), 'zeichen', 'gut empfehlen like', 1],
  ['add', 'plus', t('Plus'), 'zeichen', 'hinzufügen mehr', 1],
  ['remove', 'minus', t('Minus'), 'zeichen', 'weniger', 1],
  ['close', 'xmark', t('Kreuz'), 'zeichen', 'schließen falsch nein', 1],
  ['info', 'circle-info', t('Information'), 'zeichen', 'hinweis info', 1],
  ['warning', 'triangle-exclamation', t('Warnung'), 'zeichen', 'achtung wichtig', 1],
  ['help', 'circle-question', t('Fragezeichen'), 'zeichen', 'hilfe faq', 1],
  ['circle', 'circle', t('Kreis'), 'zeichen', 'punkt rund', 1],
  ['square', 'square', t('Quadrat'), 'zeichen', 'punkt eckig', 1],
  ['home', 'house', t('Startseite'), 'navigation', 'haus home', 0],
  ['menu', 'bars', t('Menü'), 'navigation', 'navigation hamburger', 0],
  ['search', 'magnifying-glass', t('Suche'), 'navigation', 'lupe finden search', 0],
  ['arrow_back', 'arrow-left', t('Pfeil links'), 'navigation', 'zurück back', 0],
  ['arrow_upward', 'arrow-up', t('Pfeil oben'), 'navigation', 'hoch up', 0],
  ['arrow_downward', 'arrow-down', t('Pfeil unten'), 'navigation', 'runter down', 0],
  ['expand_more', 'chevron-down', t('Aufklappen'), 'navigation', 'pfeil unten öffnen', 0],
  ['open_in_new', 'arrow-up-right-from-square', t('Extern öffnen'), 'navigation', 'neuer tab link', 0],
  ['link', 'link', t('Link'), 'navigation', 'verknüpfung adresse', 0],
  ['mail', 'envelope', t('E-Mail'), 'kontakt', 'email nachricht post kontakt', 0],
  ['call', 'phone', t('Telefon'), 'kontakt', 'anrufen kontakt phone', 0],
  ['chat', 'comment', t('Sprechblase'), 'kontakt', 'nachricht chat beratung', 0],
  ['forum', 'comments', t('Gespräch'), 'kontakt', 'austausch dialog chat', 0],
  ['location_on', 'location-dot', t('Standort'), 'kontakt', 'adresse karte maps ort', 0],
  ['map', 'map', t('Karte'), 'kontakt', 'anfahrt weg route', 0],
  ['language', 'globe', t('Website'), 'kontakt', 'internet welt sprache', 0],
  ['send', 'paper-plane', t('Senden'), 'kontakt', 'nachricht absenden', 0],
  ['person', 'user', t('Person'), 'leistungen', 'mensch profil benutzer', 0],
  ['groups', 'users', t('Team'), 'leistungen', 'menschen gruppe mitarbeiter', 0],
  ['handshake', 'handshake', t('Zusammenarbeit'), 'leistungen', 'partner beratung vertrauen', 0],
  ['work', 'briefcase', t('Arbeit'), 'leistungen', 'beruf dienstleistung business', 0],
  ['business', 'building', t('Unternehmen'), 'leistungen', 'firma büro gebäude', 0],
  ['build', 'wrench', t('Werkzeug'), 'leistungen', 'handwerk reparatur service', 0],
  ['settings', 'gear', t('Einstellungen'), 'leistungen', 'technik zahnrad service', 0],
  ['lightbulb', 'lightbulb', t('Idee'), 'leistungen', 'kreativ lösung', 0],
  ['palette', 'palette', t('Gestaltung'), 'leistungen', 'design farbe kreativ', 0],
  ['brush', 'paintbrush', t('Pinsel'), 'leistungen', 'malen kreativ design', 0],
  ['code', 'code', t('Code'), 'leistungen', 'entwicklung web programmierung', 0],
  ['devices', 'laptop', t('Computer'), 'leistungen', 'digital laptop responsive', 0],
  ['school', 'graduation-cap', t('Bildung'), 'leistungen', 'wissen lernen schule', 0],
  ['support_agent', 'headset', t('Kundenservice'), 'leistungen', 'hilfe support beratung', 0],
  ['shield', 'shield-halved', t('Schutz'), 'leistungen', 'sicher sicherheit', 0],
  ['lock', 'lock', t('Schloss'), 'leistungen', 'sicher privat datenschutz', 0],
  ['schedule', 'clock', t('Uhr'), 'inhalte', 'zeit öffnungszeiten termin', 0],
  ['calendar_month', 'calendar-days', t('Kalender'), 'inhalte', 'datum termin veranstaltung', 0],
  ['event', 'calendar-check', t('Termin bestätigt'), 'inhalte', 'buchung reservierung', 0],
  ['image', 'image', t('Bild'), 'inhalte', 'foto galerie', 0],
  ['photo_camera', 'camera', t('Kamera'), 'inhalte', 'fotografie foto', 0],
  ['play_arrow', 'play', t('Abspielen'), 'inhalte', 'video audio start', 0],
  ['pause', 'pause', t('Pause'), 'inhalte', 'video audio stopp', 0],
  ['music_note', 'music', t('Musik'), 'inhalte', 'audio ton', 0],
  ['download', 'download', t('Herunterladen'), 'inhalte', 'download datei speichern', 0],
  ['upload', 'upload', t('Hochladen'), 'inhalte', 'upload datei', 0],
  ['description', 'file-lines', t('Dokument'), 'inhalte', 'datei text', 0],
  ['picture_as_pdf', 'file-pdf', t('PDF'), 'inhalte', 'dokument datei download', 0],
  ['folder', 'folder', t('Ordner'), 'inhalte', 'dateien sammlung', 0],
  ['print', 'print', t('Drucken'), 'inhalte', 'drucker dokument', 0],
  ['shopping_cart', 'cart-shopping', t('Warenkorb'), 'handel', 'shop kaufen einkauf', 0],
  ['shopping_bag', 'bag-shopping', t('Einkaufstasche'), 'handel', 'shop kaufen', 0],
  ['storefront', 'store', t('Geschäft'), 'handel', 'laden shop', 0],
  ['sell', 'tag', t('Preisschild'), 'handel', 'angebot preis rabatt', 0],
  ['payments', 'money-bill', t('Bezahlung'), 'handel', 'geld kosten preis', 0],
  ['credit_card', 'credit-card', t('Kreditkarte'), 'handel', 'bezahlen zahlung', 0],
  ['local_shipping', 'truck', t('Lieferung'), 'handel', 'versand transport', 0],
  ['restaurant', 'utensils', t('Essen'), 'leistungen', 'restaurant gastronomie', 0],
  ['local_cafe', 'mug-saucer', t('Kaffee'), 'leistungen', 'cafe café getränk', 0],
  ['fitness_center', 'dumbbell', t('Fitness'), 'leistungen', 'sport training', 0],
  ['pets', 'paw', t('Tiere'), 'leistungen', 'hund katze pfote', 0],
  ['public', 'earth-europe', t('Welt'), 'leistungen', 'reisen international', 0]
];
const brands = [
  ['instagram', 'Instagram'],
  ['facebook', 'Facebook'],
  ['linkedin', 'LinkedIn'],
  ['youtube', 'YouTube'],
  ['whatsapp', 'WhatsApp'],
  ['pinterest', 'Pinterest'],
  ['tiktok', 'TikTok'],
  ['x-twitter', 'X / Twitter'],
  ['github', 'GitHub'],
  ['vimeo-v', 'Vimeo'],
  ['spotify', 'Spotify'],
  ['paypal', 'PayPal']
];
export const iconCategories = [
  ['alle', t('Alle Symbole')],
  ['zeichen', t('Zeichen & Bewertung')],
  ['navigation', t('Navigation')],
  ['kontakt', t('Kontakt')],
  ['leistungen', t('Leistungen & Team')],
  ['inhalte', t('Inhalte & Termine')],
  ['handel', t('Shop & Bezahlung')]
];
export function curatedIconChoices(library, variant, {forList = false} = {}) {
  if (library === 'awesome' && variant === 'brands')
    return forList
      ? []
      : brands.map(([name, label]) => ({name, label, category: 'social', keywords: 'social media marke'}));
  return choices
    .filter(choice => !forList || choice[5])
    .map(choice => ({
      name: choice[library === 'awesome' ? 1 : 0],
      label: choice[2],
      category: choice[3],
      // The German label stays searchable in every studio language.
      keywords: `${choice[4]} ${sourceText(choice[2])}`
    }));
}
export const iconSearchText = value =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('ß', 'ss');
