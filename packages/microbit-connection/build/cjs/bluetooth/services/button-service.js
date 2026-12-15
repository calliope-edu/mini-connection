"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ButtonService = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const profile_js_1 = require("../profile.js");
const ble_error_js_1 = require("../ble-error.js");
class ButtonService {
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
            value: profile_js_1.profile.button.id
        });
    }
    getRelevantEvents() {
        return ["buttonachanged", "buttonbchanged"];
    }
    async startNotifications(type) {
        switch (type) {
            case "buttonachanged":
            case "buttonbchanged": {
                try {
                    await bluetooth_le_1.BleClient.startNotifications(this.deviceId, profile_js_1.profile.button.id, this.characteristicForButtonEventType(type).id, (value) => {
                        const state = value.getUint8(0);
                        this.dispatchTypedEvent(type, {
                            button: type === "buttonachanged" ? "A" : "B",
                            state,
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
    }
    async stopNotifications(type) {
        switch (type) {
            case "buttonachanged":
            case "buttonbchanged": {
                try {
                    await bluetooth_le_1.BleClient.stopNotifications(this.deviceId, profile_js_1.profile.button.id, this.characteristicForButtonEventType(type).id);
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
    characteristicForButtonEventType(type) {
        return type === "buttonachanged"
            ? profile_js_1.profile.button.characteristics.a
            : profile_js_1.profile.button.characteristics.b;
    }
}
exports.ButtonService = ButtonService;
//# sourceMappingURL=button-service.js.map