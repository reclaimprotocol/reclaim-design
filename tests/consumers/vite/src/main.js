import './style.css';
import {initReclaimBehaviors, themeInitScript} from '@reclaimprotocol/design';
import {defineReclaimElements} from '@reclaimprotocol/design/elements';
import {iconSvg} from '@reclaimprotocol/design/icons';

defineReclaimElements();
initReclaimBehaviors(document, {theme: {followSystem: true}});
document.body.insertAdjacentHTML('beforeend', iconSvg('check', {size: 16}));
console.assert(themeInitScript().includes('reclaim-theme'));
