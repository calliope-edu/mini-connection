import { BleClient } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
const createLedMatrix = () => {
    return [
        [false, false, false, false, false],
        [false, false, false, false, false],
        [false, false, false, false, false],
        [false, false, false, false, false],
        [false, false, false, false, false],
    ];
};
export class LedService {
    constructor(deviceId) {
        Object.defineProperty(this, "deviceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: deviceId
        });
        Object.defineProperty(this, "uuid", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: profile.led.id
        });
    }
    getRelevantEvents() {
        return [];
    }
    async getLedMatrix() {
        const dataView = await BleClient.read(this.deviceId, profile.led.id, profile.led.characteristics.matrixState.id);
        return this.dataViewToLedMatrix(dataView);
    }
    async setLedMatrix(value) {
        if (value.length !== 5 || value.some((row) => row.length !== 5)) {
            throw new Error("LED matrix must be 5x5");
        }
        const dataView = this.ledMatrixToDataView(value);
        await BleClient.write(this.deviceId, profile.led.id, profile.led.characteristics.matrixState.id, dataView);
    }
    dataViewToLedMatrix(dataView) {
        if (dataView.byteLength !== 5) {
            throw new Error("Unexpected LED matrix byte length");
        }
        const matrix = createLedMatrix();
        for (let row = 0; row < 5; ++row) {
            const rowByte = dataView.getUint8(row);
            for (let column = 0; column < 5; ++column) {
                const columnMask = 0x1 << (4 - column);
                matrix[row][column] = (rowByte & columnMask) != 0;
            }
        }
        return matrix;
    }
    ledMatrixToDataView(matrix) {
        const dataView = new DataView(new ArrayBuffer(5));
        for (let row = 0; row < 5; ++row) {
            let rowByte = 0;
            for (let column = 0; column < 5; ++column) {
                const columnMask = 0x1 << (4 - column);
                if (matrix[row][column]) {
                    rowByte |= columnMask;
                }
            }
            dataView.setUint8(row, rowByte);
        }
        return dataView;
    }
    async setText(text) {
        const bytes = new TextEncoder().encode(text);
        if (bytes.length > 20) {
            throw new Error("Text must be <= 20 bytes when encoded as UTF-8");
        }
        await BleClient.write(this.deviceId, profile.led.id, profile.led.characteristics.text.id, new DataView(bytes.buffer));
    }
    async setScrollingDelay(value) {
        const dataView = new DataView(new ArrayBuffer(2));
        dataView.setUint16(0, value, true);
        await BleClient.write(this.deviceId, profile.led.id, profile.led.characteristics.scrollingDelay.id, dataView);
    }
    async getScrollingDelay() {
        const dataView = await BleClient.read(this.deviceId, profile.led.id, profile.led.characteristics.scrollingDelay.id);
        return dataView.getUint16(0, true);
    }
    async startNotifications(_type) { }
    async stopNotifications(_type) { }
}
//# sourceMappingURL=led-service.js.map