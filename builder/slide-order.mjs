// Order of the pictures of a gallery: drag a picture in the list onto another one, or shuffle all.
// Pictures and their captions (title, text, video data, focal points) always move together.
export function moveSlide(e, from, to) {
  const count = e?.slides?.length || 0;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= count || to >= count || from === to)
    return false;
  const [slide] = e.slides.splice(from, 1),
    [caption] = e.slideCaptions.splice(from, 1);
  e.slides.splice(to, 0, slide);
  e.slideCaptions.splice(to, 0, caption);
  return true;
}
// Random order; a list of two or more pictures always ends up in a different order than before.
export function shuffleSlides(e, random = Math.random) {
  const count = e?.slides?.length || 0;
  if (count < 2) return false;
  const pairs = e.slides.map((slide, index) => [slide, e.slideCaptions[index]]),
    before = pairs.slice();
  for (let attempt = 0; attempt < 10; attempt++) {
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    if (pairs.some((pair, index) => pair !== before[index])) break;
  }
  if (pairs.every((pair, index) => pair === before[index])) pairs.push(pairs.shift());
  e.slides = pairs.map(pair => pair[0]);
  e.slideCaptions = pairs.map(pair => pair[1]);
  return true;
}
// Drag and drop in the picture list of the inspector: a picture dropped on the upper half of another
// one goes before it, on the lower half after it.
export function slideDropIndex(from, over, ratio) {
  const target = ratio < 0.5 ? over : over + 1;
  return target > from ? target - 1 : target;
}
export function bindSlideDrag(doc, {move}) {
  let dragged = null;
  const clear = () =>
    doc.querySelectorAll('.slide-drop-before,.slide-drop-after,.is-slide-dragging').forEach(node =>
      node.classList.remove('slide-drop-before', 'slide-drop-after', 'is-slide-dragging')
    );
  const rowAt = event => event.target.closest?.('.slider-slide-list [data-slider-slide]');
  const ratioOf = (row, event) => {
    const rect = row.querySelector(':scope > summary')?.getBoundingClientRect() || row.getBoundingClientRect();
    return rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
  };
  doc.addEventListener('dragstart', event => {
    const handle = event.target.closest?.('.slider-slide-list [data-slide-drag]');
    if (!handle) return;
    dragged = Number(handle.dataset.slideDrag);
    handle.closest('[data-slider-slide]')?.classList.add('is-slide-dragging');
    try {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(dragged));
    } catch {
      // Synthetic events may refuse data; the index is kept here.
    }
  });
  doc.addEventListener('dragover', event => {
    if (dragged === null) return;
    const row = rowAt(event);
    if (!row) return;
    event.preventDefault();
    doc.querySelectorAll('.slide-drop-before,.slide-drop-after').forEach(node => node.classList.remove('slide-drop-before', 'slide-drop-after'));
    row.classList.add(ratioOf(row, event) < 0.5 ? 'slide-drop-before' : 'slide-drop-after');
  });
  doc.addEventListener('drop', event => {
    if (dragged === null) return;
    const row = rowAt(event);
    const from = dragged;
    dragged = null;
    clear();
    if (!row) return;
    event.preventDefault();
    const to = slideDropIndex(from, Number(row.dataset.sliderSlide), ratioOf(row, event));
    if (to !== from) move(from, to);
  });
  doc.addEventListener('dragend', () => {
    dragged = null;
    clear();
  });
}
