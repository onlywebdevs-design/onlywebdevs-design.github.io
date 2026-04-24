'use strict';

const db = require('../config/database');

const showHelp = async (req, res, next) => {
  try {
    const { rows: tickets } = req.session.user
      ? await db.query(`SELECT * FROM support_tickets WHERE user_id=$1 ORDER BY created_at DESC LIMIT 10`, [req.session.user.id])
      : { rows: [] };
    res.render('support/index', { title: 'Help Center', tickets, csrfToken: req.session.user ? req.csrfToken() : null });
  } catch (err) { next(err); }
};

const createTicket = async (req, res, next) => {
  try {
    const { subject, category, body } = req.body;
    const userId = req.session.user.id;
    const { rows: [ticket] } = await db.query(
      `INSERT INTO support_tickets (user_id, subject, category) VALUES ($1,$2,$3) RETURNING *`,
      [userId, subject, category]
    );
    await db.query(`INSERT INTO ticket_messages (ticket_id, sender_id, body) VALUES ($1,$2,$3)`, [ticket.id, userId, body]);
    req.session.flash = { success: 'Support ticket created.' };
    res.redirect('/support');
  } catch (err) { next(err); }
};

const showFaq = async (req, res, next) => {
  try {
    const { rows: faqs } = await db.query(`SELECT * FROM faqs WHERE is_active=TRUE ORDER BY category, sort_order`);
    const grouped = faqs.reduce((acc, faq) => {
      (acc[faq.category] = acc[faq.category] || []).push(faq);
      return acc;
    }, {});
    res.render('support/faq', { title: 'FAQ', grouped });
  } catch (err) { next(err); }
};

const showNews = async (req, res, next) => {
  try {
    const { rows: articles } = await db.query(`SELECT * FROM news_articles WHERE is_published=TRUE ORDER BY published_at DESC LIMIT 30`);
    res.render('news', { title: 'Market News', articles });
  } catch (err) { next(err); }
};

const showEducation = async (req, res, next) => {
  try {
    const { rows: articles } = await db.query(`SELECT * FROM education_articles WHERE is_published=TRUE ORDER BY created_at DESC`);
    res.render('education', { title: 'Trading Academy', articles });
  } catch (err) { next(err); }
};

module.exports = { showHelp, createTicket, showFaq, showNews, showEducation };
