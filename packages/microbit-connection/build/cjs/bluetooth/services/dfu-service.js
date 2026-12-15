"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DfuService = exports.NORDIC_DFU_SERVICE = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
// This is the service that should be available on V1 after the reboot.
// We don't use it directly (the Nordic DFU library does) but we check it's there.
exports.NORDIC_DFU_SERVICE = "00001530-1212-EFDE-1523-785FEABCD123";
class DfuService {
    constructor(deviceId) {
        Object.defineProperty(this, "deviceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: deviceId
        });
    }
    /**
     * We do this for V1 only.
     */
    async requestRebootToBootloader() {
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.dfuControl.id, profile_js_1.profile.dfuControl.characteristics.control.id, (0, bluetooth_le_1.numbersToDataView)([0x01]));
    }
}
exports.DfuService = DfuService;
//# sourceMappingURL=dfu-service.js.map