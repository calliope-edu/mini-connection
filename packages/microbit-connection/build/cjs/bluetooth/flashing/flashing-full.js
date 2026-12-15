"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fullFlash = fullFlash;
const device_js_1 = require("../../device.js");
const dfu_service_js_1 = require("../services/dfu-service.js");
const flashing_v1_js_1 = require("./flashing-v1.js");
const nordic_dfu_js_1 = require("./nordic-dfu.js");
const async_util_js_1 = require("../../async-util.js");
/**
 * Perform a full flash via Nordic's DFU service.
 *
 * The connection is closed before handing off to Nordic's service which will
 * connect again.
 *
 * The device is assumed to be bonded.
 *
 * @throws {DeviceError} On flash failure.
 */
async function fullFlash(connection, boardVersion, memoryMap, progress) {
    connection.log("Full flash");
    progress(device_js_1.ProgressStage.FullFlashing);
    const { deviceId } = connection.bleDevice;
    try {
        if (boardVersion === "V1") {
            connection.log("Rebooting V1 to bootloader");
            const dfuService = new dfu_service_js_1.DfuService(deviceId);
            try {
                await dfuService.requestRebootToBootloader();
            }
            catch (e) {
                connection.error("Failed to request reboot to bootloader", e);
                throw new device_js_1.DeviceError({
                    code: "connection-error",
                    message: e instanceof Error ? e.message : "Failed to reboot to bootloader",
                    cause: e,
                });
            }
            // Wait for device to automatically disconnect as it reboots into bootloader
            connection.log("Waiting for device to reboot and disconnect");
            try {
                await connection.waitForDisconnect(3000);
            }
            catch {
                connection.log("Device did not disconnect automatically, disconnecting manually");
                await connection.disconnect();
            }
            // Give device time to disconnect and reboot into bootloader mode
            await (0, async_util_js_1.delay)(2500);
            // Reconnect to device now in bootloader mode
            progress(device_js_1.ProgressStage.Connecting);
            await connection.connect();
            await (0, flashing_v1_js_1.refreshServicesForV1IfDesiredServiceMissing)(deviceId, dfu_service_js_1.NORDIC_DFU_SERVICE);
        }
    }
    finally {
        // The Nordic code opens its own connection.
        await connection.disconnect();
        // If we've previously been connected, maybe this helps???
        await (0, async_util_js_1.delay)(3000);
    }
    const appBin = createAppBin(memoryMap, boardVersion);
    if (appBin === null) {
        connection.log("Invalid hex (app bin case)");
        throw new device_js_1.FlashDataError("Invalid hex data: could not extract app binary");
    }
    connection.log(`Extracted app bin: ${appBin.length} bytes`);
    await (0, nordic_dfu_js_1.flashDfu)(connection, boardVersion, appBin, progress);
}
const createAppBin = (memoryMap, boardVersion) => {
    const appRegionBoundaries = {
        V1: { start: 0x18000, end: 0x3c000 },
        V2: { start: 0x1c000, end: 0x77000 },
    }[boardVersion];
    // Calculate data size within the app region
    let maxAddress = appRegionBoundaries.start;
    for (const [blockAddr, block] of memoryMap) {
        const blockEnd = blockAddr + block.length;
        if (blockEnd > appRegionBoundaries.start &&
            blockAddr < appRegionBoundaries.end) {
            maxAddress = Math.max(maxAddress, Math.min(blockEnd, appRegionBoundaries.end));
        }
    }
    let size = maxAddress - appRegionBoundaries.start;
    // 4-byte alignment required by DFU
    size = Math.ceil(size / 4) * 4;
    // nrf-intel-hex types slicePad as a bare Uint8Array, so its buffer is
    // ArrayBufferLike and could in principle be shared. It always allocates a
    // plain ArrayBuffer, and the DFU path needs that for crypto.subtle.
    return memoryMap.slicePad(appRegionBoundaries.start, size);
};
//# sourceMappingURL=flashing-full.js.map