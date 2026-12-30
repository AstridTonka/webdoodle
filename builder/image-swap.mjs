// Second picture of an image element ("Hover-Bild"): it lies exactly on top of the first one and fades in
// while the pointer is over it. Without a mouse a tap switches between the two (see bindImageSwaps).
export const swapsImage = e => Boolean(e?.type === 'image' && e.src && e.hoverSrc);
// Purely visual: the alternative text of the first picture describes the element.
export const renderSwapImage = (e, {esc}) =>
  swapsImage(e) ? `<img class="img-fluid image-hover" src="${esc(e.hoverSrc)}" alt="" aria-hidden="true" loading="lazy">` : '';

// Serialized into previews and exported websites; keep browser behavior self-contained.
export function bindImageSwaps(doc) {
  // With a mouse the CSS does it all; a picture with a lightbox opens on tap instead.
  if (doc.defaultView?.matchMedia?.('(hover: hover)').matches) return;
  for (const node of doc.querySelectorAll('.image-swap'))
    if (!node.querySelector('[data-image-lightbox-open]'))
      node.addEventListener('click', () => node.classList.toggle('is-swapped'));
}
export const imageSwapRuntime = () => `(${bindImageSwaps.toString()})(document);\n`;
