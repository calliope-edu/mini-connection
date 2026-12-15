"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findMakeCodeRegionInMemoryMap = void 0;
const PXT_MAGIC_HEX = "708E3B92C615A841C49866C975EE5197";
const PXT_MAGIC_BYTES = PXT_MAGIC_HEX.length / 2; // 16
/**
 * Find the MakeCode code region in a MemoryMap (typically from a hex file).
 */
const findMakeCodeRegionInMemoryMap = (memoryMap, deviceCodeRegion) => {
    for (const [blockAddr, block] of memoryMap) {
        const offset = findByteSequence(block, PXT_MAGIC_HEX);
        if (offset >= 0) {
            const start = blockAddr + offset;
            const hashOffset = start + PXT_MAGIC_BYTES;
            const hashBytes = memoryMap.slicePad(hashOffset, 8);
            const hash = bytesToHex(hashBytes);
            const appHashBytes = memoryMap.slicePad(hashOffset + 8, 8);
            const appHash = bytesToHex(appHashBytes);
            // Find the highest address with data in the memory map within the code region
            let end = start;
            for (const [blockAddr, block] of memoryMap) {
                const blockEnd = blockAddr + block.length;
                if (blockEnd > start && blockAddr < deviceCodeRegion.end) {
                    end = Math.max(end, Math.min(blockEnd, deviceCodeRegion.end));
                }
            }
            // Round up to next 64-byte boundary
            end = Math.ceil(end / 64) * 64;
            return { start, end, hash, appHash };
        }
    }
    return null;
};
exports.findMakeCodeRegionInMemoryMap = findMakeCodeRegionInMemoryMap;
const bytesToHex = (bytes) => {
    return Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, "0").toUpperCase())
        .join("");
};
function findByteSequence(data, hexTarget) {
    const target = new Uint8Array(hexTarget.match(/.{1,2}/g).map((byte) => parseInt(byte, 16)));
    outer: for (let i = 0; i <= data.length - target.length; i++) {
        for (let j = 0; j < target.length; j++) {
            if (data[i + j] !== target[j])
                continue outer;
        }
        return i;
    }
    return -1;
}
//# sourceMappingURL=flashing-makecode.js.map