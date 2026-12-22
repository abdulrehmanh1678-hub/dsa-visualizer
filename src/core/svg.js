const NS = 'http://www.w3.org/2000/svg';

/** Create an SVG element with attributes and optional text content. */
export function el(tag, attrs = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v);
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Current drawing size of an SVG in CSS pixels, with a sensible fallback. */
export function sizeOf(svg) {
  const r = svg.getBoundingClientRect();
  return { width: Math.max(320, r.width || 800), height: Math.max(240, r.height || 480) };
}

export function clear(svg) {
  while (svg.firstChild) svg.firstChild.remove();
}

/** Convert a mouse event to SVG user coordinates. */
export function pointer(svg, event) {
  if (typeof svg.createSVGPoint !== 'function') return { x: event.offsetX ?? 0, y: event.offsetY ?? 0 };
  const pt = svg.createSVGPoint();
  pt.x = event.clientX;
  pt.y = event.clientY;
  const m = svg.getScreenCTM();
  return m ? pt.matrixTransform(m.inverse()) : { x: event.offsetX, y: event.offsetY };
}
