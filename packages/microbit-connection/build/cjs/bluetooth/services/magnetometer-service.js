"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MagnetometerService = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
const ble_error_js_1 = require("../ble-error.js");
class MagnetometerService {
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
            value: profile_js_1.profile.magnetometer.id
        });
    }
    getRelevantEvents() {
        return ["magnetometerdatachanged"];
    }
    dataViewToData(dataView) {
        return {
            x: dataView.getInt16(0, true),
            y: dataView.getInt16(2, true),
            z: dataView.getInt16(4, true),
        };
    }
    async getData() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.data.id);
        return this.dataViewToData(dataView);
    }
    async getPeriod() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.period.id);
        return dataView.getUint16(0, true);
    }
    async setPeriod(value) {
        if (value === 0) {
            // Writing 0 causes the device to crash.
            return;
        }
        // Allowed values: 10, 20, 50, 100
        // Values passed are rounded up to the allowed values on device.
        // Documentation for allowed values looks wrong.
        // https://lancaster-university.github.io/microbit-docs/ble/profile/#about-the-magnetometer-service
        const dataView = new DataView(new ArrayBuffer(2));
        dataView.setUint16(0, value, true);
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.period.id, dataView);
    }
    async getBearing() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.bearing.id);
        return dataView.getUint16(0, true);
    }
    async triggerCalibration() {
        const dataView = new DataView(new ArrayBuffer(1));
        dataView.setUint8(0, 1);
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.calibration.id, dataView);
    }
    async startNotifications(type) {
        if (type === "magnetometerdatachanged") {
            try {
                await bluetooth_le_1.BleClient.startNotifications(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.data.id, (value) => {
                    const data = this.dataViewToData(value);
                    this.dispatchTypedEvent("magnetometerdatachanged", data);
                });
            }
            catch (e) {
                this.dispatchTypedEvent("backgrounderror", {
                    error: (0, ble_error_js_1.mapBleError)(e),
                    event: type,
                });
            }
        }
    }
    async stopNotifications(type) {
        if (type === "magnetometerdatachanged") {
            try {
                await bluetooth_le_1.BleClient.stopNotifications(this.deviceId, profile_js_1.profile.magnetometer.id, profile_js_1.profile.magnetometer.characteristics.data.id);
            }
            catch (e) {
                this.dispatchTypedEvent("backgrounderror", {
                    error: (0, ble_error_js_1.mapBleError)(e),
                    event: type,
                });
            }
        }
    }
}
exports.MagnetometerService = MagnetometerService;
//# sourceMappingURL=magnetometer-service.js.map