"use strict";
/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * Derived from dapjs (https://github.com/ARMmbed/dapjs) which is
 * Copyright (c) Arm Limited 2018
 * Copyright (c) Microsoft Corporation
 *
 * SPDX-License-Identifier: MIT
 *
 * See arm-debug.ts for the full dapjs license.
 *
 * Cortex-M processor control via the ARM Debug Interface.
 *
 * CortexM provides high-level operations for controlling an ARM Cortex-M
 * core over SWD: halting, resuming, reading/writing core registers,
 * executing code from RAM, and performing software resets.
 *
 * It communicates entirely through ArmDebug memory-mapped register
 * access — the Cortex-M debug registers (DHCSR, DCRSR, DCRDR, etc.) are
 * memory-mapped in the Private Peripheral Bus region starting at 0xE000_0000.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CortexM = exports.CoreRegister = exports.S_RESET_ST = exports.NVIC_AIRCR_SYSRESETREQ = exports.NVIC_AIRCR_VECTKEY = exports.NVIC_AIRCR = exports.DEMCR_VC_CORERESET = exports.DEMCR = exports.REGWnR = exports.DFSR_DWTTRAP = exports.DFSR_BKPT = exports.DFSR_HALTED = exports.DBGKEY = exports.S_HALT = exports.S_REGRDY = exports.C_HALT = exports.C_DEBUGEN = exports.DCRDR = exports.DCRSR = exports.DHCSR = exports.DFSR = void 0;
const arm_debug_js_1 = require("./arm-debug.js");
const cmsis_dap_js_1 = require("./cmsis-dap.js");
// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
// Debug registers
exports.DFSR = 0xe000ed30;
exports.DHCSR = 0xe000edf0;
exports.DCRSR = 0xe000edf4;
exports.DCRDR = 0xe000edf8;
// DHCSR bits
exports.C_DEBUGEN = 1 << 0;
exports.C_HALT = 1 << 1;
exports.S_REGRDY = 1 << 16;
exports.S_HALT = 1 << 17;
exports.DBGKEY = 0xa05f << 16;
// DFSR bits
exports.DFSR_HALTED = 1 << 0;
exports.DFSR_BKPT = 1 << 1;
exports.DFSR_DWTTRAP = 1 << 2;
// DCRSR bits
exports.REGWnR = 1 << 16;
// Debug registers — Cortex-M system control
exports.DEMCR = 0xe000edfc;
exports.DEMCR_VC_CORERESET = 1 << 0;
exports.NVIC_AIRCR = 0xe000ed0c;
exports.NVIC_AIRCR_VECTKEY = 0x5fa << 16;
exports.NVIC_AIRCR_SYSRESETREQ = 1 << 2;
exports.S_RESET_ST = 1 << 25;
// ---------------------------------------------------------------------------
// CortexM
// ---------------------------------------------------------------------------
// Cortex-M core register indices used with readCoreRegister/writeCoreRegister.
exports.CoreRegister = { SP: 13, LR: 14, PC: 15, PSR: 16 };
class CortexM {
    constructor(adi) {
        Object.defineProperty(this, "adi", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: adi
        });
    }
    enableDebug() {
        return this.adi.writeMem32(exports.DHCSR, exports.DBGKEY | exports.C_DEBUGEN);
    }
    async isHalted() {
        const dhcsr = await this.adi.readMem32(exports.DHCSR);
        return !!(dhcsr & exports.S_HALT);
    }
    async halt(wait = true, timeout = 0) {
        if (await this.isHalted())
            return;
        await this.adi.writeMem32(exports.DHCSR, exports.DBGKEY | exports.C_DEBUGEN | exports.C_HALT);
        if (wait) {
            await (0, arm_debug_js_1.waitFor)(() => this.isHalted(), timeout);
        }
    }
    async resume(wait = true, timeout = 0) {
        if (!(await this.isHalted()))
            return;
        await this.adi.writeMem32(exports.DFSR, exports.DFSR_DWTTRAP | exports.DFSR_BKPT | exports.DFSR_HALTED);
        await this.enableDebug();
        if (wait) {
            await (0, arm_debug_js_1.waitFor)(async () => !(await this.isHalted()), timeout);
        }
    }
    async readCoreRegister(register) {
        const results = await this.adi.transferSequence([
            this.adi.writeMem32Ops(exports.DCRSR, register),
            this.adi.readMem32Ops(exports.DHCSR),
            this.adi.readMem32Ops(exports.DCRDR),
        ]);
        if (!(results[0] & exports.S_REGRDY)) {
            throw new cmsis_dap_js_1.DapError("Register not ready");
        }
        return results[1];
    }
    async writeCoreRegister(register, value) {
        const results = await this.adi.transferSequence([
            this.adi.writeMem32Ops(exports.DCRDR, value),
            this.adi.writeMem32Ops(exports.DCRSR, register | exports.REGWnR),
            this.adi.readMem32Ops(exports.DHCSR),
        ]);
        if (!(results[0] & exports.S_REGRDY)) {
            throw new cmsis_dap_js_1.DapError("Register not ready");
        }
    }
    async waitForHalt(timeout = 10_000) {
        await (0, arm_debug_js_1.waitFor)(() => this.isHalted(), timeout);
    }
    /**
     * Upload code to target RAM, set up registers, resume execution,
     * and wait for the core to halt (typically on a BKPT instruction).
     */
    async execute(address, code, sp, pc, lr, ...registers) {
        if (registers.length > 12) {
            throw new cmsis_dap_js_1.DapError(`Only 12 general purpose registers but got ${registers.length} values`);
        }
        await this.halt(true);
        await this.adi.writeBlock(address, code);
        await this.writeCoreRegister(exports.CoreRegister.PC, pc);
        await this.writeCoreRegister(exports.CoreRegister.LR, lr);
        await this.writeCoreRegister(exports.CoreRegister.SP, sp);
        await this.writeCoreRegister(exports.CoreRegister.PSR, 0x01000000);
        for (let i = 0; i < registers.length; i++) {
            await this.writeCoreRegister(i, registers[i]);
        }
        await this.resume(false);
        await this.waitForHalt();
    }
    /**
     * Software reset by writing to NVIC_AIRCR.
     * Waits for the system to come out of reset.
     */
    async softwareReset() {
        await this.adi.writeMem32(exports.NVIC_AIRCR, exports.NVIC_AIRCR_VECTKEY | exports.NVIC_AIRCR_SYSRESETREQ);
        await (0, arm_debug_js_1.waitFor)(async () => {
            const dhcsr = await this.adi.readMem32(exports.DHCSR);
            return (dhcsr & exports.S_RESET_ST) === 0;
        }, 5000);
    }
    /**
     * Reset the target, optionally halting the core on reset.
     */
    async reset(halt = false) {
        if (halt) {
            await this.halt(true);
            const demcr = await this.adi.readMem32(exports.DEMCR);
            await this.adi.writeMem32(exports.DEMCR, demcr | exports.DEMCR_VC_CORERESET);
            await this.softwareReset();
            await (0, arm_debug_js_1.waitFor)(() => this.isHalted());
            await this.adi.writeMem32(exports.DEMCR, demcr);
        }
        else {
            await this.softwareReset();
        }
    }
}
exports.CortexM = CortexM;
//# sourceMappingURL=cortex-m.js.map