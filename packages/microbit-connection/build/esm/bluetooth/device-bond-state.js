/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
export class DefaultDeviceBondState {
    constructor() {
        Object.defineProperty(this, "bondStates", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: {}
        });
    }
    setBonded(id, isBonded) {
        this.bondStates[id] = isBonded;
    }
    isBonded(id) {
        return this.bondStates[id] ?? false;
    }
}
//# sourceMappingURL=device-bond-state.js.map