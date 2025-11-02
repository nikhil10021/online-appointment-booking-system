// src/pages/PatientDashboard.jsx
import React from "react";
import { useAuth } from "../context/AuthContext";

const PatientDashboard = () => {
  const { user } = useAuth();

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h2>Welcome, {user?.name || "Patient"} 👋</h2>
      <p>You can book and view your appointments here.</p>
      <button style={{ padding: "8px 20px" }}>Book Appointment</button>
    </div>
  );
};

export default PatientDashboard;
