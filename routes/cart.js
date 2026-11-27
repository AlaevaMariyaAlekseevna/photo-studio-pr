const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db/knex');

const router = express.Router();

function getCart(req) {
  if (!req.session.cart) req.session.cart = {};
  return req.session.cart;
}

async function buildCartView(cart) {
  const ids = Object.keys(cart).map(Number);
  if (!ids.length) return { items: [], total: 0, count: 0 };

  const products = await db('products').whereIn('id', ids);
  const items = products
    .filter(p => cart[p.id] > 0)
    .map(p => ({
      product: p,
      qty: cart[p.id],
      sum: Number(p.price) * cart[p.id]
    }));

  const total = items.reduce((s, i) => s + i.sum, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);
  return { items, total, count };
}

router.get('/', async (req, res) => {
  const cart = getCart(req);
  const view = await buildCartView(cart);
  res.render('cart', { title: 'Корзина', page: 'cart', ...view });
});

router.post('/add/:id', async (req, res) => {
  const id = Number(req.params.id);
  const product = await db('products').where({ id, published: true }).first();
  if (!product || product.stock <= 0) return res.status(404).json({ ok: false, error: 'Товар недоступен' });

  const cart = getCart(req);
  const current = cart[id] || 0;
  if (current >= product.stock) return res.status(400).json({ ok: false, error: 'Больше нет в наличии' });

  cart[id] = current + 1;
  const view = await buildCartView(cart);
  res.json({ ok: true, qty: cart[id], ...view });
});

router.post('/update/:id', async (req, res) => {
  const id = Number(req.params.id);
  const delta = Number(req.body.delta);
  const cart = getCart(req);
  if (!cart[id]) return res.status(404).json({ ok: false, error: 'Товара нет в корзине' });

  const product = await db('products').where({ id }).first();
  let qty = cart[id] + delta;

  if (qty > product.stock) return res.status(400).json({ ok: false, error: 'Больше нет в наличии', qty: cart[id] });

  if (qty <= 0) delete cart[id];
  else cart[id] = qty;

  const view = await buildCartView(cart);
  res.json({ ok: true, qty: cart[id] || 0, ...view });
});

router.post('/remove/:id', async (req, res) => {
  delete getCart(req)[Number(req.params.id)];
  const view = await buildCartView(getCart(req));
  res.json({ ok: true, ...view });
});

router.post('/checkout', async (req, res) => {
  const { password } = req.body;
  const cart = getCart(req);
  if (!Object.keys(cart).length) return res.status(400).json({ ok: false, error: 'Корзина пуста' });
  if (!req.session.user) return res.status(401).json({ ok: false, error: 'Войдите в аккаунт' });

  const user = await db('users').where({ id: req.session.user.id }).first();
  if (!user) return res.status(401).json({ ok: false, error: 'Пользователь не найден' });
  if (!(await bcrypt.compare(password || '', user.password))) {
    return res.status(401).json({ ok: false, error: 'Неверный пароль' });
  }

  const view = await buildCartView(cart);

  const orderId = await db.transaction(async trx => {
    const [order] = await trx('orders').insert({ user_id: user.id, total: view.total }).returning('id');
    const id = order.id || order; // разные версии knex возвращают по-разному

    await trx('order_items').insert(view.items.map(i => ({
      order_id: id,
      product_id: i.product.id,
      name_snapshot: i.product.name,
      price_snapshot: i.product.price,
      qty: i.qty
    })));

    for (const i of view.items) {
      await trx('products').where({ id: i.product.id }).decrement('stock', i.qty);
    }
    return id;
  });

  req.session.cart = {};
  res.json({
    ok: true,
    message: `Заказ №${orderId} оформлен на сумму ${view.total.toLocaleString('ru-RU')} ₽`,
    redirect: '/profile'
  });
});

module.exports = router;