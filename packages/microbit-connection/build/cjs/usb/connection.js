"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyDeviceFilters = exports.createUSBConnection = exports.DeviceSelectionMode = void 0;
/**
 * (c) 2021, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
const async_util_js_1 = require("../async-util.js");
const availability_js_1 = require("../availability.js");
const device_js_1 = require("../device.js");
const events_js_1 = require("../events.js");
const logging_js_1 = require("../logging.js");
const promise_queue_js_1 = require("./promise-queue.js");
const device_wrapper_js_1 = require("./device-wrapper.js");
const partial_flashing_js_1 = require("./partial-flashing.js");
const cdc_saturation_js_1 = require("./cdc-saturation.js");
// Calliope: the Calliope mini 2.0 and 2.1 carry a Segger J-Link interface
// chip; without its VID/PID pairs they are invisible to the WebUSB chooser.
// The Calliope mini 3 ships DAPLink with the micro:bit's VID/PID.
const defaultFilters = [
    { vendorId: 0x0d28, productId: 0x0204 }, // DAPLink: micro:bit, Calliope mini 3
    { vendorId: 0x1366, productId: 0x1015 }, // Segger J-Link: Calliope mini 2.0
    { vendorId: 0x1366, productId: 0x1025 }, // Segger J-Link: Calliope mini 2.1
];
exports.DeviceSelectionMode = {
    /**
     * Attempts to connect to known device, otherwise asks which device to
     * connect to.
     */
    AlwaysAsk: "AlwaysAsk",
    /**
     * Attempts to connect to known device, otherwise attempts to connect to any
     * allowed devices. If that fails, asks which device to connect to.
     */
    UseAnyAllowed: "UseAnyAllowed",
};
/**
 * A WebUSB connection factory.
 */
const createUSBConnection = (options) => new MicrobitUSBConnectionImpl(options);
exports.createUSBConnection = createUSBConnection;
/**
 * A WebUSB connection to a micro:bit device.
 */
