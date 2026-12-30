// Addresses typed without a protocol: files next to the website ("Downloads/preise.pdf") stay relative,
// domains ("www.beispiel.de/shop") get https:// in front. Everything else is not a link target ('').
const fileTypes =
  /\.(?:html?|php|pdf|zip|txt|csv|docx?|xlsx?|pptx?|od[tsp]|epub|ics|vcf|jpe?g|png|gif|webp|avif|svg|mp3|m4a|ogg|wav|mp4|webm|mov|glb|json|xml)$/i;

export function plainAddress(value) {
  const text = String(value || '').trim();
  if (text.length > 1000 || !/^[a-z\d][\w.%-]*(?:\/[\w.%-]+)*\/?(?:\?[\w%=&.+-]*)?(?:#[\w-]*)?$/i.test(text)) return '';
  const path = text.replace(/[?#].*$/, ''),
    parts = path.split('/');
  if (parts.some(part => /^\.+$/.test(part))) return '';
  if (parts.length === 1 && fileTypes.test(path)) return text;
  if (/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(parts[0])) return 'https://' + text;
  return parts.length > 1 ? text : '';
}
