import {t, sourceText} from './i18n.mjs';
export const contextHelpTerms = [
  {
    id: 'layout',
    title: t('Layoutbereiche'),
    labels: [/^Layout & Bereiche$/i],
    text: t('Flex ordnet Inhalte entlang einer Richtung an, während Grid dir ein frei einteilbares Raster aus Zeilen und Spalten bietet.')
  },
  {
    id: 'grid',
    title: t('Grid-Container'),
    labels: [/\bGrid\b/i],
    text: t('Ein Grid-Container ordnet Inhalte in einem Raster an, dessen Zeilen, Spalten und Flächen du gezielt festlegst.')
  },
  {
    id: 'flex',
    title: t('Flex-Container'),
    labels: [/\bFlex(?:-Container|box)?\b/i],
    text: t('Ein Flex-Container ordnet seine Inhalte nebeneinander oder untereinander an und kann sie automatisch in weitere Zeilen umbrechen lassen.')
  },
  {
    id: 'semantic',
    title: t('HTML-Element'),
    fields: ['semanticTag'],
    labels: [/^HTML-Element$/i],
    text: t('Das HTML-Element beschreibt die Bedeutung eines Bereichs für Browser und Hilfstechniken, etwa Hauptinhalt, Navigation oder Fußbereich.')
  },
  {
    id: 'anchor',
    title: t('Anker / Sprungmarke'),
    fields: ['anchor', 'sectionId'],
    labels: [/Anker|Sprungmarke/i],
    text: t('Ein Anker ist ein benanntes Sprungziel, über das ein Link oder Menüpunkt direkt zu einem Abschnitt deiner Seite führt.')
  },
  {
    id: 'heading',
    title: t('Überschriftenebenen H1–H6'),
    fields: ['headingLevel'],
    labels: [/^Überschrift auswählen|Überschriftenebene/i],
    text: t('H1 bezeichnet die Hauptüberschrift einer Seite, während H2 bis H6 die Inhalte in zunehmend untergeordnete Abschnitte gliedern.')
  },
  {
    id: 'weight',
    title: t('Schriftgewicht'),
    labels: [/^Schriftgewicht$/i],
    text: t('Das Schriftgewicht bestimmt, wie dünn oder fett die ausgewählte Schrift dargestellt wird.')
  },
  {
    id: 'tracking',
    title: t('Zeichenabstand'),
    labels: [/Zeichenabstand/i],
    text: t('Der Zeichenabstand vergrößert oder verkleinert den Abstand zwischen den einzelnen Buchstaben deines Textes.')
  },
  {
    id: 'leading',
    title: t('Zeilenhöhe'),
    labels: [/^Zeilenhöhe$/i],
    text: t('Die Zeilenhöhe regelt den vertikalen Abstand zwischen Textzeilen als Vielfaches der Schriftgröße.')
  },
  {
    id: 'small-caps',
    title: t('Kapitälchen'),
    values: ['small-caps', 'all-small-caps'],
    text: t('Kapitälchen stellen Kleinbuchstaben als kleine Großbuchstaben dar und benötigen eine Schrift, die diese Zeichen unterstützt.')
  },
  {
    id: 'text-case',
    title: t('Schreibweise'),
    labels: [/^Schreibweise/i],
    text: t('Die Schreibweise verändert die Anzeige in Großbuchstaben, Kleinbuchstaben oder Kapitälchen, ohne deinen eingegebenen Text umzuschreiben.')
  },
  {
    id: 'units',
    title: t('Maßeinheiten'),
    labels: [/^Einheit$/i],
    text: t('px ist fest, rem/em beziehen sich auf Schriftgrößen, % auf den Bezugsbereich und vw/vh auf Breite/Höhe des Browserfensters.')
  },
  {
    id: 'hover',
    title: t('Hover'),
    labels: [/\bHover\b/i],
    text: t('Hover bezeichnet die Darstellung eines Elements, während Besucher den Mauszeiger darüber bewegen.')
  },
  {
    id: 'lightbox',
    title: t('Lightbox'),
    fields: ['imageLightbox', 'galleryLightbox'],
    labels: [/Lightbox/i],
    text: t('Eine Lightbox öffnet das angeklickte Bild in einer vergrößerten Ansicht über der aktuellen Seite.')
  },
  {
    id: 'overlay',
    title: t('Overlay'),
    labels: [/Overlay/i],
    text: t('Ein Overlay ist eine über dem Bild liegende Farbfläche, die beispielsweise eine Beschriftung besser lesbar macht.')
  },
  {
    id: 'alt',
    title: t('Alternativtext'),
    fields: ['alt'],
    labels: [/^Alternativtext/i],
    text: t('Der Alternativtext beschreibt den Bildinhalt für Screenreader und wird verwendet, wenn das Bild nicht angezeigt werden kann.')
  },
  {
    id: 'fit',
    title: t('object-fit'),
    fields: ['objectFit'],
    labels: [/object-fit/i],
    text: t('object-fit legt fest, ob ein Bild seinen Rahmen ausfüllt und dabei beschnitten wird oder vollständig darin sichtbar bleibt.')
  },
  {
    id: 'ratio',
    title: t('Bildformat'),
    fields: ['mediaFrame'],
    text: t('Das Bildformat legt das Verhältnis von Breite zu Höhe fest, etwa quadratisch bei 1:1 oder im Querformat bei 16:9.')
  },
  {
    id: 'image-position',
    title: t('Bildposition'),
    fields: ['objectPositionX', 'objectPositionY'],
    text: t('Die Bildposition bestimmt, welcher Ausschnitt des Bildes beim Einpassen in seinen Rahmen sichtbar bleibt.')
  },
  {
    id: 'saturation',
    title: t('Sättigung'),
    labels: [/^Sättigung/i],
    text: t('Die Sättigung bestimmt die Farbintensität, wobei ein Bild bei 0 % ohne Farben und bei höheren Werten kräftiger erscheint.')
  },
  {
    id: 'hue',
    title: t('Farbton'),
    labels: [/^Farbton$/i],
    text: t('Der Farbton verschiebt die Farben entlang des Farbkreises, etwa von Rot in Richtung Grün oder Blau.')
  },
  {
    id: 'sepia',
    title: t('Sepia'),
    labels: [/^Sepia/i],
    text: t('Sepia färbt ein Bild in warme bräunliche Töne und erzeugt die Anmutung einer alten Fotografie.')
  },
  {
    id: 'color-format',
    title: t('HEX / RGBA'),
    labels: [/^Farbformat$/i],
    text: t('HEX schreibt eine Farbe als Farbcode, während RGBA ihre Rot-, Grün- und Blauanteile sowie die Deckkraft als Zahlen angibt.')
  },
  {
    id: 'outline',
    title: t('Outline / Textkontur'),
    fields: ['textOutline', 'textOutlineWidth', 'textOutlineColor'],
    labels: [/Outline|Konturstärke|Konturfarbe/i],
    text: t('Eine Textkontur zeichnet die Buchstabenumrisse, während die Innenflächen der Buchstaben transparent bleiben.')
  },
  {
    id: 'text-fill',
    title: t('Textfüllung'),
    fields: ['textPaint'],
    labels: [/^Textfüllung$/i],
    text: t('Die Textfüllung bestimmt, ob die Buchstaben mit einer Textfarbe, einem Farbverlauf oder einem Bild dargestellt werden.')
  },
  {
    id: 'z-index',
    title: t('z-index'),
    fields: ['stackZ', 'cellLayer'],
    labels: [/z-index/i],
    text: t('Der z-index bestimmt die Stapelreihenfolge innerhalb eines gemeinsamen Ebenenbereichs, wobei höhere Werte weiter vorne liegen.')
  },
  {
    id: 'margin',
    title: t('Außenabstand'),
    labels: [/^Außenabstand$/i],
    text: t('Der Außenabstand schafft Platz zwischen dem ausgewählten Bereich und den benachbarten Elementen.')
  },
  {
    id: 'padding',
    title: t('Innenabstand'),
    labels: [/^Innenabstand$/i],
    text: t('Der Innenabstand schafft Platz zwischen dem Rand eines Bereichs und seinen darin liegenden Inhalten.')
  },
  {
    id: 'html-id',
    title: t('HTML-ID'),
    labels: [/^HTML-ID$/i],
    text: t('Die HTML-ID kennzeichnet ein Formularfeld eindeutig, damit seine Beschriftung und andere Verweise das richtige Feld ansprechen.')
  },
  {
    id: 'field-name',
    title: t('Name beim Versand'),
    labels: [/^Name beim Versand$/i],
    text: t('Unter diesem Namen wird der eingegebene Feldwert an den Formularversand übermittelt, unabhängig von der sichtbaren Beschriftung.')
  },
  {
    id: 'endpoint',
    title: t('Formular-Endpunkt'),
    fields: ['endpoint', 'formEndpoint'],
    labels: [/Formular-Endpunkt|Öffentliche HTTPS-Adresse des Formulars/i],
    text: t('Der Formular-Endpunkt ist die Adresse des Versanddienstes, an die deine Website die ausgefüllten Kontaktanfragen sendet.')
  },
  {
    id: 'iframe',
    title: t('Einbettung / iframe'),
    fields: ['htmlContent'],
    labels: [/iframe|Einbettungscode/i],
    text: t('Ein iframe bettet Inhalte eines anderen Anbieters wie ein Video oder eine Karte in deine Seite ein.')
  },
  {
    id: 'api-key',
    title: t('API-Key'),
    fields: ['apiKey'],
    labels: [/API-Key/i],
    text: t('Der API-Key verbindet die KI-Funktion mit deinem Anbieterkonto und ermöglicht darüber auch kostenpflichtige Anfragen.')
  },
  {
    id: 'filename',
    title: t('Seitenadresse / Dateiname'),
    fields: ['slug'],
    labels: [/^Dateiname/i],
    text: t('Der Dateiname bestimmt die Adresse der exportierten Seite, beispielsweise ueber-uns.html für eine Seite namens Über uns.')
  },
  {
    id: 'project-file',
    title: t('Projektdatei'),
    labels: [/^PROJEKTDATEI$/],
    text: t('Die JSON-Projektdatei enthält deine bearbeitbare Website, während das ZIP beim Export die fertigen Website-Dateien enthält.')
  }
];

