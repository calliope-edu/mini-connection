import { BluetoothDeviceWrapper } from "../device-wrapper.js";
import { BoardVersion, ProgressCallback } from "../../device.js";
export declare function flashDfu(connection: BluetoothDeviceWrapper, boardVersion: BoardVersion, appBin: Uint8Array<ArrayBuffer>, progress: ProgressCallback): Promise<void>;
