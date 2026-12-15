import { BleClient } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
import { mapBleError } from "../ble-error.js";
export class UARTService {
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
            value: profile.uart.id
        });
    }
    getRelevantEvents() {
        return ["uartdata"];
    }
    async startNotifications(type) {
        if (type === "uartdata") {
            try {
                await BleClient.startNotifications(this.deviceId, profile.uart.id, profile.uart.characteristics.tx.id, (value) => {
                    this.dispatchTypedEvent("uartdata", {
                        value: new Uint8Array(value.buffer),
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
    async stopNotifications(type) {
        if (type === "uartdata") {
            try {
                await BleClient.stopNotifications(this.deviceId, profile.uart.id, profile.uart.characteristics.tx.id);
            }
            catch (e) {
                this.dispatchTypedEvent("backgrounderror", {
                    error: mapBleError(e),
                    event: type,
                });
            }
        }
    }
    async writeData(value) {
        const dataView = new DataView(value.buffer);
        await BleClient.writeWithoutResponse(this.deviceId, profile.uart.id, profile.uart.characteristics.rx.id, dataView);
    }
}
//# sourceMappingURL=uart-service.js.map