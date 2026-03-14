const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const { MongoClient, ObjectId } = require('mongodb');
const app = express();
const PORT = 3000;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB Connection URI
const MONGO_URI = 'mongodb://localhost:27017';
const DB_NAME = 'carRentalDB';

// Main connection
let db, cartCollection, paymentCollection, bookingCollection;

MongoClient.connect(MONGO_URI, { useUnifiedTopology: true })
    .then(client => {
        console.log('Connected to MongoDB');
        db = client.db(DB_NAME);
        cartCollection = db.collection('cart');
        paymentCollection = db.collection('payments');
        bookingCollection = db.collection('bookings');
    })
    .catch(err => console.error('MongoDB connection error:', err));

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'mainindex.html'));
});

// Get all cart items
app.get('/cart', async (req, res) => {
    try {
        const cart = await cartCollection.find().toArray();
        res.json(cart);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch cart items' });
    }
});

// Add item to cart
app.post('/cart', async (req, res) => {
    try {
        const { carName, price } = req.body;
        const existing = await cartCollection.findOne({ carName });

        if (existing) {
            return res.status(400).json({ message: 'Car already in cart' });
        }

        await cartCollection.insertOne({ carName, price });
        const updatedCart = await cartCollection.find().toArray();
        res.json({ message: 'Car added to cart', cart: updatedCart });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add to cart' });
    }
});

// Delete item from cart by index
app.delete('/cart/:index', async (req, res) => {
    try {
        const index = parseInt(req.params.index);
        const cart = await cartCollection.find().toArray();

        if (index >= 0 && index < cart.length) {
            const item = cart[index];
            await cartCollection.deleteOne({ _id: item._id });
            const updatedCart = await cartCollection.find().toArray();
            res.json({ message: 'Car removed from cart', cart: updatedCart });
        } else {
            res.status(404).json({ message: 'Item not found in cart' });
        }
    } catch (err) {
        res.status(500).json({ error: 'Failed to remove item from cart' });
    }
});

// Checkout (payment + booking)
app.post('/checkout', async (req, res) => {
    try {
        const cart = await cartCollection.find().toArray();

        if (cart.length === 0) {
            return res.status(400).json({ message: 'Cart is empty' });
        }

        const discountApplied = req.body.discountApplied || false;
        const paymentMethod = req.body.paymentMethod || 'credit-card';
        let totalAmount = req.body.total;
        let originalTotal = req.body.originalTotal;

        if (totalAmount === undefined || originalTotal === undefined) {
            originalTotal = cart.reduce((sum, item) => sum + (item.price || 0), 0);
            totalAmount = discountApplied ? Math.round(originalTotal * 0.9) : originalTotal;
        }

        const discountAmount = discountApplied ? (originalTotal - totalAmount) : 0;
        const bookingId = 'TD' + Math.floor(100000 + Math.random() * 900000);

        const paymentRecord = {
            bookingId,
            amount: totalAmount,
            originalAmount: originalTotal,
            discountApplied,
            discountAmount,
            discountPercentage: discountApplied ? 10 : 0,
            paymentMethod,
            timestamp: new Date().toISOString(),
            status: 'completed'
        };

        const bookingRecord = {
            bookingId,
            amount: totalAmount,
            originalAmount: originalTotal,
            discountApplied,
            discountAmount,
            cars: cart,
            timestamp: new Date().toISOString(),
            status: 'confirmed'
        };

        await paymentCollection.insertOne(paymentRecord);
        await bookingCollection.insertOne(bookingRecord);
        await cartCollection.deleteMany({}); // Clear cart

        res.json({
            message: 'Payment successful',
            bookingId,
            amount: totalAmount,
            originalAmount,
            discountApplied,
            discountAmount
        });

    } catch (err) {
        res.status(500).json({ error: 'Checkout failed' });
    }
});

// Get booking history
app.get('/bookings', async (req, res) => {
    try {
        const bookings = await bookingCollection.find().toArray();
        res.json(bookings);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch bookings' });
    }
});

// Get payment history
app.get('/payments', async (req, res) => {
    try {
        const payments = await paymentCollection.find().toArray();
        res.json(payments);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch payments' });
    }
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));






































// const express = require('express');
// const fs = require('fs');
// const path = require('path');
// const bodyParser = require('body-parser');
// const app = express();
// const PORT = 3000;

// app.use(bodyParser.json());
// app.use(express.static(path.join(__dirname, 'public')));

// // Ensure data files exist
// const CART_FILE = path.join(__dirname, 'cart.json');
// const PAYMENT_FILE = path.join(__dirname, 'payments.json');
// const BOOKINGS_FILE = path.join(__dirname, 'bookings.json');

// if (!fs.existsSync(CART_FILE)) fs.writeFileSync(CART_FILE, JSON.stringify([]));
// if (!fs.existsSync(PAYMENT_FILE)) fs.writeFileSync(PAYMENT_FILE, JSON.stringify([]));
// if (!fs.existsSync(BOOKINGS_FILE)) fs.writeFileSync(BOOKINGS_FILE, JSON.stringify([]));

