const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  bug: { type: mongoose.Schema.Types.ObjectId, ref: 'Bug', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true }, // e.g. 'status_changed', 'assigned', 'commented'
  from: { type: String, default: null },
  to: { type: String, default: null },
  at: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Activity', activitySchema);