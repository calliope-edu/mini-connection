"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DisconnectError = exports.TimeoutError = void 0;
exports.withTimeout = withTimeout;
exports.delay = delay;
exports.timeoutErrorAfter = timeoutErrorAfter;
exports.disconnectErrorCallback = disconnectErrorCallback;
/**
 * (c) 2021, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
const device_js_1 = require("./device.js");
class TimeoutError extends device_js_1.DeviceError {
    constructor(message = "Timeout") {
        super({ code: "timeout", message });
    }
}
exports.TimeoutError = TimeoutError;
class DisconnectError extends Error {
    constructor(message = "Disconnect") {
        super(message);
    }
}
exports.DisconnectError = DisconnectError;
/**
 * Utility to time out an action after a delay.
 *
 * The action cannot be cancelled; it may still proceed after the timeout.
 */
async function withTimeout(actionPromise, timeout) {
    return Promise.race([
        actionPromise,
        timeoutErrorAfter(timeout),
    ]);
}
async function delay(millis) {
    return new Promise((resolve) => setTimeout(resolve, millis));
}
async function timeoutErrorAfter(millis, message = "Timeout") {
    await delay(millis);
    throw new TimeoutError(message);
}
function disconnectErrorCallback(message = "Disconnect") {
    let callback;
    const promise = new Promise((_, reject) => {
        callback = () => reject(new DisconnectError(message));
    });
    return { promise, callback: callback };
}
//# sourceMappingURL=async-util.js.map