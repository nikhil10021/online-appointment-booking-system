import React, { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const DoctorDashboard = () => {
  // token ab context se milega
  const { token } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const res = await api.get("/appointments/doctor", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setAppointments(res.data);
      } catch (err) {
        setError(err.response?.data?.error || "Failed to fetch appointments");
      }
    };
    if (token) fetchAppointments();
    // Agar token missing hai toh request mat bhejo
  }, [token]);

  return (
    <div style={{ padding: "40px" }}>
      <h2>Welcome, Doctor 🩺</h2>
      <p>Here you can view and manage your appointments.</p>
      <hr style={{ margin: "20px 0" }} />
      {error && <p style={{ color: "red" }}>{error}</p>}
      {appointments.length === 0 ? (
        <p>No appointments found.</p>
      ) : (
        <table
          border="1"
          cellPadding="10"
          style={{ marginTop: "20px", borderCollapse: "collapse", width: "100%" }}
        >
          <thead style={{ background: "#f0f0f0" }}>
            <tr>
              <th>Patient Name</th>
              <th>Email</th>
              <th>Date</th>
              <th>Time</th>
              <th>Status</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {appointments.map((a) => (
              <tr key={a.id}>
                <td>{a.patient_name}</td>
                <td>{a.patient_email}</td>
                <td>{a.appointment_date}</td>
                <td>{a.appointment_time || "-"}</td>
                <td>{a.status}</td>
                <td>{a.notes || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default DoctorDashboard;
