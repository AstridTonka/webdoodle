import {t} from './i18n.mjs';
import {normalizeFormArea, isReservedFormName} from './form-area.mjs';
export function bindFormFields(doc, api) {
  const update = (event, action) => {
    const e = api.element();
    if (e?.type !== 'form') return;
    const box = event.target.closest('[data-form-field-index]'),
      index = Number(box?.dataset.formFieldIndex),
      property = event.target.dataset.formProperty;
    if (property && ['id', 'name'].includes(property)) {
      const value = event.target.value,
        others = normalizeFormArea(e).formFields.filter((_, i) => i !== index);
      if (
        !/^[a-z][a-z\d_-]*$/i.test(value) ||
        others.some(field => field[property] === value) ||
        isReservedFormName(value)
      ) {
        event.target.setCustomValidity(
          t('Bitte mit einem Buchstaben beginnen, keine Leerzeichen und keine doppelten IDs/Namen verwenden.')
        );
        event.target.reportValidity?.();
        return;
      }
      event.target.setCustomValidity('');
    }
    api.mutate(() => {
      e.formFields = normalizeFormArea(e).formFields;
      if (['add', 'add-file'].includes(action) && e.formFields.length < 40) {
        let suffix = e.formFields.length + 1;
        while (e.formFields.some(f => f.id === 'field-' + suffix)) suffix++;
        e.formFields.push({
          id: 'field-' + suffix,
          name: 'field_' + suffix,
          type: action === 'add-file' ? 'file' : 'text',
          label: action === 'add-file' ? t('Datei hochladen') : t('Neues Feld'),
          placeholder: '',
          required: false,
          options: []
        });
      } else if (action === 'remove' && e.formFields.length > 1) e.formFields.splice(index, 1);
      else if (action === 'up' && index > 0)
        [e.formFields[index - 1], e.formFields[index]] = [e.formFields[index], e.formFields[index - 1]];
      else if (action === 'down' && index < e.formFields.length - 1)
        [e.formFields[index + 1], e.formFields[index]] = [e.formFields[index], e.formFields[index + 1]];
      else if (property && e.formFields[index]) {
        e.formFields[index][property] =
          property === 'options'
            ? event.target.value.split('\n')
            : event.target.type === 'checkbox'
              ? event.target.checked
              : event.target.type === 'number'
                ? Number(event.target.value)
                : event.target.value;
      }
      e.formFields = normalizeFormArea(e).formFields;
    });
    const active = doc.querySelector(
      `[data-form-field-index="${['add', 'add-file'].includes(action) ? e.formFields.length - 1 : index}"]`
    );
    if (active) active.open = true;
  };
  doc.addEventListener('change', event => {
    if (event.target.matches('[data-form-property]')) update(event);
  });
  doc.addEventListener('input', event => {
    if (event.target.matches('[data-form-property]')) event.target.setCustomValidity?.('');
  });
  doc.addEventListener('click', event => {
    const button = event.target.closest('button[data-form-action]');
    if (button) {
      event.preventDefault();
      update(event, button.dataset.formAction);
    }
  });
}
