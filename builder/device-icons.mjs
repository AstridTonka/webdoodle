export const deviceIconNames = Object.freeze({
  desktop: 'laptop_chromebook',
  tablet: 'tablet_android',
  mobile: 'phone_android'
});

export function deviceIcon(device) {
  return Object.hasOwn(deviceIconNames, device)
    ? `<span class="material-icons-outlined" aria-hidden="true">${deviceIconNames[device]}</span>`
    : '';
}
