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

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 } 
}));
app.use(flash());

app.use((req, res, next) => {
  res.locals.messages = req.flash();
  res.locals.user = req.session.user || null;
  next();
});

const indexRouter  = require('./routes/index');
const authRouter   = require('./routes/auth');
const catalogRouter = require('./routes/catalog');

app.use('/', indexRouter);
app.use('/auth', authRouter);
app.use('/catalog', catalogRouter);
// 404
app.use((req, res) => {
  res.status(404).render('404', { title: 'Страница не найдена', page: '' });
});

// Ошибки БД и прочие
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Внутренняя ошибка сервера');
});

app.listen(PORT, () => console.log(`Сервер: http://localhost:${PORT}`));