const { EventEmitter } = require('node:events');

const eventBus = new EventEmitter();

module.exports = eventBus;
