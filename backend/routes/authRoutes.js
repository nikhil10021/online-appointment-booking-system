import express from "express";
import jwt from "jsonwebtoken";
import db from "../config/db.js"; // your MySQL connection file
const router = express.Router();

router.post("/login", async (req, res) => {
  const { email, password, role } = req.body;

  if (!email || !password || !role) {
    return res.status(400).json({ message: "Missing credentials" });
  }

  // Decide which table to check
  let table = "";
  if (role === "admin") table = "admin";
  else if (role === "doctor") table = "doctors";
  else table = "patients";

  const sql = `SELECT * FROM ${table} WHERE email = ? AND password = ?`;

  db.query(sql, [email, password], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: "Database error" });
    }

    if (result.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = result[0];
    const token = jwt.sign(
      { id: user.id, email: user.email, role },
      "secretkey",
      { expiresIn: "2h" }
    );

    return res.json({
      message: "Login successful",
      token,
      user: { id: user.id, name: user.name, role },
    });
  });
});

export default router;
