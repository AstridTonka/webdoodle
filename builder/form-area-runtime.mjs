export function bindFormAreas(doc) {
  const win = doc.defaultView,
    loadedAt = Date.now();
  let captchaAPI,
    captchaLoads = 0;
  const loadCaptcha = () => {
    if (win.turnstile?.render) return Promise.resolve(win.turnstile);
    if (captchaAPI) return captchaAPI;
    captchaAPI = new Promise((resolve, reject) => {
      const script = doc.createElement('script'),
        callback = 'webdoodleTurnstileReady' + ++captchaLoads;
      const fail = () => {
        win.clearTimeout(timer);
        script.remove();
        win[callback] = () => {};
        captchaAPI = null;
        reject(Error('Der Spam-Schutz konnte nicht geladen werden. Bitte erneut versuchen.'));
      };
      const timer = win.setTimeout(fail, 20000);
      win[callback] = () => {
        win.clearTimeout(timer);
        delete win[callback];
        if (win.turnstile?.render) resolve(win.turnstile);
        else fail();
      };
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=' + callback;
      script.async = true;
      script.onerror = fail;
      doc.head.append(script);
    });
    return captchaAPI;
  };
  for (const root of doc.querySelectorAll('[data-builder-form]')) {
    const form = root.tagName === 'FORM' ? root : root.closest('form');
    if (!form) continue;
    let busy = false;
    const captcha = root.querySelector('[data-form-captcha]'),
      captchaStatus = captcha?.querySelector('[data-captcha-status]'),
      captchaButton = captcha?.querySelector('[data-captcha-load]');
    let widget,
      token = '',
      captchaLoading = false,
      captchaFailed = false;
    const action = root.dataset.formAction || form.getAttribute('action'),
      php = root.dataset.formMode === 'php' && action === 'formular/senden.php',
      configured = php || /^https:\/\//i.test(action || ''),
      status = root.querySelector('.form-status'),
      say = (text, state) => {
        status.textContent = text;
        status.dataset.state = state;
      };
    if (win.webdoodlePreview === true) {
      if (!configured) say('Der Versand ist noch nicht eingerichtet.', 'error');
      if (captcha) captcha.hidden = true;
    }
    const resetCaptcha = () => {
      if (widget === undefined) return;
      token = '';
      captchaStatus.textContent = 'Bitte den Spam-Schutz erneut bestätigen.';
      try {
        win.turnstile.reset(widget);
      } catch {
        captchaButton.hidden = false;
        captchaStatus.textContent = 'Bitte den Spam-Schutz erneut laden.';
      }
    };
    captchaButton?.addEventListener('click', async () => {
      if (captchaLoading) return;
      if (!captcha.dataset.sitekey) {
        captchaStatus.textContent = 'Der Spam-Schutz wurde noch nicht vollständig eingerichtet.';
        return;
      }
      captchaLoading = true;
      captchaFailed = false;
      token = '';
      captchaButton.disabled = true;
      captchaStatus.textContent = 'Spam-Schutz wird geladen …';
      try {
        const api = await loadCaptcha();
        if (widget !== undefined) api.reset(widget);
        else
          widget = api.render(captcha.querySelector('[data-captcha-widget]'), {
            sitekey: captcha.dataset.sitekey,
            action: 'contact',
            theme: 'auto',
            size: 'compact',
            language: 'de',
            'response-field': false,
            callback: value => {
              token = value;
              captchaStatus.textContent = 'Spam-Schutz bestätigt.';
            },
            'expired-callback': () => {
              token = '';
              captchaStatus.textContent = 'Der Spam-Schutz ist abgelaufen. Bitte erneut bestätigen.';
            },
            'error-callback': () => {
              token = '';
              captchaFailed = true;
              captchaButton.hidden = false;
              captchaStatus.textContent = 'Der Spam-Schutz ist nicht verfügbar. Bitte erneut laden.';
            }
          });
        captchaButton.hidden = !captchaFailed;
        if (!token && !captchaFailed) captchaStatus.textContent = 'Bitte den Spam-Schutz bestätigen.';
      } catch (error) {
        captchaStatus.textContent = error.message;
      } finally {
        captchaLoading = false;
        captchaButton.disabled = false;
      }
    });
    const validateUpload = input => {
      const files = [...input.files],
        limit = Number(input.dataset.fileMaxSize) || 5,
        count = Number(input.dataset.fileMaxCount) || 1,
        accept = input.accept
          .toLowerCase()
          .split(',')
          .map(token => token.trim())
          .filter(Boolean);
      let error = '';
      if (files.length > count) error = `Bitte höchstens ${count} Datei${count === 1 ? '' : 'en'} auswählen.`;
      for (const file of files) {
        if (file.size > limit * 1024 * 1024)
          error = `„${file.name}“ ist zu groß. Erlaubt sind höchstens ${limit} MB pro Datei.`;
        if (
          accept.length &&
          !accept.some(token =>
            token.startsWith('.')
              ? file.name.toLowerCase().endsWith(token)
              : token.endsWith('/*')
                ? file.type.toLowerCase().startsWith(token.slice(0, -1))
                : file.type.toLowerCase() === token
          )
        )
          error = `„${file.name}“ hat keinen erlaubten Dateityp (${input.accept}).`;
      }
      input.setCustomValidity(error);
      return error;
    };
    form.addEventListener('change', event => {
      if (event.target.matches('input[type=file][data-file-max-size]')) {
        validateUpload(event.target);
        event.target.reportValidity();
      }
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (busy) return;
      const inputs = [...form.querySelectorAll('input[type=file][data-file-max-size]')],
        uploadError = inputs.map(validateUpload).find(Boolean),
        files = inputs.flatMap(input => [...input.files]);
      if (uploadError) {
        root.querySelector('.form-status').textContent = uploadError;
        root.querySelector('.form-status').dataset.state = 'error';
        form.reportValidity();
        return;
      }
      if (files.length > 10 || files.reduce((bytes, file) => bytes + file.size, 0) > 90 * 1024 * 1024) {
        root.querySelector('.form-status').textContent = 'Bitte insgesamt höchstens 10 Dateien und 90 MB auswählen.';
        root.querySelector('.form-status').dataset.state = 'error';
        return;
      }
      if (!form.reportValidity()) return;
      if (!configured) {
        say('Der Versand ist noch nicht eingerichtet.', 'error');
        return;
      }
      if (win.webdoodlePreview === true) {
        say('Formular ausgefüllt. In der Vorschau wird keine Nachricht verschickt.', 'success');
        return;
      }
      const button = root.querySelector('[type=submit]');
      const payload = new win.FormData(form);
      if (['company_website', '_gotcha'].some(name => payload.get(name))) {
        say('Die Nachricht wurde nicht versendet. Bitte die Seite neu laden und erneut versuchen.', 'error');
        return;
      }
      if (captcha && !token) {
        say('Bitte zuerst den Spam-Schutz laden und bestätigen.', 'error');
        return;
      }
      if (captcha) payload.set('cf-turnstile-response', token);
      if (php) payload.set('_elapsed', String(Math.floor((Date.now() - loadedAt) / 1000)));
      busy = true;
      button.disabled = true;
      say('Deine Nachricht wird gesendet …', 'sending');
      const controller = new doc.defaultView.AbortController(),
        timer = doc.defaultView.setTimeout(() => controller.abort(), 30000);
      try {
        const response = await win.fetch(action, {
          method: 'POST',
          body: payload,
          headers: {Accept: 'application/json'},
          credentials: 'omit',
          referrerPolicy: 'strict-origin-when-cross-origin',
          signal: controller.signal
        });
        let result;
        try {
          result = await response.json();
        } catch {
          throw Error(
            php
              ? response.status === 404
                ? 'Das Formular ist auf dem Server noch nicht eingerichtet (formular/senden.php fehlt).'
                : 'Der Server hat keine gültige Antwort geliefert. Bitte später erneut versuchen.'
              : 'Der Versanddienst hat keine gültige Bestätigung geliefert.'
          );
        }
        const uploadCodes = {
            NO_FILE_UPLOADS:
              'Der Versanddienst unterstützt für dieses Formular noch keine Datei-Uploads. Bitte die Freischaltung beim Anbieter prüfen.',
            TOO_MANY_FILES: 'Der Versanddienst erlaubt weniger Dateien. Bitte die Auswahl verkleinern.',
            FILES_TOO_BIG: 'Die Dateien überschreiten das Limit des Versanddienstes. Bitte kleinere Dateien wählen.'
          },
          serviceError = result.errors?.map?.(error => uploadCodes[error.code]).find(Boolean);
        if (
          !response.ok ||
          result.success === false ||
          result.ok === false ||
          result.error ||
          result.errors?.length ||
          !(result.success === true || result.ok === true)
        )
          throw Error(
            serviceError ||
              result.message ||
              'Die Nachricht konnte nicht versendet werden. Bitte später erneut versuchen.'
          );
        say(root.dataset.formSuccess || 'Danke! Deine Nachricht wurde versendet.', 'success');
        form.reset();
      } catch (error) {
        say(
          error.name === 'AbortError'
            ? 'Der Versanddienst antwortet nicht. Bitte später erneut versuchen.'
            : error.message || 'Der Versand ist fehlgeschlagen. Bitte später erneut versuchen.',
          'error'
        );
      } finally {
        doc.defaultView.clearTimeout(timer);
        busy = false;
        button.disabled = false;
        resetCaptcha();
      }
    });
  }
}
export const formAreaRuntime = () => `(${bindFormAreas.toString()})(document);\n`;
