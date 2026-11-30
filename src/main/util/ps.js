function psQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

module.exports = { psQuote };
