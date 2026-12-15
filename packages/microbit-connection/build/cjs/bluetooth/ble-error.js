"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapBleError = void 0;
exports.withBleErrorMapping = withBleErrorMapping;
const device_js_1 = require("../device.js");
/**
 * Maps BLE errors from @capacitor-community/bluetooth-le (and Web Bluetooth)
 * to DeviceError with an appropriate code.
 */
const mapBleError = (e) => {
    if (e instanceof device_js_1.DeviceError) {
        return e;
    }
    const message = e instanceof Error ? e.message : String(e);
    let code = "connection-error";
    if (e instanceof Error) {
        // @capacitor-community/bluetooth-le error messages:
        // https://github.com/capacitor-community/bluetooth-le/blob/main/ios/Plugin/DeviceManager.swift
        // https://github.com/capacitor-community/bluetooth-le/blob/main/ios/Plugin/Device.swift
        if (/timeout/i.test(message)) {
            // BleClient throws plain Errors for its own timeouts:
            // "Connection timeout", "Read timeout.", "Write timeout.",
            // "Service discovery timeout.", "Disconnection timeout." etc.
            code = "timeout";
        }
        else if (/disconnect/i.test(message)) {
            code = "device-disconnected";
        }
        else if (/permission/i.test(message)) {
            code = "permission-denied";
        }
    }
    return new device_js_1.DeviceError({ code, message, cause: e });
};
exports.mapBleError = mapBleError;
/**
 * Wraps an async operation so that any BLE error is mapped to a DeviceError.
 */
async function withBleErrorMapping(fn) {
    try {
        return await fn();
    }
    catch (e) {
        throw (0, exports.mapBleError)(e);
    }
}
//# sourceMappingURL=ble-error.js.map