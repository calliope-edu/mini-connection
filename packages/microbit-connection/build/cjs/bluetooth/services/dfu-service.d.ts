export declare const NORDIC_DFU_SERVICE = "00001530-1212-EFDE-1523-785FEABCD123";
export declare class DfuService {
    private deviceId;
    constructor(deviceId: string);
    /**
     * We do this for V1 only.
     */
    requestRebootToBootloader(): Promise<void>;
}
