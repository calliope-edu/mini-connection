import { BleClient } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
import { mapBleError } from "../ble-error.js";
export class ButtonService {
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
            value: profile.button.id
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
                    await BleClient.startNotifications(this.deviceId, profile.button.id, this.characteristicForButtonEventType(type).id, (value) => {
                        const state = value.getUint8(0);
                        this.dispatchTypedEvent(type, {
                            button: type === "buttonachanged" ? "A" : "B",
                            state,
                        });
                    });
                }
                catch (e) {
                    this.dispatchTypedEvent("backgrounderror", {
                        error: mapBleError(e),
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
                    await BleClient.stopNotifications(this.deviceId, profile.button.id, this.characteristicForButtonEventType(type).id);
                }
                catch (e) {
                    this.dispatchTypedEvent("backgrounderror", {
                        error: mapBleError(e),
                        event: type,
                    });
                }
            }
        }
    }
    characteristicForButtonEventType(type) {
        return type === "buttonachanged"
            ? profile.button.characteristics.a
            : profile.button.characteristics.b;
    }
}
//# sourceMappingURL=button-service.js.map