class MicrobitUSBConnectionImpl extends events_js_1.TypedEventTarget {
    constructor(options = {}) {
        super();
        Object.defineProperty(this, "type", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: "usb"
        });
        Object.defineProperty(this, "status", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: device_js_1.ConnectionStatus.NoAuthorizedDevice
        });
        Object.defineProperty(this, "exclusionFilters", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * The raw USB device we last connected to.
         * Cleared if it is disconnected.
         */
        Object.defineProperty(this, "usbDevice", {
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
         * Cached device properties that persist across reconnections until clearDevice.
         */
        Object.defineProperty(this, "cachedConnectionInfo", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "loggedBoardSerialInfo", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Whether CDC pipeline saturation has been performed for this physical
         * USB connection. Once saturated, the buffers stay full until the device
         * is physically disconnected.
         */
        Object.defineProperty(this, "cdcSaturated", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        /**
         * Whether the serial read loop is running.
         *
         * This is false even if we have serial listeners when we're disconnected or flashing.
         * The serial reads interfere with the flash process.
         */
        Object.defineProperty(this, "serialState", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "serialStateChangeQueue", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new promise_queue_js_1.PromiseQueue()
        });
        Object.defineProperty(this, "serialListener", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (data) => {
                this.dispatchEvent("serialdata", { data });
            }
        });
        Object.defineProperty(this, "flashing", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "pauseAfterFlash", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "visibilityChangeListener", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: () => {
                if (document.visibilityState === "visible") {
                    // We may not have actually paused when we became hidden due to an in-progress flash.
                    this.pauseAfterFlash = false;
                    if (this.status === device_js_1.ConnectionStatus.Paused) {
                        if (!this.flashing) {
                            this.log("Reconnecting visible tab");
                            // withEnrichedErrors already disconnects and logs on failure.
                            this.connect().catch(() => { });
                        }
                    }
                }
                else {
                    if (!this.unloading && this.status === device_js_1.ConnectionStatus.Connected) {
                        if (!this.flashing) {
                            this.log("Pausing connection for hidden tab");
                            // Transition to PAUSED not DISCONNECTED
                            void this.disconnect(false, device_js_1.ConnectionStatus.Paused);
                        }
                        else {
                            this.log("Scheduling disconnect of hidden tab for after flash");
                            this.pauseAfterFlash = true;
                        }
                    }
                }
            }
        });
        Object.defineProperty(this, "unloading", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "beforeUnloadListener", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: () => {
                // If serial is in progress when the page unloads with V1 DAPLink 0254 or V2 0255
                // then it'll fail to reconnect with mismatched command/response errors.
                // Try hard to disconnect as a workaround.
                // https://github.com/microbit-foundation/python-editor-v3/issues/89
                this.unloading = true;
                void this.stopSerialInternal();
                // The user might stay on the page if they have unsaved changes and there's another beforeunload listener.
                window.addEventListener("focus", () => {
                    const assumePageIsStayingOpenDelay = 1000;
                    setTimeout(() => {
                        if (this.status === device_js_1.ConnectionStatus.Connected) {
                            this.unloading = false;
                            if (this.hasSerialEventListeners()) {
                                void this.startSerialInternal();
                            }
                        }
                    }, assumePageIsStayingOpenDelay);
                }, { once: true });
            }
        });
        Object.defineProperty(this, "logging", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "deviceSelectionMode", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "pauseOnHidden", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "handleDisconnect", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (event) => {
                if (event.device === this.usbDevice) {
                    this.cdcSaturated = false;
                    this.device = undefined;
                    this.usbDevice = undefined;
                    this.setStatus(device_js_1.ConnectionStatus.NoAuthorizedDevice);
                }
            }
        });
        this.logging = options.logging || new logging_js_1.ConsoleLogging();
        this.deviceSelectionMode =
            options.deviceSelectionMode || exports.DeviceSelectionMode.AlwaysAsk;
        this.pauseOnHidden = options.pauseOnHidden ?? true;
    }
    log(v) {
        this.logging.log(v);
    }
    initialize() {
        if (navigator.usb) {
            navigator.usb.addEventListener("disconnect", this.handleDisconnect);
        }
        if (typeof window !== "undefined") {
            window.addEventListener("beforeunload", this.beforeUnloadListener);
            if (this.pauseOnHidden && window.document) {
                window.document.addEventListener("visibilitychange", this.visibilityChangeListener);
            }
        }
        return Promise.resolve();
    }
    checkAvailability() {
        if (!navigator.usb) {
            return Promise.resolve("unsupported");
        }
        return Promise.resolve("available");
    }
    dispose() {
        if (navigator.usb) {
            navigator.usb.removeEventListener("disconnect", this.handleDisconnect);
        }
        if (typeof window !== "undefined") {
            window.removeEventListener("beforeunload", this.beforeUnloadListener);
            if (this.pauseOnHidden && window.document) {
                window.document.removeEventListener("visibilitychange", this.visibilityChangeListener);
            }
        }
    }
    setRequestDeviceExclusionFilters(exclusionFilters) {
        this.exclusionFilters = exclusionFilters;
    }
    async connect(options) {
        await this.withEnrichedErrors(async () => {
            await this.connectInternal(options?.progress);
            return this.status;
        });
    }
    getDeviceId() {
        (0, device_js_1.assertConnected)(this.cachedConnectionInfo);
        return this.cachedConnectionInfo.deviceId;
    }
    getDevice() {
        return this.usbDevice;
    }
    getBoardVersion() {
        (0, device_js_1.assertConnected)(this.cachedConnectionInfo);
        return this.cachedConnectionInfo.boardSerialInfo.id.toBoardVersion();
    }
    async flash(dataSource, options) {
        this.flashing = true;
        try {
            const startTime = new Date().getTime();
            await this.withEnrichedErrors(() => this.flashInternal(dataSource, options));
            this.dispatchEvent("flash");
            const flashTime = new Date().getTime() - startTime;
            this.logging.event({
                type: "WebUSB-time",
                detail: {
                    flashTime,
                },
            });
            this.logging.log("Flash complete");
        }
        finally {
            this.flashing = false;
        }
    }
    async flashInternal(dataSource, options = {}) {
        const partial = options.partial ?? true;
        const progress = rateLimitProgress(options.minimumProgressIncrement ?? 0.0025, options.progress || (() => { }));
        this.log("Stopping serial before flash");
        await this.stopSerialInternal();
        this.log("Reconnecting before flash");
        await this.connectInternal(progress);
        if (!this.device) {
            throw new device_js_1.DeviceError({
                code: "connection-error",
                message: "Must be connected now",
            });
        }
        // Saturate DAPLink's CDC buffers on the first flash after physical
        // connection, but only if someone is listening for serial data.
        // Once saturated, the buffers stay full until physical disconnect.
        if (!this.cdcSaturated && this.hasSerialEventListeners()) {
            // Ensure DAPLink's UART is at 115200 before saturation.
            // V1 DAPLink defaults to 9600 on fresh connection.
            // setBaudrate may reset the target, so reinit SWD afterwards.
            const currentBaud = await this.device.serial.getBaudrate();
            if (currentBaud !== 115200) {
                this.log(`Setting DAPLink baud from ${currentBaud} to 115200`);
                await this.device.serial.setBaudrate(115200);
                await this.device.adi.reinit();
            }
            this.log("Halting target");
            await this.device.cortexM.halt();
            const boardVersion = this.cachedConnectionInfo.boardSerialInfo.id.toBoardVersion();
            await (0, cdc_saturation_js_1.saturateCdcPipeline)(this.device, boardVersion, this.logging);
            this.cdcSaturated = true;
            await this.device.serial.drain();
        }
        // Halt unconditionally — flash needs the target stopped.
        if (!(await this.device.cortexM.isHalted())) {
            this.log("Halting target");
            await this.device.cortexM.halt();
        }
        const { boardSerialInfo, pageSize, numPages } = this.cachedConnectionInfo;
        const boardVersion = boardSerialInfo.id.toBoardVersion();
        const data = await dataSource(boardVersion);
        const flashing = new partial_flashing_js_1.PartialFlashing(this.device, this.logging, boardVersion, pageSize, numPages);
        let wasPartial = false;
        let flashSucceeded = false;
        try {
            if (partial) {
                wasPartial = await flashing.flashAsync(data, progress);
            }
            else {
                await flashing.fullFlashAsync(data, progress);
            }
            flashSucceeded = true;
        }
        finally {
            progress(wasPartial ? device_js_1.ProgressStage.PartialFlashing : device_js_1.ProgressStage.FullFlashing, undefined);
            if (this.pauseAfterFlash) {
                this.log("Disconnecting after flash due to tab visibility");
                this.pauseAfterFlash = false;
                await this.disconnect(false, device_js_1.ConnectionStatus.Paused);
            }
            else {
                // The reset after a partial flash must run even when reinit or
                // restarting serial throws: skipping it leaves a flashed board
                // halted with a dark display while the flash reports success.
                // Errors here are logged and, when the flash itself succeeded,
                // rethrown, so callers can recover instead of declaring a program
                // that never started done.
                let postFlashError;
                try {
                    await this.device.adi.reinit();
                    // Start serial before resetting so we capture startup output.
                    // For full flash FLASH_CLOSE already reset the target, so its
                    // early output accumulates in DAPLink's 512-byte serial ring
                    // buffer until the first read here.
                    if (this.hasSerialEventListeners()) {
                        this.log("Reinstating serial after flash");
                        await this.startSerialInternal();
                    }
                }
                catch (e) {
                    this.log("Post-flash reinit/serial failed: " + String(e));
                    postFlashError = e instanceof Error ? e : new Error(String(e));
                }
                if (wasPartial) {
                    // Partial flash writes pages via SWD without resetting.
                    // Full flash already resets via FLASH_CLOSE.
                    this.log("Resetting micro:bit to run new program");
                    try {
                        await this.device.cortexM.reset();
                    }
                    catch (e) {
                        this.log("Post-flash reset failed: " + String(e));
                        postFlashError =
                            postFlashError ?? (e instanceof Error ? e : new Error(String(e)));
                    }
                }
                // Never mask an error of the flash itself with a cleanup error.
                if (postFlashError && flashSucceeded) {
                    // eslint-disable-next-line no-unsafe-finally
                    throw postFlashError;
                }
            }
        }
    }
    async startSerialInternal() {
        return this.serialStateChangeQueue.add(async () => {
            if (!this.device || this.serialState) {
                return;
            }
            this.log("Starting serial");
            this.serialState = true;
            const serial = this.device.serial;
            const currentBaud = await serial.getBaudrate();
            if (currentBaud !== 115200) {
                // Changing the baud rate causes a micro:bit reset, so only do it if necessary
                await serial.setBaudrate(115200);
            }
            serial
                .startPolling(this.serialListener, 1)
                .then(() => {
                this.log("Finished listening for serial data");
            })
                .catch((e) => {
                this.dispatchEvent("backgrounderror", {
                    error: enrichedError(e),
                    event: "serialdata",
                });
            })
                .finally(() => {
                this.serialState = false;
                // Don't reset when paused — the same program is still running and
                // serial will resume when the tab becomes visible again.
                if (this.status !== device_js_1.ConnectionStatus.Paused) {
                    this.dispatchEvent("serialreset");
                }
            });
        });
    }
    async stopSerialInternal() {
        return this.serialStateChangeQueue.add(() => {
            if (this.device && this.serialState) {
                this.device.serial.stopPolling();
            }
            return Promise.resolve();
        });
    }
    async disconnect(quiet, finalStatus = device_js_1.ConnectionStatus.Disconnected) {
        try {
            if (this.device) {
                await this.stopSerialInternal();
                await this.device.disconnect();
            }
        }
        catch (e) {
            if (!quiet) {
                this.log("Error during disconnection:\r\n" + String(e));
                this.logging.event({
                    type: "WebUSB-error",
                    message: "error-disconnecting",
                });
            }
        }
        finally {
            this.device = undefined;
            this.setStatus(finalStatus);
            if (!quiet) {
                this.logging.log("Disconnection complete");
                this.logging.event({
                    type: "WebUSB-info",
                    message: "disconnected",
                });
            }
        }
    }
    setStatus(newStatus) {
        const previousStatus = this.status;
        this.status = newStatus;
        this.log("USB connection status " + newStatus);
        this.dispatchEvent("status", {
            status: newStatus,
            previousStatus,
        });
    }
    logBoardInfo(info) {
        this.logging.event({
            type: "WebUSB-info",
            message: "connected",
        });
        if (!this.loggedBoardSerialInfo || !this.loggedBoardSerialInfo.eq(info)) {
            this.loggedBoardSerialInfo = info;
            this.logging.event({
                type: "WebUSB-info",
                message: "board-id/" + info.id.toString(),
            });
            this.logging.event({
                type: "WebUSB-info",
                message: "board-family-hic/" + info.familyId + info.hic,
            });
        }
    }
    async withEnrichedErrors(f) {
        try {
            return await f();
        }
        catch (e) {
            if (e instanceof device_js_1.FlashDataError) {
                throw e;
            }
            if (e instanceof device_js_1.DeviceError) {
                throw e;
            }
            // Log error to console for feedback
            this.log("An error occurred whilst attempting to use WebUSB.");
            this.log("Details of the error can be found below, and may be useful when trying to replicate and debug the error.");
            this.log(e);
            // Disconnect from the microbit.
            // Any new connection reallocates all the internals.
            // Use the top-level API so any listeners reflect that we're disconnected.
            await this.disconnect(true);
            const enriched = enrichedError(e);
            // Sanitise error message, replace all special chars with '-', if last char is '-' remove it
            const errorMessage = e instanceof Error
                ? e.message.replace(/\W+/g, "-").replace(/\W$/, "").toLowerCase()
                : "";
            this.logging.event({
                type: "WebUSB-error",
                message: String(e.code) + "/" + errorMessage,
            });
            throw enriched;
        }
    }
    serialWrite(data) {
        (0, device_js_1.assertConnected)(this.device);
        const device = this.device;
        return this.withEnrichedErrors(async () => {
            // WebUSB packets are 64 bytes with a two byte header.
            // https://github.com/microbit-foundation/python-editor-v3/issues/215
            const maxSerialWrite = 62;
            let start = 0;
            while (start < data.length) {
                const end = Math.min(start + maxSerialWrite, data.length);
                const chunkData = data.slice(start, end);
                await device.serial.write(chunkData);
                start = end;
            }
        });
    }
    async softwareReset() {
        (0, device_js_1.assertConnected)(this.device);
        const device = this.device;
        return this.serialStateChangeQueue.add(async () => await device.cortexM.softwareReset());
    }
    async clearDevice() {
        await this.disconnect();
        this.usbDevice = undefined;
        this.cachedConnectionInfo = undefined;
        this.cdcSaturated = false;
        this.setStatus(device_js_1.ConnectionStatus.NoAuthorizedDevice);
    }
    async connectInternal(progress) {
        const reportProgress = progress ?? (() => { });
        reportProgress(device_js_1.ProgressStage.Initializing);
        (0, availability_js_1.throwIfUnavailable)(await this.checkAvailability());
        if (!this.device && this.usbDevice) {
            reportProgress(device_js_1.ProgressStage.Connecting);
            this.device = new device_wrapper_js_1.USBDeviceWrapper(this.usbDevice, this.logging);
            this.cachedConnectionInfo = await (0, async_util_js_1.withTimeout)(this.device.reconnect(), 10_000);
        }
        else if (!this.device) {
            await this.connectWithOtherDevice(reportProgress);
        }
        else {
            reportProgress(device_js_1.ProgressStage.Connecting);
            this.cachedConnectionInfo = await (0, async_util_js_1.withTimeout)(this.device.reconnect(), 10_000);
        }
        this.logBoardInfo(this.cachedConnectionInfo.boardSerialInfo);
        if (this.hasSerialEventListeners() && !this.flashing) {
            void this.startSerialInternal();
        }
        this.setStatus(device_js_1.ConnectionStatus.Connected);
    }
    async connectWithOtherDevice(progress) {
        if (this.deviceSelectionMode === exports.DeviceSelectionMode.UseAnyAllowed) {
            await this.attemptConnectAllowedDevices();
        }
        if (!this.device) {
            progress(device_js_1.ProgressStage.FindingDevice);
            this.usbDevice = await this.chooseDevice();
            progress(device_js_1.ProgressStage.Connecting);
            this.device = new device_wrapper_js_1.USBDeviceWrapper(this.usbDevice, this.logging);
            this.cachedConnectionInfo = await (0, async_util_js_1.withTimeout)(this.device.reconnect(), 10_000);
        }
    }
    // Based on: https://github.com/microsoft/pxt/blob/ab97a2422879824c730f009b15d4bf446b0e8547/pxtlib/webusb.ts#L361
    async attemptConnectAllowedDevices() {
        const pairedDevices = await this.getFilteredAllowedDevices();
        for (const usbDevice of pairedDevices) {
            const device = await this.attemptDeviceConnection(usbDevice);
            if (device) {
                this.usbDevice = usbDevice;
                this.device = device;
                return;
            }
        }
    }
    // Based on: https://github.com/microsoft/pxt/blob/ab97a2422879824c730f009b15d4bf446b0e8547/pxtlib/webusb.ts#L530
    async getFilteredAllowedDevices() {
        this.log("Retrieving previously paired USB devices");
        const devices = await navigator.usb?.getDevices();
        if (devices === undefined) {
            return [];
        }
        const filteredDevices = devices.filter((device) => (0, exports.applyDeviceFilters)(device, defaultFilters, this.exclusionFilters ?? []));
        return filteredDevices;
    }
    async attemptDeviceConnection(usbDevice) {
        this.log(`Attempting connection to: ${usbDevice.manufacturerName} ${usbDevice.productName}`);
        this.log(`Serial number: ${usbDevice.serialNumber}`);
        const device = new device_wrapper_js_1.USBDeviceWrapper(usbDevice, this.logging);
        this.cachedConnectionInfo = await (0, async_util_js_1.withTimeout)(device.reconnect(), 10_000);
        return device;
    }
    async chooseDevice() {
        this.dispatchEvent("beforerequestdevice");
        try {
            this.usbDevice = await navigator.usb.requestDevice({
                exclusionFilters: this.exclusionFilters,
                filters: defaultFilters,
            });
        }
        finally {
            this.dispatchEvent("afterrequestdevice");
        }
        return this.usbDevice;
    }
    eventActivated(type) {
        switch (type) {
            case "serialdata": {
                // Prevent starting serial when flashing. We'll reinstate later.
                if (!this.flashing) {
                    void this.startSerialInternal();
                }
                break;
            }
        }
    }
    eventDeactivated(type) {
        switch (type) {
            case "serialdata": {
                void this.stopSerialInternal();
                break;
            }
        }
    }
    hasSerialEventListeners() {
        return this.getActiveEvents().includes("serialdata");
    }
}
/**
 * Applying WebUSB device filter. Exported for testing.
 * Based on: https://wicg.github.io/webusb/#enumeration
 */
