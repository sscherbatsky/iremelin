require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const i18next = require('i18next');
const Backend = require('i18next-fs-backend');
const middleware = require('i18next-http-middleware');

const app = express();
const PORT = process.env.PORT || 5000;

// JSON body parser
app.use(express.json());
app.use(express.static('public'));


// i18next setup
i18next
  .use(Backend)
  .use(middleware.LanguageDetector)
  .init({
    fallbackLng: 'en',
    preload: ['en', 'tr', 'es', 'pt', 'ru', 'ko', 'ja', 'de', 'it', 'fr', 'zh'], // Beta + diğer diller
    backend: {
      loadPath: __dirname + '/locales/{{lng}}/translation.json',
    },
    detection: {
      order: ['querystring', 'cookie', 'header'],
      lookupQuerystring: 'lng',
      lookupCookie: 'i18next',
      caches: ['cookie'],
    },
  });

// i18next middleware kullanımı (dil algılama için)
app.use(middleware.handle(i18next));

// MongoDB bağlantısı
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log('MongoDB bağlantısı başarılı!'))
  .catch((err) => console.error('MongoDB bağlantı hatası:', err));

// Ana sayfa (test endpoint)
app.get('/', (req, res) => {
  res.send(`<h1>${req.t('welcome')}</h1>`);
});

// Kayıt endpointi
app.post('/api/register', async (req, res) => {
  try {
        console.log('Register endpoint hit:', req.body);  // Buraya ekledim
    const { name, nickname, email, phone, password, country } = req.body;

    if (!name || !nickname || !email || !password || !country) {
      return res.status(400).json({ message: req.t('fill_required_fields') });
    }

    const existingUser = await User.findOne({
      $or: [{ email }, { nickname }],
    });
    if (existingUser) {
      return res.status(400).json({ message: req.t('email_or_nickname_exists') });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      name,
      nickname,
      email,
      phone,
      password: hashedPassword,
      country,
    });

    await newUser.save();

    res.status(201).json({ message: req.t('user_registered') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: req.t('server_error') });
  }
});

// Giriş endpointi
app.post('/api/login', async (req, res) => {
  try {
    const { emailOrNickname, password } = req.body;

    if (!emailOrNickname || !password) {
      return res.status(400).json({ message: req.t('fill_required_fields') });
    }

    const user = await User.findOne({
      $or: [{ email: emailOrNickname }, { nickname: emailOrNickname }],
    });

    if (!user) {
      return res.status(400).json({ message: req.t('user_not_found') });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: req.t('wrong_password') });
    }

    const token = jwt.sign(
      { id: user._id, nickname: user.nickname },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({ token, message: req.t('login_success') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: req.t('server_error') });
  }
});

// Profil görüntüleme endpoint’i
app.get('/api/profile/:nickname', async (req, res) => {
  try {
    const { nickname } = req.params;
    const user = await User.findOne({ nickname: nickname.toLowerCase() }).select('-password -__v');

    if (!user) {
      return res.status(404).json({ message: req.t('user_not_found') });
    }

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: req.t('server_error') });
  }
});

// Profil düzenleme endpoint’i
app.put('/api/profile', async (req, res) => {
  try {
    const { nickname, bio, isPrivate } = req.body;

    if (!nickname) {
      return res.status(400).json({ message: req.t('fill_required_fields') });
    }

    const user = await User.findOne({ nickname: nickname.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: req.t('user_not_found') });
    }

    if (bio !== undefined) user.bio = bio;
    if (isPrivate !== undefined) user.isPrivate = isPrivate;

    await user.save();

    res.json({ message: req.t('profile_updated') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: req.t('server_error') });
  }
});

const profileRoutes = require('./routes/profile');
app.use('/api', profileRoutes);


// Server başlatma
app.listen(PORT, () => {
  console.log(`Server ${PORT} portunda çalışıyor`);
});
