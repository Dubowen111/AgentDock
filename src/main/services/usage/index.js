const store = require('./store');
const tracker = require('./tracker');
const aggregator = require('./aggregator');
const pricing = require('./pricing');
const providers = require('./providers');

function init() {
  try {
    store.init();
    pricing.init();
  } catch (err) {}
}

module.exports = { init, store, tracker, aggregator, pricing, providers };
