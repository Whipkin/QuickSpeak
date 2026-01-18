const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI;

mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// User Schema - matches YOUR user object exactly
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  age: { type: Number, required: true },
  quickpin: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Post Schema - simple text posts like your Posts.txt
const postSchema = new mongoose.Schema({
  username: { type: String, required: true },
  content: { type: String, required: true },
  label: { type: String }, // "(Friends Only)" or empty
  createdAt: { type: Date, default: Date.now }
});

const Post = mongoose.model('Post', postSchema);

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: 'quickspeak-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Signup - exactly like your code
app.post('/api/signup', async (req, res) => {
  try {
    const { username, password, age, quickpin } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.json({ success: false, message: 'Username already exists. Please choose a different username.' });
    }

    // Age validation - your logic
    if (age < 13) {
      return res.json({ success: false, message: 'You must be at least 13 years old to sign up.' });
    }

    // Create user
    const user = new User({
      username,
      password,
      age: parseInt(age),
      quickpin
    });

    await user.save();
    req.session.userId = user._id;
    req.session.username = user.username;

    // Your access level messages
    let accessMsg = '';
    if (age === 13) accessMsg = 'You will have limited access.';
    else if (age <= 15) accessMsg = 'You will have limited access.';
    else if (age > 15 && age < 18) accessMsg = 'You will have moderate access.';
    else if (age >= 18) accessMsg = 'You will have full access.';

    res.json({ success: true, message: 'Sign Up successful! You can now log in. ' + accessMsg });
  } catch (error) {
    console.error('Signup error:', error);
    res.json({ success: false, message: 'An error occurred during signup.' });
  }
});

// Login - your logic
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ username, password });
    if (!user) {
      return res.json({ success: false, message: 'Login failed! Incorrect username or password.' });
    }

    req.session.userId = user._id;
    req.session.username = user.username;

    res.json({ success: true, message: 'Login successful!' });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred during login.' });
  }
});

// QuickPin Login - your logic
app.post('/api/quickpin', async (req, res) => {
  try {
    const { quickpin } = req.body;

    const user = await User.findOne({ quickpin });
    if (!user) {
      return res.json({ success: false, message: 'Invalid QuickPin.' });
    }

    req.session.userId = user._id;
    req.session.username = user.username;

    res.json({ success: true, message: 'QuickPin Login successful!' });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred.' });
  }
});

// Get current user
app.get('/api/user', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ loggedIn: false });
  }

  try {
    const user = await User.findById(req.session.userId);
    if (!user) {
      return res.json({ loggedIn: false });
    }

    res.json({
      loggedIn: true,
      username: user.username,
      age: user.age
    });
  } catch (error) {
    res.json({ loggedIn: false });
  }
});

// Change password - your logic
app.post('/api/change-password', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ success: false, message: 'Not logged in.' });
  }

  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.session.userId);

    if (user.password !== currentPassword) {
      return res.json({ success: false, message: 'Incorrect current password.' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred.' });
  }
});

// Change QuickPin - your logic
app.post('/api/change-quickpin', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ success: false, message: 'Not logged in.' });
  }

  try {
    const { newPin } = req.body;
    const user = await User.findById(req.session.userId);

    user.quickpin = newPin;
    await user.save();

    res.json({ success: true, message: 'QuickPin changed successfully.' });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred.' });
  }
});

// Delete account - your logic
app.post('/api/delete-account', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ success: false, message: 'Not logged in.' });
  }

  try {
    const { password } = req.body;
    const user = await User.findById(req.session.userId);

    if (user.password !== password) {
      return res.json({ success: false, message: 'Incorrect password. Account deletion cancelled.' });
    }

    await User.findByIdAndDelete(req.session.userId);
    req.session.destroy();

    res.json({ success: true, message: 'Account deleted successfully.' });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred.' });
  }
});

// Create post - your exact logic
app.post('/api/posts', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ success: false, message: 'Not logged in.' });
  }

  try {
    const { content } = req.body;
    const user = await User.findById(req.session.userId);

    // Your age restrictions
    if (user.age < 15) {
      return res.json({ success: false, message: 'You do not have permission to post. You can only view posts.' });
    }

    let label = '';
    if (user.age >= 16 && user.age < 18) {
      label = '(Friends Only)';
    }

    const post = new Post({
      username: user.username,
      content,
      label
    });

    await post.save();

    res.json({ success: true, message: 'Post submitted successfully.' });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred.' });
  }
});

// Get posts - like reading Posts.txt
app.get('/api/posts', async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    res.json({ success: true, posts });
  } catch (error) {
    res.json({ success: false, message: 'An error occurred.' });
  }
});

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Serve HTML
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/menu', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'menu.html'));
});

app.listen(PORT, () => {
  console.log(`Quick Speak server running on port ${PORT}`);
});