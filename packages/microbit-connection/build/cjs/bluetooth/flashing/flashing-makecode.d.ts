import MemoryMap from "nrf-intel-hex";
import { RegionInfo } from "../services/partial-flashing-service.js";
export interface MakeCodeRegionInfo extends RegionInfo {
    /** SHA-256 (truncated to 8 bytes) of the compiled program binary. */
    appHash: string;
}
/**
 * Find the MakeCode code region in a MemoryMap (typically from a hex file).
 */
export declare const findMakeCodeRegionInMemoryMap: (memoryMap: MemoryMap, deviceCodeRegion: RegionInfo) => MakeCodeRegionInfo | null;
