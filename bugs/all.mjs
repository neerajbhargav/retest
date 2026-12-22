import {fixed} from './answer-key.mjs';import {asks} from './requests-1.mjs';import {asks2} from './requests-2.mjs';import {asks3} from './requests-3.mjs';import {olds} from './open-1.mjs';import {issues} from './open-2.mjs';import {blame} from './whose-fault.mjs';import {wakeup} from './sdk-wakeup.mjs';
export const bugs={...issues,...olds,...asks,...asks2,...asks3,...fixed,...blame,...wakeup};
