import { Service } from "../device-wrapper.js";
import { TypedServiceEvent, TypedServiceEventDispatcher } from "../../service-events.js";
export declare class UARTService implements Service {
    private deviceId;
    private dispatchTypedEvent;
    uuid: string;
    constructor(deviceId: string, dispatchTypedEvent: TypedServiceEventDispatcher);
    getRelevantEvents(): TypedServiceEvent[];
    startNotifications(type: TypedServiceEvent): Promise<void>;
    stopNotifications(type: TypedServiceEvent): Promise<void>;
    writeData(value: Uint8Array): Promise<void>;
}
