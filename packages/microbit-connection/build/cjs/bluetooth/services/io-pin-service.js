"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IoPinService = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
const ble_error_js_1 = require("../ble-error.js");
function pinsToBitmask(pins) {
    let mask = 0;
    for (const pin of pins) {
        mask |= 1 << pin;
    }
    return mask;
}
function bitmaskToPins(mask) {
    const pins = [];
    for (let i = 0; i < 19; i++) {
        if (mask & (1 << i)) {
            pins.push(i);
        }
    }
    return pins;
}
class IoPinService {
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
            value: profile_js_1.profile.ioPin.id
        });
    }
    getRelevantEvents() {
        return ["pinchanged"];
    }
    /**
     * Gets which pins are configured as analog.
     * All other pins are digital (the default).
     *
     * @returns array of pin numbers (0-18) configured as analog.
     */
    async getAnalogPins() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinAdConfiguration.id);
        return bitmaskToPins(dataView.getUint32(0, true));
    }
    /**
     * Sets which pins are configured as analog.
     * All other pins become digital (the default).
     *
     * @param pins array of pin numbers (0-18) to configure as analog.
     */
    async setAnalogPins(pins) {
        const dataView = new DataView(new ArrayBuffer(4));
        dataView.setUint32(0, pinsToBitmask(pins), true);
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinAdConfiguration.id, dataView);
    }
    /**
     * Gets which pins are configured as inputs.
     * Input pins are monitored by the service and their values reported
     * via notifications and reads of the pin data characteristic.
     * All other pins are outputs (the default).
     *
     * @returns array of pin numbers (0-18) configured as inputs.
     */
    async getInputPins() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinIoConfiguration.id);
        return bitmaskToPins(dataView.getUint32(0, true));
    }
    /**
     * Sets which pins are configured as inputs.
     * Input pins are monitored by the service and their values reported
     * via notifications and reads of the pin data characteristic.
     * All other pins become outputs (the default).
     *
     * @param pins array of pin numbers (0-18) to configure as inputs.
     */
    async setInputPins(pins) {
        const dataView = new DataView(new ArrayBuffer(4));
        dataView.setUint32(0, pinsToBitmask(pins), true);
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinIoConfiguration.id, dataView);
    }
    /**
     * Reads pin data for all active input pins.
     * For digital pins, value is 0 or 1.
     * For analog pins, value is 0-255 (10-bit analog value >> 2).
     */
    async readPins() {
        const dataView = await bluetooth_le_1.BleClient.read(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinData.id);
        return this.dataViewToPinData(dataView);
    }
    /**
     * Writes pin data for output pins.
     * Only pins configured as outputs (not active inputs) will be affected.
     * For digital pins, value is 0 or 1.
     * For analog pins, value 0-255 is scaled to 0-1023 on the device.
     */
    async writePins(data) {
        const dataView = new DataView(new ArrayBuffer(data.length * 2));
        for (let i = 0; i < data.length; i++) {
            dataView.setUint8(i * 2, data[i].pin);
            dataView.setUint8(i * 2 + 1, data[i].value);
        }
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinData.id, dataView);
    }
    /**
     * Sets PWM output on a pin.
     *
     * @param pin Pin number (0-18).
     * @param value Analog value (0-1024).
     * @param period Period in microseconds.
     */
    async setPwm(pin, value, period) {
        const dataView = new DataView(new ArrayBuffer(7));
        dataView.setUint8(0, pin);
        dataView.setUint16(1, value, true);
        dataView.setUint32(3, period, true);
        await bluetooth_le_1.BleClient.write(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pwmControl.id, dataView);
    }
    async startNotifications(type) {
        if (type !== "pinchanged") {
            return;
        }
        try {
            await bluetooth_le_1.BleClient.startNotifications(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinData.id, (value) => {
                const data = this.dataViewToPinData(value);
                this.dispatchTypedEvent("pinchanged", { data });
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
        if (type !== "pinchanged") {
            return;
        }
        try {
            await bluetooth_le_1.BleClient.stopNotifications(this.deviceId, profile_js_1.profile.ioPin.id, profile_js_1.profile.ioPin.characteristics.pinData.id);
        }
        catch (e) {
            this.dispatchTypedEvent("backgrounderror", {
                error: (0, ble_error_js_1.mapBleError)(e),
                event: type,
            });
        }
    }
    dataViewToPinData(dataView) {
        const result = [];
        for (let i = 0; i + 1 < dataView.byteLength; i += 2) {
            result.push({
                pin: dataView.getUint8(i),
                value: dataView.getUint8(i + 1),
            });
        }
        return result;
    }
}
exports.IoPinService = IoPinService;
//# sourceMappingURL=io-pin-service.js.map