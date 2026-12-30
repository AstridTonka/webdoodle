// The picture behind the whole page can differ on tablet and mobile. Empty values follow the desktop.
export const pageBackgroundDevices = ['Tablet', 'Mobile'];
export const pageBackgroundImageKeys = ['backgroundImage', ...pageBackgroundDevices.map(device => 'backgroundImage' + device)];
const modes = ['', 'cover', 'contain', 'tile', 'none'],
  positions = ['', 'center', 'top', 'bottom', 'left', 'right'];
export const pageBackgroundDeviceDefaults = Object.fromEntries(
  pageBackgroundDevices.flatMap(device =>
    ['backgroundImage', 'backgroundMode', 'backgroundPosition'].map(key => [key + device, ''])
  )
);
export function normalizePageBackgroundDevices(input, image) {
  return Object.fromEntries(
    pageBackgroundDevices.flatMap(device => [
      ['backgroundImage' + device, image(input['backgroundImage' + device] || '')],
      ...[
        ['backgroundMode', modes],
        ['backgroundPosition', positions]
      ].map(([key, options]) => [key + device, options.includes(input[key + device]) ? input[key + device] : ''])
    ])
  );
}
export function pageBackgroundDeviceStyle(s, suffix) {
  const image = s['backgroundImage' + suffix],
    mode = s['backgroundMode' + suffix],
    position = s['backgroundPosition' + suffix];
  return [
    mode === 'none' ? ['--page-image', 'none'] : image && ['--page-image', `url("${image}")`],
    mode && mode !== 'none' && ['--page-image-size', mode === 'tile' ? 'auto' : mode],
    mode && mode !== 'none' && ['--page-image-repeat', mode === 'tile' ? 'repeat' : 'no-repeat'],
    position && ['--page-image-position', position]
  ]
    .filter(Boolean)
    .map(([key, value]) => `${key}:${value}!important;`)
    .join('');
}
