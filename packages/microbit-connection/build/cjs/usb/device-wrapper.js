"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.USBDeviceWrapper = void 0;
/**
 * (c) 2021, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
const board_serial_info_js_1 = require("./board-serial-info.js");
const arm_debug_js_1 = require("./arm-debug.js");
const cmsis_dap_js_1 = require("./cmsis-dap.js");
const cortex_m_js_1 = require("./cortex-m.js");
const daplink_js_1 = require("./daplink.js");
const transport_js_1 = require("./transport.js");
// FICR Registers (Nordic nRF SoC Factory Information Configuration)
// https://docs.nordicsemi.com/bundle/ps_nrf52833/page/ficr.html
const FICR_CODEPAGESIZE = 0x10000010;
const FICR_CODESIZE = 0x10000014;
const FICR_DEVICE_ID_1 = 0x10000064;
class USBDeviceWrapper {
    constructor(usbDevice, logging) {
        Object.defineProperty(this, "usbDevice", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: usbDevice
        });
        Object.defineProperty(this, "logging", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: logging
        });
        Object.defineProperty(this, "adi", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "cortexM", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "serial", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "initialConnectionComplete", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        const cmsisDap = new cmsis_dap_js_1.CmsisDapUsb(new transport_js_1.UsbTransport(this.usbDevice), this.logging);
        this.adi = new arm_debug_js_1.ArmDebugSwd(cmsisDap, this.logging);
        this.cortexM = new cortex_m_js_1.CortexM(this.adi);
        this.serial = new daplink_js_1.DapLinkSerial(cmsisDap, this.logging);
    }
    // Drawn from https://github.com/microsoft/pxt-microbit/blob/dec5b8ce72d5c2b4b0b20aafefce7474a6f0c7b2/editor/extension.tsx#L119
    async reconnect() {
        if (this.initialConnectionComplete) {
            await this.disconnect();
        }
        else {
            this.initialConnectionComplete = true;
        }
        await this.adi.connect();
        const boardSerialInfo = await this.readBoardSerialInfo();
        this.logging.log(`Detected board ID ${boardSerialInfo.id.toString()}`);
        // https://support.microbit.org/support/solutions/articles/19000067679-how-to-find-the-name-of-your-micro-bit
        // We retry on errors as immediately after flash the micro:bit won't be ready to respond
        const deviceId = await (0, daplink_js_1.readMem32WithRetry)(this.adi, FICR_DEVICE_ID_1, this.logging);
        const pageSize = await (0, daplink_js_1.readMem32WithRetry)(this.adi, FICR_CODEPAGESIZE, this.logging);
        const numPages = await (0, daplink_js_1.readMem32WithRetry)(this.adi, FICR_CODESIZE, this.logging);
        return { boardSerialInfo, deviceId, pageSize, numPages };
    }
    /**
     * Read the board serial info, preferring the DAPLink vendor command.
     * Chrome may anonymize USBDevice.serialNumber for anti-fingerprinting
     * (https://github.com/microbit-foundation/microbit-connection/issues/57)
     * so we read it via the DAP protocol instead.
     */
    async readBoardSerialInfo() {
        const dapSerial = await (0, daplink_js_1.readDaplinkUniqueId)(this.adi.dap, this.logging);
        if (dapSerial) {
            return board_serial_info_js_1.BoardSerialInfo.fromSerial(dapSerial, this.logging.log.bind(this.logging));
        }
        this.logging.log("Failed to read unique ID via DAP vendor command, falling back to USB serial number (may be affected by anti-fingerprinting)");
        return board_serial_info_js_1.BoardSerialInfo.parse(this.usbDevice, this.logging.log.bind(this.logging));
    }
    async disconnect() {
        if (this.usbDevice.opened && this.adi.isOpen) {
            return this.adi.disconnect();
        }
    }
}
exports.USBDeviceWrapper = USBDeviceWrapper;
//# sourceMappingURL=device-wrapper.js.map