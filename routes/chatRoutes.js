const express = require('express');
const Chat = require('../models/Chat');
const User = require('../models/User');

const router = express.Router();

// Create or fetch a 1-on-1 chat
router.post('/', async (req, res) => {
  const { userId, currentUserId } = req.body;

  if (!userId || !currentUserId) {
    return res.status(400).json({ message: 'UserIds are required' });
  }

  let isChat = await Chat.find({
    isGroupChat: false,
    $and: [
      { participants: { $elemMatch: { $eq: currentUserId } } },
      { participants: { $elemMatch: { $eq: userId } } },
    ],
  })
    .populate('participants', '-password')
    .populate('latestMessage');

  isChat = await User.populate(isChat, {
    path: 'latestMessage.sender',
    select: 'username avatar',
  });

  if (isChat.length > 0) {
    res.send(isChat[0]);
  } else {
    let chatData = {
      chatName: 'sender',
      isGroupChat: false,
      participants: [currentUserId, userId],
    };

    try {
      const createdChat = await Chat.create(chatData);
      const FullChat = await Chat.findOne({ _id: createdChat._id }).populate(
        'participants',
        '-password'
      );
      res.status(200).json(FullChat);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
});

// Fetch all chats for a user
router.get('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    let results = await Chat.find({ participants: { $elemMatch: { $eq: userId } } })
      .populate('participants', '-password')
      .populate('groupAdmin', '-password')
      .populate('latestMessage')
      .sort({ updatedAt: -1 });

    results = await User.populate(results, {
      path: 'latestMessage.sender',
      select: 'username avatar',
    });

    res.status(200).send(results);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Create a group chat
router.post('/group', async (req, res) => {
  if (!req.body.users || !req.body.name || !req.body.currentUserId) {
    return res.status(400).send({ message: 'Please fill all the fields' });
  }

  let users = req.body.users; // Array of user IDs
  if (users.length < 2) {
    return res
      .status(400)
      .send({ message: 'More than 2 users are required to form a group chat' });
  }
  
  users.push(req.body.currentUserId); // Add current user to group

  try {
    const groupChat = await Chat.create({
      chatName: req.body.name,
      users: users, // Wait, model is participants
      participants: users,
      isGroupChat: true,
      groupAdmin: req.body.currentUserId,
    });

    const fullGroupChat = await Chat.findOne({ _id: groupChat._id })
      .populate('participants', '-password')
      .populate('groupAdmin', '-password');

    res.status(200).json(fullGroupChat);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
