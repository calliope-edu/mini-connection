import { Service } from "../device-wrapper.js";
import { AccelerometerData, TypedServiceEvent, TypedServiceEventDispatcher } from "../../service-events.js";
export declare class AccelerometerService implements Service {
    private deviceId;
    private dispatchTypedEvent;
    uuid: string;
    static createService(deviceId: string, dispatchTypedEvent: TypedServiceEventDispatcher): AccelerometerService;
    constructor(deviceId: string, dispatchTypedEvent: TypedServiceEventDispatcher);
    getRelevantEvents(): TypedServiceEvent[];
    private dataViewToData;
    getData(): Promise<AccelerometerData>;
    getPeriod(): Promise<number>;
    setPeriod(value: number): Promise<void>;
    startNotifications(type: TypedServiceEvent): Promise<void>;
    stopNotifications(type: TypedServiceEvent): Promise<void>;
    private characteristicForEvent;
}
