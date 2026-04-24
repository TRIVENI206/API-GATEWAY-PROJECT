const path = require('path');

function loadPlugins(pluginList) {
  return pluginList.map(item => {
    const name = typeof item === 'string' ? item : item.name;
    const config = typeof item === 'string' ? {} : (item.config || {});
    try {
      const pluginPath = path.join(__dirname, '..', 'plugins', name);
      const plugin = require(pluginPath);
      plugin._config = config;
      plugin._name = name;
      return plugin;
    } catch (err) {
      throw new Error(`Plugin "${name}" not found`);
    }
  });
}

module.exports = { loadPlugins };
