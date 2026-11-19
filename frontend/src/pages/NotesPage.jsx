
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SubjectCard } from "../components/SubjectCard";
import { api } from "../api";

const normalizeSemesters = (response) =>
  (response.data || []).map((semester) => ({
    ...semester,
    id: semester.id || `semester${semester.number}`,
    subjects: (semester.subjects || []).map((subject) => ({
      ...subject,
      id: subject.subjectId || subject.id
    }))
  }));

export const NotesPage = ({ user }) => {
  const [searchParams] = useSearchParams();
  const requestedSemester = searchParams.get("semester");

  const [semesters, setSemesters] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedBranchCode, setSelectedBranchCode] = useState("");
  const [selectedSemesterId, setSelectedSemesterId] = useState("");
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isTeacher = user?.role === "teacher";
  const isAdmin = ["admin", "superadmin"].includes(user?.role);
  const isSemesterSpecific = Boolean(requestedSemester);

  // Load branches for admins, or academic data for other users.
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      try {
        setLoading(true);
        setError("");

        if (isAdmin) {
          const response = await api.getBranches();

          if (cancelled) return;

          const activeBranches = (response.data || []).filter(
            (branch) => branch.isActive
          );

          setBranches(activeBranches);

          setSelectedBranchCode((current) => {
            if (
              current &&
              activeBranches.some((branch) => branch.code === current)
            ) {
              return current;
            }

            return activeBranches[0]?.code || "";
          });

          if (!activeBranches.length) {
            setSemesters([]);
            setError("No active branches found. Create or activate a branch first.");
          }
        } else {
          const response = await api.getSemesters();

          if (cancelled) return;

          const normalized = normalizeSemesters(response);
          setSemesters(normalized);

          const requested = normalized.find(
            (semester) =>
              Number(semester.number) === Number(requestedSemester)
          );

          const defaultSemester =
            requested ||
            normalized.find((semester) => Number(semester.number) === 2) ||
            normalized[0];

          setSelectedSemesterId(defaultSemester?.id || "");
        }

        if (isTeacher) {
          const assignmentResponse = await api.getTeacherAssignments();

          if (cancelled) return;

          setAssignedSubjects(
            assignmentResponse.data?.assignedSubjects || []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load subjects.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [isAdmin, isTeacher, requestedSemester]);

  // Reload subjects whenever the admin changes branch.
  useEffect(() => {
    if (!isAdmin || !selectedBranchCode) return;

    let cancelled = false;

    const loadBranchSubjects = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.getSemesters(selectedBranchCode);

        if (cancelled) return;

        const normalized = normalizeSemesters(response);
        setSemesters(normalized);

        setSelectedSemesterId((current) => {
          if (normalized.some((semester) => semester.id === current)) {
            return current;
          }

          const defaultSemester =
            normalized.find((semester) => Number(semester.number) === 2) ||
            normalized[0];

          return defaultSemester?.id || "";
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load branch subjects.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadBranchSubjects();

    return () => {
      cancelled = true;
    };
  }, [isAdmin, selectedBranchCode]);

  const selectedSemester = semesters.find(
    (semester) => semester.id === selectedSemesterId
  );

  const visibleSubjects = isTeacher
    ? semesters
        .flatMap((semester) => semester.subjects)
        .filter((subject) =>
          assignedSubjects.some(
            (assigned) =>
              String(assigned.subjectId) === String(subject.id)
          )
        )
    : selectedSemester?.subjects || [];

  const selectedBranch = branches.find(
    (branch) => branch.code === selectedBranchCode
  );

  return (
    <section className="content-band notes-page-content">
      <p className="eyebrow">SUBJECT LIBRARY</p>
      <h1>Subject-wise modules</h1>

      {loading ? (
        <div className="semester-empty">Loading subjects...</div>
      ) : error ? (
        <div className="semester-empty">
          <strong>{error}</strong>
        </div>
      ) : isTeacher ? (
        <>
          <div className="semester-heading">
            <span>Your assigned subjects</span>
            <small>{visibleSubjects.length} subjects</small>
          </div>

          {visibleSubjects.length > 0 ? (
            <div className="subject-grid">
              {visibleSubjects.map((subject) => (
                <SubjectCard key={subject.id} subject={subject} />
              ))}
            </div>
          ) : (
            <div className="semester-empty">
              <strong>No assigned subjects found</strong>
              <span>
                Contact the administrator to check your subject assignments.
              </span>
            </div>
          )}
        </>
      ) : (
        <>
          {isAdmin && (
            <>
              <div className="semester-heading">
                <span>Select branch</span>
                <small>{branches.length} active branches</small>
              </div>

              <div className="semester-tabs" aria-label="Choose branch">
                {branches.map((branch) => (
                  <button
                    key={branch._id || branch.code}
                    type="button"
                    className={
                      selectedBranchCode === branch.code ? "active" : ""
                    }
                    onClick={() => setSelectedBranchCode(branch.code)}
                  >
                    {branch.name}
                  </button>
                ))}
              </div>
            </>
          )}

          {!isSemesterSpecific && (
            <>
              <div className="semester-heading">
                <span>Select semester</span>
              </div>

              <div className="semester-tabs" aria-label="Choose semester">
                {semesters.map((semester) => (
                  <button
                    key={semester.id}
                    className={
                      selectedSemesterId === semester.id ? "active" : ""
                    }
                    type="button"
                    onClick={() => setSelectedSemesterId(semester.id)}
                  >
                    {semester.title}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="semester-heading">
            <span>
              {isAdmin && selectedBranch
                ? `${selectedBranch.name} · `
                : ""}
              {selectedSemester?.title || "Subjects"}
            </span>
            <small>{visibleSubjects.length} subjects</small>
          </div>

          {visibleSubjects.length > 0 ? (
            <div className="subject-grid">
              {visibleSubjects.map((subject) => (
                <SubjectCard key={subject.id} subject={subject} />
              ))}
            </div>
          ) : (
            <div className="semester-empty">
              <strong>No subjects added yet</strong>
              <span>
                Subjects assigned to this branch and semester will appear here.
              </span>
            </div>
          )}

          {isSemesterSpecific && (
            <p>
              <Link to="/notes">Back to all available semesters</Link>
            </p>
          )}
        </>
      )}
    </section>
  );
};
