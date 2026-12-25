const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

const PATHS = {
  back: 'M15 18l-6-6 6-6',
};

/** Creates a decorative icon that takes the colour of the text around it. */
export function createIcon(name) {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  const attributes = {
    viewBox: '0 0 24 24',
    width: 18,
    height: 18,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2.2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  };
  for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);

  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}
