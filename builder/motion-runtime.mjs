import {motionSource} from './motion-source.mjs';
// Serialized into the exported site.js with toString(): everything it uses must live inside.
export function bindMotionEffects(doc, {preview = false} = {}) {
  const win = doc.defaultView,
    animations = [],
    cleanups = [],
    scrubbed = [],
    reduced = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
    clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value)),
    entrances = ['fade', 'rise', 'slide-left', 'slide-right', 'zoom', 'spring', 'flip', 'blur', 'spin'],
    looping = name => name === 'pulse' || name === 'float',
    cssEases = {
      linear: 'linear',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
      backOut: 'cubic-bezier(.33,1.53,.69,.99)'
    };
  const settings = node => {
    const name = node.dataset.motion,
      curve = String(node.dataset.motionCurve || '')
        .split(',')
        .map(Number);
    return {
      curve: curve.length === 4 && curve.every(Number.isFinite) ? curve : [0.25, 0.1, 0.25, 1],
      name,
      distance: Number(node.dataset.motionDistance) || (name === 'parallax' ? 0 : 32),
      duration: Math.max(0, Number(node.dataset.motionDuration) || 800) / 1000,
      delay: Number(node.dataset.motionDelay) / 1000 || 0,
      repeat: Math.min(20, Number(node.dataset.motionRepeat) || 0),
      bounce: clamp(Number(node.dataset.motionBounce) / 100 || 0, 0, 0.8),
      ease: node.dataset.motionEase || 'easeOut',
      stagger: Math.max(0, Number(node.dataset.motionStagger) || 0) / 1000,
      spring: !looping(name) && (name === 'spring' || node.dataset.motionEase === 'spring'),
      scroll: name === 'parallax' || (node.dataset.motionTrigger === 'scroll' && !looping(name))
    };
  };
  const keyframes = ({name, distance}) => {
    const keys = {};
    if (entrances.includes(name)) keys.opacity = [0, 1];
    const transforms = {
      rise: [`translateY(${distance}px)`, 'translateY(0px)'],
      'slide-left': [`translateX(${-distance}px)`, 'translateX(0px)'],
      'slide-right': [`translateX(${distance}px)`, 'translateX(0px)'],
      zoom: ['scale(.8)', 'scale(1)'],
      spring: ['scale(.65)', 'scale(1)'],
      flip: ['perspective(800px) rotateX(65deg)', 'perspective(800px) rotateX(0deg)'],
      spin: ['rotate(-20deg) scale(.8)', 'rotate(0deg) scale(1)'],
      pulse: ['scale(1)', 'scale(1.07)', 'scale(1)'],
      float: ['translateY(0px)', `translateY(${-distance / 2}px)`, 'translateY(0px)'],
      parallax: [`translateY(${distance}px)`, `translateY(${-distance}px)`]
    };
    if (transforms[name]) keys.transform = transforms[name];
    if (name === 'blur') keys.filter = ['blur(12px)', 'blur(0px)'];
    return Object.keys(keys).length ? keys : null;
  };
  // Words or letters become inline blocks so each can move; screen readers keep whole words.
  const splitText = (node, letters) => {
    const painted = [node, ...node.querySelectorAll('*')].some(element => {
      const style = win.getComputedStyle(element);
      return style.backgroundClip === 'text' || style.webkitBackgroundClip === 'text';
    });
    if (painted) return [node];
    const walker = doc.createTreeWalker(node, 4),
      texts = [],
      parts = [],
      segment = word =>
        typeof Intl !== 'undefined' && Intl.Segmenter
          ? [...new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(word)].map(item => item.segment)
          : Array.from(word);
    while (walker.nextNode())
      if (
        walker.currentNode.nodeValue.trim() &&
        !walker.currentNode.parentElement.closest('script,style,svg,button,select,textarea,[data-motion-part]')
      )
        texts.push(walker.currentNode);
    for (const text of texts) {
      const fragment = doc.createDocumentFragment();
      for (const piece of text.nodeValue.split(/(\s+)/)) {
        if (!piece) continue;
        if (!piece.trim()) {
          fragment.append(piece);
          continue;
        }
        const word = doc.createElement('span');
        word.dataset.motionPart = '';
        word.style.display = 'inline-block';
        if (letters) {
          word.style.position = 'relative';
          const label = doc.createElement('span'),
            shown = doc.createElement('span');
          label.textContent = piece;
          label.style.cssText =
            'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
          shown.setAttribute('aria-hidden', 'true');
          for (const character of segment(piece)) {
            const letter = doc.createElement('span');
            letter.textContent = character;
            letter.style.display = 'inline-block';
            shown.append(letter);
            parts.push(letter);
          }
          word.append(label, shown);
        } else {
          word.textContent = piece;
          parts.push(word);
        }
        fragment.append(word);
      }
      text.replaceWith(fragment);
    }
    return parts.length ? parts : [node];
  };
  const targets = node => {
    const mode = node.dataset.motionSplit;
    if (mode === 'children') {
      const children = [...node.querySelectorAll('.site-element')].filter(
        child => child.parentElement?.closest('.site-element') === node
      );
      return children.length ? children : [node];
    }
    if (mode !== 'words' && mode !== 'letters') return [node];
    node.motionParts ??= splitText(node, mode === 'letters');
    return node.motionParts;
  };
  // Own curves become a cubic-bezier, the named ones keep their Motion curve.
  const cssEasing = (config, ease = config.ease) =>
    ease === 'custom' ? `cubic-bezier(${config.curve.join(',')})` : cssEases[ease] || 'ease-out';
  const springEasing = config => {
    try {
      return String(
        win.WebdoodleMotion.spring({
          keyframes: [0, 1],
          duration: Math.max(0.1, config.duration) * 1000,
          bounce: config.bounce
        })
      ).replace(/^\S+\s+/, '');
    } catch {
      return cssEases.backOut;
    }
  };
  const play = node => {
    if (reduced()) return;
    const config = settings(node),
      keys = keyframes(config);
    if (!keys) return;
    node.style.animation = 'none';
    const motion = win.WebdoodleMotion;
    targets(node).forEach((target, index) => {
      if (target.motionRest)
        for (const [property, value] of Object.entries(target.motionRest)) target.style[property] = value;
      const options = {
        duration: config.duration,
        delay: config.delay + index * config.stagger,
        repeat: config.repeat,
        ease: config.ease === 'spring' ? 'easeInOut' : config.ease === 'custom' ? config.curve : config.ease
      };
      let animation;
      if (motion?.animate) {
        if (config.spring) {
          delete options.ease;
          Object.assign(options, {type: motion.spring, bounce: config.bounce});
        }
        animation = motion.animate(target, keys, options);
      } else if (target.animate)
        animation = target.animate(keys, {
          duration: options.duration * 1000,
          delay: options.delay * 1000,
          iterations: options.repeat + 1,
          easing: cssEasing(config, config.ease === 'spring' ? 'easeInOut' : config.ease),
          fill: 'both'
        });
      if (animation) animations.push(animation);
    });
  };
  // Scroll-linked: a paused animation whose time follows the element's way through the window.
  const scrub = node => {
    const config = settings(node),
      keys = keyframes(config);
    if (!keys) return;
    node.style.animation = 'none';
    const easing = config.name === 'parallax' ? 'linear' : config.spring ? springEasing(config) : cssEasing(config),
      parts = targets(node)
        .filter(target => target.animate)
        .map(target => {
          let animation;
          try {
            animation = target.animate(keys, {duration: 1000, fill: 'both', easing});
          } catch {
            animation = target.animate(keys, {duration: 1000, fill: 'both', easing: 'ease-out'});
          }
          animation.pause();
          animations.push(animation);
          return animation;
        });
    if (parts.length) scrubbed.push({node, parts, parallax: config.name === 'parallax', stagger: config.stagger});
  };
  const layoutTop = node => {
    let top = 0;
    for (let element = node; element; element = element.offsetParent) top += element.offsetTop;
    return top;
  };
  let frame = 0;
  const update = () => {
    frame = 0;
    const height = win.innerHeight || doc.documentElement.clientHeight || 1,
      scrollTop = win.scrollY || doc.documentElement.scrollTop || 0;
    for (const {node, parts, parallax, stagger} of scrubbed) {
      const top = layoutTop(node) - scrollTop,
        progress = parallax
          ? clamp((height - top) / (height + node.offsetHeight))
          : clamp((height - top) / (height * 0.45)),
        offset = parts.length > 1 ? Math.min(stagger, 0.9 / (parts.length - 1)) : 0,
        span = 1 - offset * (parts.length - 1);
      parts.forEach((animation, index) => {
        animation.currentTime = clamp((progress - index * offset) / span) * 1000;
      });
    }
  };
  const requestUpdate = () => {
    if (!frame) frame = win.requestAnimationFrame ? win.requestAnimationFrame(update) : (update(), 0);
  };
  let observer;
  if (win.IntersectionObserver && !preview)
    observer = new win.IntersectionObserver(
      entries => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            play(entry.target);
            if (entry.target.dataset.motionOnce !== 'false') observer.unobserve(entry.target);
          }
      },
      // A share of the element would never be reached by very tall containers; a margin always is.
      {threshold: 0, rootMargin: '0px 0px -12% 0px'}
    );
  for (const node of doc.querySelectorAll('[data-motion]')) {
    const trigger = node.dataset.motionTrigger,
      config = settings(node);
    if (config.scroll && !preview) {
      if (!reduced()) scrub(node);
    } else if (preview || trigger === 'load') play(node);
    else if (trigger === 'hover' || trigger === 'click') {
      const event = trigger === 'hover' ? 'pointerenter' : 'click',
        fn = () => play(node);
      node.addEventListener(event, fn);
      cleanups.push(() => node.removeEventListener(event, fn));
    } else if (observer) {
      // Entrances wait in their start pose, so nothing flashes before they play.
      const keys = keyframes(config);
      if (!reduced() && keys && entrances.includes(config.name))
        for (const target of targets(node)) {
          target.motionRest ??= Object.fromEntries(
            Object.keys(keys).map(property => [property, target.style[property]])
          );
          for (const [property, values] of Object.entries(keys)) target.style[property] = values[0];
        }
      observer.observe(node);
    } else play(node);
  }
  if (scrubbed.length) {
    win.addEventListener('scroll', requestUpdate, {passive: true});
    win.addEventListener('resize', requestUpdate);
    cleanups.push(() => {
      win.removeEventListener('scroll', requestUpdate);
      win.removeEventListener('resize', requestUpdate);
      if (frame) win.cancelAnimationFrame?.(frame);
    });
    update();
  }
  return {
    play,
    update,
    destroy() {
      observer?.disconnect();
      for (const fn of cleanups) fn();
      for (const animation of animations) {
        if (animation.stop) animation.stop();
        else animation.cancel?.();
      }
    }
  };
}
export const motionRuntime = () => motionSource + `\n(${bindMotionEffects.toString()})(document);\n`;
export function installMotion(doc) {
  if (doc.defaultView.WebdoodleMotion) return;
  const script = doc.createElement('script');
  script.textContent = motionSource;
  script.dataset.motionLibrary = '';
  doc.head.append(script);
}