const applyDeviceFilters = (device, filters, exclusionFilters) => {
    return ((filters.length === 0 ||
        filters.some((filter) => matchFilter(device, filter))) &&
        (exclusionFilters.length === 0 ||
            exclusionFilters.every((filter) => !matchFilter(device, filter))));
};
exports.applyDeviceFilters = applyDeviceFilters;
const matchFilter = (device, filter) => {
    if (filter.vendorId && device.vendorId !== filter.vendorId) {
        return false;
    }
    if (filter.productId && device.productId !== filter.productId) {
        return false;
    }
    if (filter.serialNumber && device.serialNumber !== filter.serialNumber) {
        return false;
    }
    return hasMatchingInterface(device, filter);
};
const hasMatchingInterface = (device, filter) => {
    if (filter.classCode === undefined &&
        filter.subclassCode === undefined &&
        filter.protocolCode === undefined) {
        return true;
    }
    if (!device.configuration?.interfaces) {
        return false;
    }
    return device.configuration.interfaces.some((configInterface) => {
        return configInterface.alternates?.some((alternate) => {
            const classCodeNotMatch = filter.classCode !== undefined &&
                alternate.interfaceClass !== filter.classCode;
            const subClassCodeNotMatch = filter.subclassCode !== undefined &&
                alternate.interfaceSubclass !== filter.subclassCode;
            const protocolCodeNotMatch = filter.protocolCode !== undefined &&
                alternate.interfaceProtocol !== filter.protocolCode;
            return (!classCodeNotMatch || !subClassCodeNotMatch || !protocolCodeNotMatch);
        });
    });
};
const enrichedError = (err) => {
    if (err instanceof device_js_1.DeviceError) {
        return err;
    }
    if (err instanceof Error) {
        // Match Chromium WebUSB DOMException messages for user-friendly error codes.
        // These are hardcoded English strings in Chromium (not localized).
        // https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/modules/webusb/usb.cc
        if (/No device selected/.test(err.message)) {
            return new device_js_1.DeviceError({
                code: "no-device-selected",
                message: err.message,
                cause: err,
            });
        }
        // https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/modules/webusb/usb_device.cc
        if (/Unable to claim interface/.test(err.message)) {
            return new device_js_1.DeviceError({
                code: "device-in-use",
                message: err.message,
                cause: err,
            });
        }
        if (/The device was disconnected/.test(err.message)) {
            return new device_js_1.DeviceError({
                code: "device-disconnected",
                message: err.message,
                cause: err,
            });
        }
    }
    return new device_js_1.DeviceError({
        code: "connection-error",
        message: err instanceof Error ? err.message : String(err),
        cause: err,
    });
};
const rateLimitProgress = (minimumProgressIncrement, callback) => {
    let lastCallValue = -1;
    let lastStage;
    return (stage, value) => {
        if (lastStage !== stage ||
            value === undefined ||
            value === 0 ||
            value === 1 ||
            value >= lastCallValue + minimumProgressIncrement) {
            lastStage = stage;
            lastCallValue = value ?? -1;
            callback(stage, value);
        }
    };
};
//# sourceMappingURL=connection.js.map