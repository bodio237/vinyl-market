const { EventEmitter } = require('node:events');

const eventBus = new EventEmitter({
    captureRejections: true
});

function reportError(type, error) {
    console.error(
        `[EventBus] ${type}:`,
        error instanceof Error ? error.message : String(error)
    );
}

eventBus.on('error', error => {
    reportError('error', error);
});

eventBus.publish = function (type, payload) {
    const listeners = this.rawListeners(type);

    for (const listener of listeners) {
        try {
            const result = listener.call(this, payload);

            Promise.resolve(result).catch(error => {
                reportError(type, error);
            });
        } catch (error) {
            reportError(type, error);
        }
    }

    return listeners.length > 0;
};

eventBus.subscribe = function (type, listener) {
    this.on(type, listener);

    return () => {
        this.off(type, listener);
    };
};

module.exports = eventBus;
