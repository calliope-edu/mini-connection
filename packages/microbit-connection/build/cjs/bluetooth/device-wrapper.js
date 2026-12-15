"use strict";
/**
 * (c) 2023, Center for Computational Thinking and Design at Aarhus University and contributors
 *
 * SPDX-License-Identifier: MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.BluetoothDeviceWrapper = exports.isAndroid = exports.scanningTimeoutInMs = exports.connectTimeoutInMs = exports.bondingTimeoutInMs = exports.isCharacteristicNotFoundError = void 0;
const bluetooth_le_1 = require("@capacitor-community/bluetooth-le");
const core_1 = require("@capacitor/core");
const async_util_js_1 = require("../async-util.js");
const device_js_1 = require("../device.js");
const logging_js_1 = require("../logging.js");
const device_bond_state_js_1 = require("./device-bond-state.js");
const profile_js_1 = require("./profile.js");
const accelerometer_service_js_1 = require("./services/accelerometer-service.js");
const button_service_js_1 = require("./services/button-service.js");
const device_information_service_js_1 = require("./services/device-information-service.js");
const event_service_js_1 = require("./services/event-service.js");
const io_pin_service_js_1 = require("./services/io-pin-service.js");
const led_service_js_1 = require("./services/led-service.js");
const magnetometer_service_js_1 = require("./services/magnetometer-service.js");
const partial_flashing_service_js_1 = require("./services/partial-flashing-service.js");
const temperature_service_js_1 = require("./services/temperature-service.js");
const uart_service_js_1 = require("./services/uart-service.js");
/**
 * The @capacitor-community/bluetooth-le plugin throws this message when
 * a characteristic UUID is not found in the device's GATT table.
 */
