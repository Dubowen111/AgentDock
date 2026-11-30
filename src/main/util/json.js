const fs = require('fs');

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (err) {
    return null;
  }
}

module.exports = { readJsonFile };
