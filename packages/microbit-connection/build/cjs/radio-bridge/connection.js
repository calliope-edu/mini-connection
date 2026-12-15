"use strict";
/**
 * (c) 2023, Center for Computational Thinking and Design at Aarhus University and contributors
 *
 * SPDX-License-Identifier: MIT
 */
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRadioBridgeConnection = void 0;
const async_util_js_1 = require("../async-util.js");
const device_js_1 = require("../device.js");
const events_js_1 = require("../events.js");
const logging_js_1 = require("../logging.js");
const service_events_js_1 = require("../service-events.js");
const protocol = __importStar(require("./serial-protocol.js"));
const connectTimeoutDuration = 10_000;
/**
 * A radio bridge connection factory.
 *
 * @experimental See {@link MicrobitRadioBridgeConnection} for limitations.
 */
const createRadioBridgeConnection = (delegate, options) => new MicrobitRadioBridgeConnectionImpl(delegate, options);
exports.createRadioBridgeConnection = createRadioBridgeConnection;
/**
 * Wraps around a USB connection to implement a subset of services over a serial protocol.
 *
 * When it connects/disconnects it affects the delegate connection.
 */
class MicrobitRadioBridgeConnectionImpl extends events_js_1.TypedEventTarget {
    constructor(delegate, options) {
        super();
        Object.defineProperty(this, "delegate", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: delegate
        });
        Object.defineProperty(this, "type", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: "radio-bridge"
        });
        Object.defineProperty(this, "status", {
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
        Object.defineProperty(this, "serialSession", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "remoteDeviceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "disconnectPromise", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "serialSessionOpen", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "delegateStatusListener", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (e) => {
                const currentStatus = this.status;
                if (e.status !== device_js_1.ConnectionStatus.Connected) {
                    this.setStatus(e.status);
                    // Don't dispose the serial session when PAUSED - USB is temporarily
                    // unavailable due to tab visibility, but we'll reconnect when visible.
                    // Attempting dispose would fail anyway since USB is disconnected.
                    if (e.status === device_js_1.ConnectionStatus.Paused) {
                        // Clear timestamp so stale values don't trigger reconnection when resuming.
                        this.serialSession?.clearLastReceivedTimestamp();
                    }
                    else if (this.serialSessionOpen) {
                        // If the session is already closed we don't need to dispose.
                        void this.serialSession?.dispose();
                    }
                }
                else {
                    this.status = device_js_1.ConnectionStatus.Disconnected;
                    // Reconnect the serial session if we were previously paused.
                    // PAUSED means the USB connection was temporarily suspended due to tab
                    // visibility, and now the tab is visible again so we should reconnect.
                    const shouldReconnect = currentStatus === device_js_1.ConnectionStatus.Paused;
                    if (shouldReconnect && this.serialSessionOpen) {
                        void this.serialSession?.connect();
                    }
                }
            }
        });
        this.logging = options?.logging ?? new logging_js_1.ConsoleLogging();
        this.status = this.statusFromDelegate();
    }
    getBoardVersion() {
        return this.delegate.getBoardVersion();
    }
    serialWrite(data) {
        return this.delegate.serialWrite(data);
    }
    async initialize() {
        await this.delegate.initialize();
        this.setStatus(this.statusFromDelegate());
        this.delegate.addEventListener("status", this.delegateStatusListener);
    }
    async checkAvailability() {
        return this.delegate.checkAvailability();
    }
    dispose() {
        this.delegate.removeEventListener("status", this.delegateStatusListener);
        this.delegate.dispose();
    }
    clearDevice() {
        void this.delegate.clearDevice();
    }
    setRemoteDeviceId(remoteDeviceId) {
        this.remoteDeviceId = remoteDeviceId;
    }
    async connect() {
        if (this.disconnectPromise) {
            await this.disconnectPromise;
        }
        // TODO: previously this skipped overlapping connect attempts but that seems awkward
        // can we... just not do that? or wait?
        if (this.remoteDeviceId === undefined) {
            throw new device_js_1.DeviceError({
                code: "connection-error",
                message: "Missing remote micro:bit ID",
            });
        }
        this.logging.event({
            type: "Connect",
            message: "Serial connect start",
        });
        await this.delegate.connect();
        try {
            this.serialSession = new RadioBridgeSerialSession(this.logging, this.remoteDeviceId, this.delegate, this.dispatchEvent.bind(this), {
                onConnecting: () => {
                    this.setStatus(device_js_1.ConnectionStatus.Connecting);
                    this.serialSessionOpen = true;
                },
                onFailPreDispose: () => {
                    this.serialSessionOpen = false;
                },
                onFailPostDispose: () => {
                    if (this.status !== device_js_1.ConnectionStatus.Disconnected) {
                        this.setStatus(device_js_1.ConnectionStatus.Disconnected);
                    }
                },
                onSuccess: () => {
                    if (this.status !== device_js_1.ConnectionStatus.Connected) {
                        this.setStatus(device_js_1.ConnectionStatus.Connected);
                    }
                    this.serialSessionOpen = true;
                },
            });
            await this.serialSession.connect();
            this.logging.event({
                type: "Connect",
                message: "Serial connect success",
            });
        }
        catch (e) {
            this.serialSessionOpen = false;
            this.logging.error("Failed to initialise serial protocol", e);
            this.logging.event({
                type: "Connect",
                message: "Serial connect failed",
            });
            throw e;
        }
    }
    async disconnect() {
        if (this.disconnectPromise) {
            return this.disconnectPromise;
        }
        this.serialSessionOpen = false;
        this.disconnectPromise = (async () => {
            await this.serialSession?.dispose(true);
            this.disconnectPromise = undefined;
        })();
    }
    log(v) {
        this.logging.log(v);
    }
    setStatus(newStatus) {
        const previousStatus = this.status;
        this.status = newStatus;
        this.log("Radio connection status " + newStatus);
        this.dispatchEvent("status", {
            status: newStatus,
            previousStatus,
        });
    }
    statusFromDelegate() {
        return this.delegate.status == device_js_1.ConnectionStatus.Connected
            ? device_js_1.ConnectionStatus.Disconnected
            : this.delegate.status;
    }
}
/**
 * Wraps a connected delegate for a single session from attempted serial handshake to error/dispose.
 */
