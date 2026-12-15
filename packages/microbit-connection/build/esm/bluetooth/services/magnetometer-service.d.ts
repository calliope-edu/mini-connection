import { Service } from "../device-wrapper.js";
import { MagnetometerData, TypedServiceEvent, TypedServiceEventDispatcher } from "../../service-events.js";
export declare class MagnetometerService implements Service {
    private deviceId;
    private dispatchTypedEvent;
    uuid: string;
    constructor(deviceId: string, dispatchTypedEvent: TypedServiceEventDispatcher);
    getRelevantEvents(): TypedServiceEvent[];
    private dataViewToData;
    getData(): Promise<MagnetometerData>;
    getPeriod(): Promise<number>;
    setPeriod(value: number): Promise<void>;
    getBearing(): Promise<number>;
    triggerCalibration(): Promise<void>;
    startNotifications(type: TypedServiceEvent): Promise<void>;
    stopNotifications(type: TypedServiceEvent): Promise<void>;
}
