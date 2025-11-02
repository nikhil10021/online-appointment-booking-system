import React from "react";
import { useNavigate } from "react-router-dom";
import "./App.css";

const App = () => {
  const navigate = useNavigate();

  return (
    <div className="app-container">
      <h1 className="app-title">🩺 Online Appointment Booking System</h1>
      <p className="app-subtitle">Select your role to login</p>

      <div className="button-group">
        <button className="role-btn patient" onClick={() => navigate("/login?role=patient")}>
          Patient Login
        </button>
        <button className="role-btn doctor" onClick={() => navigate("/login?role=doctor")}>
          Doctor Login
        </button>
        <button className="role-btn admin" onClick={() => navigate("/login?role=admin")}>
          Admin Login
        </button>
      </div>
    </div>
  );
};

export default App;
