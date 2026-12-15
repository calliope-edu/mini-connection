export declare const profile: {
    accelerometer: {
        id: string;
        characteristics: {
            data: {
                id: string;
            };
            period: {
                id: string;
            };
        };
    };
    button: {
        id: string;
        characteristics: {
            a: {
                id: string;
            };
            b: {
                id: string;
            };
        };
    };
    deviceInformation: {
        id: string;
        characteristics: {
            firmwareRevision: {
                id: string;
            };
            hardwareRevision: {
                id: string;
            };
            manufacturer: {
                id: string;
            };
            modelNumber: {
                id: string;
            };
            serialNumber: {
                id: string;
            };
        };
    };
    dfuControl: {
        id: string;
        characteristics: {
            control: {
                id: string;
            };
        };
    };
    event: {
        id: string;
        characteristics: {
            clientEvent: {
                id: string;
            };
            clientRequirements: {
                id: string;
            };
            microBitEvent: {
                id: string;
            };
            microBitRequirements: {
                id: string;
            };
        };
    };
    ioPin: {
        id: string;
        characteristics: {
            pinAdConfiguration: {
                id: string;
            };
            pinData: {
                id: string;
            };
            pinIoConfiguration: {
                id: string;
            };
            pwmControl: {
                id: string;
            };
        };
    };
    led: {
        id: string;
        characteristics: {
            matrixState: {
                id: string;
            };
            scrollingDelay: {
                id: string;
            };
            text: {
                id: string;
            };
        };
    };
    magnetometer: {
        id: string;
        characteristics: {
            data: {
                id: string;
            };
            period: {
                id: string;
            };
            bearing: {
                id: string;
            };
            calibration: {
                id: string;
            };
        };
    };
    nordicSecureDfu: {
        id: string;
        characteristics: {
            buttonless: {
                id: string;
            };
        };
    };
    partialFlashing: {
        id: string;
        characteristics: {
            partialFlash: {
                id: string;
            };
        };
    };
    temperature: {
        id: string;
        characteristics: {
            data: {
                id: string;
            };
            period: {
                id: string;
            };
        };
    };
    uart: {
        id: string;
        characteristics: {
            rx: {
                id: string;
            };
            tx: {
                id: string;
            };
        };
    };
};
