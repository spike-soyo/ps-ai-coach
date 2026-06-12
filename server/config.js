const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

module.exports = {
  port: parseInt(process.env.PORT, 10) || 31888,
  defaultModel: process.env.DEFAULT_MODEL || 'deepseek-v4-pro',
  conversationsDir: path.join(__dirname, 'conversations'),
  maxHistoryMessages: 50,
};
