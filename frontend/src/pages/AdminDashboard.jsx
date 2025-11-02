// src/pages/AdminDashboard.jsx
import React from "react";
import { useAuth } from "../context/AuthContext";

const AdminDashboard = () => {
  const { user } = useAuth();

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h2>Welcome, {user?.name || "Admin"} 🧑‍💼</h2>
      <p>You can manage doctors, patients, and view all appointments here.</p>
      <button style={{ padding: "8px 20px" }}>Manage Users</button>
    </div>
  );
};

export default AdminDashboard;
