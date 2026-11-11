
import { useEffect, useState } from "react";
import { SubjectCard } from "../components/SubjectCard";
import { semesters } from "../data";
import { api } from "../api";

export const NotesPage = ({ user }) => {
  const [selectedSemesterId, setSelectedSemesterId] = useState("semester2");
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [loading, setLoading] = useState(user?.role === "teacher");
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role !== "teacher") {
      setLoading(false);
      return;
    }

    const loadAssignments = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.getTeacherAssignments();

        setAssignedSubjects(
          response.data?.assignedSubjects || []
        );
      } catch (err) {
        setError(err.message || "Unable to load assigned subjects.");
      } finally {
        setLoading(false);
      }
    };

    loadAssignments();
  }, [user?.role]);

  const isTeacher = user?.role === "teacher";

  const visibleSubjects = isTeacher
    ? semesters.flatMap((semester) => semester.subjects).filter(
        (subject) =>
          assignedSubjects.some(
            (assigned) =>
              String(assigned.subjectId) === String(subject.id)
          )
      )
    : semesters.flatMap((semester) => semester.subjects);

  const selectedSemester = semesters.find(
    (semester) => semester.id === selectedSemesterId
  );

  const subjectsToShow = isTeacher
    ? visibleSubjects.filter((subject) =>
        assignedSubjects.some(
          (assigned) =>
            String(assigned.subjectId) === String(subject.id)
        )
      )
    : selectedSemester.subjects;

  return (
    <section className="content-band notes-page-content">
      <p className="eyebrow">SUBJECT LIBRARY</p>
      <h1>Subject-wise modules</h1>

      {loading ? (
        <div className="semester-empty">
          Loading your assigned subjects...
        </div>
      ) : error ? (
        <div className="semester-empty">
          <strong>{error}</strong>
        </div>
      ) : isTeacher ? (
        <>
          <div className="semester-heading">
            <span>Your assigned subjects</span>
            <small>
              {subjectsToShow.length} subject
              {subjectsToShow.length === 1 ? "" : "s"}
            </small>
          </div>

          {subjectsToShow.length > 0 ? (
            <div className="subject-grid">
              {subjectsToShow.map((subject) => (
                <SubjectCard key={subject.id} subject={subject} />
              ))}
            </div>
          ) : (
            <div className="semester-empty">
              <strong>No assigned subjects found</strong>
              <span>
                Please contact the administrator to check your subject assignments.
              </span>
            </div>
          )}
        </>
      ) : (
        <>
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

          <div className="semester-heading">
            <span>{selectedSemester.title}</span>
            <small>
              {selectedSemester.subjects.length} subject
              {selectedSemester.subjects.length === 1 ? "" : "s"}
            </small>
          </div>

          {selectedSemester.subjects.length > 0 ? (
            <div className="subject-grid">
              {selectedSemester.subjects.map((subject) => (
                <SubjectCard key={subject.id} subject={subject} />
              ))}
            </div>
          ) : (
            <div className="semester-empty">
              <strong>No subjects added yet</strong>
              <span>
                This semester will appear here when its subjects are available.
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
};
