// server.js - simple Node.js/Express backend for bookings + Stripe + email (nodemailer)
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const Stripe = require('stripe');
const nodemailer = require('nodemailer');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const BOOKING_RECEIVER = process.env.BOOKING_RECEIVER || 'xanderislittylit@gmail.com';
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const stripe = STRIPE_SECRET_KEY ? Stripe(STRIPE_SECRET_KEY) : null;

// serve static
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.json());

// utility: send booking email
async function sendBookingEmail(subject, html) {
  // configure nodemailer SMTP transport via env
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 465,
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  const info = await transporter.sendMail({
    from: `"OneTouch Detailing" <${process.env.SMTP_USER}>`,
    to: BOOKING_RECEIVER,
    subject,
    html
  });

  return info;
}

// API: booking endpoint
app.post('/api/book', async (req, res) => {
  try {
    const b = req.body;
    // basic validation
    if (!b.name || !b.phone || !b.email || !b.service || !b.date || !b.time || !b.address) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Create a booking record (in-memory example) - in production, save to DB
    const booking = {
      id: 'bk_' + Date.now(),
      name: b.name,
      phone: b.phone,
      email: b.email,
      vehicle: b.vehicle || '',
      service: b.service,
      amount_cents: b.amount_cents || 0,
      date: b.date,
      time: b.time,
      address: b.address,
      notes: b.notes || '',
      paymentOption: b.paymentOption || 'in_person',
      createdAt: new Date().toISOString()
    };

    // send booking email
    const html = `
      <h3>New booking — ${booking.service}</h3>
      <ul>
        <li><strong>Name:</strong> ${booking.name}</li>
        <li><strong>Phone:</strong> ${booking.phone}</li>
        <li><strong>Email:</strong> ${booking.email}</li>
        <li><strong>Vehicle:</strong> ${booking.vehicle}</li>
        <li><strong>Service:</strong> ${booking.service}</li>
        <li><strong>Date / Time:</strong> ${booking.date} ${booking.time}</li>
        <li><strong>Address:</strong> ${booking.address}</li>
        <li><strong>Notes:</strong> ${booking.notes}</li>
        <li><strong>Payment Option:</strong> ${booking.paymentOption}</li>
        <li><strong>Amount (cents):</strong> ${booking.amount_cents}</li>
      </ul>
    `;

    // If pay online -> create Stripe Checkout
    if (booking.paymentOption === 'online' && stripe) {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        customer_email: booking.email,
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: { name: booking.service },
            unit_amount: booking.amount_cents,
          },
          quantity: 1
        }],
        success_url: `${BASE_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${BASE_URL}/cancel.html`,
        metadata: { bookingId: booking.id, email: booking.email, name: booking.name }
      });

      // send a provisional email (optional) saying we received booking and awaiting payment
      await sendBookingEmail(`New booking (awaiting payment) — ${booking.name}`, html + `<p>Stripe Checkout started: ${session.url}</p>`);

      return res.json({ checkoutUrl: session.url });
    }

    // pay in person -> send email and respond
    await sendBookingEmail(`New booking — ${booking.name}`, html);

    return res.json({ success: true, bookingId: booking.id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Stripe webhook endpoint
app.post('/webhook', bodyParser.raw({ type: 'application/json' }), (req, res) => {
  if (!stripe || !STRIPE_WEBHOOK_SECRET) {
    console.warn('Stripe webhook called but Stripe not configured.');
    return res.status(400).send('Stripe not configured');
  }

  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed.', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    console.log('Payment succeeded for session:', session.id, 'metadata:', session.metadata);
    // TODO: mark booking paid in DB and notify business
    // Example: send email notifying payment succeeded (omitted for brevity)
  }

  res.json({ received: true });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
