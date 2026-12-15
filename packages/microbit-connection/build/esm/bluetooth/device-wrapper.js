/**
 * (c) 2023, Center for Computational Thinking and Design at Aarhus University and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { BleClient, } from "@capacitor-community/bluetooth-le";
import { Capacitor } from "@capacitor/core";
import { DisconnectError, disconnectErrorCallback, TimeoutError, timeoutErrorAfter, } from "../async-util.js";
import { DeviceError, ProgressStage, } from "../device.js";
import { ConsoleLogging } from "../logging.js";
import { DefaultDeviceBondState, } from "./device-bond-state.js";
import { profile } from "./profile.js";
import { AccelerometerService } from "./services/accelerometer-service.js";
import { ButtonService } from "./services/button-service.js";
import { DeviceInformationService } from "./services/device-information-service.js";
import { EventService } from "./services/event-service.js";
import { IoPinService } from "./services/io-pin-service.js";
import { LedService } from "./services/led-service.js";
import { MagnetometerService } from "./services/magnetometer-service.js";
import { MicroBitMode, PartialFlashingService, } from "./services/partial-flashing-service.js";
import { TemperatureService } from "./services/temperature-service.js";
import { UARTService } from "./services/uart-service.js";
/**
 * The @capacitor-community/bluetooth-le plugin throws this message when
 * a characteristic UUID is not found in the device's GATT table.
 */