const isCharacteristicNotFoundError = (e) => e instanceof Error && e.message === "Characteristic not found.";
exports.isCharacteristicNotFoundError = isCharacteristicNotFoundError;
exports.bondingTimeoutInMs = 40_000;
exports.connectTimeoutInMs = 10_000;
exports.scanningTimeoutInMs = 10_000;
const isAndroid = () => core_1.Capacitor.getPlatform() === "android";
exports.isAndroid = isAndroid;
class BluetoothDeviceWrapper {
    constructor(bleDevice, logging = new logging_js_1.ConsoleLogging(), deviceBondState = new device_bond_state_js_1.DefaultDeviceBondState(), dispatchTypedEvent, currentEvents, callbacks) {
        Object.defineProperty(this, "bleDevice", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: bleDevice
        });
        Object.defineProperty(this, "logging", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: logging
        });
        Object.defineProperty(this, "deviceBondState", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: deviceBondState
        });
        Object.defineProperty(this, "currentEvents", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: currentEvents
        });
        Object.defineProperty(this, "callbacks", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: callbacks
        });
        Object.defineProperty(this, "connected", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        // Only updated after the full connection flow completes not during bond handling.
        Object.defineProperty(this, "serviceIds", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Set()
        });
        Object.defineProperty(this, "accelerometer", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "buttons", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "deviceInformation", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "events", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "ioPin", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "led", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "magnetometer", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "temperature", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "uart", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Only defined after connection.
         */
        Object.defineProperty(this, "boardVersion", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "services", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "waitingForDisconnectEventCallbacks", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: []
        });
        Object.defineProperty(this, "internalNotificationListeners", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Map()
        });
        Object.defineProperty(this, "handleDisconnectEvent", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: () => {
                this.waitingForDisconnectEventCallbacks.forEach((cb) => cb());
                this.waitingForDisconnectEventCallbacks.length = 0;
                this.connected = false;
                this.callbacks.onDisconnect();
            }
        });
        this.accelerometer = new accelerometer_service_js_1.AccelerometerService(bleDevice.deviceId, dispatchTypedEvent);
        this.buttons = new button_service_js_1.ButtonService(bleDevice.deviceId, dispatchTypedEvent);
        this.deviceInformation = new device_information_service_js_1.DeviceInformationService(bleDevice.deviceId);
        this.events = new event_service_js_1.EventService(bleDevice.deviceId, dispatchTypedEvent, () => this.boardVersion);
        this.ioPin = new io_pin_service_js_1.IoPinService(bleDevice.deviceId, dispatchTypedEvent);
        this.led = new led_service_js_1.LedService(bleDevice.deviceId);
        this.magnetometer = new magnetometer_service_js_1.MagnetometerService(bleDevice.deviceId, dispatchTypedEvent);
        this.temperature = new temperature_service_js_1.TemperatureService(bleDevice.deviceId, dispatchTypedEvent);
        this.uart = new uart_service_js_1.UARTService(bleDevice.deviceId, dispatchTypedEvent);
        this.services = [
            this.accelerometer,
            this.buttons,
            this.events,
            this.ioPin,
            this.led,
            this.magnetometer,
            this.temperature,
            this.uart,
        ];
    }
    setBonded(isBonded) {
        this.deviceBondState.setBonded(this.bleDevice.deviceId, isBonded);
    }
    async connect(options) {
        const progress = options?.progress ?? (() => { });
        this.logging.event({
            type: "Connect",
            message: "Bluetooth connect start",
        });
        this.callbacks.onConnecting();
        const bondMode = options?.bondMode ?? "pairing";
        try {
            if (core_1.Capacitor.isNativePlatform() && bondMode !== "none") {
                const isBonded = this.deviceBondState.isBonded(this.bleDevice.deviceId);
                await this.connectHandlingBond(progress, isBonded ?? false, bondMode);
                this.setBonded(true);
                // We need this on Android for reconnecting after DFU.
                await bluetooth_le_1.BleClient.discoverServices(this.bleDevice.deviceId);
            }
            else {
                progress(device_js_1.ProgressStage.Connecting);
                await this.connectInternal();
            }
            await this.getBoardVersion();
            const events = this.currentEvents();
            const services = await bluetooth_le_1.BleClient.getServices(this.bleDevice.deviceId);
            this.serviceIds = new Set(services.map((s) => s.uuid));
            this.logging.log(`Starting notifications for current events ${events.join(", ")}`);
            events.forEach((e) => this.startNotifications(e));
            this.logging.event({
                type: "Connect",
                message: "Bluetooth connect success",
            });
            this.callbacks.onSuccess();
        }
        catch (e) {
            this.logging.error("Bluetooth connect error", e);
            this.logging.event({
                type: "Connect",
                message: "Bluetooth connect failed",
            });
            await this.disconnectInternal(false);
            this.callbacks.onDisconnect();
            if (e instanceof device_js_1.DeviceError) {
                throw e;
            }
            this.setBonded(false);
            if (
            // Error thrown in iOS only.
            e instanceof Error &&
                e.message === "Peer removed pairing information") {
                throw new device_js_1.DeviceError({
                    code: "pairing-information-lost",
                    message: e.message,
                    cause: e,
                });
            }
            throw new device_js_1.DeviceError({
                code: "connection-error",
                message: e instanceof Error ? e.message : String(e),
                cause: e,
            });
        }
    }
    async connectInternal() {
        this.waitingForDisconnectEventCallbacks.length = 0;
        await bluetooth_le_1.BleClient.connect(this.bleDevice.deviceId, this.handleDisconnectEvent, {
            timeout: exports.connectTimeoutInMs,
        });
        this.connected = true;
    }
    async disconnect() {
        return this.disconnectInternal(true);
    }
    async disconnectInternal(userTriggered) {
        this.logging.log(`Bluetooth disconnect ${userTriggered ? "(user triggered)" : "(programmatic)"}`);
        try {
            if (this.connected) {
                await bluetooth_le_1.BleClient.disconnect(this.bleDevice.deviceId);
            }
        }
        catch (e) {
            this.logging.error("Bluetooth GATT disconnect error (ignored)", e);
            // We might have already lost the connection.
        }
    }
    async getBoardVersion() {
        // We read this when we connect and it won't change.
        if (this.boardVersion) {
            return this.boardVersion;
        }
        this.boardVersion = await this.deviceInformation.getBoardVersion();
        return this.boardVersion;
    }
    async startNotifications(type) {
        await this.getServicesForEvent(type)?.startNotifications(type);
    }
    async stopNotifications(type) {
        await this.getServicesForEvent(type)?.stopNotifications(type);
    }
    getServicesForEvent(type) {
        return this.services.find((s) => this.serviceIds.has(s.uuid) && s.getRelevantEvents().includes(type));
    }
    async startInternalNotifications(serviceId, characteristicId, options) {
        const key = this.getNotificationKey(serviceId, characteristicId);
        await this.raceDisconnectAndTimeout(bluetooth_le_1.BleClient.startNotifications(this.bleDevice.deviceId, serviceId, characteristicId, (value) => {
            const bytes = new Uint8Array(value.buffer);
            // Notify all registered callbacks.
            this.internalNotificationListeners
                .get(key)
                ?.forEach((cb) => cb(bytes));
        }, options), { actionName: "start notifications" });
    }
    subscribe(serviceId, characteristicId, callback) {
        const key = this.getNotificationKey(serviceId, characteristicId);
        if (!this.internalNotificationListeners.has(key)) {
            this.internalNotificationListeners.set(key, new Set());
        }
        this.internalNotificationListeners.get(key).add(callback);
    }
    unsubscribe(serviceId, characteristicId, callback) {
        const key = this.getNotificationKey(serviceId, characteristicId);
        this.internalNotificationListeners.get(key)?.delete(callback);
    }
    async stopInternalNotifications(serviceId, characteristicId) {
        await bluetooth_le_1.BleClient.stopNotifications(this.bleDevice.deviceId, serviceId, characteristicId);
        const key = this.getNotificationKey(serviceId, characteristicId);
        this.internalNotificationListeners.delete(key);
    }
    /**
     * Write to characteristic and wait for a notification response.
     *
     * It is the responsibility of the caller to have started notifications
     * for the characteristic.
     */
    async writeForNotification(serviceId, characteristicId, value, notificationId, isFinalNotification = () => true) {
        let notificationListener;
        const notificationPromise = new Promise((resolve) => {
            notificationListener = (bytes) => {
                if (bytes[0] === notificationId && isFinalNotification(bytes)) {
                    resolve(bytes);
                }
            };
            this.subscribe(serviceId, characteristicId, notificationListener);
        });
        try {
            await bluetooth_le_1.BleClient.writeWithoutResponse(this.bleDevice.deviceId, serviceId, characteristicId, value);
            return await this.raceDisconnectAndTimeout(notificationPromise, {
                timeout: 3_000,
                actionName: "flash notification wait",
            });
        }
        finally {
            if (notificationListener) {
                this.unsubscribe(serviceId, characteristicId, notificationListener);
            }
        }
    }
    async waitForDisconnect(timeout) {
        if (!this.connected) {
            this.log("Waiting for disconnect but not connected");
            return;
        }
        this.log(`Waiting for disconnect (timeout ${timeout})`);
        try {
            await Promise.race([
                this.disconnectErrorPromise("wait"),
                (0, async_util_js_1.timeoutErrorAfter)(timeout),
            ]);
        }
        catch (e) {
            if (!(e instanceof async_util_js_1.DisconnectError)) {
                throw e;
            }
        }
    }
    /**
     * Suitable for running a series of BLE interactions with an overall timeout
     * and general disconnection
     */
    async raceDisconnectAndTimeout(promise, options = {}) {
        if (!this.connected) {
            throw new async_util_js_1.DisconnectError();
        }
        const actionName = options.actionName ?? "action";
        const errorOnDisconnectPromise = this.disconnectErrorPromise(actionName);
        return await Promise.race([
            promise,
            errorOnDisconnectPromise,
            ...(options.timeout ? [(0, async_util_js_1.timeoutErrorAfter)(options.timeout)] : []),
        ]);
    }
    disconnectErrorPromise(actionName) {
        const { promise, callback } = (0, async_util_js_1.disconnectErrorCallback)(`Disconnected during ${actionName}`);
        this.waitingForDisconnectEventCallbacks.push(callback);
        return promise;
    }
    event(event) {
        this.logging.event(event);
    }
    log(message) {
        this.logging.log(message);
    }
    error(message, e) {
        this.logging.error(message, e);
    }
    getNotificationKey(serviceId, characteristicId) {
        return `${serviceId}:${characteristicId}`;
    }
    /**
     * Bonds with device and handles the post-bond device state only returning
     * when we can reattempt a connection with the device.
     */
    async connectHandlingBond(progress, isAlreadyIosBonded, bondMode) {
        progress(device_js_1.ProgressStage.CheckingBond);
        const startTime = Date.now();
        const maybeJustBonded = await this.bondConnectDeviceInternal(isAlreadyIosBonded);
        if (maybeJustBonded) {
            // If we did just bond then the device disconnects after 2_000 and then
            // resets after a further 13_000 In future we'd like a firmware change
            // that means it doesn't reset when partial flashing is in progress.
            this.log((0, exports.isAndroid)() ? "New bond" : "Potential new bond");
            // On Android with micro:bit V1 we don't see this disconnect (just the 15s
            // reboot) so we hit the timeout and then continue to reset into pairing
            // mode.
            // TODO: document what happens with iOS micro:bit V1 in the new bond case.
            try {
                await this.waitForDisconnect(3000);
            }
            catch (e) {
                if (e instanceof async_util_js_1.TimeoutError) {
                    this.log("No disconnect after bond, assuming connection is stable");
                    if (!(0, exports.isAndroid)()) {
                        // We never knew for sure whether this was a new bond. Assume we
                        // were already bonded on the basis we didn't get disconnected.
                        return;
                    }
                }
                else {
                    throw e;
                }
            }
            await this.connectInternal();
            try {
                const targetMode = bondMode === "pairing"
                    ? partial_flashing_service_js_1.MicroBitMode.Pairing
                    : partial_flashing_service_js_1.MicroBitMode.Application;
                progress(device_js_1.ProgressStage.ResettingDevice);
                this.log(`Resetting to ${bondMode} mode`);
                const pf = new partial_flashing_service_js_1.PartialFlashingService(this);
                await pf.resetToMode(targetMode);
                await this.waitForDisconnect(10_000);
                progress(device_js_1.ProgressStage.Connecting);
                await this.connectInternal();
            }
            catch (e) {
                if ((0, exports.isCharacteristicNotFoundError)(e)) {
                    this.log("Partial flashing characteristic not found, skipping reset.");
                }
                else {
                    throw e;
                }
            }
        }
        this.log(`Connection ready; took ${Date.now() - startTime}`);
    }
    async bondConnectDeviceInternal(isAlreadyIosBonded) {
        const { deviceId } = this.bleDevice;
        if ((0, exports.isAndroid)()) {
            let justBonded = false;
            // This gets us a nicer pairing dialog than just going straight for the characteristic.
            if (!(await bluetooth_le_1.BleClient.isBonded(deviceId))) {
                await bluetooth_le_1.BleClient.createBond(deviceId, { timeout: exports.bondingTimeoutInMs });
                justBonded = true;
            }
            await this.connectInternal();
            return justBonded;
        }
        else {
            // Long timeout as this is the point that the pairing dialog will show.
            // If this responds very quickly maybe we could assume there was a bond?
            // At the moment we always do the disconnect dance so subsequent code will
            // need to call startNotifications again. We need to be connected to
            // startNotifications.
            await this.connectInternal();
            if (!isAlreadyIosBonded) {
                await this.triggerIosPairing({ timeout: exports.bondingTimeoutInMs });
            }
            return !isAlreadyIosBonded;
        }
    }
    /**
     * On iOS, accessing an encrypted characteristic triggers the pairing dialog.
     * Try each candidate characteristic in turn until one succeeds. The error is
     * fast (local GATT cache lookup) so there's no meaningful delay from retries.
     */
    async triggerIosPairing(options) {
        const { deviceId } = this.bleDevice;
        // 1. Partial flashing notifications (most common case)
        try {
            const pf = new partial_flashing_service_js_1.PartialFlashingService(this);
            await pf.startNotifications(options);
            await pf.stopNotifications();
            return;
        }
        catch (e) {
            if (!(0, exports.isCharacteristicNotFoundError)(e)) {
                throw e;
            }
            this.log("PF characteristic not found for pairing trigger, trying Secure DFU");
        }
        // 2. Nordic Secure DFU buttonless notifications (V2 without PF)
        try {
            await bluetooth_le_1.BleClient.startNotifications(deviceId, profile_js_1.profile.nordicSecureDfu.id, profile_js_1.profile.nordicSecureDfu.characteristics.buttonless.id, () => { }, options);
            await bluetooth_le_1.BleClient.stopNotifications(deviceId, profile_js_1.profile.nordicSecureDfu.id, profile_js_1.profile.nordicSecureDfu.characteristics.buttonless.id);
            return;
        }
        catch (e) {
            if (!(0, exports.isCharacteristicNotFoundError)(e)) {
                throw e;
            }
            this.log("Secure DFU characteristic not found for pairing trigger, trying DFU control");
        }
        // 3. micro:bit DFU control read (V1 without PF)
        try {
            await bluetooth_le_1.BleClient.read(deviceId, profile_js_1.profile.dfuControl.id, profile_js_1.profile.dfuControl.characteristics.control.id, options);
        }
        catch (e) {
            if (!(0, exports.isCharacteristicNotFoundError)(e)) {
                throw e;
            }
            this.log("No suitable characteristic found to trigger pairing");
        }
    }
}
exports.BluetoothDeviceWrapper = BluetoothDeviceWrapper;
//# sourceMappingURL=device-wrapper.js.map