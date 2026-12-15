/* eslint-disable @typescript-eslint/no-unsafe-enum-comparison */
import { BleClient, numbersToDataView, } from "@capacitor-community/bluetooth-le";
import { profile } from "../profile.js";
const MICROBIT_RESET_COMMAND = 0xff;
const REGION_INFO_COMMAND = 0x0;
const FLASH_COMMAND = 0x1;
export var MicroBitMode;
(function (MicroBitMode) {
    MicroBitMode[MicroBitMode["Pairing"] = 0] = "Pairing";
    MicroBitMode[MicroBitMode["Application"] = 1] = "Application";
})(MicroBitMode || (MicroBitMode = {}));
export var RegionId;
(function (RegionId) {
    RegionId[RegionId["SoftDevice"] = 0] = "SoftDevice";
    RegionId[RegionId["Dal"] = 1] = "Dal";
    RegionId[RegionId["MakeCode"] = 2] = "MakeCode";
})(RegionId || (RegionId = {}));
export var PacketState;
(function (PacketState) {
    PacketState[PacketState["Retransmit"] = 170] = "Retransmit";
    PacketState[PacketState["Success"] = 255] = "Success";
})(PacketState || (PacketState = {}));
/**
 * Doesn't actually implement service as we don't expose this other than via
 * the flash method.
 */
export class PartialFlashingService {
    constructor(connection) {
        Object.defineProperty(this, "connection", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: connection
        });
    }
    async startNotifications(options) {
        await this.connection.startInternalNotifications(profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id, options);
    }
    async stopNotifications() {
        await this.connection.stopInternalNotifications(profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id);
    }
    async resetToMode(mode) {
        await BleClient.writeWithoutResponse(this.connection.bleDevice.deviceId, profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id, numbersToDataView([MICROBIT_RESET_COMMAND, mode]));
    }
    async getRegionInfo(region) {
        return parseRegionResponse(await this.connection.writeForNotification(profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id, numbersToDataView([REGION_INFO_COMMAND, region]), REGION_INFO_COMMAND));
    }
    /**
     * Writes a flash chunk.
     * Use writeFlashForNotification for every 4th chunk.
     */
    async writeFlash(source, batchAddress, dataOffset, packetNumber, packetInBatch) {
        return await BleClient.writeWithoutResponse(this.connection.bleDevice.deviceId, profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id, this.createWriteDataCommand(source, batchAddress, dataOffset, packetNumber, packetInBatch));
    }
    /**
     * Write a chunk and wait for a success/retransmit response.
     * The micro:bit notifies on every 4th chunk.
     */
    async writeFlashForNotification(source, batchAddress, dataOffset, packetNumber, packetInBatch) {
        const result = await this.connection.writeForNotification(profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id, this.createWriteDataCommand(source, batchAddress, dataOffset, packetNumber, packetInBatch), FLASH_COMMAND, (notificationValue) => notificationValue[1] === PacketState.Success ||
            notificationValue[1] === PacketState.Retransmit);
        return result[1];
    }
    async writeEndOfFlashPacket() {
        return await BleClient.writeWithoutResponse(this.connection.bleDevice.deviceId, profile.partialFlashing.id, profile.partialFlashing.characteristics.partialFlash.id, numbersToDataView([0x02]));
    }
    createWriteDataCommand(source, batchAddress, dataOffset, packetNumber, packetInBatch) {
        const data = new DataView(new ArrayBuffer(20));
        data.setUint8(0, 0x01);
        // Bytes 1-2: offset encoding
        // Packet 0: low 16 bits of flash address
        // Packet 1: high 16 bits of flash address
        // Packets 2-3: offset within the 64-byte batch being written
        let offsetValue;
        if (packetInBatch === 0) {
            offsetValue = batchAddress & 0xffff;
        }
        else {
            // Note: for packets 2 and 3 the offset is unused.
            offsetValue = (batchAddress >> 16) & 0xffff;
        }
        data.setUint16(1, offsetValue);
        data.setUint8(3, packetNumber);
        const bytes = source.slicePad(dataOffset, 16);
        for (let i = 0; i < 16; ++i) {
            data.setUint8(4 + i, bytes[i]);
        }
        return data;
    }
}
const parseRegionResponse = (value) => {
    const dataView = new DataView(value.buffer, value.byteOffset, value.byteLength);
    const start = dataView.getUint32(2, false);
    const end = dataView.getUint32(6, false);
    if (start === 0 || start >= end) {
        return null;
    }
    const hash = value.slice(10, 18);
    return { start, end, hash: bytesToHex(hash) };
};
const bytesToHex = (bytes) => {
    return Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, "0").toUpperCase())
        .join("");
};
//# sourceMappingURL=partial-flashing-service.js.map