const express = require('express');
const User = require('../models/User');

const router = express.Router();

// Get or create a user by username/email
router.post('/', async (req, res) => {
  try {
    const { username, email, avatar } = req.body;
    if (!username) return res.status(400).json({ message: 'Username is required' });

    // Look for user by email first (if provided via Google/Firebase), else fallback to username
    let query = email ? { email } : { username };
    let user = await User.findOne(query);

    if (!user) {
      user = await User.create({ 
        username, 
        email: email || `${username}@placeholder.com`, 
        avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}` 
      });
    } else {
      // Optionally update avatar if it changed
      if (avatar && user.avatar !== avatar) {
        user.avatar = avatar;
        await user.save();
      }
    }
    res.status(200).json(user);
  } catch (error) {
    console.error("Error in POST /api/user:", error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all users (for searching/starting chats)
router.get('/', async (req, res) => {
  try {
    const keyword = req.query.search
      ? {
          username: { $regex: req.query.search, $options: 'i' },
        }
      : {};

    const users = await User.find(keyword).find({ _id: { $ne: req.query.userId } });
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update user profile
router.put('/:id', async (req, res) => {
  try {
    const { username, avatar } = req.body;
    
    // Check if username is already taken by someone else
    if (username) {
      const existing = await User.findOne({ username, _id: { $ne: req.params.id } });
      if (existing) {
        return res.status(400).json({ message: 'Username is already taken' });
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { 
        ...(username && { username }),
        ...(avatar && { avatar })
      },
      { new: true }
    );
    
    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