export const isCharacteristicNotFoundError = (e) => e instanceof Error && e.message === "Characteristic not found.";
export const bondingTimeoutInMs = 40_000;
export const connectTimeoutInMs = 10_000;
export const scanningTimeoutInMs = 10_000;
export const isAndroid = () => Capacitor.getPlatform() === "android";
export class BluetoothDeviceWrapper {
    constructor(bleDevice, logging = new ConsoleLogging(), deviceBondState = new DefaultDeviceBondState(), dispatchTypedEvent, currentEvents, callbacks) {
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
        this.accelerometer = new AccelerometerService(bleDevice.deviceId, dispatchTypedEvent);
        this.buttons = new ButtonService(bleDevice.deviceId, dispatchTypedEvent);
        this.deviceInformation = new DeviceInformationService(bleDevice.deviceId);
        this.events = new EventService(bleDevice.deviceId, dispatchTypedEvent, () => this.boardVersion);
        this.ioPin = new IoPinService(bleDevice.deviceId, dispatchTypedEvent);
        this.led = new LedService(bleDevice.deviceId);
        this.magnetometer = new MagnetometerService(bleDevice.deviceId, dispatchTypedEvent);
        this.temperature = new TemperatureService(bleDevice.deviceId, dispatchTypedEvent);
        this.uart = new UARTService(bleDevice.deviceId, dispatchTypedEvent);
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
            if (Capacitor.isNativePlatform() && bondMode !== "none") {
                const isBonded = this.deviceBondState.isBonded(this.bleDevice.deviceId);
                await this.connectHandlingBond(progress, isBonded ?? false, bondMode);
                this.setBonded(true);
                // We need this on Android for reconnecting after DFU.
                await BleClient.discoverServices(this.bleDevice.deviceId);
            }
            else {
                progress(ProgressStage.Connecting);
                await this.connectInternal();
            }
            await this.getBoardVersion();
            const events = this.currentEvents();
            const services = await BleClient.getServices(this.bleDevice.deviceId);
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
            if (e instanceof DeviceError) {
                throw e;
            }
            this.setBonded(false);
            if (
            // Error thrown in iOS only.
            e instanceof Error &&
                e.message === "Peer removed pairing information") {
                throw new DeviceError({
                    code: "pairing-information-lost",
                    message: e.message,
                    cause: e,
                });
            }
            throw new DeviceError({
                code: "connection-error",
                message: e instanceof Error ? e.message : String(e),
                cause: e,
            });
        }
    }
    async connectInternal() {
        this.waitingForDisconnectEventCallbacks.length = 0;
        await BleClient.connect(this.bleDevice.deviceId, this.handleDisconnectEvent, {
            timeout: connectTimeoutInMs,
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
                await BleClient.disconnect(this.bleDevice.deviceId);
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
        await this.raceDisconnectAndTimeout(BleClient.startNotifications(this.bleDevice.deviceId, serviceId, characteristicId, (value) => {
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
        await BleClient.stopNotifications(this.bleDevice.deviceId, serviceId, characteristicId);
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
            await BleClient.writeWithoutResponse(this.bleDevice.deviceId, serviceId, characteristicId, value);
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
                timeoutErrorAfter(timeout),
            ]);
        }
        catch (e) {
            if (!(e instanceof DisconnectError)) {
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
            throw new DisconnectError();
        }
        const actionName = options.actionName ?? "action";
        const errorOnDisconnectPromise = this.disconnectErrorPromise(actionName);
        return await Promise.race([
            promise,
            errorOnDisconnectPromise,
            ...(options.timeout ? [timeoutErrorAfter(options.timeout)] : []),
        ]);
    }
    disconnectErrorPromise(actionName) {
        const { promise, callback } = disconnectErrorCallback(`Disconnected during ${actionName}`);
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
        progress(ProgressStage.CheckingBond);
        const startTime = Date.now();
        const maybeJustBonded = await this.bondConnectDeviceInternal(isAlreadyIosBonded);
        if (maybeJustBonded) {
            // If we did just bond then the device disconnects after 2_000 and then
            // resets after a further 13_000 In future we'd like a firmware change
            // that means it doesn't reset when partial flashing is in progress.
            this.log(isAndroid() ? "New bond" : "Potential new bond");
            // On Android with micro:bit V1 we don't see this disconnect (just the 15s
            // reboot) so we hit the timeout and then continue to reset into pairing
            // mode.
            // TODO: document what happens with iOS micro:bit V1 in the new bond case.
            try {
                await this.waitForDisconnect(3000);
            }
            catch (e) {
                if (e instanceof TimeoutError) {
                    this.log("No disconnect after bond, assuming connection is stable");
                    if (!isAndroid()) {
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
                    ? MicroBitMode.Pairing
                    : MicroBitMode.Application;
                progress(ProgressStage.ResettingDevice);
                this.log(`Resetting to ${bondMode} mode`);
                const pf = new PartialFlashingService(this);
                await pf.resetToMode(targetMode);
                await this.waitForDisconnect(10_000);
                progress(ProgressStage.Connecting);
                await this.connectInternal();
            }
            catch (e) {
                if (isCharacteristicNotFoundError(e)) {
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
        if (isAndroid()) {
            let justBonded = false;
            // This gets us a nicer pairing dialog than just going straight for the characteristic.
            if (!(await BleClient.isBonded(deviceId))) {
                await BleClient.createBond(deviceId, { timeout: bondingTimeoutInMs });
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
                await this.triggerIosPairing({ timeout: bondingTimeoutInMs });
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
            const pf = new PartialFlashingService(this);
            await pf.startNotifications(options);
            await pf.stopNotifications();
            return;
        }
        catch (e) {
            if (!isCharacteristicNotFoundError(e)) {
                throw e;
            }
            this.log("PF characteristic not found for pairing trigger, trying Secure DFU");
        }
        // 2. Nordic Secure DFU buttonless notifications (V2 without PF)
        try {
            await BleClient.startNotifications(deviceId, profile.nordicSecureDfu.id, profile.nordicSecureDfu.characteristics.buttonless.id, () => { }, options);
            await BleClient.stopNotifications(deviceId, profile.nordicSecureDfu.id, profile.nordicSecureDfu.characteristics.buttonless.id);
            return;
        }
        catch (e) {
            if (!isCharacteristicNotFoundError(e)) {
                throw e;
            }
            this.log("Secure DFU characteristic not found for pairing trigger, trying DFU control");
        }
        // 3. micro:bit DFU control read (V1 without PF)
        try {
            await BleClient.read(deviceId, profile.dfuControl.id, profile.dfuControl.characteristics.control.id, options);
        }
        catch (e) {
            if (!isCharacteristicNotFoundError(e)) {
                throw e;
            }
            this.log("No suitable characteristic found to trigger pairing");
        }
    }
}
//# sourceMappingURL=device-wrapper.js.map