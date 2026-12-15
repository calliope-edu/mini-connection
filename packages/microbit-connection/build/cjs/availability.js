"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.throwIfUnavailable = void 0;
/**
 * (c) 2021, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
const device_js_1 = require("./device.js");
/**
 * Throws a DeviceError if the availability status indicates the connection is unavailable.
 * The error codes align with ConnectionAvailabilityStatus values.
 *
 * @param status - The availability status to check.
 * @throws {DeviceError} If status is not "available".
 */
const throwIfUnavailable = (status) => {
    switch (status) {
        case "available":
            return;
        case "unsupported":
            throw new device_js_1.DeviceError({
                code: "unsupported",
                message: "Connection type not supported",
            });
        case "disabled":
            throw new device_js_1.DeviceError({
                code: "disabled",
                message: "Connection is disabled",
            });
        case "permission-denied":
            throw new device_js_1.DeviceError({
                code: "permission-denied",
                message: "Permission denied",
            });
        case "location-disabled":
            throw new device_js_1.DeviceError({
                code: "location-disabled",
                message: "Location services disabled",
            });
    }
};
exports.throwIfUnavailable = throwIfUnavailable;
//# sourceMappingURL=availability.js.map