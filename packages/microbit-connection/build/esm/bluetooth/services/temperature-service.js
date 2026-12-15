import { BleClient } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
import { mapBleError } from "../ble-error.js";
export class TemperatureService {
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
            value: profile.temperature.id
        });
    }
    getRelevantEvents() {
        return ["temperaturechanged"];
    }
    async getData() {
        const dataView = await BleClient.read(this.deviceId, profile.temperature.id, profile.temperature.characteristics.data.id);
        return dataView.getInt8(0);
    }
    async getPeriod() {
        const dataView = await BleClient.read(this.deviceId, profile.temperature.id, profile.temperature.characteristics.period.id);
        return dataView.getUint16(0, true);
    }
    async setPeriod(value) {
        if (value === 0) {
            return;
        }
        const dataView = new DataView(new ArrayBuffer(2));
        dataView.setUint16(0, value, true);
        await BleClient.write(this.deviceId, profile.temperature.id, profile.temperature.characteristics.period.id, dataView);
    }
    async startNotifications(type) {
        if (type !== "temperaturechanged") {
            return;
        }
        try {
            await BleClient.startNotifications(this.deviceId, profile.temperature.id, profile.temperature.characteristics.data.id, (value) => {
                const celsius = value.getInt8(0);
                this.dispatchTypedEvent("temperaturechanged", { celsius });
            });
        }
        catch (e) {
            this.dispatchTypedEvent("backgrounderror", {
                error: mapBleError(e),
                event: type,
            });
        }
    }
    async stopNotifications(type) {
        if (type !== "temperaturechanged") {
            return;
        }
        try {
            await BleClient.stopNotifications(this.deviceId, profile.temperature.id, profile.temperature.characteristics.data.id);
        }
        catch (e) {
            this.dispatchTypedEvent("backgrounderror", {
                error: mapBleError(e),
                event: type,
            });
        }
    }
}
//# sourceMappingURL=temperature-service.js.map