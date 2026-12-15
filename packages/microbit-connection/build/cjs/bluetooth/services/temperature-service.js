"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TemperatureService = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
const ble_error_js_1 = require("../ble-error.js");
class TemperatureService {
    constructor(deviceId, dispatchTypedEvent) {
        Object.defineProperty(this, "deviceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: deviceId
        });
        Object.defineProperty(this, "dispatchTypedEvent", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: dispatchTypedEvent
        });
        Object.defineProperty(this, "uuid", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: profile_js_1.profile.temperature.id
        });
    }
    getRelevantEvents() {
        return ["temperaturechanged"];
    }
    async getData() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.temperature.id, profile_js_1.profile.temperature.characteristics.data.id);
        return dataView.getInt8(0);
    }
    async getPeriod() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.temperature.id, profile_js_1.profile.temperature.characteristics.period.id);
        return dataView.getUint16(0, true);
    }
    async setPeriod(value) {
        if (value === 0) {
            return;
        }
        const dataView = new DataView(new ArrayBuffer(2));
        dataView.setUint16(0, value, true);
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.temperature.id, profile_js_1.profile.temperature.characteristics.period.id, dataView);
    }
    async startNotifications(type) {
        if (type !== "temperaturechanged") {
            return;
        }
        try {
            await bluetooth_le_1.BleClient.startNotifications(this.deviceId, profile_js_1.profile.temperature.id, profile_js_1.profile.temperature.characteristics.data.id, (value) => {
                const celsius = value.getInt8(0);
                this.dispatchTypedEvent("temperaturechanged", { celsius });
            });
        }
        catch (e) {
            this.dispatchTypedEvent("backgrounderror", {
                error: (0, ble_error_js_1.mapBleError)(e),
                event: type,
            });
        }
    }
    async stopNotifications(type) {
        if (type !== "temperaturechanged") {
            return;
        }
        try {
            await bluetooth_le_1.BleClient.stopNotifications(this.deviceId, profile_js_1.profile.temperature.id, profile_js_1.profile.temperature.characteristics.data.id);
        }
        catch (e) {
            this.dispatchTypedEvent("backgrounderror", {
                error: (0, ble_error_js_1.mapBleError)(e),
                event: type,
            });
        }
    }
}
exports.TemperatureService = TemperatureService;
//# sourceMappingURL=temperature-service.js.map