require('dotenv').config();
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// 1. Сессия — обязательно ДО middleware с req.session
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 }
}));
app.use(flash());

// 2. Глобальные переменные для всех шаблонов
app.use((req, res, next) => {
  res.locals.messages = req.flash();
  res.locals.user = req.session.user || null;

  // 👇 счётчик корзины
  res.locals.cartCount = Object.values(req.session.cart || {})
    .reduce((s, q) => s + q, 0);

  next();
});

// 3. Только теперь — маршруты
const indexRouter   = require('./routes/index');
const authRouter    = require('./routes/auth');
const catalogRouter = require('./routes/catalog');
const cartRouter    = require('./routes/cart');

app.use('/', indexRouter);
app.use('/auth', authRouter);
app.use('/catalog', catalogRouter);
app.use('/cart', cartRouter);

// 4. 404
app.use((req, res) => {
  res.status(404).render('404', { title: 'Страница не найдена', page: '' });
});

app.listen(PORT, () => console.log(`Сервер: http://localhost:${PORT}`));