export function bindContextHelp(doc) {
  const win = doc.defaultView,
    roots = ['#app', '#modal-root'].map(selector => doc.querySelector(selector)).filter(Boolean),
    terms = new Map(contextHelpTerms.map(term => [term.id, term]));
  let trigger = null,
    popover = null,
    queued = false,
    destroyed = false;
  const labelText = node =>
    [...node.childNodes]
      .filter(
        child =>
          child.nodeType === 3 ||
          (child.nodeType === 1 && !child.matches('[data-context-help],input,select,textarea,small,svg,output'))
      )
      .map(child => child.textContent)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  const termFor = node => {
    const host = node.closest('label,.field,.theme-color'),
      control = host?.querySelector('[data-field],[name],[data-form-property]'),
      key = (control?.dataset.field?.split('.').at(-1) || control?.name || '').replace(/(?:Tablet|Mobile)$/, '');
    const text = labelText(node),
      source = sourceText(text);
    return contextHelpTerms.find(
      term =>
        (control?.tagName === 'SELECT' && term.values?.includes(control.value)) ||
        term.fields?.includes(key) ||
        term.labels?.some(pattern => pattern.test(text) || pattern.test(source))
    );
  };
  const close = (restore = false) => {
    const previous = trigger;
    trigger?.setAttribute('aria-expanded', 'false');
    trigger = null;
    popover?.remove();
    popover = null;
    if (restore && previous?.isConnected) previous.focus({preventScroll: true});
  };
  const position = () => {
    if (!trigger?.isConnected) {
      close();
      return;
    }
    if (!popover) return;
    const rect = trigger.getBoundingClientRect(),
      box = popover.getBoundingClientRect(),
      width = doc.documentElement.clientWidth || win.innerWidth,
      height = win.innerHeight;
    popover.style.left = Math.max(8, Math.min(rect.left, width - box.width - 8)) + 'px';
    popover.style.top =
      Math.max(8, rect.bottom + 8 + box.height > height ? rect.top - box.height - 8 : rect.bottom + 8) + 'px';
  };
  const open = button => {
    if (button === trigger) {
      close(true);
      return;
    }
    close();
    const term = terms.get(button.dataset.contextHelp);
    if (!term) return;
    trigger = button;
    button.setAttribute('aria-expanded', 'true');
    popover = doc.createElement('div');
    popover.id = 'studio-context-help';
    popover.className = 'context-help-popover';
    popover.dataset.contextHelpPopover = '';
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-labelledby', 'studio-context-help-title');
    popover.setAttribute('aria-describedby', 'studio-context-help-text');
    popover.tabIndex = -1;
    const heading = doc.createElement('strong');
    heading.id = 'studio-context-help-title';
    heading.textContent = term.title;
    const text = doc.createElement('p');
    text.id = 'studio-context-help-text';
    text.textContent = term.text;
    const dismiss = doc.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'context-help-close';
    dismiss.setAttribute('aria-label', t('Erklärung schließen'));
    dismiss.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>';
    dismiss.addEventListener('click', () => close(true));
    popover.append(heading, dismiss, text);
    doc.body.append(popover);
    position();
    popover.focus({preventScroll: true});
  };
  const decorate = () => {
    queued = false;
    if (destroyed) return;
    if (trigger && !trigger.isConnected) close();
    for (const root of roots)
      for (const node of root.querySelectorAll(
        'label > span:first-child,label.config-check,label.nav-check,.field > label,.type-length-field > span > label,.theme-color-heading > span,.panel-section-label,.inspector-header h2,.palette-group > summary > span,.spacing-section > h4'
      )) {
        if (
          node.querySelector('[data-context-help]') ||
          node.closest('button,a,.theme-preview,.search-preview,.font-picker-menu')
        )
          continue;
        const term = termFor(node);
        if (!term) continue;
        // Anchors with button semantics remain valid inside native labels and do
        // not become the label's associated form control.
        const button = doc.createElement('a');
        button.href = '#studio-context-help';
        button.className = 'context-help-trigger';
        button.dataset.contextHelp = term.id;
        button.setAttribute('role', 'button');
        button.setAttribute('aria-label', t('Erklärung: {term}', {term: term.title}));
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', 'studio-context-help');
        button.textContent = 'i';
        const text = [...node.childNodes].find(child => child.nodeType === 3 && child.textContent.trim());
        node.insertBefore(button, text?.nextSibling || null);
      }
  };
  const observer = new win.MutationObserver(() => {
    if (!queued && !destroyed) {
      queued = true;
      win.queueMicrotask(decorate);
    }
  });
  roots.forEach(root => observer.observe(root, {childList: true, subtree: true}));
  const click = event => {
    const button = event.target.closest?.('[data-context-help]');
    if (button) {
      event.preventDefault();
      event.stopImmediatePropagation();
      open(button);
    } else if (popover && !popover.contains(event.target)) close();
  };
  const keydown = event => {
    const button = event.target.closest?.('[data-context-help]');
    if (button && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      open(button);
    } else if (popover && event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      close(true);
    }
  };
  doc.addEventListener('click', click, true);
  doc.addEventListener('keydown', keydown, true);
  win.addEventListener('resize', position);
  doc.addEventListener('scroll', position, true);
  decorate();
  return {
    refresh: decorate,
    destroy() {
      destroyed = true;
      observer.disconnect();
      close();
      doc.removeEventListener('click', click, true);
      doc.removeEventListener('keydown', keydown, true);
      win.removeEventListener('resize', position);
      doc.removeEventListener('scroll', position, true);
      roots.forEach(root => root.querySelectorAll('[data-context-help]').forEach(node => node.remove()));
    }
  };
}
