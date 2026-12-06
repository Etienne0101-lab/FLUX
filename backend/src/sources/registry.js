const sources = require('../ingestion/sources');
const feeds = require('./feeds');
module.exports = { ...sources, FEEDS: feeds.FEEDS, activeFeeds: feeds.activeFeeds, getFeed: feeds.getFeed, registerFeeds: feeds.registerFeeds };