class RadioBridgeSerialSession {
    processButton(button, type, sensorData) {
        if (sensorData[button] !== this.previousButtonState[button]) {
            this.previousButtonState[button] = sensorData[button];
            this.dispatchTypedEvent(type, {
                button: type === "buttonachanged" ? "A" : "B",
                state: sensorData[button]
                    ? service_events_js_1.ButtonState.ShortPress
                    : service_events_js_1.ButtonState.NotPressed,
            });
        }
    }
    constructor(logging, remoteDeviceId, delegate, dispatchTypedEvent, callbacks) {
        Object.defineProperty(this, "logging", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: logging
        });
        Object.defineProperty(this, "remoteDeviceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: remoteDeviceId
        });
        Object.defineProperty(this, "delegate", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: delegate
        });
        Object.defineProperty(this, "dispatchTypedEvent", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: dispatchTypedEvent
        });
        Object.defineProperty(this, "callbacks", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: callbacks
        });
        Object.defineProperty(this, "unprocessedData", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: ""
        });
        Object.defineProperty(this, "previousButtonState", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: { buttonA: 0, buttonB: 0 }
        });
        Object.defineProperty(this, "onPeriodicMessageReceived", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "lastReceivedMessageTimestamp", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "connectionCheckIntervalId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "backgroundErrorListener", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (event) => {
                this.logging.error("Serial error", event.error);
                void this.dispose();
            }
        });
        Object.defineProperty(this, "serialDataListener", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (event) => {
                const { data } = event;
                const messages = protocol.splitMessages(this.unprocessedData + data);
                this.unprocessedData = messages.remainingInput;
                messages.messages.forEach((msg) => {
                    this.lastReceivedMessageTimestamp = Date.now();
                    // Messages are either periodic sensor data or command/response
                    const sensorData = protocol.processPeriodicMessage(msg);
                    if (sensorData) {
                        this.onPeriodicMessageReceived?.();
                        this.dispatchTypedEvent("accelerometerdatachanged", {
                            x: sensorData.accelerometerX,
                            y: sensorData.accelerometerY,
                            z: sensorData.accelerometerZ,
                        });
                        this.processButton("buttonA", "buttonachanged", sensorData);
                        this.processButton("buttonB", "buttonbchanged", sensorData);
                    }
                    else {
                        const messageResponse = protocol.processResponseMessage(msg);
                        if (!messageResponse) {
                            return;
                        }
                        const responseResolve = this.responseMap.get(messageResponse.messageId);
                        if (responseResolve) {
                            this.responseMap.delete(messageResponse.messageId);
                            responseResolve(messageResponse);
                        }
                    }
                });
            }
        });
        Object.defineProperty(this, "responseMap", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Map()
        });
    }
    async connect() {
        this.delegate.addEventListener("serialdata", this.serialDataListener);
        this.delegate.addEventListener("backgrounderror", this.backgroundErrorListener);
        try {
            this.callbacks.onConnecting();
            await this.handshake();
            this.logging.log(`Serial: using remote device id ${this.remoteDeviceId}`);
            const remoteMbIdCommand = protocol.generateCmdRemoteMbId(this.remoteDeviceId);
            const remoteMbIdResponse = await this.sendCmdWaitResponse(remoteMbIdCommand);
            if (remoteMbIdResponse.type === protocol.ResponseTypes.Error ||
                remoteMbIdResponse.value !== this.remoteDeviceId) {
                throw new device_js_1.DeviceError({
                    code: "connection-error",
                    message: `Failed to set remote micro:bit ID. Expected ${this.remoteDeviceId}, got ${remoteMbIdResponse.value}`,
                });
            }
            // Request the micro:bit to start sending the periodic messages
            const startCmd = protocol.generateCmdStart({
                accelerometer: true,
                buttons: true,
            });
            const periodicMessagePromise = new Promise((resolve, reject) => {
                this.onPeriodicMessageReceived = resolve;
                setTimeout(() => {
                    this.onPeriodicMessageReceived = undefined;
                    reject(new Error("Failed to receive data from remote micro:bit"));
                }, connectTimeoutDuration);
            });
            const startCmdResponse = await this.sendCmdWaitResponse(startCmd);
            if (startCmdResponse.type === protocol.ResponseTypes.Error) {
                throw new device_js_1.DeviceError({
                    code: "connection-error",
                    message: `Failed to start streaming sensors data. Error response received: ${startCmdResponse.message}`,
                });
            }
            // TODO: in the first-time connection case we used to move the error/disconnect to the background here, why? timing?
            await periodicMessagePromise;
            this.startConnectionCheck();
            this.callbacks.onSuccess();
        }
        catch (e) {
            this.callbacks.onFailPreDispose();
            await this.dispose();
            this.callbacks.onFailPostDispose();
            throw e;
        }
    }
    async dispose(disconnect = false) {
        this.stopConnectionCheck();
        try {
            await this.sendCmdWaitResponse(protocol.generateCmdStop());
        }
        catch {
            // If this fails the remote micro:bit has already gone away.
        }
        this.responseMap.clear();
        this.delegate.removeEventListener("serialdata", this.serialDataListener);
        this.delegate.removeEventListener("backgrounderror", this.backgroundErrorListener);
        if (disconnect) {
            await this.delegate.disconnect();
        }
        try {
            await this.delegate.softwareReset();
        }
        catch {
            // May already be disconnected.
        }
    }
    async sendCmdWaitResponse(cmd) {
        const responsePromise = new Promise((resolve, reject) => {
            this.responseMap.set(cmd.messageId, resolve);
            setTimeout(() => {
                this.responseMap.delete(cmd.messageId);
                reject(new Error(`Timeout waiting for response ${cmd.messageId}`));
            }, 1_000);
        });
        await this.delegate.serialWrite(cmd.message);
        return responsePromise;
    }
    startConnectionCheck() {
        // Check for connection lost
        if (this.connectionCheckIntervalId === undefined) {
            this.connectionCheckIntervalId = setInterval(async () => {
                // Don't check connection while USB is paused/disconnected.
                // The check will resume when USB reconnects.
                if (this.delegate.status !== device_js_1.ConnectionStatus.Connected) {
                    return;
                }
                if (this.lastReceivedMessageTimestamp &&
                    Date.now() - this.lastReceivedMessageTimestamp <= 1_000) {
                    this.callbacks.onSuccess();
                }
                if (this.lastReceivedMessageTimestamp &&
                    Date.now() - this.lastReceivedMessageTimestamp > 1_000) {
                    this.logging.event({
                        type: "Serial",
                        message: "Serial connection lost",
                    });
                    this.callbacks.onFailPreDispose();
                    await this.dispose(true);
                    this.callbacks.onFailPostDispose();
                }
            }, 1000);
        }
    }
    stopConnectionCheck() {
        clearInterval(this.connectionCheckIntervalId);
        this.connectionCheckIntervalId = undefined;
        this.lastReceivedMessageTimestamp = undefined;
    }
    clearLastReceivedTimestamp() {
        this.lastReceivedMessageTimestamp = undefined;
    }
    async handshake() {
        // There is an issue where we cannot read data out from the micro:bit serial
        // buffer until the buffer has been filled.
        // As a workaround we can spam the micro:bit with handshake messages until
        // enough responses have been queued in the buffer to fill it and the data
        // starts to flow.
        this.logging.log("Serial handshake");
        const handshakeResult = await this.firstHandshakeResponse();
        if (handshakeResult.value !== protocol.version) {
            throw new device_js_1.DeviceError({
                code: "connection-error",
                message: `Handshake failed. Unexpected protocol version ${protocol.version}`,
            });
        }
    }
    /**
     * Sends handshake commands at an interval, resolving with the first
     * response. We expect some attempts to time out, likely well after the
     * handshake is completed; rejects only if all of them do.
     */
    firstHandshakeResponse() {
        const maxAttempts = 20;
        const attemptIntervalMillis = 100;
        return new Promise((resolve, reject) => {
            let attempts = 0;
            let failures = 0;
            const attempt = () => {
                if (++attempts === maxAttempts) {
                    clearInterval(intervalId);
                }
                this.sendCmdWaitResponse(protocol.generateCmdHandshake()).then((value) => {
                    clearInterval(intervalId);
                    resolve(value);
                }, () => {
                    // Only reachable if every attempt failed, so this cannot
                    // reject a promise that has already been resolved.
                    if (++failures === maxAttempts) {
                        reject(new async_util_js_1.TimeoutError("Handshake not completed"));
                    }
                });
            };
            const intervalId = setInterval(attempt, attemptIntervalMillis);
            attempt();
        });
    }
}
//# sourceMappingURL=connection.js.map