"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UARTService = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
const ble_error_js_1 = require("../ble-error.js");
class UARTService {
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
            value: profile_js_1.profile.uart.id
        });
    }
    getRelevantEvents() {
        return ["uartdata"];
    }
    async startNotifications(type) {
        if (type === "uartdata") {
            try {
                await bluetooth_le_1.BleClient.startNotifications(this.deviceId, profile_js_1.profile.uart.id, profile_js_1.profile.uart.characteristics.tx.id, (value) => {
                    this.dispatchTypedEvent("uartdata", {
                        value: new Uint8Array(value.buffer),
                    });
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
        if (type === "uartdata") {
            try {
                await bluetooth_le_1.BleClient.stopNotifications(this.deviceId, profile_js_1.profile.uart.id, profile_js_1.profile.uart.characteristics.tx.id);
            }
            catch (e) {
                this.dispatchTypedEvent("backgrounderror", {
                    error: (0, ble_error_js_1.mapBleError)(e),
                    event: type,
                });
            }
        }
    }
    async writeData(value) {
        const dataView = new DataView(value.buffer);
        await bluetooth_le_1.BleClient.writeWithoutResponse(this.deviceId, profile_js_1.profile.uart.id, profile_js_1.profile.uart.characteristics.rx.id, dataView);
    }
}
exports.UARTService = UARTService;
//# sourceMappingURL=uart-service.js.map