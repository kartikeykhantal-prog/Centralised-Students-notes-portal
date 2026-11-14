
import { useEffect, useState } from "react";
import { SubjectCard } from "../components/SubjectCard";
import { api } from "../api";

export const NotesPage = ({ user }) => {
  const [semesters, setSemesters] = useState([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState("");
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isTeacher = user?.role === "teacher";

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        setLoading(true);
        setError("");

        const semesterResponse = await api.getSemesters();

        const normalizedSemesters = (semesterResponse.data || []).map(
          (semester) => ({
            ...semester,
            id: semester.id || `semester${semester.number}`,
            subjects: (semester.subjects || []).map((subject) => ({
              ...subject,
              id: subject.subjectId || subject.id
            }))
          })
        );

        setSemesters(normalizedSemesters);

        if (normalizedSemesters.length > 0) {
          setSelectedSemesterId(
            normalizedSemesters.find((semester) => semester.number === 2)?.id ||
            normalizedSemesters[0].id
          );
        }

        if (isTeacher) {
          const assignmentResponse = await api.getTeacherAssignments();
          setAssignedSubjects(
            assignmentResponse.data?.assignedSubjects || []
          );
        }
      } catch (err) {
        setError(err.message || "Unable to load subjects.");
      } finally {
        setLoading(false);
      }
    };

    loadSubjects();
  }, [isTeacher]);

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
            <span>{selectedSemester?.title || "Subjects"}</span>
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
                Subjects assigned to your branch will appear here.
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
};
