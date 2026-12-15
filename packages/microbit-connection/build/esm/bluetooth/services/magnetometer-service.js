import { BleClient } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
import { mapBleError } from "../ble-error.js";
export class MagnetometerService {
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
            value: profile.magnetometer.id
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
        const dataView = await BleClient.read(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.data.id);
        return this.dataViewToData(dataView);
    }
    async getPeriod() {
        const dataView = await BleClient.read(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.period.id);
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
        await BleClient.write(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.period.id, dataView);
    }
    async getBearing() {
        const dataView = await BleClient.read(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.bearing.id);
        return dataView.getUint16(0, true);
    }
    async triggerCalibration() {
        const dataView = new DataView(new ArrayBuffer(1));
        dataView.setUint8(0, 1);
        await BleClient.write(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.calibration.id, dataView);
    }
    async startNotifications(type) {
        if (type === "magnetometerdatachanged") {
            try {
                await BleClient.startNotifications(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.data.id, (value) => {
                    const data = this.dataViewToData(value);
                    this.dispatchTypedEvent("magnetometerdatachanged", data);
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
        if (type === "magnetometerdatachanged") {
            try {
                await BleClient.stopNotifications(this.deviceId, profile.magnetometer.id, profile.magnetometer.characteristics.data.id);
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
//# sourceMappingURL=magnetometer-service.js.map