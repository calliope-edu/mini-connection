"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PartialFlashResult = void 0;
const device_wrapper_js_1 = require("../device-wrapper.js");
const partial_flashing_service_js_1 = require("../services/partial-flashing-service.js");
const flashing_makecode_js_1 = require("./flashing-makecode.js");
const async_util_js_1 = require("../../async-util.js");
const device_js_1 = require("../../device.js");
const FLASH_PAGE_SIZE = {
    V1: 0x400,
    V2: 0x1000,
};
var PartialFlashResult;
(function (PartialFlashResult) {
    PartialFlashResult["Success"] = "Success";
    PartialFlashResult["AlreadyUpToDate"] = "AlreadyUpToDate";
    PartialFlashResult["AttemptFullFlash"] = "AttemptFullFlash";
})(PartialFlashResult || (exports.PartialFlashResult = PartialFlashResult = {}));
const partialFlash = async (connection, boardVersion, memoryMap, progress) => {
    const pf = new partial_flashing_service_js_1.PartialFlashingService(connection);
    let result;
    try {
        // For iOS, starting notifications can throw error if user does not choose
        // "Pair" in the pairing dialog. We cannot rely on connect to catch this
        // because user can forget micro:bit before cancelling the pairing dialog.
        await pf.startNotifications();
        result = await connection.raceDisconnectAndTimeout(partialFlashInternal(connection, pf, boardVersion, memoryMap, progress), { timeout: 30_000, actionName: "partial flash" });
    }
    catch (e) {
        if ((0, device_wrapper_js_1.isCharacteristicNotFoundError)(e)) {
            connection.log("Partial flashing service not found, attempting full flash");
            return PartialFlashResult.AttemptFullFlash;
        }
        connection.error("Partial flash failed", e);
        if (
        // Error thrown in iOS only for when user cancels the pairing dialog.
        e instanceof Error &&
            e.message === "Encryption is insufficient.") {
            connection.setBonded(false);
        }
        if (e instanceof device_js_1.DeviceError) {
            throw e;
        }
        throw new device_js_1.DeviceError({
            code: "connection-error",
            message: e instanceof Error ? e.message : String(e),
            cause: e,
        });
    }
    try {
        await pf.stopNotifications();
    }
    catch (e) {
        // V1 disconnects quickly after a partial flash.
        if (!(e instanceof async_util_js_1.DisconnectError)) {
            connection.error("Error stopping notifications", e);
        }
    }
    return result;
};
const partialFlashInternal = async (connection, pf, boardVersion, memoryMap, progress) => {
    connection.log("Partial flash");
    progress(device_js_1.ProgressStage.PartialFlashing);
    const deviceCodeRegion = await pf.getRegionInfo(partial_flashing_service_js_1.RegionId.MakeCode);
    if (deviceCodeRegion === null) {
        connection.log("Could not read code region");
        return PartialFlashResult.AttemptFullFlash;
    }
    const deviceDalRegion = await pf.getRegionInfo(partial_flashing_service_js_1.RegionId.Dal);
    if (deviceDalRegion === null) {
        connection.log("Could not read DAL region");
        return PartialFlashResult.AttemptFullFlash;
    }
    if (/^0+$/.test(deviceDalRegion.hash) || /^0+$/.test(deviceCodeRegion.hash)) {
        connection.log("Device reported zero hash, skipping partial flash");
        return PartialFlashResult.AttemptFullFlash;
    }
    progress(device_js_1.ProgressStage.PartialFlashing);
    const fileCodeRegion = (0, flashing_makecode_js_1.findMakeCodeRegionInMemoryMap)(memoryMap, deviceCodeRegion);
    if (fileCodeRegion === null) {
        connection.log("No partial flash data");
        return PartialFlashResult.AttemptFullFlash;
    }
    if (fileCodeRegion.hash !== deviceDalRegion.hash) {
        connection.log(`DAL hash comparison failed. Hex: ${fileCodeRegion.hash} vs device: ${deviceDalRegion.hash}`);
        return PartialFlashResult.AttemptFullFlash;
    }
    if (deviceCodeRegion.start !== fileCodeRegion.start) {
        connection.log("Code start address doesn't match");
        return PartialFlashResult.AttemptFullFlash;
    }
    if (fileCodeRegion.appHash === deviceCodeRegion.hash) {
        connection.log("Application hash matches, already up to date");
        await pf.resetToMode(partial_flashing_service_js_1.MicroBitMode.Application);
        return PartialFlashResult.AlreadyUpToDate;
    }
    // The device-side partial flash service erases each flash page when it
    // receives a write at a page-aligned address. After erase, every byte
    // in the page is 0xFF, so writing 0xFF within an already-erased page
    // is redundant. We skip interior 0xFF blocks but always send at page
    // boundaries to trigger the erase.
    //
    // See the page-erase logic:
    //   V1: https://github.com/lancaster-university/microbit-dal/blob/master/source/bluetooth/MicroBitPartialFlashingService.cpp
    //   V2: https://github.com/lancaster-university/codal-microbit-v2/blob/master/source/bluetooth/MicroBitPartialFlashingService.cpp
    const flashPageSize = FLASH_PAGE_SIZE[boardVersion];
    let nextPacketNumber = 0;
    outer: for (let offset = fileCodeRegion.start; offset < fileCodeRegion.end;) {
        // Skip 64-byte blocks that are entirely 0xFF, unless at a page boundary.
        // At page boundaries we must always send data so the device erases the
        // page (setting all bytes to 0xFF). Interior 0xFF blocks can be skipped
        // because the page has already been erased by the boundary write.
        if (offset % flashPageSize !== 0) {
            if (memoryMap.slicePad(offset, 64).every((b) => b === 0xff)) {
                offset += 64;
                continue;
            }
        }
        const batchStartAddress = offset;
        for (let packetInBatch = 0; packetInBatch < 4; ++packetInBatch) {
            const packetNumber = nextPacketNumber++;
            const packetDataOffset = offset + packetInBatch * 16;
            if (packetInBatch < 3) {
                await pf.writeFlash(memoryMap, batchStartAddress, packetDataOffset, packetNumber, packetInBatch);
            }
            else {
                const result = await pf.writeFlashForNotification(memoryMap, batchStartAddress, packetDataOffset, packetNumber, packetInBatch);
                if (result === partial_flashing_service_js_1.PacketState.Retransmit) {
                    // Retry the whole 64 bytes.
                    connection.log(`Retransmit requested at offset ${offset}`);
                    continue outer;
                }
                else {
                    progress(device_js_1.ProgressStage.PartialFlashing, (offset - fileCodeRegion.start) /
                        (fileCodeRegion.end - fileCodeRegion.start));
                }
            }
        }
        offset += 64;
    }
    await pf.writeEndOfFlashPacket();
    progress(device_js_1.ProgressStage.PartialFlashing, 1);
    return PartialFlashResult.Success;
};
exports.default = partialFlash;
//# sourceMappingURL=flashing-partial.js.map