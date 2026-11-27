const express = require('express');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// ⚠️ ВРЕМЕННО: хранилище пользователей в памяти.
// Позже заменим на таблицу users в PostgreSQL (knex/pg).
const users = [];

/* ============================ РЕГИСТРАЦИЯ ============================ */

// Правила валидации — выносим отдельно, чтобы использовать и в AJAX, и в обычном POST
const registerValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Имя обязательно')
    .matches(/^[А-Яа-яЁё\s-]+$/).withMessage('Имя: только кириллица, пробел и тире'),

  body('surname')
    .trim()
    .notEmpty().withMessage('Фамилия обязательна')
    .matches(/^[А-Яа-яЁё\s-]+$/).withMessage('Фамилия: только кириллица, пробел и тире'),

  body('patronymic')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[А-Яа-яЁё\s-]+$/).withMessage('Отчество: только кириллица, пробел и тире'),

  body('login')
    .trim()
    .notEmpty().withMessage('Логин обязателен')
    .matches(/^[A-Za-z0-9-]+$/).withMessage('Логин: только латиница, цифры и тире')
    .custom(value => {
      if (users.some(u => u.login === value)) {
        throw new Error('Такой логин уже занят');
      }
      return true;
    }),

  body('email')
    .trim()
    .notEmpty().withMessage('Email обязателен')
    .isEmail().withMessage('Некорректный email')
    .custom(value => {
      if (users.some(u => u.email === value)) {
        throw new Error('Этот email уже зарегистрирован');
      }
      return true;
    }),

  body('password')
    .notEmpty().withMessage('Пароль обязателен')
    .isLength({ min: 6 }).withMessage('Пароль — не менее 6 символов'),

  body('password_repeat')
    .notEmpty().withMessage('Повторите пароль')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Пароли не совпадают');
      }
      return true;
    }),

  body('rules')
    .notEmpty().withMessage('Нужно согласиться с правилами')
];

// Отдаём страницу регистрации
router.get('/register', (req, res) => {
  res.render('register', { title: 'Регистрация', page: 'register', errors: {}, old: {} });
});

// Обработка формы (AJAX → JSON)
router.post('/register', registerValidation, async (req, res) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    // Собираем ошибки по полям: { name: '...', email: '...' }
    const fieldErrors = {};
    errors.array().forEach(e => {
      if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg;
    });
    return res.status(422).json({ ok: false, errors: fieldErrors });
  }

  // Всё валидно — хешируем пароль и «сохраняем»
  const { name, surname, patronymic, login, email, password } = req.body;
  const hash = await bcrypt.hash(password, 10);

  users.push({ id: users.length + 1, name, surname, patronymic, login, email, password: hash });

  return res.json({ ok: true, message: 'Регистрация успешна! Теперь можно войти.' });
});

/* ============================ АВТОРИЗАЦИЯ ============================ */

const loginValidation = [
  body('login').trim().notEmpty().withMessage('Введите логин'),
  body('password').notEmpty().withMessage('Введите пароль')
];

router.get('/login', (req, res) => {
  res.render('login', { title: 'Авторизация', page: 'login', errors: {}, old: {} });
});

router.post('/login', loginValidation, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const fieldErrors = {};
    errors.array().forEach(e => { if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg; });
    return res.status(422).json({ ok: false, errors: fieldErrors });
  }

  const { login, password } = req.body;
  const user = users.find(u => u.login === login);

  // Одинаковое сообщение и для «нет пользователя», и для «неверный пароль» — безопаснее
  if (!user) {
    return res.status(401).json({ ok: false, errors: { form: 'Неверный логин или пароль' } });
  }
  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    return res.status(401).json({ ok: false, errors: { form: 'Неверный логин или пароль' } });
  }

  // Сохраняем в сессии (без пароля!)
  req.session.user = { id: user.id, name: user.name, login: user.login, email: user.email };
  return res.json({ ok: true, message: 'Вы вошли!', redirect: '/' });
});

/* ============================ ВЫХОД ============================ */
router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true, redirect: '/' }));
});

module.exports = router;