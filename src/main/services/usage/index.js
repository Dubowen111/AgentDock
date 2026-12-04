const store = require('./store');
const tracker = require('./tracker');
const aggregator = require('./aggregator');
const pricing = require('./pricing');
const providers = require('./providers');
const quota = require('./quota');

function init() {
  try {
    store.init();
    pricing.init();
    quota.init();
  } catch (err) {}
}

module.exports = { init, store, tracker, aggregator, pricing, providers, quota };
