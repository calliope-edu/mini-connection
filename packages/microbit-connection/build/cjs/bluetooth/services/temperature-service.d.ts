import { Service } from "../device-wrapper.js";
import { TypedServiceEvent, TypedServiceEventDispatcher } from "../../service-events.js";
export declare class TemperatureService implements Service {
    private deviceId;
    private dispatchTypedEvent;
    uuid: string;
    constructor(deviceId: string, dispatchTypedEvent: TypedServiceEventDispatcher);
    getRelevantEvents(): TypedServiceEvent[];
    getData(): Promise<number>;
    getPeriod(): Promise<number>;
    setPeriod(value: number): Promise<void>;
    startNotifications(type: TypedServiceEvent): Promise<void>;
    stopNotifications(type: TypedServiceEvent): Promise<void>;
}
