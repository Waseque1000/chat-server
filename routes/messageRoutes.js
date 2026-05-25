const express = require('express');
const Message = require('../models/Message');
const User = require('../models/User');
const Chat = require('../models/Chat');

const router = express.Router();

// Send a message
router.post('/', async (req, res) => {
  const { content, chatId, senderId, type, fileUrl, locationData } = req.body;

  if (!chatId || !senderId) {
    return res.status(400).json({ message: 'Invalid data passed into request' });
  }

  var newMessage = {
    sender: senderId,
    content: content || "",
    chat: chatId,
    type: type || 'text',
    fileUrl: fileUrl,
    locationData: locationData,
  };

  try {
    let message = await Message.create(newMessage);

    message = await message.populate('sender', 'username avatar');
    message = await message.populate('chat');
    message = await User.populate(message, {
      path: 'chat.participants',
      select: 'username avatar',
    });

    await Chat.findByIdAndUpdate(req.body.chatId, { latestMessage: message });

    res.json(message);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get all messages for a chat
router.get('/:chatId', async (req, res) => {
  try {
    const messages = await Message.find({ chat: req.params.chatId })
      .populate('sender', 'username avatar')
      .populate('chat');
    res.json(messages);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
