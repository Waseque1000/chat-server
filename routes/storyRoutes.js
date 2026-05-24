const express = require('express');
const Story = require('../models/Story');
const User = require('../models/User');

const router = express.Router();

// Create a new story (Insta Day)
router.post('/', async (req, res) => {
  const { userId, imageUrl } = req.body;

  if (!userId || !imageUrl) {
    return res.status(400).json({ message: 'User ID and Image URL are required' });
  }

  // 24 hours from now
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  try {
    let story = await Story.create({
      user: userId,
      imageUrl,
      expiresAt
    });

    story = await story.populate('user', 'username avatar');
    res.status(201).json(story);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get all active stories
router.get('/', async (req, res) => {
  try {
    // Because of the TTL index, expired stories are auto-deleted.
    // But we still filter by expiresAt > now just in case the TTL background job is delayed.
    const stories = await Story.find({ expiresAt: { $gt: new Date() } })
      .populate('user', 'username avatar')
      .sort({ createdAt: -1 });
    
    // Group stories by user so the frontend receives them nicely
    const groupedStories = {};
    stories.forEach(story => {
      const userId = story.user._id.toString();
      if (!groupedStories[userId]) {
        groupedStories[userId] = {
          user: story.user,
          stories: []
        };
      }
      groupedStories[userId].stories.push(story);
    });

    res.status(200).json(Object.values(groupedStories));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
