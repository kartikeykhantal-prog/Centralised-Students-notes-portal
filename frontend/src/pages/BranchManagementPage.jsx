
import { useEffect, useState } from "react";
import { api } from "../api";
import { Network, Plus, RefreshCw, Power } from "lucide-react";

export const BranchManagementPage = () => {
  const [branches, setBranches] = useState([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadBranches = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.getBranches();
      setBranches(response.data || []);
    } catch (err) {
      setError(err.message || "Unable to load branches.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim() || !code.trim()) {
      setError("Please enter both branch name and code.");
      return;
    }

    setSaving(true);

    try {
      await api.createBranch({
        name: name.trim(),
        code: code.trim().toUpperCase()
      });

      setName("");
      setCode("");
      setSuccess("Branch created successfully.");
      await loadBranches();
    } catch (err) {
      setError(err.message || "Unable to create branch.");
    } finally {
      setSaving(false);
    }
  };

  const toggleBranch = async (branch) => {
    setError("");
    setSuccess("");

    try {
      await api.updateBranch(branch._id, {
        isActive: !branch.isActive
      });

      setSuccess("Branch status updated successfully.");
      await loadBranches();
    } catch (err) {
      setError(err.message || "Unable to update branch.");
    }
  };

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">ACADEMIC STRUCTURE</span>
          <h1>Branch Management</h1>
          <p>Create and manage engineering branches in your college.</p>
        </div>

        <div className="welcome-icon">
          <Network size={42} />
        </div>
      </div>

      <div className="dashboard-section-heading">
        <div>
          <h2>Add a new branch</h2>
          <p>Enter the branch name and a unique short code.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="branch-form">
        <div className="branch-form-grid">
          <label>
            Branch name
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Computer Science"
              maxLength={100}
              required
            />
          </label>

          <label>
            Branch code
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. CSE"
              maxLength={15}
              required
            />
          </label>
        </div>

        <button type="submit" disabled={saving}>
          <Plus size={17} />
          {saving ? "Adding..." : "Add Branch"}
        </button>
      </form>

      {error && <div className="dashboard-tip">{error}</div>}
      {success && <div className="dashboard-tip">{success}</div>}

      <div className="dashboard-section-heading semester-section-heading">
        <div>
          <h2>Existing branches</h2>
          <p>View and manage the branches configured for your college.</p>
        </div>

        <button
          type="button"
          className="view-all-link"
          onClick={loadBranches}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="branch-list">
        {loading ? (
          <p>Loading branches...</p>
        ) : branches.length === 0 ? (
          <div className="dashboard-tip">
            No branches added yet. Add your first engineering branch above.
          </div>
        ) : (
          branches.map((branch) => (
            <div className="branch-row" key={branch._id}>
              <div className="branch-info">
                <div className="branch-icon">
                  <Network size={21} />
                </div>

                <div>
                  <strong>{branch.name}</strong>
                  <span>Code: {branch.code}</span>
                </div>
              </div>

              <div className="branch-actions">
                <span className={branch.isActive ? "branch-active" : "branch-inactive"}>
                  {branch.isActive ? "Active" : "Inactive"}
                </span>

                <button
                  type="button"
                  className="branch-toggle"
                  onClick={() => toggleBranch(branch)}
                >
                  <Power size={15} />
                  {branch.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
