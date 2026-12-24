// A short buzz. Android browsers support navigator.vibrate; iOS Safari (18+) gives a light
// haptic tick when a switch-style checkbox is toggled, so we toggle a hidden one.
let iosSwitch;
export function buzz() {
  if (navigator.vibrate && navigator.vibrate([18, 40, 18])) return;
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.style.cssText = 'position:fixed;left:-100px;top:0;opacity:0;pointer-events:none';
    iosSwitch = document.createElement('input');
    iosSwitch.type = 'checkbox'; iosSwitch.setAttribute('switch', '');
    label.appendChild(iosSwitch); document.body.appendChild(label);
  }
  iosSwitch.parentElement.click();
}
