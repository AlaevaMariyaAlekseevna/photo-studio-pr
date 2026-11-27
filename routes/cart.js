const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();
const db = require('../db'); // ваш knex-инстанс

/* ---------- Вспомогательные ---------- */

// Получить корзину как массив позиций с данными товара из БД
async function getCartItems(req) {
  const cart = req.session.cart || {};
  const ids = Object.keys(cart).map(Number);
  if (!ids.length) return [];

  const products = await db('products').whereIn('id', ids);
  return products.map(p => ({
    product: p,
    qty: cart[p.id],
    subtotal: Number(p.price) * cart[p.id]
  }));
}

function cartCount(req) {
  const cart = req.session.cart || {};
  return Object.values(cart).reduce((s, q) => s + q, 0);
}

// Делаем счётчик корзины доступным во всех шаблонах
router.use((req, res, next) => {
  res.locals.cartCount = cartCount(req);
  next();
});

/* ---------- Страница корзины ---------- */

router.get('/', async (req, res) => {
  const items = await getCartItems(req);
  const total = items.reduce((s, i) => s + i.subtotal, 0);
  res.render('cart', {
    title: 'Корзина',
    page: 'cart',
    items,
    total
  });
});

/* ---------- Добавить товар ---------- */

router.post('/add/:id', async (req, res) => {
  const id = Number(req.params.id);
  const product = await db('products').where({ id }).first();

  if (!product || product.stock <= 0 || !product.published) {
    return res.status(400).json({ ok: false, error: 'Товар недоступен' });
  }

  req.session.cart = req.session.cart || {};
  const current = req.session.cart[id] || 0;

  if (current + 1 > product.stock) {
    return res.status(400).json({ ok: false, error: 'Больше нет в наличии' });
  }
  req.session.cart[id] = current + 1;

  res.json({ ok: true, qty: req.session.cart[id], cartCount: cartCount(req) });
});

/* ---------- Изменить количество (+1 / -1 / напрямую) ---------- */

router.post('/update/:id', async (req, res) => {
  const id = Number(req.params.id);
  const product = await db('products').where({ id }).first();
  if (!product) return res.status(404).json({ ok: false, error: 'Товар не найден' });

  const cart = req.session.cart || {};
  let qty = cart[id] || 0;

  // delta: +1 / -1, либо qty — точное значение
  if (req.body.delta !== undefined) {
    qty += Number(req.body.delta);
  } else if (req.body.qty !== undefined) {
    qty = Number(req.body.qty);
  } else {
    return res.status(400).json({ ok: false, error: 'Не указано количество' });
  }

  if (qty < 1) {
    delete cart[id];
    req.session.cart = cart;
    return res.json({ ok: true, removed: true, cartCount: cartCount(req) });
  }
  if (qty > product.stock) {
    return res.status(400).json({ ok: false, error: `В наличии только ${product.stock}` });
  }

  cart[id] = qty;
  req.session.cart = cart;

  res.json({
    ok: true,
    qty,
    subtotal: Number(product.price) * qty,
    cartCount: cartCount(req)
  });
});

/* ---------- Удалить позицию ---------- */

router.post('/remove/:id', (req, res) => {
  const id = Number(req.params.id);
  if (req.session.cart) {
    delete req.session.cart[id];
  }
  res.json({ ok: true, cartCount: cartCount(req) });
});

/* ---------- Оформить заказ ---------- */

router.post('/checkout', async (req, res) => {
  // 1. Пользователь должен быть авторизован
  if (!req.session.user) {
    return res.status(401).json({ ok: false, error: 'Войдите в систему' });
  }

  const { password } = req.body;
  if (!password) {
    return res.status(422).json({ ok: false, error: 'Введите пароль' });
  }

  // 2. Проверяем пароль через bcrypt
  const user = await db('users').where({ id: req.session.user.id }).first();
  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    return res.status(401).json({ ok: false, error: 'Неверный пароль' });
  }

  // 3. Собираем корзину заново из БД (цена актуальна)
  const items = await getCartItems(req);
  if (!items.length) {
    return res.status(400).json({ ok: false, error: 'Корзина пуста' });
  }

  // Проверим, что количество не превышает stock
  for (const i of items) {
    if (i.qty > i.product.stock) {
      return res.status(400).json({
        ok: false,
        error: `Товара «${i.product.name}» в наличии только ${i.product.stock}`
      });
    }
  }

  const total = items.reduce((s, i) => s + i.subtotal, 0);

  // 4. Транзакция: создаём заказ + позиции, уменьшаем stock
  try {
    const orderId = await db.transaction(async trx => {
      const [order] = await trx('orders')
        .insert({ user_id: user.id, total })
        .returning('id');

      const orderId = order.id || order; // knex(pg) может вернуть объект или число

      await trx('order_items').insert(
        items.map(i => ({
          order_id: orderId,
          product_id: i.product.id,
          name_snapshot: i.product.name,
          price_snapshot: i.product.price,
          qty: i.qty
        }))
      );

      // Уменьшаем остатки
      for (const i of items) {
        await trx('products')
          .where({ id: i.product.id })
          .decrement('stock', i.qty);
      }

      return orderId;
    });

    // 5. Очищаем корзину
    req.session.cart = {};
    return res.json({ ok: true, orderId });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, error: 'Ошибка при создании заказа' });
  }
});

module.exports = router;