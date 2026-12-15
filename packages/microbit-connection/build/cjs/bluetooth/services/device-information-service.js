"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeviceInformationService = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
class DeviceInformationService {
    constructor(deviceId) {
        Object.defineProperty(this, "deviceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: deviceId
        });
    }
    async getBoardVersion() {
        const serviceMeta = profile_js_1.profile.deviceInformation;
        const modelNumberBytes = await bluetooth_le_1.BleClient.read(this.deviceId, serviceMeta.id, serviceMeta.characteristics.modelNumber.id);
        const modelNumber = new TextDecoder().decode(modelNumberBytes);
        const lower = modelNumber.toLowerCase();
        if (lower === "BBC micro:bit".toLowerCase()) {
            return "V1";
        }
        // Calliope: the Calliope mini reports "Calliope mini V2" / "V3" and the
        // like; treat it, and other "v2" model numbers with suffixes, as V2.
        if (lower.includes("calliope mini") || lower.includes("v2")) {
            return "V2";
        }
        // Calliope: an unknown model number must not cost the connection. The
        // board version only picks between the V1 and V2 capability sets, and V2
        // is the safe default.
        console.warn(`[microbit-connection] Unrecognised model number "${modelNumber}", assuming V2`);
        return "V2";
    }
}
exports.DeviceInformationService = DeviceInformationService;
//# sourceMappingURL=device-information-service.js.map