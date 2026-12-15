import { Service } from "../device-wrapper.js";
import { LedMatrix, TypedServiceEvent } from "../../service-events.js";
export declare class LedService implements Service {
    private deviceId;
    uuid: string;
    constructor(deviceId: string);
    getRelevantEvents(): TypedServiceEvent[];
    getLedMatrix(): Promise<LedMatrix>;
    setLedMatrix(value: LedMatrix): Promise<void>;
    private dataViewToLedMatrix;
    private ledMatrixToDataView;
    setText(text: string): Promise<void>;
    setScrollingDelay(value: number): Promise<void>;
    getScrollingDelay(): Promise<number>;
    startNotifications(_type: TypedServiceEvent): Promise<void>;
    stopNotifications(_type: TypedServiceEvent): Promise<void>;
}
