"use strict";
/**
 * Well-known micro:bit message bus event source IDs and values.
 *
 * Source IDs differ between V1 (DAL) and V2 (CODAL). Event values are
 * identical across versions (V2 adds TwoG to gesture values).
 *
 * @see https://lancaster-university.github.io/microbit-docs/
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ButtonAction = exports.GestureEvent = exports.EventSource = exports.V2Source = exports.V1Source = void 0;
/**
 * Event source IDs for micro:bit V1 (DAL).
 */
exports.V1Source = {
    ButtonA: 1,
    ButtonB: 2,
    ButtonAB: 26,
    Gesture: 27,
};
/**
 * Event source IDs for micro:bit V2 (CODAL).
 */
exports.V2Source = {
    ButtonA: 1,
    ButtonB: 2,
    ButtonAB: 3,
    Gesture: 13,
    Logo: 121,
};
exports.EventSource = { v1: exports.V1Source, v2: exports.V2Source };
exports.GestureEvent = {
    TiltUp: 1,
    TiltDown: 2,
    TiltLeft: 3,
    TiltRight: 4,
    FaceUp: 5,
    FaceDown: 6,
    Freefall: 7,
    Acceleration3g: 8,
    Acceleration6g: 9,
    Acceleration8g: 10,
    Shake: 11,
    /** V2 only. */
    Acceleration2g: 12,
};
exports.ButtonAction = {
    Down: 1,
    Up: 2,
    Click: 3,
    LongClick: 4,
    Hold: 5,
    DoubleClick: 6,
};
//# sourceMappingURL=microbit-events.js.map