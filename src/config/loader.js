const fs = require('fs');
const yaml = require('js-yaml');
const path = require('path');

function loadConfig() {
  try {
    const fileContents = fs.readFileSync(path.join(__dirname, 'config.yaml'), 'utf8');
    const data = yaml.load(fileContents);
    return data;
  } catch (e) {
    console.error('Failed to load configuration:', e);
    throw new Error('Failed to load configuration');
  }
}

module.exports = { loadConfig };
