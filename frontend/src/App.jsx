
import React, { useEffect, useState } from "react";

const API_URL = "/api";

function App() {
  const [users, setUsers] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchUsers() {
    try {
      const response = await fetch(`${API_URL}/users`);

      if (!response.ok) throw new Error("Unable to fetch users");

      setUsers(await response.json());
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function addUser(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email })
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error);

      setName("");
      setEmail("");
      setMessage("User added successfully!");
      await fetchUsers();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <main className="container">
      <header>
        <h1>EKS Full Stack Application</h1>
        <p>React + Node.js + PostgreSQL</p>
        <span className="status">Application Dashboard</span>
      </header>

      <section className="card">
        <h2>Add New User</h2>

        <form onSubmit={addUser}>
          <input
            type="text"
            placeholder="Enter name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <input
            type="email"
            placeholder="Enter email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <button disabled={loading}>
            {loading ? "Saving..." : "Add User"}
          </button>
        </form>

        {message && <p className="message">{message}</p>}
      </section>

      <section className="card">
        <h2>Registered Users ({users.length})</h2>

        <button onClick={fetchUsers}>Refresh Users</button>

        {users.length === 0 ? (
          <p>No users found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.id}</td>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

export default App;
