import MemoryMap from "nrf-intel-hex";
import { BluetoothDeviceWrapper } from "../device-wrapper.js";
import { BoardVersion, ProgressCallback } from "../../device.js";
export declare enum PartialFlashResult {
    Success = "Success",
    AlreadyUpToDate = "AlreadyUpToDate",
    AttemptFullFlash = "AttemptFullFlash"
}
declare const partialFlash: (connection: BluetoothDeviceWrapper, boardVersion: BoardVersion, memoryMap: MemoryMap, progress: ProgressCallback) => Promise<PartialFlashResult>;
export default partialFlash;
