/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
export interface DeviceBondState {
    setBonded(id: string, isBonded: boolean): void;
    isBonded(id: string): boolean;
}
export declare class DefaultDeviceBondState implements DeviceBondState {
    private bondStates;
    setBonded(id: string, isBonded: boolean): void;
    isBonded(id: string): boolean;
}
