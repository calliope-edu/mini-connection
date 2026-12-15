"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConsoleLogging = void 0;
class ConsoleLogging {
    event(_event) {
        console.log(_event);
    }
    error(_m, _e) {
        console.error(_m, _e);
    }
    log(_e) {
        console.log(_e);
    }
}
exports.ConsoleLogging = ConsoleLogging;
//# sourceMappingURL=logging.js.map