const { disabledPlugins } = require('../admin');

async function runPlugins(plugins, req, res, finalHandler) {
  let index = 0;
  let called = false;

  async function next() {
    if (res.headersSent) return;
    if (called) throw new Error('next() called multiple times');
    called = true;
    if (index < plugins.length) {
      const plugin = plugins[index++];
      called = false;
      const pluginName = plugin._name || '';
      if (disabledPlugins.has(pluginName)) {
        await next();
        return;
      }
      const pluginConfig = plugin._config || {};
      await plugin(req, res, next, pluginConfig);
    } else {
      if (!res.headersSent) await finalHandler();
    }
  }

  await next();
}

module.exports = { runPlugins };