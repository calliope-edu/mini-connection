/**
 * (c) 2021, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { ConnectionAvailabilityStatus } from "./device.js";
/**
 * Throws a DeviceError if the availability status indicates the connection is unavailable.
 * The error codes align with ConnectionAvailabilityStatus values.
 *
 * @param status - The availability status to check.
 * @throws {DeviceError} If status is not "available".
 */
export declare const throwIfUnavailable: (status: ConnectionAvailabilityStatus) => void;
