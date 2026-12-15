/**
 * (c) 2024, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
export interface LoggingEvent {
    type: string;
    message?: string;
    value?: number;
    detail?: any;
}
export interface Logging {
    event(event: LoggingEvent): void;
    error(message: string, e: unknown): void;
    log(e: unknown): void;
}
export declare class ConsoleLogging implements Logging {
    event(_event: LoggingEvent): void;
    error(_m: string, _e: unknown): void;
    log(_e: unknown): void;
}
