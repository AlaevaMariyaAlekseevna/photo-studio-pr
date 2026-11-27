const express = require('express');
const router = express.Router();
const store = require('../data/store');

// Проверка авторизации — только для этого роутера
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/auth/login');
  }
  next();
}

router.use(requireAuth);

// Страница кабинета
router.get('/', (req, res) => {
  const orders = store.getOrdersByUser(req.session.user.id);

  // Считаем суммарное количество товаров в каждом заказе
  const list = orders.map(o => ({
    ...o,
    itemsCount: o.items.reduce((s, i) => s + i.qty, 0)
  }));

  res.render('profile', {
    title: 'Личный кабинет',
    page: 'profile',
    orders: list
  });
});

// Удаление заказа (AJAX)
router.post('/orders/:id/delete', (req, res) => {
  const ok = store.removeOrder(req.params.id, req.session.user.id);
  if (!ok) {
    return res.status(400).json({
      ok: false,
      error: 'Удалять можно только новые заказы'
    });
  }
  res.json({ ok: true });
});

module.exports = router;