// server.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express(); // FIX: missing = operator
const PORT = 3000;
const SECRET_KEY = 'your-very-secure-secret'; // In production, use environment variables!

// Serve the public/ folder as static files
// This means index.html is accessible at http://localhost:3000
const path = require('path');
app.use(express.static(path.join(__dirname, 'public')));

// Enable CORS — covers Live Server (5500) AND direct access via localhost:3000
app.use(cors({
    origin: [
        'http://127.0.0.1:5500',
        'http://localhost:5500',
        'http://localhost:3000',
        'http://127.0.0.1:3000'
    ]
}));

// Middleware to parse JSON
app.use(express.json());

// In-memory "database" (replace with MySQL later)
// Passwords hashed immediately at startup — the placeholder '$2a$10$...' trick
// never worked because the string already contains '$2a$', so the if-check
// was always false and passwords were never actually hashed.
let users = [
    { id: 1, username: 'admin', password: bcrypt.hashSync('admin123', 10), role: 'admin' },
    { id: 2, username: 'alice', password: bcrypt.hashSync('user123',  10), role: 'user'  }
];

// AUTH ROUTES
// POST /api/register
app.post('/api/register', async (req, res) => {
    const { username, password, role = 'user' } = req.body; // FIX: missing closing } and = destructuring

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required' });
    }

    // Check if user exists
    const existing = users.find(u => u.username === username); // FIX: missing = assignment operator
    if (existing) {
        return res.status(409).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10); // FIX: missing = and removed stray space in .hash (password, 10)
    const newUser = {
        id: users.length + 1,
        username,
        password: hashedPassword, // FIX: "hashed Password" → hashedPassword (removed stray space)
        role // Note: In real apps, role should NOT be set by client!
    };

    users.push(newUser);
    res.status(201).json({ message: 'User registered', username, role });
});

// POST /api/login
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    // Match by username OR by email (since registerAccount uses email as username)
    const user = users.find(u =>
        u.username === username || u.username === username.toLowerCase()
    );
    if (!user || !await bcrypt.compare(password, user.password)) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role }, // FIX: ) → } to close the object literal
        SECRET_KEY,
        { expiresIn: '1h' }
    );

    res.json({ token, user: { username: user.username, role: user.role } }); // FIX: moved inside the route handler (was after });)
});

// PROTECTED ROUTE: Get user profile
app.get('/api/profile', authenticateToken, (req, res) => {
    res.json({ user: req.user });
});

// ROLE-BASED PROTECTED ROUTE: Admin-only
app.get('/api/admin/dashboard', authenticateToken, authorizeRole('admin'), (req, res) => {
    res.json({ message: 'Welcome to admin dashboard!', data: 'Secret admin info' });
});

// PUBLIC ROUTE: Guest content
app.get('/api/content/guest', (req, res) => {
    res.json({ message: 'Public content for all visitors' });
});

// MIDDLEWARE
// Token authentication
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization']; // FIX: missing = assignment operator
    const token = authHeader && authHeader.split(' ')[1]; // FIX: missing = assignment operator — Bearer TOKEN

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token' });
        req.user = user; // FIX: missing = assignment operator
        next();
    });
} // FIX: missing closing } for authenticateToken function

// Role authorization
function authorizeRole(role) { // FIX: removed stray space in authorizeRole (role)
    return (req, res, next) => {
        if (req.user.role !== role) {
            return res.status(403).json({ error: 'Access denied: insufficient permissions' }); // FIX: moved return inside the if block
        }
        next();
    };
}

// Start server
app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);  // FIX: missing opening backtick
    console.log(`Try logging in with:`);                         // FIX: missing opening backtick
    console.log(`Admin: username=admin, password=admin123`);     // FIX: inconsistent quotes → backticks
    console.log(`User:  username=alice, password=user123`);       // FIX: inconsistent quotes → backticks
});