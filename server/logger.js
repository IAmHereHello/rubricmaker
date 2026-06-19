// TODO H1: add debug level gated by DEBUG env var; swap log sink here
const logger = {
  info: (...args) => console.log(...args),
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args),
};

module.exports = logger;
