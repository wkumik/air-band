// Every scene, on top of the shared figure. A scene's name is its instrument's id.
import { Scenes } from './figure.js';
import percussion from './percussion.js';
import strings from './strings.js';
import winds from './winds.js';
import orchestra from './orchestra.js';
import electronic from './electronic.js';
import places from './places.js';

Object.assign(Scenes.prototype, percussion, strings, winds, orchestra, electronic, places);
export { Scenes };
