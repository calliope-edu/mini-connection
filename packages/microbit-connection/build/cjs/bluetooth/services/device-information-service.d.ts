import { BoardVersion } from "../../device.js";
export declare class DeviceInformationService {
    private deviceId;
    constructor(deviceId: string);
    getBoardVersion(): Promise<BoardVersion>;
}