// // Serve mainindex.html when visiting "/"
// app.get('/', (req, res) => {
//   res.sendFile(path.join(__dirname, 'public', 'mainindex.html'));
// });

// // API Routes
// app.get('/cart', (req, res) => {
//   const cart = JSON.parse(fs.readFileSync(CART_FILE));
//   res.json(cart);
// });

// app.post('/cart', (req, res) => {
//   const cart = JSON.parse(fs.readFileSync(CART_FILE));
  
//   // Check if car already exists in cart
//   const carExists = cart.some(item => item.carName === req.body.carName);
  
//   if (carExists) {
//     return res.status(400).json({ message: 'Car already in cart' });
//   }
  
//   // If car doesn't exist, add it to cart
//   cart.push(req.body);
//   fs.writeFileSync(CART_FILE, JSON.stringify(cart));
//   res.json({ message: 'Car added to cart', cart });
// });

// // Add route to delete items from cart
// app.delete('/cart/:index', (req, res) => {
//   const cart = JSON.parse(fs.readFileSync(CART_FILE));
//   const index = parseInt(req.params.index);
  
//   if (index >= 0 && index < cart.length) {
//     cart.splice(index, 1);
//     fs.writeFileSync(CART_FILE, JSON.stringify(cart));
//     res.json({ message: 'Car removed from cart', cart });
//   } else {
//     res.status(404).json({ message: 'Item not found in cart' });
//   }
// });

// app.post('/checkout', (req, res) => {
//   // Read the current cart
//   const cart = JSON.parse(fs.readFileSync(CART_FILE));
  
//   // Check if cart is empty
//   if (cart.length === 0) {
//     return res.status(400).json({ message: 'Cart is empty' });
//   }
  
//   // Get existing payments and bookings
//   let payments = [];
//   let bookings = [];
  
//   if (fs.existsSync(PAYMENT_FILE)) {
//     payments = JSON.parse(fs.readFileSync(PAYMENT_FILE));
//   }
  
//   if (fs.existsSync(BOOKINGS_FILE)) {
//     bookings = JSON.parse(fs.readFileSync(BOOKINGS_FILE));
//   }
  
//   // Generate a booking ID
//   const bookingId = 'TD' + Math.floor(100000 + Math.random() * 900000);
  
//   // Get payment details from request
//   const discountApplied = req.body.discountApplied || false;
//   const paymentMethod = req.body.paymentMethod || 'credit-card';
  
//   // IMPORTANT: Use the total amount directly from the request
//   // This ensures we use the discounted amount if a coupon was applied
//   let totalAmount;
//   let originalTotal;
  
//   if (req.body.total !== undefined) {
//     // If a total is provided in the request, use it as the final amount to charge
//     totalAmount = req.body.total;
    
//     // Use the provided original total or calculate it
//     if (req.body.originalTotal !== undefined) {
//       originalTotal = req.body.originalTotal;
//     } else if (discountApplied) {
//       // If discount applied but no original total provided, estimate it (this is a fallback)
//       originalTotal = Math.round(totalAmount / 0.9);
//     } else {
//       originalTotal = totalAmount;
//     }
//   } else {
//     // If no total provided, calculate from cart items (fallback method)
//     originalTotal = 0;
//     cart.forEach(carItem => {
//       originalTotal += carItem.price || 0;
//     });
    
//     // Apply discount if needed
//     totalAmount = discountApplied ? Math.round(originalTotal * 0.9) : originalTotal;
//   }
  
//   // Calculate discount amount
//   const discountAmount = discountApplied ? (originalTotal - totalAmount) : 0;
  
//   // Create payment record with discount information
//   const paymentRecord = {
//     bookingId,
//     amount: totalAmount,
//     originalAmount: originalTotal,
//     discountApplied,
//     discountAmount: discountAmount,
//     discountPercentage: discountApplied ? 10 : 0,
//     paymentMethod,
//     timestamp: new Date().toISOString(),
//     status: 'completed'
//   };
  
//   // Create booking record with discount information
//   const bookingRecord = {
//     bookingId,
//     amount: totalAmount,
//     originalAmount: originalTotal,
//     discountApplied,
//     discountAmount: discountAmount,
//     cars: cart,
//     timestamp: new Date().toISOString(),
//     status: 'confirmed'
//   };
  
//   // Save records
//   payments.push(paymentRecord);
//   fs.writeFileSync(PAYMENT_FILE, JSON.stringify(payments));
  
//   bookings.push(bookingRecord);
//   fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(bookings));
  
//   // Clear cart after payment
//   fs.writeFileSync(CART_FILE, JSON.stringify([]));
  
//   res.json({ 
//     message: 'Payment successful', 
//     bookingId,
//     amount: totalAmount,
//     originalAmount: originalTotal,
//     discountApplied,
//     discountAmount: discountAmount
//   });
// });

// // Add route to get booking history
// app.get('/bookings', (req, res) => {
//   const bookings = JSON.parse(fs.readFileSync(BOOKINGS_FILE));
//   res.json(bookings);
// });

// // Add route to get payment history
// app.get('/payments', (req, res) => {
//   const payments = JSON.parse(fs.readFileSync(PAYMENT_FILE));
//   res.json(payments);
// });

// // Start server
// app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));