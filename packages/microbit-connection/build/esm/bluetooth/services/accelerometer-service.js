import { BleClient } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
import { mapBleError } from "../ble-error.js";
export class AccelerometerService {
    static createService(deviceId, dispatchTypedEvent) {
        return new AccelerometerService(deviceId, dispatchTypedEvent);
    }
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
            value: profile.accelerometer.id
        });
    }
    getRelevantEvents() {
        return ["accelerometerdatachanged"];
    }
    dataViewToData(dataView) {
        return {
            x: dataView.getInt16(0, true),
            y: dataView.getInt16(2, true),
            z: dataView.getInt16(4, true),
        };
    }
    async getData() {
        const dataView = await BleClient.read(this.deviceId, profile.accelerometer.id, profile.accelerometer.characteristics.data.id);
        return this.dataViewToData(dataView);
    }
    async getPeriod() {
        const dataView = await BleClient.read(this.deviceId, profile.accelerometer.id, profile.accelerometer.characteristics.period.id);
        return dataView.getUint16(0, true);
    }
    async setPeriod(value) {
        if (value === 0) {
            // Writing 0 causes the device to crash.
            return;
        }
        // Allowed values: 2, 5, 10, 20, 40, 100, 1000
        // Values passed are rounded up to the allowed values on device.
        // Documentation for allowed values looks wrong.
        // https://lancaster-university.github.io/microbit-docs/ble/profile/#about-the-accelerometer-service
        const dataView = new DataView(new ArrayBuffer(2));
        dataView.setUint16(0, value, true);
        await BleClient.write(this.deviceId, profile.accelerometer.id, profile.accelerometer.characteristics.period.id, dataView);
    }
    async startNotifications(type) {
        const result = this.characteristicForEvent(type);
        if (result) {
            const { service, characteristic } = result;
            try {
                await BleClient.startNotifications(this.deviceId, service, characteristic, (value) => {
                    const data = this.dataViewToData(value);
                    this.dispatchTypedEvent("accelerometerdatachanged", data);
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
        const result = this.characteristicForEvent(type);
        if (result) {
            const { service, characteristic } = result;
            try {
                await BleClient.stopNotifications(this.deviceId, service, characteristic);
            }
            catch (e) {
                this.dispatchTypedEvent("backgrounderror", {
                    error: mapBleError(e),
                    event: type,
                });
            }
        }
    }
    characteristicForEvent(type) {
        switch (type) {
            case "accelerometerdatachanged": {
                return {
                    service: profile.accelerometer.id,
                    characteristic: profile.accelerometer.characteristics.data.id,
                };
            }
            default: {
                return undefined;
            }
        }
    }
}
//# sourceMappingURL=accelerometer-service.js.map