const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  content: {
    type: String,
    trim: true,
    required: false, // Make content optional since we might send only an image/location
  },
  type: {
    type: String,
    enum: ['text', 'image', 'pdf', 'location'],
    default: 'text'
  },
  fileUrl: {
    type: String,
  },
  locationData: {
    lat: Number,
    lng: Number,
    address: String
  },
  chat: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chat',
    required: true,
  },
  readBy: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model('Message', MessageSchema);
