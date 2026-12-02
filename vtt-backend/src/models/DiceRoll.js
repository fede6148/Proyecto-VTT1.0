const { Schema, model } = require('mongoose');

const DiceRollSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign' },
  userId:     { type: Schema.Types.ObjectId, ref: 'User' },
  expression: String,
  result:     Number,
  rolls:      [Number],
}, { timestamps: true });

module.exports = model('DiceRoll', DiceRollSchema);