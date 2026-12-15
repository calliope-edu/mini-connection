"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBluetoothConnection = void 0;
/**
 * (c) 2021, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const core_1 = require("@capacitor/core");
const nrf_intel_hex_1 = __importDefault(require("nrf-intel-hex"));
const device_js_1 = require("../device.js");
const events_js_1 = require("../events.js");
const logging_js_1 = require("../logging.js");
const device_wrapper_js_1 = require("./device-wrapper.js");
const flashing_full_js_1 = require("./flashing/flashing-full.js");
const flashing_partial_js_1 = __importStar(require("./flashing/flashing-partial.js"));
const profile_js_1 = require("./profile.js");
const async_util_js_1 = require("../async-util.js");
const availability_js_1 = require("../availability.js");
const hex_util_js_1 = require("../hex-util.js");
const ble_error_js_1 = require("./ble-error.js");
const device_bond_state_js_1 = require("./device-bond-state.js");
let bleClientInitialized = false;
/**
 * A Bluetooth connection factory.
 */
const createBluetoothConnection = (options) => new MicrobitBluetoothConnectionImpl(options);
exports.createBluetoothConnection = createBluetoothConnection;
/**
 * A Bluetooth connection to a micro:bit device.
 */
class MicrobitBluetoothConnectionImpl extends events_js_1.TypedEventTarget {
    constructor(options = {}) {
        super();
        Object.defineProperty(this, "type", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: "bluetooth"
        });
        Object.defineProperty(this, "status", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: device_js_1.ConnectionStatus.NoAuthorizedDevice
        });
        /**
         * The BLE device we last connected to.
         * Cleared if it is disconnected.
         */
        Object.defineProperty(this, "bleDevice", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "logging", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "deviceBondState", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Device-specific state. Created on connect, cleared on disconnect.
         */
        Object.defineProperty(this, "device", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Cached device property that persists across reconnections until clearDevice.
         */
        Object.defineProperty(this, "cachedBoardVersion", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "nameFilter", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "deferredUpdatesPreviousStatus", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "waitForPostFlashDisconnectPromise", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.logging = options.logging || new logging_js_1.ConsoleLogging();
        this.deviceBondState =
            options.deviceBondState || new device_bond_state_js_1.DefaultDeviceBondState();
    }
    eventActivated(type) {
        void this.device?.startNotifications(type);
    }
    eventDeactivated(type) {
        void this.device?.stopNotifications(type);
    }
    log(v) {
        this.logging.log(v);
    }
    error(message, e) {
        this.logging.error(message, e);
    }
    async initialize() { }
    dispose() { }
    async checkAvailability() {
        if (core_1.Capacitor.isNativePlatform()) {
            return this.checkNativeBluetoothAvailability();
        }
        return this.checkWebBluetoothAvailability();
    }
    async checkWebBluetoothAvailability() {
        if (!navigator.bluetooth) {
            return "unsupported";
        }
        try {
            const available = await navigator.bluetooth.getAvailability();
            return available ? "available" : "disabled";
        }
        catch {
            return "disabled";
        }
    }
    async checkNativeBluetoothAvailability() {
        try {
            // On Android, check if location services are enabled. This is only
            // required on Android < 12 (API < 31), but isLocationEnabled() returns
            // true on newer Android, so we can always check it.
            if ((0, device_wrapper_js_1.isAndroid)()) {
                const isLocationEnabled = await bluetooth_le_1.BleClient.isLocationEnabled();
                if (!isLocationEnabled) {
                    return "location-disabled";
                }
            }
            // Initialize BLE (requests permissions automatically on first call).
            if (!bleClientInitialized) {
                await bluetooth_le_1.BleClient.initialize({ androidNeverForLocation: true });
                bleClientInitialized = true;
            }
            // Check if Bluetooth is enabled.
            const isBluetoothEnabled = await bluetooth_le_1.BleClient.isEnabled();
            if (!isBluetoothEnabled) {
                return "disabled";
            }
            return "available";
        }
        catch (e) {
            // Handle errors from BleClient.initialize() which rejects for permission
            // or unsupported states. Error messages are hardcoded in the plugin:
            // https://github.com/capacitor-community/bluetooth-le/blob/main/ios/Plugin/DeviceManager.swift
            const errorMessage = e instanceof Error ? e.message : e?.message ?? "";
            this.log(`Bluetooth availability check failed: "${errorMessage}"`);
            if (errorMessage === "BLE permission denied") {
                return "permission-denied";
            }
            if (errorMessage === "BLE unsupported") {
                return "unsupported";
            }
            // Unknown error - default to permission-denied
            return "permission-denied";
        }
    }
    getBoardVersion() {
        (0, device_js_1.assertConnected)(this.cachedBoardVersion);
        return this.cachedBoardVersion;
    }
    async connect(options) {
        const progress = options?.progress ?? (() => { });
        // Check availability before connecting. Done here rather than at initialize()
        // because on Android/iOS that's the appropriate time to ask for permissions.
        progress(device_js_1.ProgressStage.Initializing);
        (0, availability_js_1.throwIfUnavailable)(await this.checkAvailability());
        // After partial flashing, we will need to wait for connection to fully
        // disconnect before attempting to connect.
        if (this.waitForPostFlashDisconnectPromise) {
            await this.waitForPostFlashDisconnectPromise;
        }
        if (!this.bleDevice || !this.device) {
            progress(device_js_1.ProgressStage.FindingDevice);
            const device = await this.requestDevice(options?.signal);
            this.device = new device_wrapper_js_1.BluetoothDeviceWrapper(device, this.logging, this.deviceBondState, this.dispatchEvent.bind(this), () => this.getActiveEvents(), {
                onConnecting: () => this.setStatus(device_js_1.ConnectionStatus.Connecting),
                onSuccess: () => {
                    this.cachedBoardVersion = this.device.boardVersion;
                    this.setStatus(device_js_1.ConnectionStatus.Connected);
                },
                onDisconnect: () => this.setStatus(device_js_1.ConnectionStatus.Disconnected),
            });
        }
        await this.device.connect(options);
    }
    async disconnect() {
        try {
            if (this.device) {
                await this.device.disconnect();
            }
        }
        catch {
            this.logging.event({
                type: "Bluetooth-error",
                message: "error-disconnecting",
            });
        }
        finally {
            this.setStatus(device_js_1.ConnectionStatus.Disconnected);
            this.logging.event({
                type: "Bluetooth-info",
                message: "disconnected",
            });
        }
    }
    setStatus(newStatus) {
        const previousStatus = this.status;
        this.status = newStatus;
        this.log("Bluetooth connection status " + newStatus);
        if (this.deferredUpdatesPreviousStatus === undefined) {
            this.dispatchEvent("status", {
                status: newStatus,
                previousStatus,
            });
        }
    }
    async clearDevice() {
        await this.disconnect();
        this.bleDevice = undefined;
        this.cachedBoardVersion = undefined;
        this.setStatus(device_js_1.ConnectionStatus.NoAuthorizedDevice);
    }
    setNameFilter(name) {
        this.nameFilter = name;
    }
    async requestDevice(signal) {
        // Support both the default "BBC micro:bit" name and the shorter "uBit"
        // name used by some MakeCode extensions (e.g. bsiever/microbit-pxt-blehid).
        // See https://github.com/bsiever/microbit-pxt-blehid/issues/31
        // Calliope: the Calliope mini 1, 2 and 3 advertise "Calliope mini [name]",
        // so they need a prefix of their own to show up in the picker.
        const namePrefixes = this.nameFilter
            ? [
                `BBC micro:bit [${this.nameFilter}]`,
                `uBit [${this.nameFilter}]`,
                `Calliope mini [${this.nameFilter}]`,
            ]
            : ["BBC micro:bit", "uBit", "Calliope mini"];
        // If we have a cached device, check if it still matches the current filter.
        // If not, clear it so we find a new device.
        if (this.bleDevice) {
            if (namePrefixes.some((p) => this.bleDevice.name?.startsWith(p))) {
                return this.bleDevice;
            }
            this.log(`Cached device "${this.bleDevice.name}" doesn't match filters "${namePrefixes.join(", ")}", clearing`);
            await this.clearDevice();
        }
        this.dispatchEvent("beforerequestdevice");
        try {
            this.bleDevice = core_1.Capacitor.isNativePlatform()
                ? await this.requestDeviceNative(namePrefixes, signal)
                : await this.requestDeviceWeb(namePrefixes);
            if (!this.bleDevice) {
                this.setStatus(device_js_1.ConnectionStatus.NoAuthorizedDevice);
                throw new device_js_1.DeviceError({
                    code: "no-device-selected",
                    message: "No device selected",
                });
            }
            return this.bleDevice;
        }
        finally {
            this.dispatchEvent("afterrequestdevice");
        }
    }
    async getAccelerometerData() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.accelerometer.getData());
    }
    async getAccelerometerPeriod() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.accelerometer.getPeriod());
    }
    async setAccelerometerPeriod(value) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.accelerometer.setPeriod(value));
    }
    async setLedText(text) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.led.setText(text));
    }
    async getLedScrollingDelay() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.led.getScrollingDelay());
    }
    async setLedScrollingDelay(delayInMillis) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.led.setScrollingDelay(delayInMillis));
    }
    async getLedMatrix() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.led.getLedMatrix());
    }
    async setLedMatrix(matrix) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.led.setLedMatrix(matrix));
    }
    async getMagnetometerData() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.magnetometer.getData());
    }
    async getMagnetometerPeriod() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.magnetometer.getPeriod());
    }
    async setMagnetometerPeriod(value) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.magnetometer.setPeriod(value));
    }
    async getMagnetometerBearing() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.magnetometer.getBearing());
    }
    async triggerMagnetometerCalibration() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.magnetometer.triggerCalibration());
    }
    async getTemperature() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.temperature.getData());
    }
    async getTemperaturePeriod() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.temperature.getPeriod());
    }
    async setTemperaturePeriod(value) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.temperature.setPeriod(value));
    }
    async getAnalogPins() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.getAnalogPins());
    }
    async setAnalogPins(pins) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.setAnalogPins(pins));
    }
    async getInputPins() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.getInputPins());
    }
    async setInputPins(pins) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.setInputPins(pins));
    }
    async readPins() {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.readPins());
    }
    async writePins(data) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.writePins(data));
    }
    async writePinPwm(pin, options) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.ioPin.setPwm(pin, options.value, options.period));
    }
    async subscribeToEvent(source, value) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.events.subscribeToEvent(source, value));
    }
    async sendEvent(source, value) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.events.sendEvent(source, value));
    }
    async uartWrite(data) {
        (0, device_js_1.assertConnected)(this.device);
        return (0, ble_error_js_1.withBleErrorMapping)(() => this.device.uart.writeData(data));
    }
    /**
     * Flash the micro:bit.
     *
     * Always leaves the connection in {@link ConnectionStatus.Disconnected} state.
     * Bluetooth connects directly to the application processor, which reboots
     * after flashing, so the connection is necessarily lost. Call {@link connect}
     * again after flashing to reconnect.
     *
     * @param dataSource The data to use.
     * @param options Flash options and progress callback.
     */
    async flash(dataSource, options = {}) {
        const progress = options.progress ?? (() => { });
        try {
            // We'll disconnect/reconnect multiple times due to device resets, but reporting this is unhelpful.
            this.deferredUpdatesPreviousStatus = this.status;
            if (this.status !== device_js_1.ConnectionStatus.Connected) {
                await this.connect({
                    progress,
                    signal: options.signal,
                    bondMode: "pairing",
                });
            }
            const connection = this.device;
            try {
                const boardVersion = connection.boardVersion;
                if (!boardVersion) {
                    throw new device_js_1.DeviceError({
                        code: "connection-error",
                        message: "No board version found",
                    });
                }
                const memoryMap = convertDataToMemoryMap(await dataSource(boardVersion));
                if (!memoryMap) {
                    throw new device_js_1.FlashDataError("Could not convert hex to memory map");
                }
                if (!this.bleDevice) {
                    throw new device_js_1.DeviceError({
                        code: "connection-error",
                        message: "No device",
                    });
                }
                this.log(`Got board version ${boardVersion}`);
                const partialFlashResult = await (0, flashing_partial_js_1.default)(connection, boardVersion, memoryMap, progress);
                if (partialFlashResult === flashing_partial_js_1.PartialFlashResult.AttemptFullFlash) {
                    await (0, flashing_full_js_1.fullFlash)(connection, boardVersion, memoryMap, progress);
                }
                this.dispatchEvent("flash");
                if (partialFlashResult === flashing_partial_js_1.PartialFlashResult.AlreadyUpToDate ||
                    partialFlashResult === flashing_partial_js_1.PartialFlashResult.Success) {
                    this.waitForPostFlashDisconnectPromise = (async () => {
                        try {
                            if (connection.connected) {
                                this.log("Wait for post partial flash disconnect...");
                                await connection.waitForDisconnect(10_000);
                            }
                        }
                        catch (e) {
                            if (e instanceof async_util_js_1.TimeoutError) {
                                this.log("Wait for post partial flash disconnect timed out.");
                            }
                            else {
                                this.error("Error waiting for post partial flash disconnect", e);
                            }
                        }
                        finally {
                            this.waitForPostFlashDisconnectPromise = undefined;
                            if (connection.connected) {
                                await this.disconnect();
                            }
                        }
                    })();
                    this.setStatus(device_js_1.ConnectionStatus.Disconnected);
                }
            }
            catch (e) {
                this.error("Failed to flash", e);
                throw e;
            }
            finally {
                if (!this.waitForPostFlashDisconnectPromise) {
                    await this.disconnect();
                }
            }
        }
        finally {
            const previousStatus = this.deferredUpdatesPreviousStatus;
            this.deferredUpdatesPreviousStatus = undefined;
            this.dispatchEvent("status", {
                status: this.status,
                previousStatus,
            });
        }
    }
    /**
     * Requests a device via the browser's Bluetooth device chooser.
     *
     * @returns device or undefined if user cancels.
     */
    async requestDeviceWeb(namePrefixes) {
        const optionalServices = [
            profile_js_1.profile.accelerometer.id,
            profile_js_1.profile.button.id,
            profile_js_1.profile.deviceInformation.id,
            profile_js_1.profile.dfuControl.id,
            profile_js_1.profile.event.id,
            profile_js_1.profile.ioPin.id,
            profile_js_1.profile.led.id,
            profile_js_1.profile.magnetometer.id,
            // Web Bluetooth only grants access to services declared at
            // requestDevice time, so this must be listed for partial flashing to
            // be reachable in the browser.
            profile_js_1.profile.partialFlashing.id,
            profile_js_1.profile.temperature.id,
            profile_js_1.profile.uart.id,
        ];
        // Temporarily patch navigator.bluetooth.requestDevice to support multiple
        // name prefix filters. The capacitor-ble plugin only supports a single
        // namePrefix, but the Web Bluetooth API supports a filters array.
        // By patching at this level the plugin's internal deviceMap is populated
        // naturally when its own requestDevice completes.
        const orig = navigator.bluetooth.requestDevice.bind(navigator.bluetooth);
        try {
            navigator.bluetooth.requestDevice = (options) => orig({
                ...options,
                filters: namePrefixes.map((namePrefix) => ({ namePrefix })),
            });
            return await bluetooth_le_1.BleClient.requestDevice({
                namePrefix: namePrefixes[0],
                optionalServices,
            });
        }
        catch (e) {
            if (e instanceof DOMException && e.name === "NotFoundError") {
                return undefined;
            }
            throw e;
        }
        finally {
            navigator.bluetooth.requestDevice = orig;
        }
    }
    /**
     * Finds device with specified name prefix.
     *
     * @returns device or undefined if none can be found.
     * @throws DeviceError with code "aborted" if signal is aborted.
     */
    async requestDeviceNative(namePrefixes, signal) {
        if (signal?.aborted) {
            throw new device_js_1.DeviceError({ code: "aborted", message: "Connection aborted" });
        }
        const matchesAnyPrefix = (name) => !!name && namePrefixes.some((p) => name.startsWith(p));
        // Check for existing bonded devices.
        const bonded = await this.checkBondedDevices((device) => matchesAnyPrefix(device.name));
        if (bonded) {
            return bonded;
        }
        this.log(`Scanning for device - ${namePrefixes.join(", ")}`);
        let found = false;
        let aborted = false;
        const scanPromise = new Promise((resolve) => 
        // This only resolves when we stop the scan.
        void bluetooth_le_1.BleClient.requestLEScan({}, async (result) => {
            // For a V1 in the Nordic bootloader, we see a name of "DfuTarg" that
            // isn't matched by the name filter but the advertising name is in the
            // localName on the device. So we filter here instead.  This happens on
            // iOS if DFU fails / is interrupted.
            if (matchesAnyPrefix(result.device.name) ||
                matchesAnyPrefix(result.localName)) {
                found = true;
                await bluetooth_le_1.BleClient.stopLEScan();
                resolve(result.device);
            }
        }));
        const abortPromise = new Promise((_, reject) => {
            signal?.addEventListener("abort", async () => {
                aborted = true;
                await bluetooth_le_1.BleClient.stopLEScan();
                this.log("Abort scanning for devices");
                reject(new device_js_1.DeviceError({ code: "aborted", message: "Connection aborted" }));
            }, { once: true });
        });
        const scanTimeoutPromise = new Promise((resolve) => setTimeout(async () => {
            if (!found && !aborted) {
                await bluetooth_le_1.BleClient.stopLEScan();
                this.log("Timeout scanning for device");
                resolve(undefined);
            }
        }, device_wrapper_js_1.scanningTimeoutInMs));
        return await Promise.race([scanPromise, scanTimeoutPromise, abortPromise]);
    }
    async checkBondedDevices(predicate) {
        if (!(0, device_wrapper_js_1.isAndroid)()) {
            // Not supported.
            return undefined;
        }
        const bondedDevices = await bluetooth_le_1.BleClient.getBondedDevices();
        const result = bondedDevices.find(predicate);
        this.log(result === undefined
            ? "No matching bonded device"
            : "Found matching bonded device");
        return result;
    }
}
const convertDataToMemoryMap = (data) => {
    if (data instanceof nrf_intel_hex_1.default) {
        return data;
    }
    if (data instanceof Uint8Array) {
        return nrf_intel_hex_1.default.fromPaddedUint8Array(data);
    }
    return nrf_intel_hex_1.default.fromHex((0, hex_util_js_1.truncateHexAfterEof)(data));
};
//# sourceMappingURL=connection.js.map