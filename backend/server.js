// server.js
// Online Appointment Booking System backend
// Tech stack: Node.js + Express + MySQL + JWT + bcryptjs
// Roles: Doctor, Patient, Admin

require('dotenv').config();               // .env फ़ाइल से environment variables लोड करता है
const express = require('express');
const mysql = require('mysql2');          // MySQL से कनेक्शन के लिए
const bcrypt = require('bcryptjs');       // password को hash करने के लिए
const jwt = require('jsonwebtoken');      // authentication के लिए JSON Web Tokens
const cors = require('cors');             // CORS allow करने के लिए (React frontend connect करने हेतु)
const util = require('util');             // async-await में MySQL query चलाने के लिए

const app = express();
app.use(express.json());                  // JSON body parse करने के लिए
app.use(cors());

// ---- Configuration from .env file ----
const PORT = process.env.PORT || 5000;
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'appointment_db';
const JWT_SECRET = process.env.JWT_SECRET || 'mysecretkey123';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h';

// ---- MySQL connection setup ----
const db = mysql.createConnection({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASS,
  multipleStatements: true // एक साथ एक से ज़्यादा SQL statement run करने की अनुमति देता है
});

// MySQL queries को Promise-based बनाने के लिए
const dbQuery = util.promisify(db.query).bind(db);

// -------- DATABASE का initialization --------
async function initDb() {
  try {
    // Database create अगर exist नहीं करता
    await dbQuery(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`;`);
    await dbQuery(`USE \`${DB_NAME}\`;`);

    // Doctors table
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS doctors (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Patients table
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS patients (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Admin table
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS admin (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Appointments table (Foreign keys patients और doctors से link होती हैं)
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS appointments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        patient_id INT NOT NULL,
        doctor_id INT NOT NULL,
        appointment_date DATE NOT NULL,
        appointment_time VARCHAR(10),
        status VARCHAR(50) DEFAULT 'Pending',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
        FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
      );
    `);

    console.log('✅ Database and tables ready.');
  } catch (err) {
    console.error('DB init error:', err);
    process.exit(1);  // गलती आने पर process रोक देता है
  }
}

// Database connect और server start करना
db.connect(async (err) => {
  if (err) {
    console.error('MySQL connection error:', err);
    process.exit(1);
  }
  console.log('✅ Connected to MySQL server.');

  await initDb(); // Tables initialize करता है
  app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
});

// -------- Utility functions --------

// JWT token sign करने के लिए function
function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Middleware: auth verify करता है
function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }
    const token = authHeader.split(' ')[1];
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) return res.status(403).json({ error: 'Invalid or expired token' });
      req.user = decoded; // decoded data => { id, role, iat, exp }
      next();
    });
  } catch (err) {
    next(err);
  }
}

// Async handler so we can handle errors easily
const asyncHandler = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// -------- ROUTES --------

// Health check route
app.get('/', (req, res) => res.json({ message: 'Appointment backend up' }));

// Register APIs for doctor/patient/admin
app.post('/api/register/:role', asyncHandler(async (req, res) => {
  const { role } = req.params;
  const { name, email, password } = req.body;

  // Valid role check
  if (!['doctor', 'patient', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email, password required' });
  }

  const table =
    role === 'doctor' ? 'doctors' :
    role === 'patient' ? 'patients' : 'admin';

  const hashed = await bcrypt.hash(password, 10); // password secure तरीके से store

  try {
    await dbQuery(`INSERT INTO ${table} (name, email, password) VALUES (?, ?, ?)`, [name, email, hashed]);
    res.json({ message: `${role} registered successfully` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') res.status(400).json({ error: 'Email already registered' });
    else throw err;
  }
}));

// Login (JWT token generate होता है)
app.post('/api/login/:role', asyncHandler(async (req, res) => {
  const { role } = req.params;
  const { email, password } = req.body;

  if (!['doctor', 'patient', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  const table =
    role === 'doctor' ? 'doctors' :
    role === 'patient' ? 'patients' : 'admin';

  const rows = await dbQuery(`SELECT * FROM ${table} WHERE email = ? LIMIT 1`, [email]);
  if (!rows.length) return res.status(400).json({ error: 'User not found' });

  const user = rows[0];
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(400).json({ error: 'Invalid credentials' });

  const token = signToken({ id: user.id, role });
  res.json({ message: 'Login success', token, user: { id: user.id, name: user.name, email: user.email } });
}));

// Patient appointment booking
app.post('/api/appointments', verifyToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'patient')
    return res.status(403).json({ error: 'Only patients can book appointments' });

  const { doctor_id, appointment_date, appointment_time, notes } = req.body;
  if (!doctor_id || !appointment_date)
    return res.status(400).json({ error: 'doctor_id and appointment_date required' });

  await dbQuery(
    `INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [req.user.id, doctor_id, appointment_date, appointment_time || null, notes || null]
  );

  res.json({ message: 'Appointment booked (Pending)' });
}));

// Doctor can view their appointments
app.get('/api/appointments/doctor', verifyToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'doctor')
    return res.status(403).json({ error: 'Only doctors can view this route' });

  const rows = await dbQuery(`
    SELECT a.*, p.name as patient_name, p.email as patient_email
    FROM appointments a
    JOIN patients p ON a.patient_id = p.id
    WHERE a.doctor_id = ?
    ORDER BY a.appointment_date DESC, a.created_at DESC
  `, [req.user.id]);

  res.json(rows);
}));

// Admin can view all appointments
app.get('/api/appointments', verifyToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'Only admin can view all appointments' });

  const rows = await dbQuery(`
    SELECT a.*, p.name as patient_name, p.email as patient_email, d.name as doctor_name, d.email as doctor_email
    FROM appointments a
    JOIN patients p ON a.patient_id = p.id
    JOIN doctors d ON a.doctor_id = d.id
    ORDER BY a.appointment_date DESC, a.created_at DESC
  `);
  res.json(rows);
}));

// Admin can see all users
app.get('/api/users/:type', verifyToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'Only admin' });

  const type = req.params.type;
  if (!['doctors','patients','admin'].includes(type))
    return res.status(400).json({ error: 'Invalid user type' });

  const rows = await dbQuery(`SELECT id, name, email, created_at FROM ${type}`);
  res.json(rows);
}));

// Doctor/Admin: update appointment status
app.put('/api/appointments/:id/status', verifyToken, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['Accepted','Rejected','Completed','Pending'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });

  const rows = await dbQuery(`SELECT * FROM appointments WHERE id = ? LIMIT 1`, [id]);
  if (!rows.length) return res.status(404).json({ error: 'Appointment not found' });

  const appt = rows[0];
  if (req.user.role === 'doctor' && req.user.id !== appt.doctor_id)
    return res.status(403).json({ error: 'Not authorized to change this appointment' });

  if (req.user.role === 'patient')
    return res.status(403).json({ error: 'Patients cannot change status' });

  await dbQuery(`UPDATE appointments SET status = ? WHERE id = ?`, [status, id]);
  res.json({ message: 'Status updated' });
}));

// -------- Global Error Handler --------
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Server error', details: err.message });
});
