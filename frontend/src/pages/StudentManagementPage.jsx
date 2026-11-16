
import { useEffect, useState } from "react";
import { api } from "../api";
import { Upload, FileSpreadsheet, Users, RefreshCw } from "lucide-react";

export const StudentManagementPage = () => {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [branches, setBranches] = useState([]);
  const [students, setStudents] = useState([]);

  // Load saved students from MongoDB
  const loadStudents = async () => {
    setFetching(true);

    try {
      const response = await api.getAuthorizedStudents();
      setStudents(response.data?.students || []);
    } catch (err) {
      setError(err.message || "Unable to load student roster.");
    } finally {
      setFetching(false);
    }
  };

  // Load branches and students when page opens
  useEffect(() => {
    const loadBranches = async () => {
      try {
        const response = await api.getBranches();
        setBranches(
          (response.data || []).filter((branch) => branch.isActive)
        );
      } catch (err) {
        setError(err.message || "Unable to load branches.");
      }
    };

    loadBranches();
    loadStudents();
  }, []);

  // Upload student CSV/XLSX file
  const handleUpload = async (event) => {
    event.preventDefault();

    if (!file) {
      setError("Please select a CSV or XLSX file.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await api.uploadAuthorizedStudents(formData);

      setResult(response.data);

      setFile(null);
      event.target.reset();

      // Reload saved records after successful upload
      await loadStudents();
    } catch (err) {
      setError(err.message || "Unable to upload student list.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="student-dashboard">
      <div className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            STUDENT ADMINISTRATION
          </span>
          <h1>Student Management</h1>
          <p>
            Import and manage the list of students authorized to access
            the portal.
          </p>
        </div>

        <div className="welcome-icon">
          <Users size={42} />
        </div>
      </div>

      {/* Upload section */}
      <div className="teacher-form">
        <h2>Upload student roster</h2>

        <p>
          Select your college student list in CSV or Excel format.
          Only students included and authorized in this list can register.
        </p>

        <form onSubmit={handleUpload}>
          <label htmlFor="student-roster-file">
            Student list file
          </label>

          <input
            id="student-roster-file"
            type="file"
            accept=".csv,.xlsx"
            onChange={(event) => {
              setFile(event.target.files?.[0] || null);
              setError("");
              setResult(null);
            }}
            required
          />

          <p>
            Maximum file size: 2 MB. Supported formats: CSV and XLSX.
          </p>

          <button
            className="primary-button"
            type="submit"
            disabled={loading || !file}
          >
            <Upload size={17} />
            {loading ? "Uploading..." : "Upload student list"}
          </button>
        </form>

        {error && (
          <div className="dashboard-tip">
            <p>{error}</p>
          </div>
        )}

        {result && (
          <div className="dashboard-tip">
            <FileSpreadsheet size={22} />

            <div>
              <strong>Student list imported successfully</strong>
              <p>Total rows: {result.totalRows}</p>
              <p>
                Authorized students: {result.authorizedStudents}
              </p>
              <p>
                Unauthorized students: {result.unauthorizedStudents}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Saved student roster */}
      <div className="teacher-form">
        <div className="dashboard-welcome">
          <div>
            <h2>Saved Student List</h2>
            <p>
              Total students: <strong>{students.length}</strong>
            </p>
          </div>

          <button
            className="primary-button"
            type="button"
            onClick={loadStudents}
            disabled={fetching}
          >
            <RefreshCw size={16} />
            {fetching ? "Loading..." : "Refresh List"}
          </button>
        </div>

        {fetching ? (
          <p>Loading student records...</p>
        ) : students.length === 0 ? (
          <p>No student records found. Upload a student roster first.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>USN</th>
                  <th>Name</th>
                  <th>Branch</th>
                  <th>Admission Year</th>
                  <th>Semester</th>
                  <th>Authorization</th>
                </tr>
              </thead>

              <tbody>
                {students.map((student) => (
                  <tr key={student.usn}>
                    <td>{student.usn}</td>
                    <td>{student.name}</td>
                    <td>{student.branch}</td>
                    <td>{student.admissionYear}</td>
                    <td>{student.currentSemester}</td>
                    <td>
                      {student.isAuthorized
                        ? "Authorized"
                        : "Unauthorized"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Required columns */}
      <div className="teacher-form">
        <h2>Required file columns</h2>

        <p>Your file must contain these column headers:</p>

        <ul>
          <li>usn</li>
          <li>name</li>
          <li>branch</li>
          <li>admissionYear</li>
          <li>currentSemester</li>
          <li>isAuthorized (optional; defaults to true for new students)</li>
        </ul>

        <p>Use one of these active branch codes in the CSV:</p>

        {branches.length > 0 ? (
          <ul>
            {branches.map((branch) => (
              <li key={branch._id}>
                <strong>{branch.code}</strong> — {branch.name}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No active branches found. Add a branch in Branch Management first.
          </p>
        )}

        <p>
          Semester must be between 1 and 8. Existing students not included
          in a new upload will not be deleted.
        </p>
      </div>
    </section>
  );
};
